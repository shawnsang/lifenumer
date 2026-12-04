//! 系统钥匙串封装。
//!
//! 桌面（macOS / Windows / Linux）走 `keyring` 4.2 的 v1 门面；
//! Android 的 v1 明确不支持，改用 `keyring-core` + `android-native-keyring-store`
//! （Android Keystore）。两条路径对外暴露同样的三个函数。

const SERVICE: &str = "com.lifenumber.app";
const USERNAME: &str = "api-key";

#[cfg(not(target_os = "android"))]
mod backend {
    use keyring::v1::{Entry, Error};
    use super::{SERVICE, USERNAME};

    fn entry() -> Result<Entry, String> {
        Entry::new(SERVICE, USERNAME).map_err(|e| format!("系统钥匙串不可用：{e}"))
    }

    pub fn set(secret: &str) -> Result<(), String> {
        entry()?
            .set_password(secret)
            .map_err(|e| format!("写入系统钥匙串失败：{e}"))
    }

    pub fn get() -> Result<Option<String>, String> {
        match entry()?.get_password() {
            Ok(value) => Ok(Some(value)),
            Err(Error::NoEntry) => Ok(None),
            Err(e) => Err(format!("读取系统钥匙串失败：{e}")),
        }
    }

    pub fn delete() -> Result<(), String> {
        match entry()?.delete_credential() {
            Ok(()) => Ok(()),
            Err(Error::NoEntry) => Ok(()),
            Err(e) => Err(format!("清除系统钥匙串失败：{e}")),
        }
    }
}

#[cfg(target_os = "android")]
mod backend {
    use std::sync::OnceLock;

    use keyring_core::Entry;
    use super::{SERVICE, USERNAME};

    /// Android Keystore 后端只能初始化一次，失败原因也要记住
    static STORE_INIT: OnceLock<Result<(), String>> = OnceLock::new();

    fn ensure_store() -> Result<(), String> {
        STORE_INIT
            .get_or_init(|| {
                let store = android_native_keyring_store::Store::new()
                    .map_err(|e| format!("Android 钥匙串不可用：{e}"))?;
                keyring_core::set_default_store(store);
                Ok(())
            })
            .clone()
    }

    fn entry() -> Result<Entry, String> {
        ensure_store()?;
        Entry::new(SERVICE, USERNAME).map_err(|e| format!("系统钥匙串不可用：{e}"))
    }

    pub fn set(secret: &str) -> Result<(), String> {
        entry()?
            .set_password(secret)
            .map_err(|e| format!("写入系统钥匙串失败：{e}"))
    }

    pub fn get() -> Result<Option<String>, String> {
        match entry()?.get_password() {
            Ok(value) => Ok(Some(value)),
            Err(keyring_core::Error::NoEntry) => Ok(None),
            Err(e) => Err(format!("读取系统钥匙串失败：{e}")),
        }
    }

    pub fn delete() -> Result<(), String> {
        match entry()?.delete_credential() {
            Ok(()) => Ok(()),
            Err(keyring_core::Error::NoEntry) => Ok(()),
            Err(e) => Err(format!("清除系统钥匙串失败：{e}")),
        }
    }
}

pub fn set_secret(secret: &str) -> Result<(), String> {
    backend::set(secret)
}

pub fn get_secret() -> Result<Option<String>, String> {
    backend::get()
}

pub fn delete_secret() -> Result<(), String> {
    backend::delete()
}
