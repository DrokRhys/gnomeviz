use keyring::Entry;

const SERVICE: &str = "com.gnomeviz.app";
const USER: &str = "alphagenome";

pub fn set_api_key(key: &str) -> Result<(), String> {
    Entry::new(SERVICE, USER)
        .set_password(key)
        .map_err(|e| e.to_string())
}

pub fn get_api_key() -> Result<Option<String>, String> {
    match Entry::new(SERVICE, USER).get_password() {
        Ok(v) => Ok(Some(v)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

pub fn clear_api_key() -> Result<(), String> {
    match Entry::new(SERVICE, USER).delete_password() {
        Ok(_) => Ok(()),
        Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}
