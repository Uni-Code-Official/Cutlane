fn main() {
    tauri_build::build();
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows") {
        return;
    }
    println!("cargo:rerun-if-changed=../native/viewport.h");
    println!("cargo:rerun-if-changed=../native/viewport.cpp");
    cc::Build::new()
        .cpp(true)
        .std("c++20")
        .file("../native/viewport.cpp")
        .compile("editor_viewport");
    for library in ["d3d11", "dxgi", "d3dcompiler", "user32"] {
        println!("cargo:rustc-link-lib={library}");
    }
}
