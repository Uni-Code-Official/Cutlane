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
        None,
        &AtomicBool::new(false),
        |_| {},
    )
    .unwrap();
    let rendered = tools.probe(&output, "out".to_owned(), work.path()).unwrap();
    assert_eq!(
        (rendered.width, rendered.height, rendered.audio),
        (320, 240, true)
    );
    let first = frame(&tools, "0.4", &output);
    let pixel = 3 * (120 * 320 + 40);
    assert!(first[pixel] > 215 && first[pixel + 2] < 28);
    let wipe = frame(&tools, "1.75", &output);
    let left = 3 * (120 * 320 + 70);
    let right = 3 * (120 * 320 + 245);
    assert!(wipe[left + 2] > 195 && wipe[right] > 195);
}

fn frame(tools: &Ffmpeg, time: &str, path: &Path) -> Vec<u8> {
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
}

#[test]
fn masks_animate_and_export_within_marked_range() {
    let work = tempfile::tempdir().unwrap();
    let tools = Ffmpeg::locate(None);
    let make = |name: &str, filter: &str, video: bool| {
        let path = work.path().join(name);
        let mut cmd = media::quiet_cmd(&tools.ffmpeg);
        cmd.args([
            "-v", "error", "-y", "-f", "lavfi", "-i", filter, "-threads", "1",
        ]);
        cmd.args(if video {
            ["-c:v", "mpeg4"]
        } else {
            ["-frames:v", "1"]
        });
        assert!(cmd.arg(&path).status().unwrap().success());
        tools.probe(&path, name.into(), work.path()).unwrap()
    };
    let assets = [
        make("front.mp4", "color=blue:s=320x240:d=3:r=24", true),
        make("back.png", "color=red:s=320x240", false),
    ];
    fn mask(id: &str, shape: &str, op: &str, width: f64) -> Value {
        json!({"id":id,"shape":shape,"operation":op,"enabled":true,"inverted":false,
              "x":50,"y":50,"width":width,"height":50,"rotation":0,"feather":8,
              "expansion":0,"rounding":0,"opacity":100,"keys":[]})
    }
    let mut circle = mask("circle", "circle", "intersect", 75.);
    circle["interpolation"] = json!("smooth");
    circle["keys"] = json!([
      {"at":0,"x":50,"y":50,"width":75,"height":50,"rotation":0,"feather":8,"expansion":0,"rounding":0,"opacity":100},
      {"at":2,"x":75,"y":50,"width":75,"height":50,"rotation":0,"feather":8,"expansion":0,"rounding":0,"opacity":100}
    ]);
    let mut square = mask("square", "square", "subtract", 18.);
    square["rotation"] = json!(15);
    let mut front = clip("masked", "front", "front.mp4", 0., 3.);
    front["masks"] = json!([circle, square]);
    let project: Project = serde_json::from_value(json!({
        "version":1,"name":"Masks","width":320,"height":240,"fps":24,"assets":assets,
        "tracks":[track("front","video"),track("back","video")],
        "clips":[front,clip("background","back","back.png",0.,3.)],
        "rangeIn":1,"rangeOut":2,"markers":[{"id":"m","name":"Edit","at":1,"color":"#D8BC80"}]
    }))
    .unwrap();
    let roundtrip: Project =
        serde_json::from_slice(&serde_json::to_vec(&project).unwrap()).unwrap();
    assert_eq!(roundtrip.range_in, Some(1.));
    assert_eq!(roundtrip.markers[0].name, "Edit");
    assert_eq!(roundtrip.clips[0].masks.len(), 2);
    let output = work.path().join("range.mp4");
    export_project(
        &tools,
        &roundtrip,
        &output,
        "fast",
        Some(media::ExportRange { start: 1., end: 2. }),
        &AtomicBool::new(false),
        |_| {},
    )
    .unwrap();
    let rendered = tools.probe(&output, "result".into(), work.path()).unwrap();
    assert!((rendered.duration - 1.).abs() < 0.06);
    let pixels = frame(&tools, "0.125", &output);
    let hole = (120 * 320 + 160) * 3;
    let off = (120 * 320 + 25) * 3;
    let inside = (120 * 320 + 225) * 3;
    assert!(pixels[hole] > 205 && pixels[hole + 2] < 40);
    assert!(pixels[off] > 205 && pixels[off + 2] < 40);
    assert!(pixels[inside + 2] > 205 && pixels[inside] < 40);
}
