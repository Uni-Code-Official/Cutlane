use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use reqwest::blocking::{Body, Client, Response};
use reqwest::{header, redirect, Url};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::fs::{self, File};
use std::path::Path;
use std::time::{Duration, Instant};
use tiny_http::{Header, Method, Server};
use uuid::Uuid;

type Result<T> = std::result::Result<T, String>;
const UPLOAD_API: &str = "https://www.googleapis.com/upload/youtube/v3/videos";
const UPLOAD_SCOPE: &str = "https://www.googleapis.com/auth/youtube.upload";
const AUTH_TIMEOUT: Duration = Duration::from_secs(180);

#[derive(Deserialize)]
struct ClientFile {
    installed: DesktopClient,
}

#[derive(Deserialize)]
struct DesktopClient {
    client_id: String,
    client_secret: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Options {
    title: String,
    description: String,
    visibility: String,
    publish_at: Option<String>,
    made_for_kids: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublishedVideo {
    id: String,
    url: String,
    visibility: String,
    publish_at: Option<String>,
}

fn video_metadata(options: &Options) -> Result<Value> {
    let title = options.title.trim();
    if title.is_empty() || title.chars().count() > 100 || title.contains(['<', '>']) {
        return Err("Enter a title of 1–100 characters without angle brackets.".into());
    }
    if options.description.len() > 5000 || options.description.contains(['<', '>']) {
        return Err("Enter a description of up to 5,000 bytes without angle brackets.".into());
    }
    if !matches!(
        options.visibility.as_str(),
        "private" | "unlisted" | "public"
    ) {
        return Err("Choose a YouTube visibility setting.".into());
    }
    let mut status = json!({
        "privacyStatus": options.visibility,
        "selfDeclaredMadeForKids": options.made_for_kids
    });
    if let Some(publish_at) = options.publish_at.as_deref() {
        let publish_at =
            time::OffsetDateTime::parse(publish_at, &time::format_description::well_known::Rfc3339)
                .map_err(|_| "Choose a valid publish date and time.")?;
        if options.visibility != "private" || publish_at <= time::OffsetDateTime::now_utc() {
            return Err(
                "A scheduled YouTube upload must be private with a future publish time.".into(),
            );
        }
        status["publishAt"] = json!(publish_at
            .format(&time::format_description::well_known::Rfc3339)
            .map_err(|_| "Could not format the publish date.")?);
    }
    Ok(json!({
        "snippet": { "title": title, "description": options.description, "categoryId": "22" },
        "status": status
    }))
}

fn desktop_client(path: &Path) -> Result<DesktopClient> {
    let metadata = fs::metadata(path).map_err(|_| "Could not read the selected OAuth file.")?;
    if !metadata.is_file() || metadata.len() > 32_768 {
        return Err("Choose a Google Desktop app OAuth client JSON file.".into());
    }
    let bytes = fs::read(path).map_err(|_| "Could not read the selected OAuth file.")?;
    let ClientFile { installed } = serde_json::from_slice(&bytes)
        .map_err(|_| "Choose a Google Desktop app OAuth client JSON file.")?;
    if !installed.client_id.ends_with(".apps.googleusercontent.com")
        || installed.client_secret.is_empty()
    {
        return Err("The Google Desktop app OAuth client is incomplete.".into());
    }
    Ok(installed)
}

fn authorization_code(
    browser: impl FnOnce(&Url) -> Result<()>,
    desktop: &DesktopClient,
) -> Result<(String, String, String)> {
    let server = Server::http("127.0.0.1:0")
        .map_err(|_| "Could not start the local YouTube sign-in callback.")?;
    let address = server
        .server_addr()
        .to_ip()
        .ok_or("The local sign-in address is unavailable.")?;
    let callback = format!("http://{address}/oauth2/callback");
    let state = Uuid::new_v4().simple().to_string();
    let verifier = format!("{}{}", Uuid::new_v4().simple(), Uuid::new_v4().simple());
    let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    let mut authorize =
        Url::parse("https://accounts.google.com/o/oauth2/v2/auth").expect("static OAuth URL");
    authorize.query_pairs_mut().extend_pairs([
        ("client_id", desktop.client_id.as_str()),
        ("redirect_uri", &callback),
        ("response_type", "code"),
        ("scope", UPLOAD_SCOPE),
        ("state", &state),
        ("code_challenge_method", "S256"),
        ("code_challenge", &challenge),
    ]);
    browser(&authorize)?;

    let deadline = Instant::now() + AUTH_TIMEOUT;
    loop {
        let timeout = deadline.saturating_duration_since(Instant::now());
        let Some(request) = server
            .recv_timeout(timeout)
            .map_err(|_| "Could not read the Google sign-in response.")?
        else {
            return Err("Google sign-in timed out. Start the upload again.".into());
        };
        let result = (request.method() == &Method::Get)
            .then(|| callback_result(request.url(), &state))
            .flatten();
        let message = match &result {
            Some(Ok(_)) => "You can return to Cutlane to follow your YouTube upload.",
            Some(Err(_)) => "YouTube access was denied. You can return to Cutlane.",
            None => "Invalid sign-in response.",
        };
        let response = tiny_http::Response::from_string(message)
            .with_status_code(if result.is_some() { 200 } else { 400 })
            .with_header(Header::from_bytes("Cache-Control", "no-store").expect("static header"))
            .with_header(
                Header::from_bytes("Referrer-Policy", "no-referrer").expect("static header"),
            );
        let _ = request.respond(response);
        if let Some(result) = result {
            return result.map(|code| (code, verifier, callback));
        }
    }
}

fn callback_result(target: &str, state: &str) -> Option<Result<String>> {
    let query = target.strip_prefix("/oauth2/callback?")?;
    let values: Vec<_> = reqwest::Url::parse(&format!("http://127.0.0.1/oauth2/callback?{query}"))
        .ok()?
        .query_pairs()
        .into_owned()
        .collect();
    let value = |name: &str| {
        let mut found = values.iter().filter(|(key, _)| key == name);
        let first = found.next();
        if found.next().is_some() {
            return None;
        }
        first.map(|(_, value)| value.as_str())
    };
    if value("state")? != state {
        return None;
    }
    if value("error").is_some() {
        return Some(Err("Google did not grant YouTube upload permission.".into()));
    }
    let code = value("code")?.trim();
    (!code.is_empty()).then(|| Ok(code.into()))
}

fn checked(response: Response, activity: &str) -> Result<Response> {
    let status = response.status();
    if status.is_success() {
        return Ok(response);
    }
    Err(format!("{activity} failed with HTTP {status}. Check the selected Google project, channel access and upload quota."))
}

fn upload_url(location: &str) -> Result<Url> {
    let url = Url::parse(location).map_err(|_| "YouTube did not return a valid upload session.")?;
    let google_host = matches!(
        url.host_str(),
        Some("www.googleapis.com" | "youtube.googleapis.com")
    );
    if url.scheme() != "https"
        || !google_host
        || url.port().is_some()
        || !url.username().is_empty()
        || url.password().is_some()
        || url.fragment().is_some()
        || url.path() != "/upload/youtube/v3/videos"
        || !url
            .query_pairs()
            .any(|(name, value)| name == "upload_id" && !value.is_empty())
    {
        return Err("YouTube did not return a valid upload session.".into());
    }
    Ok(url)
}

fn upload_video(
    client: &Client,
    endpoint: &str,
    session_url: impl FnOnce(&str) -> Result<Url>,
    token: &str,
    file: File,
    length: u64,
    metadata: &Value,
) -> Result<Value> {
    let mut endpoint = Url::parse(endpoint).map_err(|_| "Invalid YouTube API URL.")?;
    endpoint
        .query_pairs_mut()
        .extend_pairs([("part", "snippet,status"), ("uploadType", "resumable")]);
    let session = client
        .post(endpoint)
        .bearer_auth(token)
        .header("X-Upload-Content-Length", length)
        .header("X-Upload-Content-Type", "video/mp4")
        .json(metadata)
        .send()
        .map_err(|_| "Could not request a YouTube upload session.")?;
    let session = checked(session, "Starting the YouTube upload")?;
    let url = session_url(
        session
            .headers()
            .get(header::LOCATION)
            .and_then(|value| value.to_str().ok())
            .ok_or("YouTube did not return an upload session.")?,
    )?;
    let response = client.put(url).bearer_auth(token).header(header::CONTENT_TYPE, "video/mp4")
        .body(Body::sized(file, length)).send()
        .map_err(|_| "The upload connection ended. Check YouTube Studio for an existing upload before retrying.")?;
    checked(response, "Uploading the video")?
        .json()
        .map_err(|_| {
            "The video response could not be read. Check YouTube Studio before retrying.".into()
        })
}

pub fn publish(
    path: &Path,
    client_file: &Path,
    options: &Options,
    browser: impl FnOnce(&Url) -> Result<()>,
    allow_network: impl Fn() -> Result<()>,
) -> Result<PublishedVideo> {
    let metadata = video_metadata(options)?;
    if !path
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| extension.eq_ignore_ascii_case("mp4"))
    {
        return Err("Choose a finished MP4 export to upload to YouTube.".into());
    }
    let mut file_options = fs::OpenOptions::new();
    file_options.read(true);
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        const SHARE_READ: u32 = 1;
        file_options.share_mode(SHARE_READ);
    }
    let mut file = file_options
        .open(path)
        .map_err(|_| "The exported MP4 could not be opened for uploading.")?;
    let length = file
        .metadata()
        .map_err(|_| "The exported MP4 could not be read.")?
        .len();
    let mut header = [0u8; 8];
    use std::io::{Read, Seek};
    if file.read_exact(&mut header).is_err() || &header[4..] != b"ftyp" {
        return Err("Choose a finished MP4 export to upload to YouTube.".into());
    }
    file.rewind()
        .map_err(|_| "The exported MP4 could not be read.")?;
    let desktop = desktop_client(client_file)?;
    let client = Client::builder()
        .connect_timeout(Duration::from_secs(20))
        .timeout(Duration::from_secs(3 * 3600))
        .redirect(redirect::Policy::none())
        .build()
        .map_err(|_| "Could not start the YouTube network client.")?;
    allow_network()?;
    let (code, verifier, callback) = authorization_code(browser, &desktop)?;
    allow_network()?;
    let token_response = client
        .post("https://oauth2.googleapis.com/token")
        .timeout(Duration::from_secs(30))
        .form(&[
            ("code", &*code),
            ("code_verifier", &verifier),
            ("client_id", &desktop.client_id),
            ("client_secret", &desktop.client_secret),
            ("redirect_uri", &callback),
            ("grant_type", "authorization_code"),
        ])
        .send()
        .map_err(|_| "Could not complete Google sign-in.")?;
    let credentials: Value = checked(token_response, "Google sign-in")?
        .json()
        .map_err(|_| "Google returned an unreadable sign-in response.")?;
    let token = credentials["access_token"]
        .as_str()
        .filter(|token| !token.is_empty())
        .ok_or("Google returned no upload token.")?;
    allow_network()?;
    let video = upload_video(
        &client, UPLOAD_API, upload_url, token, file, length, &metadata,
    )?;
    let id = video["id"]
        .as_str()
        .filter(|id| {
            id.len() == 11
                && id
                    .bytes()
                    .all(|byte| byte.is_ascii_alphanumeric() || b"-_".contains(&byte))
        })
        .ok_or("The video response did not contain an ID. Check YouTube Studio before retrying.")?;
    let visibility = video["status"]["privacyStatus"]
        .as_str()
        .unwrap_or("unknown")
        .to_owned();
    let publish_at = video["status"]["publishAt"].as_str().map(str::to_owned);
    Ok(PublishedVideo {
        id: id.into(),
        url: format!("https://www.youtube.com/watch?v={id}"),
        visibility,
        publish_at,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_state_and_session_origin() {
        assert!(callback_result("/oauth2/callback?code=a&state=wrong", "secret").is_none());
        assert!(
            callback_result("/oauth2/callback?code=a&state=secret&state=wrong", "secret").is_none()
        );
        assert_eq!(
            callback_result("/oauth2/callback?code=auth-code&state=secret", "secret"),
            Some(Ok("auth-code".into()))
        );
        assert!(
            upload_url("https://www.googleapis.com/upload/youtube/v3/videos?upload_id=abc").is_ok()
        );
        assert!(upload_url(
            "https://www.googleapis.com@wrong.example/upload/youtube/v3/videos?upload_id=abc"
        )
        .is_err());
        assert!(upload_url("https://www.googleapis.com/drive/v3/files?upload_id=abc").is_err());
    }

    #[test]
    fn scheduled_video_must_be_private_and_future_dated() {
        let mut options = Options {
            title: "Cutlane test".into(),
            description: "Export".into(),
            visibility: "public".into(),
            publish_at: Some("2099-01-01T00:00:00Z".into()),
            made_for_kids: false,
        };
        assert!(video_metadata(&options).is_err());
        options.visibility = "private".into();
        assert_eq!(
            video_metadata(&options).unwrap()["status"]["publishAt"],
            "2099-01-01T00:00:00Z"
        );
        options.publish_at = Some("2000-01-01T00:00:00Z".into());
        assert!(video_metadata(&options).is_err());
    }

    #[test]
    fn streams_a_file_with_metadata_and_receives_video_id() {
        let listener = Server::http("127.0.0.1:0").unwrap();
        let origin = format!("http://{}", listener.server_addr());
        let upload = format!("{origin}/upload");
        let worker = std::thread::spawn(move || {
            let mut start = listener
                .recv_timeout(Duration::from_secs(5))
                .unwrap()
                .unwrap();
            assert_eq!(start.method(), &Method::Post);
            assert!(start.url().contains("uploadType=resumable"));
            let metadata: Value = serde_json::from_reader(start.as_reader()).unwrap();
            assert_eq!(metadata["snippet"]["title"], "Cutlane test");
            assert_eq!(metadata["status"]["privacyStatus"], "private");
            start
                .respond(
                    tiny_http::Response::empty(200)
                        .with_header(Header::from_bytes("Location", upload).unwrap()),
                )
                .unwrap();
            let mut transfer = listener
                .recv_timeout(Duration::from_secs(5))
                .unwrap()
                .unwrap();
            assert_eq!(transfer.method(), &Method::Put);
            assert_eq!(transfer.url(), "/upload");
            assert!(transfer
                .headers()
                .iter()
                .any(|header| header.field.equiv("Authorization")
                    && header.value.as_str() == "Bearer mock-token"));
            let mut bytes = Vec::new();
            transfer.as_reader().read_to_end(&mut bytes).unwrap();
            assert_eq!(bytes, b"exported mp4");
            transfer
                .respond(
                    tiny_http::Response::from_string(
                        r#"{"id":"test1234567","status":{"privacyStatus":"private"}}"#,
                    )
                    .with_status_code(201),
                )
                .unwrap();
        });
        use std::io::{Seek, Write};
        let mut file = tempfile::tempfile().unwrap();
        file.write_all(b"exported mp4").unwrap();
        file.rewind().unwrap();
        let client = Client::builder()
            .no_proxy()
            .timeout(Duration::from_secs(5))
            .build()
            .unwrap();
        let options = Options {
            title: "Cutlane test".into(),
            description: "".into(),
            visibility: "private".into(),
            publish_at: None,
            made_for_kids: false,
        };
        let response = upload_video(
            &client,
            &format!("{origin}/videos"),
            |url| Url::parse(url).map_err(|error| error.to_string()),
            "mock-token",
            file,
            12,
            &video_metadata(&options).unwrap(),
        )
        .unwrap();
        worker.join().unwrap();
        assert_eq!(response["id"], "test1234567");
    }
}
