#ifndef EDITOR_VIEWPORT_H
#define EDITOR_VIEWPORT_H

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef struct EditorViewStatus {
    uint32_t backend;   /* 0 = initializing, 1 = hardware, 2 = WARP */
    uint32_t playing;
    uint32_t presents;  /* Successful Present calls, excluding DXGI occlusion status. */
    uint32_t last_present_us;
    uint32_t error;     /* The failing HRESULT as unsigned bits, or zero. */
} EditorViewStatus;

/* Offscreen D3D11 shader and readback check. Returns an HRESULT as unsigned bits. */
uint32_t editor_view_warp_check(void);

/* These functions run on the thread that owns the parent HWND. */
void* editor_view_create(void* parent);
int32_t editor_view_layout(void* view, int32_t x, int32_t y, int32_t width, int32_t height);
int32_t editor_view_toggle(void* view);
int32_t editor_view_status(void* view, EditorViewStatus* result);

#ifdef __cplusplus
}
#endif

#endif
