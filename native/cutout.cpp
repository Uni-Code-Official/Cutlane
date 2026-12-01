#include "onnx/onnxruntime_c_api.h"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <memory>
#include <stdexcept>
#include <string>
#include <vector>

#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#define NOMINMAX
#include <windows.h>
using PathChar = wchar_t;
#else
#include <dlfcn.h>
using PathChar = char;
#endif

namespace {
constexpr int Side = 320;
constexpr size_t Pixels = Side * Side;

struct Sample {
    int first;
    int second;
    float amount;
};

std::vector<Sample> sample_grid(int from, int to) {
    std::vector<Sample> grid(to);
    for (int i = 0; i < to; ++i) {
        const float pos = std::clamp((i + 0.5f) * from / to - 0.5f, 0.0f, float(from - 1));
        const auto first = static_cast<int>(pos);
        grid[i] = {first, std::min(first + 1, from - 1), pos - first};
    }
    return grid;
}

template<class Read>
float sample(const Sample x, const Sample y, Read read) {
    return std::lerp(
        std::lerp(read(x.first, y.first), read(x.second, y.first), x.amount),
        std::lerp(read(x.first, y.second), read(x.second, y.second), x.amount),
        y.amount
    );
}

void check(const OrtApi& api, OrtStatus* status) {
    if (!status) return;
    const std::string message = api.GetErrorMessage(status);
    api.ReleaseStatus(status);
    throw std::runtime_error(message);
}

void segment(const OrtApi& api, const PathChar* model, int width, int height) {
    OrtEnv* environment{};
    check(api, api.CreateEnv(ORT_LOGGING_LEVEL_WARNING, "Cutlane", &environment));
    auto env = std::unique_ptr<OrtEnv, decltype(api.ReleaseEnv)>(environment, api.ReleaseEnv);
    OrtSessionOptions* config{};
    check(api, api.CreateSessionOptions(&config));
    auto options = std::unique_ptr<OrtSessionOptions, decltype(api.ReleaseSessionOptions)>(config, api.ReleaseSessionOptions);
    check(api, api.SetIntraOpNumThreads(config, 2));
    check(api, api.SetInterOpNumThreads(config, 1));
    check(api, api.SetSessionGraphOptimizationLevel(config, ORT_ENABLE_EXTENDED));
    OrtSession* graph{};
    check(api, api.CreateSession(environment, model, config, &graph));
    auto session = std::unique_ptr<OrtSession, decltype(api.ReleaseSession)>(graph, api.ReleaseSession);
    OrtMemoryInfo* cpu{};
    check(api, api.CreateCpuMemoryInfo(OrtArenaAllocator, OrtMemTypeDefault, &cpu));
    auto memory = std::unique_ptr<OrtMemoryInfo, decltype(api.ReleaseMemoryInfo)>(cpu, api.ReleaseMemoryInfo);
    OrtAllocator* allocator{};
    check(api, api.GetAllocatorWithDefaultOptions(&allocator));
    auto free_name = [allocator](char* name) { allocator->Free(allocator, name); };
    char* input_name{};
    check(api, api.SessionGetInputName(graph, 0, allocator, &input_name));
    auto input_string = std::unique_ptr<char, decltype(free_name)>(input_name, free_name);
    char* output_name{};
    check(api, api.SessionGetOutputName(graph, 0, allocator, &output_name));
    auto output_string = std::unique_ptr<char, decltype(free_name)>(output_name, free_name);
    const char* inputs[]{input_name};
    const char* outputs[]{output_name};

    const auto to_x = sample_grid(width, Side);
    const auto to_y = sample_grid(height, Side);
    const auto from_x = sample_grid(Side, width);
    const auto from_y = sample_grid(Side, height);
    const size_t pixels = size_t(width) * height;
    std::vector<uint8_t> rgb(pixels * 3);
    std::vector<uint8_t> rgba(pixels * 4);
    std::vector<float> input(Pixels * 3);
    constexpr int64_t shape[]{1, 3, Side, Side};
    OrtValue* data{};
    check(api, api.CreateTensorWithDataAsOrtValue(cpu, input.data(), input.size() * sizeof(float),
        shape, 4, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT, &data));
    auto tensor = std::unique_ptr<OrtValue, decltype(api.ReleaseValue)>(data, api.ReleaseValue);
    const OrtValue* values[]{data};

    size_t frame = 0;
    while (true) {
        const size_t bytes = std::fread(rgb.data(), 1, rgb.size(), stdin);
        if (!bytes && std::feof(stdin)) break;
        if (bytes != rgb.size()) throw std::runtime_error("The source frame stream ended early.");
        const float max = std::max(1.0f, float(*std::max_element(rgb.begin(), rgb.end())));
        constexpr float mean[]{0.485f, 0.456f, 0.406f};
        constexpr float sigma[]{0.229f, 0.224f, 0.225f};
        for (int c = 0; c < 3; ++c) {
            for (int y = 0; y < Side; ++y) {
                for (int x = 0; x < Side; ++x) {
                    const float channel = sample(to_x[x], to_y[y], [&](int px, int py) {
                        return float(rgb[(size_t(py) * width + px) * 3 + c]);
                    });
                    input[c * Pixels + y * Side + x] = (channel / max - mean[c]) / sigma[c];
                }
            }
        }
        OrtValue* result{};
        check(api, api.Run(graph, nullptr, inputs, values, 1, outputs, 1, &result));
        auto prediction = std::unique_ptr<OrtValue, decltype(api.ReleaseValue)>(result, api.ReleaseValue);
        void* buffer{};
        check(api, api.GetTensorMutableData(result, &buffer));
        const auto* matte = static_cast<const float*>(buffer);
        const auto [low, high] = std::minmax_element(matte, matte + Pixels);
        const float spread = std::max(0.0001f, *high - *low);
        for (int y = 0; y < height; ++y) {
            for (int x = 0; x < width; ++x) {
                const size_t i = size_t(y) * width + x;
                rgba[i * 4] = rgb[i * 3];
                rgba[i * 4 + 1] = rgb[i * 3 + 1];
                rgba[i * 4 + 2] = rgb[i * 3 + 2];
                const float value = sample(from_x[x], from_y[y], [&](int px, int py) {
                    return matte[py * Side + px];
                });
                rgba[i * 4 + 3] = uint8_t(std::clamp((value - *low) / spread, 0.0f, 1.0f) * 255 + 0.5f);
            }
        }
        if (std::fwrite(rgba.data(), 1, rgba.size(), stdout) != rgba.size() || std::fflush(stdout))
            throw std::runtime_error("Could not write the transparent frame.");
        std::fprintf(stderr, "frame=%zu\n", ++frame);
        std::fflush(stderr);
    }
    if (!frame) throw std::runtime_error("No source frames were decoded.");
}
}

extern "C" int cutlane_remove_background(const PathChar* runtime, const PathChar* model, int width, int height) {
    try {
        if (width < 1 || height < 1 || width > 1920 || height > 1920)
            throw std::runtime_error("Invalid cutout dimensions.");
#ifdef _WIN32
        _setmode(_fileno(stdin), _O_BINARY);
        _setmode(_fileno(stdout), _O_BINARY);
        auto library = LoadLibraryExW(runtime, nullptr,
            LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR | LOAD_LIBRARY_SEARCH_APPLICATION_DIR | LOAD_LIBRARY_SEARCH_SYSTEM32);
        if (!library) throw std::runtime_error("Could not load the cutout engine. Install the Microsoft Visual C++ x64 Runtime and retry.");
        auto get_base = reinterpret_cast<decltype(&OrtGetApiBase)>(GetProcAddress(library, "OrtGetApiBase"));
#else
        auto library = dlopen(runtime, RTLD_NOW | RTLD_LOCAL);
        if (!library) throw std::runtime_error(dlerror());
        auto get_base = reinterpret_cast<decltype(&OrtGetApiBase)>(dlsym(library, "OrtGetApiBase"));
#endif
        const auto* api = get_base ? get_base()->GetApi(ORT_API_VERSION) : nullptr;
        if (!api) throw std::runtime_error("The cutout engine version does not match this build.");
        segment(*api, model, width, height);
        return 0;
    } catch (const std::exception& error) {
        std::fprintf(stderr, "%s\n", error.what());
        return 1;
    }
}
