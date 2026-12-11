use super::*;
use std::io::Write;
use tiny_http::{Header, Response as Reply, Server};

const VIDEO: &[u8] = b"test-only exported video";
const CAPTION: &str = "Cutlane title\n\nProject description";

fn serve(
    server: &Server,
    method: &str,
    path: &str,
    data: Value,
    header: Option<(&str, &str)>,
) -> Vec<u8> {
    let mut request = server
        .recv_timeout(Duration::from_secs(8))
        .unwrap()
        .expect("fixture request");
    assert_eq!(request.method().as_str(), method);
    assert_eq!(request.url(), path);
    let mut body = Vec::new();
    request.as_reader().read_to_end(&mut body).unwrap();
    let mut response = Reply::from_string(data.to_string());
    if let Some((name, value)) = header {
        response = response.with_header(Header::from_bytes(name, value).unwrap());
    }
    request.respond(response).unwrap();
    body
}

fn fixtures(server: Server, provider: Provider) {
    let exchange = |method: &str, path: &str, data: Value| serve(&server, method, path, data, None);
    let okay = |data: Value| json!({ "data": data, "error": { "code": "ok" } });
    match provider {
        Provider::TikTok => {
            exchange(
                "POST",
                "/v2/post/publish/creator_info/query/",
                okay(json!({
                    "creator_username": "maker", "creator_nickname": "Maker", "privacy_level_options": ["SELF_ONLY"]
                })),
            );
            let body = exchange(
                "POST",
                "/v2/post/publish/video/init/",
                okay(json!({
                    "upload_url": "https://open-upload.tiktokapis.com/fixture", "publish_id": "post-1"
                })),
            );
            let payload: Value = serde_json::from_slice(&body).unwrap();
            assert_eq!(payload["post_info"]["privacy_level"], "SELF_ONLY");
            assert_eq!(payload["post_info"]["title"], CAPTION);
            assert_eq!(exchange("PUT", "/fixture", Value::Null), VIDEO);
            exchange(
                "POST",
                "/v2/post/publish/status/fetch/",
                okay(json!({ "status": "PUBLISH_COMPLETE" })),
            );
        }
        Provider::Instagram => {
            exchange(
                "GET",
                "/v26.0/me?fields=user_id,username",
                json!({ "user_id": "maker", "username": "Maker" }),
            );
            let body = exchange(
                "POST",
                "/v26.0/maker/media",
                json!({
                    "id": "fixture", "uri": "https://rupload.facebook.com/ig-api-upload/v26.0/fixture"
                }),
            );
            assert!(String::from_utf8(body)
                .unwrap()
                .contains("media_type=REELS"));
            assert_eq!(
                exchange("POST", "/ig-api-upload/v26.0/fixture", Value::Null),
                VIDEO
            );
            exchange(
                "GET",
                "/v26.0/fixture?fields=status_code",
                json!({ "status_code": "FINISHED" }),
            );
            assert_eq!(
                exchange(
                    "POST",
                    "/v26.0/maker/media_publish",
                    json!({ "id": "post-1" })
                ),
                b"creation_id=fixture"
            );
        }
        Provider::X => {
            exchange(
                "GET",
                "/2/users/me",
                json!({ "data": { "id": "maker", "username": "Maker" } }),
            );
            exchange(
                "POST",
                "/2/media/upload/initialize",
                json!({ "data": { "id": "101" } }),
            );
            let body = exchange("POST", "/2/media/upload/101/append", json!({}));
            let payload: Value = serde_json::from_slice(&body).unwrap();
            assert_eq!(
                STANDARD.decode(payload["media"].as_str().unwrap()).unwrap(),
                VIDEO
            );
            exchange(
                "POST",
                "/2/media/upload/101/finalize",
                json!({ "data": { "processing_info": { "state": "succeeded" } } }),
            );
            let body = exchange("POST", "/2/tweets", json!({ "data": { "id": "post-1" } }));
            let payload: Value = serde_json::from_slice(&body).unwrap();
            assert_eq!(payload["text"], CAPTION);
            assert_eq!(payload["media"]["media_ids"][0], "101");
        }
        Provider::LinkedIn => {
            exchange(
                "GET",
                "/v2/userinfo",
                json!({ "sub": "maker", "name": "Maker" }),
            );
            exchange(
                "POST",
                "/rest/videos?action=initializeUpload",
                json!({ "value": {
                    "video": "urn:li:video:101", "uploadToken": "", "uploadInstructions": [{
                        "uploadUrl": "https://www.linkedin.com/dms-uploads/fixture", "firstByte": 0, "lastByte": VIDEO.len() - 1
                    }]
                }}),
            );
            assert_eq!(
                serve(
                    &server,
                    "PUT",
                    "/dms-uploads/fixture",
                    Value::Null,
                    Some(("ETag", "verified-part"))
                ),
                VIDEO
            );
            let body = exchange("POST", "/rest/videos?action=finalizeUpload", json!({}));
            assert_eq!(
                serde_json::from_slice::<Value>(&body).unwrap()["finalizeUploadRequest"]
                    ["uploadedPartIds"][0],
                "verified-part"
            );
            exchange(
                "GET",
                "/rest/videos/urn%3Ali%3Avideo%3A101",
                json!({ "status": "AVAILABLE" }),
            );
            let body = serve(
                &server,
                "POST",
                "/rest/posts",
                json!({}),
                Some(("x-restli-id", "post-1")),
            );
            assert_eq!(
                serde_json::from_slice::<Value>(&body).unwrap()["content"]["media"]["title"],
                "Cutlane title"
            );
        }
    }
}

#[test]
fn uploads_and_publishes_on_the_four_provider_protocols() {
    for provider in [
        Provider::TikTok,
        Provider::Instagram,
        Provider::X,
        Provider::LinkedIn,
    ] {
        let server = Server::http("127.0.0.1:0").unwrap();
        let port = server.server_addr().to_ip().unwrap().port();
        let fixture = std::thread::spawn(move || fixtures(server, provider));
        let mut api = Api::new(provider, "user-token").unwrap();
        api.client = Client::builder()
            .no_proxy()
            .timeout(Duration::from_secs(8))
            .build()
            .unwrap();
        api.mock_origin = Some(Url::parse(&format!("http://127.0.0.1:{port}")).unwrap());
        let account = lookup_account(&api).unwrap();
        assert_eq!(account.id, "maker");
        let mut post = Post {
            provider,
            access_token: "user-token".into(),
            creator_id: account.id.clone(),
            title: "Cutlane title".into(),
            description: "Project description".into(),
            publish_at: None,
            privacy: Some("SELF_ONLY".into()),
            comments: false,
            duet: false,
            stitch: false,
            own_brand: false,
            paid_partnership: false,
        };
        assert!(post.validate().unwrap().is_none());
        post.publish_at = Some("2000-01-01T00:00:00Z".into());
        assert!(post.validate().is_err());
        let mut file = tempfile::tempfile().unwrap();
        file.write_all(VIDEO).unwrap();
        file.rewind().unwrap();
        let length = VIDEO.len() as u64;
        let published = match provider {
            Provider::TikTok => tiktok(&api, &account, &post, file, length),
            Provider::Instagram => instagram(&api, &account, &post, file, length),
            Provider::X => x_post(&api, &post, file, length),
            Provider::LinkedIn => linkedin(&api, &account, &post, file, length),
        }
        .unwrap();
        assert_eq!(published, "post-1");
        fixture.join().unwrap();
    }
}
