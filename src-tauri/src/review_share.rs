use serde::{Deserialize, Serialize};
use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::net::{Ipv4Addr, SocketAddrV4};
use std::path::PathBuf;
use std::sync::{atomic::{AtomicBool, Ordering}, Arc, Mutex};
use std::time::Duration;
use tiny_http::{Header, Method, Request, Response, Server, StatusCode};

type Result<T> = std::result::Result<T, String>;
type Reply = Response<Box<dyn Read + Send>>;

#[derive(Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
enum Role { Editor, Reviewer, Viewer }

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewNote {
    pub id: String,
    pub at: f64,
    pub text: String,
    pub author: String,
    pub resolved: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewLinks { pub editor: String, pub reviewer: String, pub viewer: String }

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct NewNote { at: f64, text: String, author: String }

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Resolution { id: String, resolved: bool }

struct Session {
    title: String,
    movie: PathBuf,
    _files: tempfile::TempDir,
    seconds: f64,
    keys: [String; 3],
    closed: Arc<AtomicBool>,
    expires: std::time::Instant,
    notes: Mutex<Vec<ReviewNote>>,
}

#[derive(Default)]
pub struct ReviewShare(Mutex<Option<Arc<Session>>>);

fn header(name: &'static str, value: &str) -> Header {
    Header::from_bytes(name.as_bytes(), value.as_bytes()).expect("valid static HTTP header")
}

fn secure(mut response: Reply) -> Reply {
    for (name, value) in [
        ("Cache-Control", "no-store"), ("Referrer-Policy", "no-referrer"),
        ("X-Content-Type-Options", "nosniff"), ("X-Frame-Options", "DENY"),
        ("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; media-src 'self'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'"),
    ] { response.add_header(header(name, value)); }
    response
}

fn reply(status: u16, mime: &str, data: impl Into<Vec<u8>>) -> Reply {
    let response = Response::from_data(data).with_status_code(StatusCode(status)).with_header(header("Content-Type", mime));
    secure(response.boxed())
}

fn message(status: u16, text: &str) -> Reply { reply(status, "text/plain; charset=utf-8", text.as_bytes().to_vec()) }

fn json(value: serde_json::Value) -> Reply { reply(200, "application/json; charset=utf-8", value.to_string().into_bytes()) }

fn request_body<T: serde::de::DeserializeOwned>(request: &mut Request) -> Option<T> {
    if !request.headers().iter().any(|entry| entry.field.equiv("Content-Type") && entry.value.as_str() == "application/json") {
        return None;
    }
    let size = request.body_length().filter(|bytes| (1..=4096).contains(bytes))?;
    let mut bytes = vec![0; size];
    request.as_reader().read_exact(&mut bytes).ok()?;
    serde_json::from_slice(&bytes).ok()
}

fn byte_range(value: &str, length: u64) -> Option<(u64, u64)> {
    if length == 0 { return None; }
    let (first, last) = value.strip_prefix("bytes=")?.split_once('-')?;
    if first.is_empty() {
        let suffix: u64 = last.parse().ok()?;
        return (suffix > 0).then_some((length.saturating_sub(suffix), length - 1));
    }
    let start: u64 = first.parse().ok()?;
    let end = if last.is_empty() { length - 1 } else { last.parse::<u64>().ok()?.min(length - 1) };
    (start <= end).then_some((start, end))
}

struct RevocableRead { file: std::io::Take<File>, closed: Arc<AtomicBool> }
impl Read for RevocableRead {
    fn read(&mut self, buffer: &mut [u8]) -> std::io::Result<usize> {
        if self.closed.load(Ordering::Relaxed) { Ok(0) } else { self.file.read(buffer) }
    }
}

fn video(session: &Session, request: &Request) -> Reply {
    let Ok(mut file) = File::open(&session.movie) else { return message(404, "The review copy is unavailable."); };
    let Ok(metadata) = file.metadata() else { return message(404, "The review copy is unavailable."); };
    let length = metadata.len();
    if !metadata.is_file() || length == 0 { return message(404, "The review copy is unavailable."); }
    let range = request.headers().iter().find(|entry| entry.field.equiv("Range"));
    let (start, end) = if let Some(range) = range {
        let Some(pair) = byte_range(range.value.as_str(), length) else {
            return message(416, "Invalid byte range.").with_header(header("Content-Range", &format!("bytes */{length}")));
        };
        pair
    } else { (0, length - 1) };
    let amount = end - start + 1;
    let Ok(size) = usize::try_from(amount) else { return message(416, "The requested range is too large."); };
    if file.seek(SeekFrom::Start(start)).is_err() { return message(500, "The review copy could not be read."); }
    let reader = RevocableRead { file: file.take(amount), closed: session.closed.clone() };
    let mut headers = vec![header("Content-Type", "video/mp4"), header("Accept-Ranges", "bytes")];
    if range.is_some() { headers.push(header("Content-Range", &format!("bytes {start}-{end}/{length}"))); }
    secure(Response::new(StatusCode(if range.is_some() { 206 } else { 200 }), headers, reader, Some(size), None).boxed())
}

fn route(session: &Session, request: &mut Request) -> Reply {
    if session.closed.load(Ordering::Relaxed) || std::time::Instant::now() >= session.expires {
        return message(410, "This review link has expired.");
    }
    let Some((token, path)) = request.url().trim_start_matches('/').split_once('/') else { return message(404, "Unknown review link."); };
    let role = match session.keys.iter().position(|key| key == token) {
        Some(0) => Role::Editor, Some(1) => Role::Reviewer, Some(2) => Role::Viewer,
        _ => return message(404, "Unknown review link."),
    };
    match (request.method(), path) {
        (&Method::Get, "") => reply(200, "text/html; charset=utf-8", include_bytes!("review_page/index.html").to_vec()),
        (&Method::Get, "review.css") => reply(200, "text/css; charset=utf-8", include_bytes!("review_page/review.css").to_vec()),
        (&Method::Get, "review.js") => reply(200, "application/javascript; charset=utf-8", include_bytes!("review_page/review.js").to_vec()),
        (&Method::Get | &Method::Head, "preview.mp4") => video(session, request),
        (&Method::Get, "notes") => match session.notes.lock() {
            Ok(notes) => json(serde_json::json!({ "title": session.title, "role": role, "notes": *notes })),
            Err(_) => message(500, "The review comments are unavailable."),
        },
        (&Method::Post, "notes") if !matches!(role, Role::Viewer) => {
            let Some(note) = request_body::<NewNote>(request) else { return message(400, "Enter a name, time and comment."); };
            let author = note.author.trim();
            let text = note.text.trim();
            if !(0.0..=session.seconds).contains(&note.at) || !(1..=80).contains(&author.chars().count()) || !(1..=1000).contains(&text.chars().count()) {
                return message(400, "Enter a time inside the video, a name up to 80 characters and a comment up to 1,000 characters.");
            }
            let Ok(mut notes) = session.notes.lock() else { return message(500, "The review comments are unavailable."); };
            if notes.len() >= 1000 { return message(409, "This review has reached its comment limit."); }
            notes.push(ReviewNote { id: uuid::Uuid::new_v4().to_string(), at: note.at, author: author.into(), text: text.into(), resolved: false });
            json(serde_json::json!({ "ok": true }))
        }
        (&Method::Post, "resolve") if matches!(role, Role::Editor) => {
            let Some(change) = request_body::<Resolution>(request) else { return message(400, "Choose a valid comment."); };
            let Ok(mut notes) = session.notes.lock() else { return message(500, "The review comments are unavailable."); };
            let Some(note) = notes.iter_mut().find(|note| note.id == change.id) else { return message(404, "Unknown comment."); };
            note.resolved = change.resolved;
            json(serde_json::json!({ "ok": true }))
        }
        (&Method::Post, "notes" | "resolve") => message(403, "This review role cannot change comments."),
        _ => message(404, "Unknown review page."),
    }
}

impl ReviewShare {
    pub fn start(&self, address: Ipv4Addr, files: tempfile::TempDir, seconds: f64, title: String) -> Result<ReviewLinks> {
        let mut active = self.0.lock().map_err(|error| error.to_string())?;
        if active.as_ref().is_some_and(|session| !session.closed.load(Ordering::Relaxed) && std::time::Instant::now() < session.expires) {
            return Err("Stop the current review link before creating another.".into());
        }
        let server = Arc::new(Server::http(SocketAddrV4::new(address, 0)).map_err(|error| error.to_string())?);
        let host = server.server_addr().to_ip().ok_or("Could not start the review address.")?;
        let session = Arc::new(Session { movie: files.path().join("preview.mp4"), _files: files, title, seconds, closed: Arc::new(AtomicBool::new(false)),
            keys: std::array::from_fn(|_| uuid::Uuid::new_v4().simple().to_string()),
            expires: std::time::Instant::now() + Duration::from_secs(12 * 60 * 60), notes: Mutex::new(Vec::new()) });
        let link = |index| format!("http://{host}/{}/", session.keys[index]);
        let links = ReviewLinks { editor: link(0), reviewer: link(1), viewer: link(2) };
        for _ in 0..4 {
            let server = server.clone();
            let session = session.clone();
            std::thread::spawn(move || {
                while !session.closed.load(Ordering::Relaxed) && std::time::Instant::now() < session.expires {
                    match server.recv_timeout(Duration::from_millis(200)) {
                        Ok(Some(mut request)) => { let response = route(&session, &mut request); let _ = request.respond(response); }
                        Ok(None) => {}
                        Err(_) => break,
                    }
                }
                session.closed.store(true, Ordering::Relaxed);
            });
        }
        *active = Some(session);
        Ok(links)
    }

    pub fn notes(&self) -> Result<Vec<ReviewNote>> {
        self.0.lock().map_err(|error| error.to_string())?.as_ref().map_or_else(|| Ok(Vec::new()), |session|
            session.notes.lock().map(|notes| notes.clone()).map_err(|error| error.to_string()))
    }

    pub fn is_active(&self) -> bool {
        self.0.lock().ok().and_then(|active| active.as_ref().map(|session|
            !session.closed.load(Ordering::Relaxed) && std::time::Instant::now() < session.expires)).unwrap_or(false)
    }

    pub fn stop(&self) {
        if let Ok(active) = self.0.lock() {
            if let Some(session) = active.as_ref() { session.closed.store(true, Ordering::Relaxed); }
        }
    }

}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use std::net::TcpStream;

    fn call(link: &str, method: &str, resource: &str, extra: &str, body: &str) -> std::io::Result<Vec<u8>> {
        let (address, path) = link.strip_prefix("http://").unwrap().split_once('/').unwrap();
        let mut connection = TcpStream::connect(address)?;
        connection.set_read_timeout(Some(Duration::from_secs(2)))?;
        write!(connection, "{method} /{path}{resource} HTTP/1.1\r\nHost: {address}\r\nConnection: close\r\n{extra}Content-Length: {}\r\n\r\n{body}", body.len())?;
        let mut reply = Vec::new();
        connection.read_to_end(&mut reply)?;
        Ok(reply)
    }

    #[test]
    fn review_permissions_range_and_revocation() {
        let service = ReviewShare::default();
        let folder = tempfile::tempdir().unwrap();
        std::fs::write(folder.path().join("preview.mp4"), b"0123456789").unwrap();
        let links = service.start(Ipv4Addr::LOCALHOST, folder, 8.0, "Review sample".into()).unwrap();
        let response = |link, method, resource, headers, body| {
            String::from_utf8(call(link, method, resource, headers, body).unwrap()).unwrap()
        };
        let movie = response(&links.viewer, "GET", "preview.mp4", "Range: bytes=3-5\r\n", "");
        assert!(movie.starts_with("HTTP/1.1 206"));
        assert!(movie.ends_with("345"));
        let body = r#"{"at":2.25,"author":"Guest","text":"Check the opening"}"#;
        let headers = "Content-Type: application/json\r\n";
        assert!(response(&links.viewer, "POST", "notes", headers, body).starts_with("HTTP/1.1 403"));
        assert!(response(&links.reviewer, "POST", "notes", headers, body).starts_with("HTTP/1.1 200"));
        let notes = service.notes().unwrap();
        assert_eq!(notes[0].at, 2.25);
        let body = serde_json::json!({ "id": notes[0].id, "resolved": true }).to_string();
        assert!(response(&links.reviewer, "POST", "resolve", headers, &body).starts_with("HTTP/1.1 403"));
        assert!(response(&links.editor, "POST", "resolve", headers, &body).starts_with("HTTP/1.1 200"));
        assert!(service.notes().unwrap()[0].resolved);
        service.stop();
        if let Ok(reply) = call(&links.viewer, "GET", "notes", "", "") { assert!(reply.is_empty() || reply.starts_with(b"HTTP/1.1 410")); }
    }
}
