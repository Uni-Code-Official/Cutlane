use base64::{engine::general_purpose::STANDARD, Engine};
use reqwest::{
    blocking::{Body, Client, RequestBuilder, Response},
    header, redirect, Url,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    fs::{File, OpenOptions},
    io::{Read, Seek, SeekFrom},
    path::Path,
    time::{Duration, Instant},
};

type Result<T> = std::result::Result<T, String>;
const LINKEDIN_VERSION: &str = "202606";
const INSTAGRAM_API: &str = "https://graph.instagram.com/v26.0";
const TIKTOK_API: &str = "https://open.tiktokapis.com/v2";
const X_API: &str = "https://api.x.com/2";
const LINKEDIN_API: &str = "https://api.linkedin.com";
const MP4: &str = "video/mp4";
const CHUNK: u64 = 4 * 1024 * 1024;

#[derive(Clone, Copy, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum Provider {
    TikTok,
    Instagram,
    X,
    LinkedIn,
}

impl Provider {
    pub fn label(self) -> &'static str {
        match self {
            Self::TikTok => "TikTok",
            Self::Instagram => "Instagram",
            Self::X => "X",
            Self::LinkedIn => "LinkedIn",
        }
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Creator {
    pub id: String,
    pub name: String,
    pub privacy_options: Vec<String>,
    pub comment_disabled: bool,
    pub duet_disabled: bool,
    pub stitch_disabled: bool,
    pub max_seconds: Option<u64>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Post {
    pub provider: Provider,
    pub access_token: String,
    pub creator_id: String,
    pub title: String,
    pub description: String,
    pub publish_at: Option<String>,
    pub privacy: Option<String>,
    pub comments: bool,
    pub duet: bool,
    pub stitch: bool,
    pub own_brand: bool,
    pub paid_partnership: bool,
}

impl Post {
    pub fn validate(&self) -> Result<Option<time::OffsetDateTime>> {
        if self.title.trim().is_empty() || self.title.chars().count() > 100 {
            return Err("Enter a title from 1 to 100 characters.".into());
        }
        let text = self.caption();
        let count = text.chars().count();
        let max = match self.provider {
            Provider::TikTok | Provider::Instagram => 2_200,
            Provider::LinkedIn => 3_000,
            // X counts wide characters as two. Apply that rule to the text before uploading.
            Provider::X => 280,
        };
        let weighted = if self.provider == Provider::X {
            text.chars()
                .map(|c| {
                    if matches!(c as u32, 0..=4351 | 8192..=8205 | 8208..=8223 | 8242..=8247) {
                        1
                    } else {
                        2
                    }
                })
                .sum()
        } else {
            count
        };
        if weighted > max {
            return Err(format!(
                "The title and description exceed the {} post limit.",
                self.provider.label()
            ));
        }
        if self.provider == Provider::TikTok
            && self.paid_partnership
            && self.privacy.as_deref() != Some("PUBLIC_TO_EVERYONE")
        {
            return Err("A paid partnership on TikTok requires public visibility.".into());
        }
        let Some(at) = &self.publish_at else {
            return Ok(None);
        };
        let date = time::OffsetDateTime::parse(at, &time::format_description::well_known::Rfc3339)
            .map_err(|_| "Choose a valid publish date and time.")?;
        let now = time::OffsetDateTime::now_utc();
        if date <= now || date > now + time::Duration::days(7) {
            return Err("Choose a future publish time within the next seven days.".into());
        }
        Ok(Some(date))
    }

    fn caption(&self) -> String {
        let title = self.title.trim();
        let description = self.description.trim();
        if description.is_empty() {
            title.into()
        } else {
            format!("{title}\n\n{description}")
        }
    }
}

pub fn open_export(path: &Path) -> Result<(File, u64)> {
    if !path
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|ext| ext.eq_ignore_ascii_case("mp4"))
    {
        return Err("Choose a finished MP4 export.".into());
    }
    let mut options = OpenOptions::new();
    options.read(true);
    // Hold the chosen version of the file until the post is sent or canceled.
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        options.share_mode(1);
    }
    let mut file = options
        .open(path)
        .map_err(|_| "Could not open this MP4 for publishing.")?;
    let length = file
        .metadata()
        .map_err(|_| "Could not read the MP4 size.")?
        .len();
    let mut signature = [0; 8];
    if file.read_exact(&mut signature).is_err() || &signature[4..] != b"ftyp" {
        return Err("The chosen file is not a readable MP4 export.".into());
    }
    file.rewind().map_err(|_| "Could not read the MP4.")?;
    Ok((file, length))
}

struct Api<'a> {
    client: Client,
    token: &'a str,
    provider: Provider,
    #[cfg(test)]
    mock_origin: Option<Url>,
}

impl<'a> Api<'a> {
    fn new(provider: Provider, token: &'a str) -> Result<Self> {
        if token.is_empty()
            || token.len() > 8_192
            || !token.bytes().all(|byte| byte.is_ascii_graphic())
        {
            return Err("Enter a valid user access token for the selected platform.".into());
        }
        let client = Client::builder()
            .redirect(redirect::Policy::none())
            .connect_timeout(Duration::from_secs(15))
            .timeout(Duration::from_secs(600))
            .build()
            .map_err(|_| "Could not start the publishing network client.")?;
        Ok(Self {
            client,
            token,
            provider,
            #[cfg(test)]
            mock_origin: None,
        })
    }

    fn request(&self, method: reqwest::Method, url: impl reqwest::IntoUrl) -> RequestBuilder {
        let request = self.client.request(method, url).bearer_auth(self.token);
        if self.provider == Provider::LinkedIn {
            request
                .header("LinkedIn-Version", LINKEDIN_VERSION)
                .header("X-Restli-Protocol-Version", "2.0.0")
        } else {
            request
        }
    }

    fn post(&self, url: impl reqwest::IntoUrl) -> RequestBuilder {
        self.request(reqwest::Method::POST, url)
    }

    fn get(&self, url: impl reqwest::IntoUrl) -> RequestBuilder {
        self.request(reqwest::Method::GET, url)
    }

    fn send(&self, request: RequestBuilder, step: &str) -> Result<Response> {
        #[cfg(not(test))]
        let sent = request.send();
        #[cfg(test)]
        let sent = if let Some(origin) = &self.mock_origin {
            let mut request = request.build().expect("fixture request");
            let address = request.url_mut();
            address.set_scheme("http").unwrap();
            address.set_host(origin.host_str()).unwrap();
            address.set_port(origin.port()).unwrap();
            self.client.execute(request)
        } else {
            request.send()
        };
        let response =
            sent.map_err(|_| format!("{} connection ended during {step}.", self.provider.label()))?;
        if !response.status().is_success() {
            return Err(format!("{} returned HTTP {} during {step}. Check the account, permission and media requirements.",
                self.provider.label(), response.status().as_u16()));
        }
        Ok(response)
    }

    fn value(&self, request: RequestBuilder, step: &str) -> Result<Value> {
        let data: Value = self.send(request, step)?.json().map_err(|_| {
            format!(
                "{} returned an unreadable response during {step}.",
                self.provider.label()
            )
        })?;
        if self.provider == Provider::TikTok && data["error"]["code"].as_str() != Some("ok") {
            return Err(format!("TikTok rejected {step}. Check publishing access, account settings and file limits."));
        }
        Ok(data)
    }
}

fn valid_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 160
        && id
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || b"-_.:".contains(&byte))
}

fn required_id(value: &Value, step: &str) -> Result<String> {
    if let Some(id) = value.as_str().filter(|id| valid_id(id)) {
        return Ok(id.into());
    }
    if let Some(id) = value.as_u64() {
        return Ok(id.to_string());
    }
    Err(format!(
        "The platform returned no valid identifier during {step}."
    ))
}

fn url(base: &str, segments: &[&str]) -> Result<Url> {
    let mut url = Url::parse(base).map_err(|_| "Invalid publishing endpoint.")?;
    url.path_segments_mut()
        .map_err(|_| "Invalid publishing endpoint.")?
        .pop_if_empty()
        .extend(segments);
    Ok(url)
}

fn signed_url(value: &Value, hosts: &[&str], paths: &[&str]) -> Result<Url> {
    let url = value
        .as_str()
        .and_then(|value| Url::parse(value).ok())
        .ok_or("The platform did not return an upload address.")?;
    if url.scheme() != "https"
        || !url.host_str().is_some_and(|host| hosts.contains(&host))
        || url.port().is_some()
        || !url.username().is_empty()
        || url.password().is_some()
        || url.fragment().is_some()
        || !paths.iter().any(|prefix| url.path().starts_with(prefix))
    {
        return Err("The platform returned an unexpected upload address.".into());
    }
    Ok(url)
}

pub fn creator(provider: Provider, token: &str) -> Result<Creator> {
    lookup_account(&Api::new(provider, token)?)
}

fn lookup_account(api: &Api<'_>) -> Result<Creator> {
    let (record, id_key, name_key) = match api.provider {
        Provider::TikTok => {
            let data = api.value(
                api.post(format!("{TIKTOK_API}/post/publish/creator_info/query/"))
                    .json(&json!({})),
                "account lookup",
            )?["data"]
                .clone();
            (data, "creator_username", "creator_nickname")
        }
        Provider::Instagram => {
            let endpoint = format!("{INSTAGRAM_API}/me?fields=user_id,username");
            (
                api.value(api.get(endpoint), "account lookup")?,
                "user_id",
                "username",
            )
        }
        Provider::X => (
            api.value(api.get(format!("{X_API}/users/me")), "account lookup")?["data"].clone(),
            "id",
            "username",
        ),
        Provider::LinkedIn => (
            api.value(
                api.get(format!("{LINKEDIN_API}/v2/userinfo")),
                "account lookup",
            )?,
            "sub",
            "name",
        ),
    };
    let id = required_id(&record[id_key], "account lookup")?;
    let privacy_options = record["privacy_level_options"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(Value::as_str)
        .filter(|value| {
            matches!(
                *value,
                "PUBLIC_TO_EVERYONE"
                    | "MUTUAL_FOLLOW_FRIENDS"
                    | "FOLLOWER_OF_CREATOR"
                    | "SELF_ONLY"
            )
        })
        .map(str::to_owned)
        .collect();
    Ok(Creator {
        name: record[name_key]
            .as_str()
            .filter(|value| !value.is_empty())
            .unwrap_or(&id)
            .chars()
            .take(120)
            .collect(),
        id,
        privacy_options,
        comment_disabled: record["comment_disabled"].as_bool().unwrap_or(false),
        duet_disabled: record["duet_disabled"].as_bool().unwrap_or(false),
        stitch_disabled: record["stitch_disabled"].as_bool().unwrap_or(false),
        max_seconds: record["max_video_post_duration_sec"].as_u64(),
    })
}

fn wait_for(step: &str, mut status: impl FnMut() -> Result<Option<Duration>>) -> Result<()> {
    let deadline = Instant::now() + Duration::from_secs(240);
    loop {
        let Some(delay) = status()? else {
            return Ok(());
        };
        if Instant::now() >= deadline {
            return Err(format!(
                "Timed out waiting for {step}. Check the platform before retrying."
            ));
        }
        std::thread::sleep(delay.clamp(Duration::from_secs(2), Duration::from_secs(20)));
    }
}

pub fn send_post(post: &Post, file: File, bytes: u64, seconds: f64) -> Result<String> {
    let api = Api::new(post.provider, post.access_token.trim())?;
    let account = lookup_account(&api)?;
    if account.id != post.creator_id {
        return Err(
            "The connected account changed. Review the account and schedule the post again.".into(),
        );
    }
    if account
        .max_seconds
        .is_some_and(|maximum| seconds > maximum as f64)
    {
        return Err("This video exceeds the connected account’s duration limit.".into());
    }
    match post.provider {
        Provider::TikTok => tiktok(&api, &account, post, file, bytes),
        Provider::Instagram => instagram(&api, &account, post, file, bytes),
        Provider::X => x_post(&api, post, file, bytes),
        Provider::LinkedIn => linkedin(&api, &account, post, file, bytes),
    }
}

fn tiktok(
    api: &Api<'_>,
    account: &Creator,
    post: &Post,
    mut file: File,
    bytes: u64,
) -> Result<String> {
    let privacy = post
        .privacy
        .as_ref()
        .filter(|privacy| account.privacy_options.contains(privacy))
        .ok_or("Choose one of the privacy options allowed by this TikTok account.")?;
    let chunk = bytes.min(16 * 1024 * 1024);
    let count = bytes / chunk;
    let data = api.value(api.post(format!("{TIKTOK_API}/post/publish/video/init/")).json(&json!({
        "post_info": {
            "title": post.caption(), "privacy_level": privacy,
            "disable_comment": !post.comments || account.comment_disabled,
            "disable_duet": !post.duet || account.duet_disabled,
            "disable_stitch": !post.stitch || account.stitch_disabled,
            "brand_content_toggle": post.paid_partnership, "brand_organic_toggle": post.own_brand,
        },
        "source_info": { "source": "FILE_UPLOAD", "video_size": bytes, "chunk_size": chunk, "total_chunk_count": count },
    })), "upload initialization")?["data"].clone();
    let upload = signed_url(
        &data["upload_url"],
        &[
            "open-upload.tiktokapis.com",
            "open-upload.tiktok.com",
            "open-upload-sg1.tiktokapis.com",
            "open-upload-va.tiktokapis.com",
        ],
        &["/"],
    )?;
    let id = required_id(&data["publish_id"], "upload initialization")?;
    for index in 0..count {
        let first = index * chunk;
        let end = if index + 1 == count {
            bytes
        } else {
            first + chunk
        };
        let mut part = vec![0; (end - first) as usize];
        file.read_exact(&mut part)
            .map_err(|_| "Could not read a TikTok upload segment.")?;
        api.send(
            api.client
                .put(upload.clone())
                .header(header::CONTENT_TYPE, MP4)
                .header(
                    header::CONTENT_RANGE,
                    format!("bytes {first}-{}/{bytes}", end - 1),
                )
                .body(part),
            "video transfer",
        )?;
    }
    wait_for("TikTok processing", || {
        let response = api.value(
            api.post(format!("{TIKTOK_API}/post/publish/status/fetch/"))
                .json(&json!({ "publish_id": &id })),
            "publishing status",
        )?;
        match response["data"]["status"].as_str() {
            Some("PUBLISH_COMPLETE") => Ok(None),
            Some("FAILED") => {
                Err("TikTok could not publish the video. Check the connected account.".into())
            }
            _ => Ok(Some(Duration::from_secs(5))),
        }
    })?;
    Ok(id)
}

fn instagram(
    api: &Api<'_>,
    account: &Creator,
    post: &Post,
    file: File,
    bytes: u64,
) -> Result<String> {
    let data = api.value(
        api.post(url(INSTAGRAM_API, &[&account.id, "media"])?)
            .form(&[
                ("media_type", "REELS"),
                ("upload_type", "resumable"),
                ("caption", &post.caption()),
            ]),
        "reel initialization",
    )?;
    let id = required_id(&data["id"], "reel initialization")?;
    let upload = if data["uri"].is_string() {
        signed_url(
            &data["uri"],
            &["rupload.facebook.com"],
            &["/ig-api-upload/"],
        )?
    } else {
        url("https://rupload.facebook.com/ig-api-upload/v26.0", &[&id])?
    };
    api.send(
        api.client
            .post(upload)
            .header(header::AUTHORIZATION, format!("OAuth {}", api.token))
            .header("offset", "0")
            .header("file_size", bytes)
            .header(header::CONTENT_TYPE, "application/octet-stream")
            .body(Body::sized(file, bytes)),
        "reel transfer",
    )?;
    wait_for("Instagram processing", || {
        let mut status = url(INSTAGRAM_API, &[&id])?;
        status
            .query_pairs_mut()
            .append_pair("fields", "status_code");
        let response = api.value(api.get(status), "reel status")?;
        match response["status_code"].as_str() {
            Some("FINISHED") => Ok(None),
            Some("ERROR" | "EXPIRED" | "PUBLISHED") => Err("Instagram returned an unsuccessful or already-published container. Check the account before retrying.".into()),
            _ => Ok(Some(Duration::from_secs(5))),
        }
    })?;
    let result = api.value(
        api.post(url(INSTAGRAM_API, &[&account.id, "media_publish"])?)
            .form(&[("creation_id", &id)]),
        "reel publication",
    )?;
    required_id(&result["id"], "reel publication")
}

fn x_post(api: &Api<'_>, post: &Post, mut file: File, bytes: u64) -> Result<String> {
    let data = api.value(
        api.post(format!("{X_API}/media/upload/initialize"))
            .json(&json!({
                "media_category": "tweet_video", "media_type": MP4, "total_bytes": bytes,
            })),
        "video initialization",
    )?;
    let id = required_id(&data["data"]["id"], "video initialization")?;
    let append = url(X_API, &["media", "upload", &id, "append"])?;
    let mut buf = vec![0; CHUNK as usize];
    for index in 0..bytes.div_ceil(CHUNK) {
        let size = (bytes - index * CHUNK).min(CHUNK) as usize;
        file.read_exact(&mut buf[..size])
            .map_err(|_| "Could not read an X upload segment.")?;
        api.send(
            api.post(append.clone()).json(&json!({
                "segment_index": index, "media": STANDARD.encode(&buf[..size]),
            })),
            "video transfer",
        )?;
    }
    let final_value = api.value(
        api.post(url(X_API, &["media", "upload", &id, "finalize"])?),
        "video finalization",
    )?;
    let mut info = final_value["data"]["processing_info"].clone();
    if !info.is_null() {
        wait_for("X media processing", || {
            match info["state"].as_str() {
                Some("succeeded") => return Ok(None),
                Some("failed") => return Err("X could not process the video.".into()),
                _ => {}
            }
            let seconds = info["check_after_secs"].as_u64().unwrap_or(3).clamp(2, 20);
            info = api.value(
                {
                    let mut status = url(X_API, &["media", "upload"])?;
                    status.query_pairs_mut().append_pair("media_id", &id);
                    api.get(status)
                },
                "media processing status",
            )?["data"]["processing_info"]
                .clone();
            if info.is_null() {
                return Ok(None);
            }
            Ok(Some(Duration::from_secs(seconds)))
        })?;
    }
    let result = api.value(
        api.post(format!("{X_API}/tweets")).json(&json!({
            "text": post.caption(), "media": { "media_ids": [id] }
        })),
        "post creation",
    )?;
    required_id(&result["data"]["id"], "post creation")
}

fn linkedin(
    api: &Api<'_>,
    account: &Creator,
    post: &Post,
    mut file: File,
    bytes: u64,
) -> Result<String> {
    let author = format!("urn:li:person:{}", account.id);
    let mut videos = url(LINKEDIN_API, &["rest", "videos"])?;
    videos
        .query_pairs_mut()
        .append_pair("action", "initializeUpload");
    let result = api.value(api.post(videos).json(&json!({ "initializeUploadRequest": {
        "owner": &author, "fileSizeBytes": bytes, "uploadCaptions": false, "uploadThumbnail": false,
    }})), "video initialization")?;
    let session = &result["value"];
    let id = required_id(&session["video"], "video initialization")?;
    let token = session["uploadToken"]
        .as_str()
        .ok_or("LinkedIn returned no upload token.")?;
    let instructions = session["uploadInstructions"]
        .as_array()
        .filter(|parts| !parts.is_empty() && parts.len() <= 200)
        .ok_or("LinkedIn returned no upload instructions.")?;
    let mut part_ids = Vec::new();
    let mut position = 0;
    for part in instructions {
        let start = part["firstByte"]
            .as_u64()
            .ok_or("LinkedIn returned an invalid upload offset.")?;
        let end = part["lastByte"]
            .as_u64()
            .ok_or("LinkedIn returned an invalid upload range.")?;
        if start != position || end < start || end >= bytes || end - start >= 32 * 1024 * 1024 {
            return Err("LinkedIn returned a video upload range outside the source file.".into());
        }
        let upload = signed_url(
            &part["uploadUrl"],
            &["www.linkedin.com", "dms-uploads.linkedin.com"],
            &["/dms-uploads/", "/ambry/"],
        )?;
        let mut data = vec![0; (end - start + 1) as usize];
        file.seek(SeekFrom::Start(start))
            .and_then(|_| file.read_exact(&mut data))
            .map_err(|_| "Could not read a LinkedIn upload segment.")?;
        let response = api.send(
            api.client
                .put(upload)
                .header(header::CONTENT_TYPE, "application/octet-stream")
                .body(data),
            "video transfer",
        )?;
        let etag = response
            .headers()
            .get(header::ETAG)
            .and_then(|value| value.to_str().ok())
            .filter(|value| !value.is_empty() && value.len() <= 400)
            .ok_or("LinkedIn did not acknowledge the video segment.")?;
        part_ids.push(etag.to_owned());
        position = end + 1;
    }
    if position != bytes {
        return Err("LinkedIn upload instructions did not cover the entire file.".into());
    }
    let mut finalize = url(LINKEDIN_API, &["rest", "videos"])?;
    finalize
        .query_pairs_mut()
        .append_pair("action", "finalizeUpload");
    api.send(
        api.post(finalize).json(&json!({ "finalizeUploadRequest": {
            "video": &id, "uploadToken": token, "uploadedPartIds": part_ids,
        }})),
        "video finalization",
    )?;
    wait_for("LinkedIn video processing", || {
        let value = api.value(
            api.get(format!(
                "{LINKEDIN_API}/rest/videos/{}",
                id.replace(':', "%3A")
            )),
            "video status",
        )?;
        match value["status"].as_str() {
            Some("AVAILABLE") => Ok(None),
            Some("PROCESSING_FAILED") => Err("LinkedIn could not process the video.".into()),
            _ => Ok(Some(Duration::from_secs(5))),
        }
    })?;
    let response = api.send(api.post(format!("{LINKEDIN_API}/rest/posts")).json(&json!({
        "author": author, "commentary": post.caption(), "visibility": "PUBLIC", "lifecycleState": "PUBLISHED",
        "distribution": { "feedDistribution": "MAIN_FEED", "targetEntities": [], "thirdPartyDistributionChannels": [] },
        "content": { "media": { "id": id, "title": post.title.trim() } },
        "isReshareDisabledByAuthor": false,
    })), "post creation")?;
    let id = response
        .headers()
        .get("x-restli-id")
        .and_then(|value| value.to_str().ok());
    id.filter(|value| valid_id(value))
        .map(str::to_owned)
        .ok_or("LinkedIn did not return the post ID. Check your feed before retrying.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn transfer_addresses_are_platform_bound() {
        assert!(signed_url(
            &json!("https://www.linkedin.com/dms-uploads/videos/a?token=b"),
            &["www.linkedin.com"],
            &["/dms-uploads/"]
        )
        .is_ok());
        assert!(signed_url(
            &json!("https://www.linkedin.com/posts"),
            &["www.linkedin.com"],
            &["/dms-uploads/"]
        )
        .is_err());
        assert!(signed_url(
            &json!("https://open-upload.tiktokapis.com@elsewhere.invalid/upload"),
            &["open-upload.tiktokapis.com"],
            &["/"]
        )
        .is_err());
        assert!(signed_url(
            &json!("http://rupload.facebook.com/ig-api-upload/1"),
            &["rupload.facebook.com"],
            &["/ig-api-upload/"]
        )
        .is_err());
        assert!(required_id(&json!("../injected"), "upload").is_err());
    }
}

#[cfg(test)]
#[path = "social_publish_tests.rs"]
mod provider_tests;
