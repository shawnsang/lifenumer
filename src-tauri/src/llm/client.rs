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
        .timeout(Duration::from_secs(120))
        .build()
        .map_err(|e| format!("创建网络客户端失败：{e}"))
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
    let mut stream = response.bytes_stream();
    while let Some(item) = stream.next().await {
        let bytes = match item {
            Ok(bytes) => bytes,
            Err(e) => return emit_error(format!("网络中断：{e}")),
        };
        let chunk = match String::from_utf8(bytes.to_vec()) {
            Ok(chunk) => chunk,
            Err(e) => return emit_error(format!("响应解码失败：{e}")),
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
