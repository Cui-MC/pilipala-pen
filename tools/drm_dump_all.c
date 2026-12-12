/* Dump every mappable linear DRM scanout plane to raw files for offline
 * inspection. Read-only: no modeset, no DRM master, no plane changes.
 * zig cc -target aarch64-linux-gnu.2.31 -O2 tools/drm_dump_all.c -ldl -o drm_dump_all
 * Device: ./drm_dump_all /tmp/fbdump
 */
#include <dlfcn.h>
#include <fcntl.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <sys/mman.h>
#include <unistd.h>

struct res { int count_fbs, count_crtcs, count_connectors, count_encoders; uint32_t *fbs, *crtcs, *connectors, *encoders; };
struct crtc { uint32_t id, buffer_id, x, y, width, height; };
struct fb { uint32_t id, width, height, pitch, bpp, depth, handle; };
struct planes { uint32_t count; uint32_t *ids; };
struct plane { uint32_t count_formats; uint32_t *formats; uint32_t id, crtc_id, fb_id; };
struct map { uint32_t handle, pad; uint64_t offset; };
struct close_gem { uint32_t handle, pad; };

static int dump_fb(int fd, const char *prefix, uint32_t fb_id,
                   struct fb *(*getfb)(int, uint32_t),
                   void (*freefb)(void *)) {
    struct fb *fb = getfb(fd, fb_id);
    if (!fb) return 0;
    int ok = 0;
    if (fb->bpp == 32 && fb->handle && fb->width >= 254 && fb->height >= 800) {
        struct map m = { fb->handle, 0, 0 };
        if (ioctl(fd, _IOWR('d', 0xb3, struct map), &m) == 0) {
            size_t size = (size_t)fb->pitch * fb->height;
            void *pixels = mmap(NULL, size, PROT_READ, MAP_SHARED, fd, (off_t)m.offset);
            if (pixels != MAP_FAILED) {
                char path[256];
                snprintf(path, sizeof(path), "%s-%u.raw", prefix, fb->id);
                FILE *out = fopen(path, "wb");
                if (out) {
                    size_t n = fwrite(pixels, 1, size, out);
                    fclose(out);
                    printf("fb=%u width=%u height=%u pitch=%u bytes=%zu file=%s\n",
                           fb->id, fb->width, fb->height, fb->pitch, n, path);
                    ok = 1;
                }
                munmap(pixels, size);
            }
            struct close_gem cg = { fb->handle, 0 };
            ioctl(fd, _IOW('d', 0x09, struct close_gem), &cg);
        }
    }
    freefb(fb);
    return ok;
}

int main(int argc, char **argv) {
    if (argc != 2) { fprintf(stderr, "usage: %s prefix\n", argv[0]); return 2; }
    void *lib = dlopen("libdrm.so.2", RTLD_NOW | RTLD_LOCAL);
    if (!lib) { fprintf(stderr, "no libdrm\n"); return 1; }
    struct res *(*getres)(int) = dlsym(lib, "drmModeGetResources");
    struct crtc *(*getcrtc)(int, uint32_t) = dlsym(lib, "drmModeGetCrtc");
    struct fb *(*getfb)(int, uint32_t) = dlsym(lib, "drmModeGetFB");
    void (*freeres)(void *) = dlsym(lib, "drmModeFreeResources");
    void (*freecrtc)(void *) = dlsym(lib, "drmModeFreeCrtc");
    void (*freefb)(void *) = dlsym(lib, "drmModeFreeFB");
    struct planes *(*getplanes)(int) = dlsym(lib, "drmModeGetPlaneResources");
    struct plane *(*getplane)(int, uint32_t) = dlsym(lib, "drmModeGetPlane");
    void (*freeplanes)(void *) = dlsym(lib, "drmModeFreePlaneResources");
    void (*freeplane)(void *) = dlsym(lib, "drmModeFreePlane");
    int (*setcap)(int, uint64_t, uint64_t) = dlsym(lib, "drmSetClientCap");
    if (!getres || !getcrtc || !getfb || !freeres || !freecrtc || !freefb) { dlclose(lib); return 1; }
    int fd = open("/dev/dri/card0", O_RDWR | O_CLOEXEC);
    if (fd < 0) { dlclose(lib); return 1; }
    if (setcap) setcap(fd, 2, 1);
    int seen = 0;
    struct res *r = getres(fd);
    if (r) {
        for (int i = 0; i < r->count_crtcs; i++) {
            struct crtc *c = getcrtc(fd, r->crtcs[i]);
            if (c) {
                if (c->buffer_id) seen += dump_fb(fd, argv[1], c->buffer_id, getfb, freefb);
                freecrtc(c);
            }
        }
        freeres(r);
    }
    if (getplanes && getplane && freeplanes && freeplane) {
        struct planes *ps = getplanes(fd);
        if (ps) {
            for (uint32_t i = 0; i < ps->count; i++) {
                struct plane *p = getplane(fd, ps->ids[i]);
                if (p) {
                    if (p->crtc_id && p->fb_id) seen += dump_fb(fd, argv[1], p->fb_id, getfb, freefb);
                    freeplane(p);
                }
            }
            freeplanes(ps);
        }
    }
    printf("dumped=%d\n", seen);
    close(fd);
    dlclose(lib);
    return seen > 0 ? 0 : 1;
}
