use serde::{Deserialize, Serialize};

/// 与 OpenAI 兼容接口的一条消息
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct ChatMessage {
    pub role: String,
    pub content: String,
}

/// 规范化接口地址：去空白、去尾部斜杠；非空时必须以 https:// 开头
pub fn normalize_base_url(base: &str) -> Result<String, String> {
    let trimmed = base.trim();
    if trimmed.is_empty() {
        return Err("尚未配置接口地址".to_string());
    }
    if !trimmed.starts_with("https://") {
        return Err("接口地址必须以 https:// 开头".to_string());
    }
    Ok(trimmed.trim_end_matches('/').to_string())
}

/// 拼接 chat/completions 完整地址
pub fn build_chat_url(base: &str) -> Result<String, String> {
    let normalized = normalize_base_url(base)?;
    Ok(format!("{normalized}/chat/completions"))
}

/// 构造请求体
pub fn build_body(model: &str, messages: &[ChatMessage], stream: bool) -> serde_json::Value {
    let items: Vec<serde_json::Value> = messages
        .iter()
        .map(|m| serde_json::json!({ "role": m.role, "content": m.content }))
        .collect();
    serde_json::json!({
        "model": model,
        "messages": items,
        "stream": stream,
    })
}

/// 把 HTTP 状态码映射成中文提示
pub fn map_error_status(status: u16, body: &str) -> String {
    match status {
        401 | 403 => "API key 无效或没有访问权限，请到设置里检查".to_string(),
        404 => "接口地址不存在，请到设置里检查接口地址".to_string(),
        429 => "请求过多，请稍后再试".to_string(),
        400 => format!("请求被服务商拒绝：{}", summarize(body)),
        s if s >= 500 => format!("服务异常（{s}），请稍后再试"),
        s => format!("请求失败（{s}）：{}", summarize(body)),
    }
}

/// 错误正文摘要，最多 120 字
fn summarize(body: &str) -> String {
    let trimmed = body.trim();
    if trimmed.is_empty() {
        return "无详情".to_string();
    }
    let chars: Vec<char> = trimmed.chars().collect();
    if chars.len() <= 120 {
        return trimmed.to_string();
    }
    chars[..120].iter().collect::<String>() + "…"
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalize_strips_trailing_slash() {
        assert_eq!(
            normalize_base_url("  https://api.openai.com/v1/  ").unwrap(),
            "https://api.openai.com/v1"
        );
    }

    #[test]
    fn normalize_rejects_empty_and_http() {
        assert!(normalize_base_url("").is_err());
        assert!(normalize_base_url("http://api.openai.com/v1").is_err());
    }

    #[test]
    fn chat_url_appends_route() {
        assert_eq!(
            build_chat_url("https://api.deepseek.com/v1").unwrap(),
            "https://api.deepseek.com/v1/chat/completions"
        );
    }

    #[test]
    fn body_has_model_messages_and_stream_flag() {
        let messages = vec![ChatMessage {
            role: "user".to_string(),
            content: "你好".to_string(),
        }];
        let body = build_body("gpt-4o-mini", &messages, true);
        assert_eq!(body["model"], "gpt-4o-mini");
        assert_eq!(body["stream"], true);
        assert_eq!(body["messages"][0]["role"], "user");
        assert_eq!(body["messages"][0]["content"], "你好");
    }

    #[test]
    fn status_mapping_is_specific() {
        assert!(map_error_status(401, "").contains("API key"));
        assert!(map_error_status(429, "").contains("过多"));
        assert!(map_error_status(503, "").contains("服务异常"));
        assert!(map_error_status(400, "bad model").contains("bad model"));
    }

    #[test]
    fn body_summary_is_truncated() {
        let long = "x".repeat(500);
        assert!(summarize(&long).chars().count() <= 121);
    }

    // ---- 以下为任务要求的补充边界用例 ----

    /// "https://" 去掉尾部斜杠后只剩 "https:"，属于可接受但不完整的地址
    #[test]
    fn normalize_bare_scheme_keeps_host_missing() {
        assert_eq!(normalize_base_url("https://").unwrap(), "https:");
    }

    /// 无路径的地址原样保留
    #[test]
    fn normalize_keeps_host_only() {
        assert_eq!(normalize_base_url("https://x").unwrap(), "https://x");
    }

    /// 协议判断区分大小写：HTTPS:// 视为不合法
    #[test]
    fn normalize_rejects_uppercase_scheme() {
        assert!(normalize_base_url("HTTPS://x").is_err());
        assert_eq!(
            normalize_base_url("HTTPS://x").unwrap_err(),
            "接口地址必须以 https:// 开头"
        );
    }

    /// 只有空白等同于未配置
    #[test]
    fn normalize_rejects_blank_only() {
        assert_eq!(normalize_base_url("  ").unwrap_err(), "尚未配置接口地址");
    }

    /// 末尾多个斜杠全部去掉，只拼一次路由
    #[test]
    fn chat_url_strips_multiple_trailing_slashes() {
        assert_eq!(
            build_chat_url("https://a/v1///").unwrap(),
            "https://a/v1/chat/completions"
        );
    }

    /// 空消息列表时仍能构造出合法请求体
    #[test]
    fn body_with_empty_messages_is_valid() {
        let body = build_body("m", &[], false);
        assert_eq!(body["messages"].as_array().unwrap().len(), 0);
        assert_eq!(body["stream"], false);
    }
}
