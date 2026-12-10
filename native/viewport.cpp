#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <d3d11.h>
#include <d3dcompiler.h>
#include <dxgi1_2.h>
#include <wrl/client.h>

#include <algorithm>
#include <atomic>
#include <chrono>
#include <condition_variable>
#include <memory>
#include <mutex>
#include <new>
#include <thread>

#include "viewport.h"

using Microsoft::WRL::ComPtr;

namespace {
using Clock = std::chrono::steady_clock;
using namespace std::chrono_literals;

constexpr wchar_t kClass[] = L"EditorNativePreview";

struct ViewState {
    std::atomic<bool> stop{false};
    std::atomic<bool> visible{false};
    std::atomic<bool> playing{true};
    std::atomic<bool> dirty{true};
    std::atomic<uint32_t> backend{0};
    std::atomic<uint32_t> presents{0};
    std::atomic<uint32_t> present_us{0};
    std::atomic<uint32_t> error{0};
    std::mutex mutex;
    std::condition_variable changed;

    void wake() {
        {
            // Pair with the waiter so resize, toggle and teardown cannot lose a wake.
            const std::lock_guard lock(mutex);
            dirty = true;
        }
        changed.notify_one();
    }
};

using SharedView = std::shared_ptr<ViewState>;

ViewState* state_for(HWND window) {
    const auto* holder = reinterpret_cast<const SharedView*>(
        GetWindowLongPtrW(window, GWLP_USERDATA));
    return holder ? holder->get() : nullptr;
}

void set_error(ViewState& state, HRESULT error) {
    state.error.store(static_cast<uint32_t>(error));
}

constexpr char kShader[] = R"(
cbuffer Preview : register(b0) { float4 config; };

struct Vertex { float4 position : SV_Position; float2 uv : TEXCOORD0; };

Vertex vs_main(uint id : SV_VertexID) {
    Vertex output;
    output.uv = float2((id << 1) & 2, id & 2);
    output.position = float4(output.uv * float2(2, -2) + float2(-1, 1), 0, 1);
    return output;
}

float4 ps_main(Vertex input) : SV_Target {
    float2 uv = input.uv;
    float2 grid = abs(frac(uv * float2(16.0, 9.0) + 0.5) - 0.5);
    float grid_line = 1.0 - step(0.012, min(grid.x, grid.y));
    float3 base = lerp(float3(0.06, 0.08, 0.11), float3(0.15, 0.20, 0.27), 1.0 - uv.y);
    base += grid_line * 0.055;
    float marker = abs(uv.x - config.x);
    float beam = 1.0 - smoothstep(0.001, 0.004, marker);
    float sweep = (1.0 - smoothstep(0.0, 0.06, marker)) * 0.23;
    return float4(lerp(base, float3(0.86, 0.73, 0.47), saturate(beam + sweep)), 1.0);
}
)";

class Presenter {
public:
    HRESULT initialize(HWND window, D3D_DRIVER_TYPE driver) {
        HRESULT result = initialize_device(driver);
        if (FAILED(result)) return result;

        ComPtr<IDXGIDevice> dxgi;
        ComPtr<IDXGIAdapter> adapter;
        ComPtr<IDXGIFactory2> factory;
        result = device_.As(&dxgi);
        if (FAILED(result)) return result;
        result = dxgi->GetAdapter(adapter.GetAddressOf());
        if (FAILED(result)) return result;
        result = adapter->GetParent(IID_PPV_ARGS(factory.GetAddressOf()));
        if (FAILED(result)) return result;

        DXGI_SWAP_CHAIN_DESC1 description{};
        description.Format = DXGI_FORMAT_B8G8R8A8_UNORM;
        description.SampleDesc.Count = 1;
        description.BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT;
        description.BufferCount = 2;
        description.SwapEffect = DXGI_SWAP_EFFECT_FLIP_DISCARD;
        description.Scaling = DXGI_SCALING_STRETCH;
        description.AlphaMode = DXGI_ALPHA_MODE_IGNORE;
        result = factory->CreateSwapChainForHwnd(device_.Get(), window, &description,
            nullptr, nullptr, swap_.GetAddressOf());
        if (FAILED(result)) return result;

        return S_OK;
    }

    HRESULT verify_frame() {
        auto result = initialize_device(D3D_DRIVER_TYPE_WARP);
        if (FAILED(result)) return result;
        D3D11_TEXTURE2D_DESC description{};
        description.Width = 65;
        description.Height = 33;
        description.MipLevels = 1;
        description.ArraySize = 1;
        description.Format = DXGI_FORMAT_B8G8R8A8_UNORM;
        description.SampleDesc.Count = 1;
        description.BindFlags = D3D11_BIND_RENDER_TARGET;
        ComPtr<ID3D11Texture2D> frame;
        result = device_->CreateTexture2D(&description, nullptr, frame.GetAddressOf());
        if (FAILED(result)) return result;
        result = device_->CreateRenderTargetView(frame.Get(), nullptr, view_.GetAddressOf());
        if (FAILED(result)) return result;
        draw(description.Width, description.Height, 0.5f);

        description.Usage = D3D11_USAGE_STAGING;
        description.BindFlags = 0;
        description.CPUAccessFlags = D3D11_CPU_ACCESS_READ;
        ComPtr<ID3D11Texture2D> readback;
        result = device_->CreateTexture2D(&description, nullptr, readback.GetAddressOf());
        if (FAILED(result)) return result;
        context_->OMSetRenderTargets(0, nullptr, nullptr);
        context_->CopyResource(readback.Get(), frame.Get());
        D3D11_MAPPED_SUBRESOURCE mapped{};
        result = context_->Map(readback.Get(), 0, D3D11_MAP_READ, 0, &mapped);
        if (FAILED(result)) return result;
        const auto* row = static_cast<const uint8_t*>(mapped.pData) + 16 * mapped.RowPitch;
        const auto* sweep = row + 32 * 4;
        const auto* background = row + 8 * 4;
        const bool correct = sweep[2] > 170 && sweep[1] > 145 && sweep[3] == 255
            && background[2] < 85 && background[3] == 255;
        context_->Unmap(readback.Get(), 0);
        return correct ? S_OK : E_FAIL;
    }

    HRESULT render(UINT width, UINT height, float phase, uint32_t& present_us) {
        if (width != width_ || height != height_) {
            const auto result = resize(width, height);
            if (FAILED(result)) return result;
        }

        draw(width, height, phase);

        const auto before = Clock::now();
        const HRESULT status = swap_->Present(1, 0);
        present_us = static_cast<uint32_t>(
            std::chrono::duration_cast<std::chrono::microseconds>(Clock::now() - before).count());
        return status;
    }

    ~Presenter() {
        if (context_) {
            context_->ClearState();
            view_.Reset();
            swap_.Reset();
            context_->Flush();
        }
    }

private:
    HRESULT initialize_device(D3D_DRIVER_TYPE driver) {
        constexpr D3D_FEATURE_LEVEL levels[] = {
            D3D_FEATURE_LEVEL_11_0, D3D_FEATURE_LEVEL_10_1, D3D_FEATURE_LEVEL_10_0
        };
        HRESULT result = D3D11CreateDevice(nullptr, driver, nullptr,
            D3D11_CREATE_DEVICE_BGRA_SUPPORT, levels, ARRAYSIZE(levels), D3D11_SDK_VERSION,
            device_.GetAddressOf(), nullptr, context_.GetAddressOf());
        if (FAILED(result)) return result;

        ComPtr<ID3DBlob> blob;
        result = D3DCompile(kShader, sizeof(kShader) - 1, "preview", nullptr, nullptr,
            "vs_main", "vs_4_0", 0, 0, blob.GetAddressOf(), nullptr);
        if (FAILED(result)) return result;
        result = device_->CreateVertexShader(blob->GetBufferPointer(), blob->GetBufferSize(),
            nullptr, vertex_.GetAddressOf());
        if (FAILED(result)) return result;
        result = D3DCompile(kShader, sizeof(kShader) - 1, "preview", nullptr, nullptr,
            "ps_main", "ps_4_0", 0, 0, blob.ReleaseAndGetAddressOf(), nullptr);
        if (FAILED(result)) return result;
        result = device_->CreatePixelShader(blob->GetBufferPointer(), blob->GetBufferSize(),
            nullptr, pixel_.GetAddressOf());
        if (FAILED(result)) return result;

        D3D11_BUFFER_DESC buffer{};
        buffer.ByteWidth = 16;
        buffer.Usage = D3D11_USAGE_DEFAULT;
        buffer.BindFlags = D3D11_BIND_CONSTANT_BUFFER;
        return device_->CreateBuffer(&buffer, nullptr, constants_.GetAddressOf());
    }

    void draw(UINT width, UINT height, float phase) {
        const float constants[] = {phase, 0.0f, 0.0f, 0.0f};
        context_->UpdateSubresource(constants_.Get(), 0, nullptr, constants, 0, 0);
        const D3D11_VIEWPORT viewport{
            0.0f, 0.0f, static_cast<float>(width), static_cast<float>(height), 0.0f, 1.0f
        };
        context_->RSSetViewports(1, &viewport);
        context_->OMSetRenderTargets(1, view_.GetAddressOf(), nullptr);
        context_->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
        context_->VSSetShader(vertex_.Get(), nullptr, 0);
        context_->PSSetShader(pixel_.Get(), nullptr, 0);
        context_->PSSetConstantBuffers(0, 1, constants_.GetAddressOf());
        context_->Draw(3, 0);
    }

    HRESULT resize(UINT width, UINT height) {
        context_->OMSetRenderTargets(0, nullptr, nullptr);
        view_.Reset();
        const auto resized = swap_->ResizeBuffers(0, width, height, DXGI_FORMAT_UNKNOWN, 0);
        if (FAILED(resized)) return resized;

        ComPtr<ID3D11Texture2D> buffer;
        const auto fetched = swap_->GetBuffer(0, IID_PPV_ARGS(buffer.GetAddressOf()));
        if (FAILED(fetched)) return fetched;
        const auto created = device_->CreateRenderTargetView(
            buffer.Get(), nullptr, view_.GetAddressOf());
        if (FAILED(created)) return created;

        width_ = width;
        height_ = height;
        return S_OK;
    }

    UINT width_ = 0;
    UINT height_ = 0;
    ComPtr<ID3D11Device> device_;
    ComPtr<ID3D11DeviceContext> context_;
    ComPtr<IDXGISwapChain1> swap_;
    ComPtr<ID3D11RenderTargetView> view_;
    ComPtr<ID3D11VertexShader> vertex_;
    ComPtr<ID3D11PixelShader> pixel_;
    ComPtr<ID3D11Buffer> constants_;
};

void render_loop(HWND window, SharedView state, bool force_warp) {
    // Present may interact with the window thread. That thread never waits for this worker.
    std::unique_ptr<Presenter> presenter(new (std::nothrow) Presenter);
    if (!presenter) {
        set_error(*state, E_OUTOFMEMORY);
        return;
    }
    auto driver = force_warp ? D3D_DRIVER_TYPE_WARP : D3D_DRIVER_TYPE_HARDWARE;
    HRESULT result = presenter->initialize(window, driver);
    if (FAILED(result) && !force_warp && !state->stop) {
        // Release the failed chain and flush deferred destruction before constructing a new one.
        presenter.reset();
        presenter.reset(new (std::nothrow) Presenter);
        if (!presenter) {
            set_error(*state, E_OUTOFMEMORY);
            return;
        }
        driver = D3D_DRIVER_TYPE_WARP;
        result = presenter->initialize(window, driver);
    }
    if (FAILED(result)) {
        if (!state->stop) set_error(*state, result);
        return;
    }
    state->backend = driver == D3D_DRIVER_TYPE_WARP ? 2u : 1u;

    float phase = 0.0f;
    auto next_frame = Clock::now();
    while (!state->stop) {
        {
            auto lock = std::unique_lock(state->mutex);
            state->changed.wait_until(lock, next_frame, [&] {
                return state->stop || state->dirty;
            });
            if (state->stop) break;
            const bool dirty = state->dirty.exchange(false);
            if (!state->visible || (!state->playing && !dirty)) {
                next_frame = Clock::now() + 200ms;
                continue;
            }
        }

        RECT bounds{};
        if (!GetClientRect(window, &bounds) || bounds.right <= 0 || bounds.bottom <= 0) {
            next_frame = Clock::now() + 200ms;
            continue;
        }
        if (IsIconic(GetAncestor(window, GA_ROOT))) {
            next_frame = Clock::now() + 200ms;
            continue;
        }

        const auto started = Clock::now();
        uint32_t present_us = 0;
        result = presenter->render(static_cast<UINT>(bounds.right),
            static_cast<UINT>(bounds.bottom), phase, present_us);
        if (FAILED(result)) {
            if (!state->stop) set_error(*state, result);
            break;
        }
        if (result == S_OK) {
            state->presents.fetch_add(1);
            state->present_us = present_us;
            if (state->playing) {
                phase += 0.012f;
                if (phase > 1.0f) phase -= 1.0f;
            }
        }
        next_frame = result == DXGI_STATUS_OCCLUDED ? Clock::now() + 200ms
            : std::max(started + 33ms, Clock::now());
    }
}

LRESULT CALLBACK view_proc(HWND window, UINT message, WPARAM wparam, LPARAM lparam) {
    if (message == WM_NCCREATE) {
        const auto* create = reinterpret_cast<const CREATESTRUCTW*>(lparam);
        const auto* initial = static_cast<const SharedView*>(create->lpCreateParams);
        auto* holder = new (std::nothrow) SharedView(*initial);
        if (!holder) return FALSE;
        SetWindowLongPtrW(window, GWLP_USERDATA, reinterpret_cast<LONG_PTR>(holder));
        return TRUE;
    }

    auto* state = state_for(window);
    if (message == WM_NCDESTROY) {
        auto* holder = reinterpret_cast<SharedView*>(
            GetWindowLongPtrW(window, GWLP_USERDATA));
        SetWindowLongPtrW(window, GWLP_USERDATA, 0);
        if (holder) {
            (*holder)->stop = true;
            (*holder)->wake();
            delete holder;
        }
    } else if (state) {
        switch (message) {
        case WM_LBUTTONDOWN:
            SetFocus(window);
            return 0;
        case WM_KEYDOWN:
            if (wparam == VK_SPACE) {
                if ((lparam & (1LL << 30)) == 0) {
                    state->playing = !state->playing;
                    state->wake();
                }
                return 0;
            }
            break;
        case WM_ERASEBKGND:
            return 1;
        case WM_SIZE:
            state->wake();
            break;
        default:
            break;
        }
    }
    return DefWindowProcW(window, message, wparam, lparam);
}

}  // namespace

extern "C" uint32_t editor_view_warp_check(void) {
    Presenter presenter;
    return static_cast<uint32_t>(presenter.verify_frame());
}

extern "C" void* editor_view_create(void* parent) {
    if (!parent) return nullptr;
    const HINSTANCE module = GetModuleHandleW(nullptr);
    WNDCLASSW wc{};
    wc.lpfnWndProc = view_proc;
    wc.hInstance = module;
    wc.lpszClassName = kClass;
    wc.hCursor = LoadCursorW(nullptr, MAKEINTRESOURCEW(32512));  // IDC_ARROW
    if (!RegisterClassW(&wc) && GetLastError() != ERROR_CLASS_ALREADY_EXISTS) return nullptr;

    HWND window = nullptr;
    try {
        auto state = std::make_shared<ViewState>();
        window = CreateWindowExW(0, kClass, L"Native preview",
            WS_CHILD | WS_CLIPSIBLINGS, 0, 0, 1, 1,
            static_cast<HWND>(parent), nullptr, module, &state);
        if (!window) return nullptr;

        wchar_t value[2]{};
        const bool force_warp = GetEnvironmentVariableW(L"EDITOR_FORCE_WARP", value, 2) == 1
            && value[0] == L'1';
        std::thread(render_loop, window, std::move(state), force_warp).detach();
    } catch (...) {
        if (window) DestroyWindow(window);
        return nullptr;
    }
    return window;
}

extern "C" int32_t editor_view_layout(void* view, int32_t x, int32_t y,
    int32_t width, int32_t height) {
    const auto window = static_cast<HWND>(view);
    auto* state = state_for(window);
    if (!state) return 0;
    state->visible = width > 0 && height > 0;
    if (!state->visible) {
        ShowWindow(window, SW_HIDE);
        state->wake();
        return 1;
    }
    if (!SetWindowPos(window, HWND_TOP, x, y, width, height, SWP_NOACTIVATE | SWP_SHOWWINDOW)) {
        state->visible = false;
        state->wake();
        return 0;
    }
    state->wake();
    return 1;
}

extern "C" int32_t editor_view_toggle(void* view) {
    auto* state = state_for(static_cast<HWND>(view));
    if (!state || state->error != 0) return 0;
    state->playing = !state->playing;
    state->wake();
    return 1;
}

extern "C" int32_t editor_view_status(void* view, EditorViewStatus* result) {
    auto* state = state_for(static_cast<HWND>(view));
    if (!state || !result) return 0;
    *result = {state->backend, state->playing ? 1u : 0u,
        state->presents, state->present_us, state->error};
    return 1;
}
