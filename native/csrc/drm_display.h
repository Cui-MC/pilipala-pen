/* RK3562/X7: map the active linear DRM framebuffer without changing modes,
 * taking DRM master, or modifying another plane. X5 retains its fbdev backend. */
#ifndef PILIPALA_DRM_DISPLAY_H
#define PILIPALA_DRM_DISPLAY_H
#include <dlfcn.h>
#include <stdint.h>
#include <sys/ioctl.h>

struct pb_drm_resources {
    int count_fbs; uint32_t *fbs;
    int count_crtcs; uint32_t *crtcs;
    int count_connectors; uint32_t *connectors;
    int count_encoders; uint32_t *encoders;
    uint32_t min_width, max_width, min_height, max_height;
};
struct pb_drm_crtc { uint32_t id, buffer_id, x, y, width, height; };
struct pb_drm_fb { uint32_t id, width, height, pitch, bpp, depth, handle; };
struct pb_drm_planes { uint32_t count; uint32_t *ids; };
struct pb_drm_plane { uint32_t count_formats; uint32_t *formats; uint32_t id, crtc_id, fb_id; };
struct pb_drm_map { uint32_t handle, pad; uint64_t offset; };
struct pb_drm_close { uint32_t handle, pad; };
static int pb_drm_active = 0, pb_drm_x = 0, pb_drm_y = 0;
static uint32_t pb_drm_fb_id = 0;

static int pb_drm_config(const char *json, const char *key, int fallback) {
    const char *p = strstr(json, key);
    if (!p || !(p = strchr(p, ':'))) return fallback;
    return atoi(p + 1);
}

static int pb_drm_open(void) {
    void *lib = dlopen("libdrm.so.2", RTLD_NOW | RTLD_LOCAL);
    if (!lib) return -1;
    struct pb_drm_resources *(*getres)(int) = dlsym(lib, "drmModeGetResources");
    struct pb_drm_crtc *(*getcrtc)(int, uint32_t) = dlsym(lib, "drmModeGetCrtc");
    struct pb_drm_fb *(*getfb)(int, uint32_t) = dlsym(lib, "drmModeGetFB");
    void (*freeres)(void *) = dlsym(lib, "drmModeFreeResources");
    void (*freecrtc)(void *) = dlsym(lib, "drmModeFreeCrtc");
    void (*freefb)(void *) = dlsym(lib, "drmModeFreeFB");
    if (!getres || !getcrtc || !getfb || !freeres || !freecrtc || !freefb) { dlclose(lib); return -1; }
    int fd = open("/dev/dri/card0", O_RDWR | O_CLOEXEC);
    if (fd < 0) { dlclose(lib); return -1; }
    struct pb_drm_resources *res = getres(fd);
    int success = 0;
    uint32_t candidates[32];
    int count = 0;
    if (res) {
        for (int i = 0; i < res->count_crtcs && count < 32; i++) {
            struct pb_drm_crtc *crtc = getcrtc(fd, res->crtcs[i]);
            if (crtc) { if (crtc->buffer_id) candidates[count++] = crtc->buffer_id; freecrtc(crtc); }
        }
        freeres(res);
    }
    /* Atomic Rockchip uses an overlay plane; legacy CRTC buffer_id can be zero. */
    int (*setcap)(int, uint64_t, uint64_t) = dlsym(lib, "drmSetClientCap");
    struct pb_drm_planes *(*getplanes)(int) = dlsym(lib, "drmModeGetPlaneResources");
    struct pb_drm_plane *(*getplane)(int, uint32_t) = dlsym(lib, "drmModeGetPlane");
    void (*freeplanes)(void *) = dlsym(lib, "drmModeFreePlaneResources");
    void (*freeplane)(void *) = dlsym(lib, "drmModeFreePlane");
    if (setcap && getplanes && getplane && freeplanes && freeplane) {
        setcap(fd, 2, 1); /* DRM_CLIENT_CAP_UNIVERSAL_PLANES */
        int legacy_count = count;
        struct pb_drm_planes *planes = getplanes(fd);
        if (planes) {
            for (uint32_t i = 0; i < planes->count && count < 32; i++) {
                struct pb_drm_plane *plane = getplane(fd, planes->ids[i]);
                if (plane) { if (plane->crtc_id && plane->fb_id) candidates[count++] = plane->fb_id; freeplane(plane); }
            }
            freeplanes(planes);
        }
        if (count > legacy_count) {
            memmove(candidates, candidates + legacy_count, (size_t)(count - legacy_count) * sizeof(uint32_t));
            count -= legacy_count;
        }
    }
    {
        for (int i = 0; i < count && !success; i++) {
            struct pb_drm_fb *fb = getfb(fd, candidates[i]);
            if (fb && fb->bpp == 32 && fb->handle && fb->width >= 254 && fb->height >= 800) {
                struct pb_drm_map map = { fb->handle, 0, 0 };
                if (ioctl(fd, _IOWR('d', 0xb3, struct pb_drm_map), &map) == 0) {
                    size_t size = (size_t)fb->pitch * fb->height;
                    void *pixels = mmap(NULL, size, PROT_READ | PROT_WRITE, MAP_SHARED, fd, (off_t)map.offset);
                    if (pixels != MAP_FAILED) {
                        g_fb.fd = fd; g_fb.map = pixels; g_fb.map_len = size;
                        g_fb.line_length = fb->pitch; g_fb.bpp = 32;
                        g_fb.xres_virtual = fb->width; g_fb.yres_virtual = fb->height;
                        g_fb.visible_h = fb->height; g_fb.buffers = 1;
                        char config[2048] = { 0 };
                        read_text_file("/etc/miniapp/resources/cfg.json", config, sizeof(config));
                        int screen_w = pb_drm_config(config, "\"width\"", 960);
                        int screen_h = pb_drm_config(config, "\"height\"", 266);
                        int offset = pb_drm_config(config, "\"yoffset\"", 107);
                        pb_drm_x = offset + (screen_h - 254) / 2;
                        pb_drm_y = (screen_w - 800) / 2;
                        pb_drm_fb_id = fb->id;
                        pb_drm_active = success = 1;
                    }
                }
                struct pb_drm_close gem = { fb->handle, 0 };
                ioctl(fd, _IOW('d', 0x09, struct pb_drm_close), &gem);
            }
            if (fb) freefb(fb);
        }
    }
    dlclose(lib);
    if (!success) close(fd);
    return success ? 0 : -1;
}
// UI 切换/重绘会替换活动 framebuffer；定期重新绑定，不能一直写旧缓冲。
static void pb_drm_refresh(void) {
    __typeof__(g_fb) previous = g_fb;
    uint32_t previous_id = pb_drm_fb_id;
    if (pb_drm_open() == 0) {
        if (pb_drm_fb_id == previous_id) {
            munmap(g_fb.map, g_fb.map_len);
            close(g_fb.fd);
            g_fb = previous;
        } else {
            munmap(previous.map, previous.map_len);
            close(previous.fd);
        }
    } else {
        g_fb = previous;
        pb_drm_fb_id = previous_id;
        pb_drm_active = 1;
    }
}

#endif
