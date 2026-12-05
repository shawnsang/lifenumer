mod commands;
mod keys;
mod llm;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            commands::settings::get_settings,
            commands::settings::save_settings,
            commands::settings::set_api_key,
            commands::settings::clear_api_key,
            commands::settings::has_api_key,
            commands::llm::test_connection,
            commands::llm::chat_stream,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
