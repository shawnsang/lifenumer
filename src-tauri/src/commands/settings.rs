use serde::{Deserialize, Serialize};
use tauri_plugin_store::StoreExt;

use crate::keys;

const STORE_FILE: &str = "settings.json";
const DEFAULT_THEME: &str = "xuanzhi";

/// 非敏感配置。接口地址、模型名、主题都存应用配置存储，API key 不在这里。
#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub base_url: String,
    pub model: String,
    pub theme: String,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            base_url: String::new(),
            model: String::new(),
            theme: DEFAULT_THEME.to_string(),
        }
    }
}

/// 读配置存储；文件不存在时返回默认值
#[tauri::command]
pub fn get_settings(app: tauri::AppHandle) -> Result<Settings, String> {
    let store = app.store(STORE_FILE).map_err(|e| format!("读取配置失败：{e}"))?;
    let mut settings = Settings::default();
    if let Some(serde_json::Value::String(value)) = store.get("baseUrl") {
        settings.base_url = value;
    }
    if let Some(serde_json::Value::String(value)) = store.get("model") {
        settings.model = value;
    }
    if let Some(serde_json::Value::String(value)) = store.get("theme") {
        if !value.is_empty() {
            settings.theme = value;
        }
    }
    Ok(settings)
}

/// 写配置存储。校验：接口地址非空时必须以 https:// 开头，且模型名非空。
#[tauri::command]
pub fn save_settings(app: tauri::AppHandle, settings: Settings) -> Result<(), String> {
    let base_url = settings.base_url.trim().to_string();
    let model = settings.model.trim().to_string();
    if !base_url.is_empty() {
        if !base_url.starts_with("https://") {
            return Err("接口地址必须以 https:// 开头".to_string());
        }
        if model.is_empty() {
            return Err("模型名不能为空".to_string());
        }
    }
    let theme = if settings.theme.is_empty() {
        DEFAULT_THEME.to_string()
    } else {
        settings.theme.clone()
    };
    let store = app.store(STORE_FILE).map_err(|e| format!("保存配置失败：{e}"))?;
    store.set("baseUrl", serde_json::Value::String(base_url));
    store.set("model", serde_json::Value::String(model));
    store.set("theme", serde_json::Value::String(theme));
    store.save().map_err(|e| format!("保存配置失败：{e}"))
}

/// 写入 API key 到系统钥匙串
#[tauri::command]
pub fn set_api_key(key: String) -> Result<(), String> {
    let key = key.trim().to_string();
    if key.is_empty() {
        return Err("API key 不能为空".to_string());
    }
    keys::set_secret(&key)
}

/// 清除系统钥匙串里的 API key
#[tauri::command]
pub fn clear_api_key() -> Result<(), String> {
    keys::delete_secret()
}

/// 钥匙串里是否已有 API key
#[tauri::command]
pub fn has_api_key() -> Result<bool, String> {
    Ok(keys::get_secret()?.is_some())
}
