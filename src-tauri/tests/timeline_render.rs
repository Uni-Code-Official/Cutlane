#[allow(dead_code)]
#[path = "../src/media.rs"]
mod media;

use media::{export_project, Ffmpeg, Project};
use serde_json::{json, Value};
use std::{path::Path, sync::atomic::AtomicBool};

fn clip(id: &str, track: &str, asset: &str, start: f64, length: f64) -> Value {
    json!({
        "id":id,"trackId":track,"assetId":asset,"label":id,"start":start,"source":0,
        "length":length,"rate":1,"x":0,"y":0,"scale":100,"rotation":0,"opacity":100,
        "volume":85,"fit":"cover","look":"none","effects":[],"fadeIn":0,"fadeOut":0,
        "keys":[],"color":"#FFFFFF","fontSize":7
    })
}

fn track(id: &str, kind: &str) -> Value {
    json!({"id":id,"kind":kind,"name":id,"muted":false,"hidden":false,"locked":false})
}

#[test]
fn large_projects_have_no_fixed_media_track_or_clip_limit() {
    let tracks = (0..100)
        .map(|i| track(&i.to_string(), "video"))
        .collect::<Vec<_>>();
    let clips = (0..600)
        .map(|i| clip(&i.to_string(), &(i % 100).to_string(), "1", i as f64, 1.))
        .collect::<Vec<_>>();
    let assets = (0..1100).map(|i| json!({
        "id":i.to_string(),"name":format!("{i}.png"),"path":format!("{i}.png"),"kind":"image",
        "width":320,"height":240,"duration":4,"audio":false
    })).collect::<Vec<_>>();
    let project: Project = serde_json::from_value(json!({
        "version":1,"name":"Large timeline","width":1920,"height":1080,"fps":30,
        "tracks":tracks,"assets":assets,"clips":clips
    }))
    .unwrap();
    project.validate().unwrap();
    let reopened: Project = serde_json::from_slice(&serde_json::to_vec(&project).unwrap()).unwrap();
    assert_eq!(
        (
            reopened.assets.len(),
            reopened.tracks.len(),
            reopened.clips.len()
        ),
        (1100, 100, 600)
    );
}

#[test]
fn top_track_and_wipe_render_in_export() {
    let work = tempfile::tempdir().unwrap();
    let tools = Ffmpeg::locate(None);
    let make_media = |name: &str, args: &[&str]| {
        let file = work.path().join(name);
        let status = media::quiet_cmd(&tools.ffmpeg)
            .args(["-v", "error", "-y"])
            .args(args)
            .arg(&file)
            .status()
            .unwrap();
        assert!(status.success());
        tools.probe(&file, name.to_owned(), work.path()).unwrap()
    };
    let assets = [
        make_media(
            "red.png",
            &[
                "-f",
                "lavfi",
                "-i",
                "color=red:s=320x240",
                "-frames:v",
                "1",
                "-threads",
                "1",
            ],
        ),
        make_media(
            "blue.png",
            &[
                "-f",
                "lavfi",
                "-i",
                "color=blue:s=320x240",
                "-frames:v",
                "1",
                "-threads",
                "1",
            ],
        ),
        make_media(
            "sample.mp4",
            &[
                "-f",
                "lavfi",
                "-i",
                "testsrc2=s=320x240:r=30:d=3",
                "-c:v",
                "mpeg4",
                "-threads",
                "1",
            ],
        ),
        make_media(
            "audio.wav",
            &["-f", "lavfi", "-i", "sine=d=2", "-c:a", "pcm_s16le"],
        ),
    ];
    let mut incoming = clip("incoming", "front", "blue.png", 1.5, 2.);
    incoming["transition"] = json!({"from":"outgoing","kind":"wipe","duration":0.5});
    incoming["keys"] =
        json!([{"at":0.5,"rotation":0},{"at":1.5,"rotation":5},{"at":1.7,"opacity":90}]);
    let clips = [
        clip("outgoing", "front", "red.png", 0., 2.),
        incoming,
        clip("background", "back", "sample.mp4", 0., 3.),
        clip("sound", "audio", "audio.wav", 0., 2.),
    ];
    let project: Project = serde_json::from_value(json!({
        "version":1,"name":"Layers","width":320,"height":240,"fps":30,
        "assets":assets,"tracks":[track("front","video"),track("back","video"),track("audio","audio")],
        "clips":clips
    })).unwrap();
    let output = work.path().join("timeline.mp4");
    export_project(
        &tools,
        &project,
        &output,
        "fast",
        &AtomicBool::new(false),
        |_| {},
    )
    .unwrap();
    let rendered = tools.probe(&output, "out".to_owned(), work.path()).unwrap();
    assert_eq!(
        (rendered.width, rendered.height, rendered.audio),
        (320, 240, true)
    );
    let frame = |time: &str, path: &Path| {
        let pixels = media::quiet_cmd(&tools.ffmpeg)
            .args(["-v", "error", "-ss", time, "-i"])
            .arg(path)
            .args([
                "-frames:v",
                "1",
                "-threads",
                "1",
                "-pix_fmt",
                "rgb24",
                "-f",
                "rawvideo",
                "pipe:1",
            ])
            .output()
            .unwrap();
        assert!(pixels.status.success());
        pixels.stdout
    };
    let first = frame("0.4", &output);
    let pixel = 3 * (120 * 320 + 40);
    assert!(first[pixel] > 215 && first[pixel + 2] < 28);
    let wipe = frame("1.75", &output);
    let left = 3 * (120 * 320 + 70);
    let right = 3 * (120 * 320 + 245);
    assert!(wipe[left + 2] > 195 && wipe[right] > 195);
}
