fn main() {
    tauri_build::build();
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows") {
        return;
    }
    println!("cargo:rerun-if-changed=../native/viewport.h");
    println!("cargo:rerun-if-changed=../native/viewport.cpp");
    println!("cargo:rerun-if-changed=../native/cutout.cpp");
    println!("cargo:rerun-if-changed=../native/onnx/onnxruntime_c_api.h");
    cc::Build::new()
        .cpp(true)
        .std("c++20")
        .flag_if_supported("/EHsc")
        .file("../native/viewport.cpp")
        .file("../native/cutout.cpp")
        .compile("editor_viewport");
    for library in ["d3d11", "dxgi", "d3dcompiler", "user32"] {
        println!("cargo:rustc-link-lib={library}");
    }
}
