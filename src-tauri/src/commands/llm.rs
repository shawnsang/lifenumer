use serde::Deserialize;
use tauri::AppHandle;

use crate::commands::settings::get_settings;
use crate::llm::client;
use crate::llm::request::ChatMessage;

/// 一次流式请求。requestId 由前端生成，前端据此过滤事件。
#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ChatRequest {
    pub request_id: String,
    pub messages: Vec<ChatMessage>,
    /// 为空时用配置里的模型名
    pub model: String,
}

/// 验证配置：发一条最短请求
#[tauri::command]
pub async fn test_connection(app: AppHandle) -> Result<String, String> {
    let settings = get_settings(app.clone())?;
    client::probe(&settings.base_url, &settings.model).await
}

/// 发起流式请求，立即返回 requestId，结果通过事件推送
#[tauri::command]
pub fn chat_stream(app: AppHandle, request: ChatRequest) -> Result<String, String> {
    let settings = get_settings(app.clone())?;
    let model = if request.model.trim().is_empty() {
        settings.model.clone()
    } else {
        request.model.trim().to_string()
    };
    let request_id = request.request_id.clone();
    let base_url = settings.base_url.clone();
    let messages = request.messages.clone();
    // 明确丢弃句柄：tokio 丢弃 JoinHandle 只是脱离等待，不会取消任务，命令立即返回
    drop(tauri::async_runtime::spawn(async move {
        client::stream(app, request_id, base_url, model, messages).await;
    }));
    Ok(request.request_id)
}
