use std::time::Duration;

use futures_util::StreamExt;
use serde_json::json;
use tauri::{AppHandle, Emitter};

use crate::keys;
use crate::llm::request::{build_body, build_chat_url, map_error_status, ChatMessage};
use crate::llm::sse::{SseEvent, SseParser};

pub const EVENT_CHUNK: &str = "llm://chunk";
pub const EVENT_DONE: &str = "llm://done";
pub const EVENT_ERROR: &str = "llm://error";

/// 建一个带超时的 HTTP 客户端
fn client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        // 单次读操作超过 120s 视为服务端挂住
        .read_timeout(Duration::from_secs(120))
        // 整体上限放宽到 600s，避免长回答被腰斩
        .timeout(Duration::from_secs(600))
        .build()
        .map_err(|e| format!("创建网络客户端失败：{e}"))
}

/// 增量 UTF-8 解码器：网络分片可能把一个汉字的字节切开
#[derive(Default)]
struct Utf8Decoder {
    pending: Vec<u8>,
}

impl Utf8Decoder {
    /// 喂入一段字节，返回本次能安全解码出的文本
    fn push(&mut self, bytes: &[u8]) -> Result<String, String> {
        self.pending.extend_from_slice(bytes);
        match std::str::from_utf8(&self.pending) {
            Ok(text) => {
                let text = text.to_string();
                self.pending.clear();
                Ok(text)
            }
            Err(e) => {
                let valid = e.valid_up_to();
                // error_len 为 None 表示末尾是不完整序列，等下一片；Some 才是真非法字节
                if e.error_len().is_some() {
                    return Err(format!("响应解码失败：{e}"));
                }
                let text = std::str::from_utf8(&self.pending[..valid])
                    .unwrap_or_default()
                    .to_string();
                self.pending.drain(..valid);
                Ok(text)
            }
        }
    }

    /// 流结束时调用：还有残留的不完整序列就报错
    fn finish(&mut self) -> Result<(), String> {
        if self.pending.is_empty() {
            return Ok(());
        }
        Err(format!(
            "响应解码失败：末尾残留 {} 字节不完整序列",
            self.pending.len()
        ))
    }
}

/// 从 OpenAI 兼容的流式响应里取增量文本
fn delta_of(data: &str) -> Option<String> {
    let value: serde_json::Value = serde_json::from_str(data).ok()?;
    let content = value.get("choices")?.get(0)?.get("delta")?.get("content")?.as_str()?;
    Some(content.to_string())
}

/// 发一条最短的非流式请求，验证配置是否可用
pub async fn probe(base_url: &str, model: &str) -> Result<String, String> {
    let url = build_chat_url(base_url)?;
    let key = keys::get_secret()?.ok_or_else(|| "尚未配置 API key".to_string())?;
    if model.trim().is_empty() {
        return Err("模型名不能为空".to_string());
    }
    let body = build_body(
        model,
        &[ChatMessage {
            role: "user".to_string(),
            content: "你好".to_string(),
        }],
        false,
    );
    let http = client()?;
    let response = http
        .post(url)
        .bearer_auth(key)
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("连接失败：{e}"))?;
    let status = response.status().as_u16();
    if !(200..300).contains(&status) {
        let text = response.text().await.unwrap_or_default();
        return Err(map_error_status(status, &text));
    }
    Ok("连接正常".to_string())
}

/// 后台跑一次流式请求，把增量文本用事件推回前端
pub async fn stream(
    app: AppHandle,
    request_id: String,
    base_url: String,
    model: String,
    messages: Vec<ChatMessage>,
) {
    let emit_error = |message: String| {
        let _ = app.emit(
            EVENT_ERROR,
            json!({ "requestId": request_id, "message": message }),
        );
    };

    let url = match build_chat_url(&base_url) {
        Ok(url) => url,
        Err(e) => return emit_error(e),
    };
    let key = match keys::get_secret() {
        Ok(Some(key)) => key,
        Ok(None) => return emit_error("尚未配置 API key".to_string()),
        Err(e) => return emit_error(e),
    };
    if model.trim().is_empty() {
        return emit_error("模型名不能为空".to_string());
    }
    let http = match client() {
        Ok(http) => http,
        Err(e) => return emit_error(e),
    };

    let body = build_body(&model, &messages, true);
    let response = match http.post(url).bearer_auth(key).json(&body).send().await {
        Ok(response) => response,
        Err(e) => return emit_error(format!("连接失败：{e}")),
    };

    let status = response.status().as_u16();
    if !(200..300).contains(&status) {
        let text = response.text().await.unwrap_or_default();
        return emit_error(map_error_status(status, &text));
    }

    let mut parser = SseParser::new();
    // 网络分片可能把汉字切成两半，用增量解码器拼回来
    let mut decoder = Utf8Decoder::default();
    let mut stream = response.bytes_stream();
    while let Some(item) = stream.next().await {
        let bytes = match item {
            Ok(bytes) => bytes,
            Err(e) => return emit_error(format!("网络中断：{e}")),
        };
        let chunk = match decoder.push(&bytes) {
            Ok(chunk) => chunk,
            Err(e) => return emit_error(e),
        };
        for event in parser.push(&chunk) {
            match event {
                SseEvent::Data(data) => {
                    if let Some(text) = delta_of(&data) {
                        if !text.is_empty() {
                            let _ = app.emit(
                                EVENT_CHUNK,
                                json!({ "requestId": request_id, "text": text }),
                            );
                        }
                    }
                }
                SseEvent::Done => {
                    let _ = app.emit(EVENT_DONE, json!({ "requestId": request_id }));
                    return;
                }
            }
        }
    }
    // 流结束时检查解码器残留：末尾还有半个字符说明响应被截断，按失败处理
    if let Err(e) = decoder.finish() {
        return emit_error(e);
    }
    // 流正常结束但没有 [DONE]：把残留帧取出来，再按完成处理
    if let Some(SseEvent::Data(data)) = parser.finish() {
        if let Some(text) = delta_of(&data) {
            let _ = app.emit(
                EVENT_CHUNK,
                json!({ "requestId": request_id, "text": text }),
            );
        }
    }
    let _ = app.emit(EVENT_DONE, json!({ "requestId": request_id }));
}

#[cfg(test)]
mod tests {
    use super::*;

    /// 一帧含中文的 SSE 数据，用作分片还原的样本
    const FRAME: &str =
        "data: {\"choices\":[{\"delta\":{\"content\":\"你好世界，生命数字\"}}]}\n\n";

    /// 两片切分：任意切点都能完整还原
    #[test]
    fn decoder_restores_frame_at_every_split_point() {
        let bytes = FRAME.as_bytes();
        for cut in 1..bytes.len() {
            let mut decoder = Utf8Decoder::default();
            let first = decoder.push(&bytes[..cut]).expect("前半片应能解码");
            let second = decoder.push(&bytes[cut..]).expect("后半片应能解码");
            assert_eq!(first + &second, FRAME, "切点 {cut} 处还原失败");
        }
    }

    /// 逐字节喂入也能完整还原
    #[test]
    fn decoder_restores_frame_byte_by_byte() {
        let bytes = FRAME.as_bytes();
        let mut decoder = Utf8Decoder::default();
        let mut text = String::new();
        for byte in bytes {
            let piece = decoder
                .push(std::slice::from_ref(byte))
                .expect("单字节应能解码");
            text.push_str(&piece);
        }
        assert_eq!(text, FRAME);
    }

    /// 固定长度分块（3/5/7/13 字节）都能完整还原
    #[test]
    fn decoder_restores_frame_in_fixed_size_chunks() {
        let bytes = FRAME.as_bytes();
        for size in [3usize, 5, 7, 13] {
            let mut decoder = Utf8Decoder::default();
            let mut text = String::new();
            for chunk in bytes.chunks(size) {
                let piece = decoder.push(chunk).expect("分块应能解码");
                text.push_str(&piece);
            }
            assert_eq!(text, FRAME, "每片 {size} 字节时还原失败");
        }
    }

    /// 纯中文长文本分块喂入能完整还原
    #[test]
    fn decoder_restores_long_chinese_text() {
        let source = "中文".repeat(50);
        let bytes = source.as_bytes();
        for size in [7usize, 64] {
            let mut decoder = Utf8Decoder::default();
            let mut text = String::new();
            for chunk in bytes.chunks(size) {
                let piece = decoder.push(chunk).expect("分块应能解码");
                text.push_str(&piece);
            }
            assert_eq!(text, source, "每片 {size} 字节时还原失败");
        }
    }

    /// 真正非法的字节序列必须报错，不能静默吞掉
    #[test]
    fn decoder_rejects_invalid_bytes() {
        let mut decoder = Utf8Decoder::default();
        let err = decoder.push(&[0xff, 0xfe]).expect_err("非法字节应报错");
        assert!(err.contains("响应解码失败"), "错误文案应为：{err}");
    }

    /// 空输入返回空串，不报错
    #[test]
    fn decoder_accepts_empty_input() {
        let mut decoder = Utf8Decoder::default();
        assert_eq!(decoder.push(&[]).expect("空输入应成功"), "");
    }

    /// 流结束时没有残留，算成功
    #[test]
    fn decoder_finish_ok_when_no_pending_bytes() {
        let mut decoder = Utf8Decoder::default();
        decoder.push(FRAME.as_bytes()).expect("应能解码");
        assert!(decoder.finish().is_ok(), "无残留时应成功");
    }

    /// 流结束时残留半个字符，说明响应被截断
    #[test]
    fn decoder_finish_reports_incomplete_tail() {
        let mut decoder = Utf8Decoder::default();
        // 「你」的前两个字节，缺第三个
        decoder.push(&[0xe4, 0xbd]).expect("不完整序列应先缓存");
        let err = decoder.finish().expect_err("残留不完整序列应报错");
        assert!(err.contains("响应解码失败"), "错误文案应为：{err}");
        assert!(err.contains("不完整序列"), "错误文案应为：{err}");
    }
}
