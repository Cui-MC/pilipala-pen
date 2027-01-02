/* RK3562 DRM backend: maps existing scanout only, never takes master or changes modes. */
#include <stdint.h>
#include "x7_panel.h"
#include <sys/ioctl.h>
typedef struct { uint32_t fb_id,width,height,pitch,bpp,depth,handle; } PenDrmFB;
extern PenDrmFB *drmModeGetFB(int fd, uint32_t id);
extern void drmModeFreeFB(PenDrmFB *fb);
struct pen_map_dumb { uint32_t handle,pad; uint64_t offset; };
struct pen_gem_close { uint32_t handle,pad; };
struct pen_mapping { unsigned char *p; size_t len; uint32_t handle,id,pitch,width,height; };
static struct pen_mapping pen_maps[16];
static int pen_nmaps;
static uint32_t pen_plane_id;
struct pen_plane_info {
    uint32_t plane_id, crtc_id, fb_id, possible_crtcs, gamma_size, count_formats;
    uint64_t formats;
};
static uint32_t pen_active_fb(int fd) {
    struct pen_plane_info p = { .plane_id = pen_plane_id };
    if (!pen_plane_id || ioctl(fd, _IOWR('d', 0xB6, struct pen_plane_info), &p)) return 0;
    return p.fb_id;
}
static int pen_drm_fd=-1;
static void pen_stop_refresh(void);
static void fb_close(void) {
    pen_stop_refresh();
    for(int i=0;i<pen_nmaps;i++) {
        munmap(pen_maps[i].p,pen_maps[i].len);
        struct pen_gem_close c={pen_maps[i].handle,0};
        ioctl(pen_drm_fd,_IOW('d',0x09,struct pen_gem_close),&c);
    }
    pen_nmaps=0;
    if(pen_drm_fd>=0) close(pen_drm_fd);
    pen_drm_fd=-1; g_fb.map=NULL; g_fb.fd=-1;
}
static int fb_open(void) {
    if(pen_nmaps) return 0;
    pen_drm_fd=open("/dev/dri/card0",O_RDWR|O_CLOEXEC);
    if(pen_drm_fd<0) return -1;
    /* Firmware GETRESOURCES returns no FB IDs; debugfs identifies active scanout. */
    FILE *state=fopen("/sys/kernel/debug/dri/0/state","r");
    uint32_t ids[16]; int nids=0;
    unsigned plane = 0;
    pen_plane_id = 0;
    if(state) { char line[256]; while(fgets(line,sizeof(line),state)) {
        unsigned id;
        if (sscanf(line, "plane[%u]", &id) == 1) plane = id;
        if (sscanf(line, " fb=%u", &id) == 1 && id && nids < 16) {
            if (!nids) pen_plane_id = plane;
            ids[nids++] = id;
        }
    } fclose(state); }
    unsigned lo=0,hi=0;
    for(int i=0;i<nids;i++) { if(!lo||ids[i]<lo)lo=ids[i];if(ids[i]>hi)hi=ids[i]; }
    if(!hi) { fb_close();return -1; }
    /* Falcon's double-buffer sibling is not always active. Inspect adjacent IDs. */
    lo=lo>16?lo-16:1; hi+=16;
    for(unsigned id=lo;id<=hi && pen_nmaps<16;id++) {
        PenDrmFB *f=drmModeGetFB(pen_drm_fd,id);
        if(!f)continue;
        if(f->width!=480||f->height!=960||f->bpp!=32||!f->handle||f->pitch<480*4) {drmModeFreeFB(f);continue;}
        struct pen_map_dumb m={f->handle,0,0};
        size_t len=(size_t)f->pitch*f->height;
        if(ioctl(pen_drm_fd,_IOWR('d',0xB3,struct pen_map_dumb),&m)==0) {
            void *p=mmap(NULL,len,PROT_READ|PROT_WRITE,MAP_SHARED,pen_drm_fd,m.offset);
            if(p!=MAP_FAILED) pen_maps[pen_nmaps++]=(struct pen_mapping){p,len,f->handle,id,f->pitch,f->width,f->height};
            else {struct pen_gem_close c={f->handle,0};ioctl(pen_drm_fd,_IOW('d',0x09,struct pen_gem_close),&c);}
        } else {struct pen_gem_close c={f->handle,0};ioctl(pen_drm_fd,_IOW('d',0x09,struct pen_gem_close),&c);}
        drmModeFreeFB(f);
    }
    if(!pen_nmaps){fb_close();return -1;}
    g_fb.map=pen_maps[0].p;g_fb.fd=pen_drm_fd;g_fb.map_len=pen_maps[0].len;
    g_fb.line_length=pen_maps[0].pitch;g_fb.bpp=32;g_fb.xres_virtual=480;g_fb.yres_virtual=960;
    g_fb.visible_h=960;g_fb.buffers=pen_nmaps;
    return 0;
}
/* Falcon can replace a video hole between decoded frames, including
 * while paused. Keep a private copy AFTER zoom and danmaku composition.
 * All accesses to the cache and all writes to scanout share this lock. */
static pthread_mutex_t pen_mu = PTHREAD_MUTEX_INITIALIZER;
static pthread_t pen_thread;
static int pen_running, pen_suspended, pen_valid;
static unsigned char *pen_cache;
static size_t pen_capacity;
static int pen_x, pen_y, pen_w, pen_h;
static int pen_last_start[16];

static void pen_present(int force) {
    /* During a slide the back buffer may contain a newer panel whose
     * sidebar has not been painted yet. Only repair the displayed buffer
     * until the gesture settles. Never change DRM modes or plane state. */
    int edges[16], moving = 0;
    for (int i = 0; i < pen_nmaps; ++i) {
        edges[i] = pen_visible_start(pen_maps[i].p, pen_maps[i].pitch, pen_y, pen_h);
        if (edges[i] > 107) moving = 1;
    }
    uint32_t active = moving ? pen_active_fb(pen_drm_fd) : 0;
    for (int i = 0; i < pen_nmaps; ++i) {
        const struct pen_mapping *m = &pen_maps[i];
        if (active && m->id != active) continue;
        int start = edges[i];
        if (active) start = pen_visible_start(m->p, m->pitch, pen_y, pen_h);
        if (start < pen_x) start = pen_x;
        int changed = start != pen_last_start[i];
        pen_last_start[i] = start;
        int skip = start - pen_x;
        if (skip >= pen_w) continue;
        if (!force && !changed) {
            /* A few samples suffice to detect a compositor repaint. */
            int k;
            for (k = 1; k <= 5; ++k) {
                int row = pen_h * k / 6;
                int col = skip + (pen_w - skip) * k / 6;
                const volatile uint32_t *dst = (const volatile uint32_t *)
                    (m->p + (size_t)(pen_y + row) * m->pitch);
                if (dst[pen_x + col] != ((const uint32_t *)pen_cache)[(size_t)row * pen_w + col]) break;
            }
            if (k > 5) continue;
        }
        for (int row = 0; row < pen_h; ++row) {
            unsigned char *dst = m->p + (size_t)(pen_y + row) * m->pitch + start * 4;
            const unsigned char *src = pen_cache + ((size_t)row * pen_w + skip) * 4;
            memcpy(dst, src, (size_t)(pen_w - skip) * 4);
        }
    }
}

static void *pen_refresh(void *unused) {
    (void)unused;
    for (;;) {
        usleep(2000);
        pthread_mutex_lock(&pen_mu);
        int running = pen_running;
        if (running && pen_valid && !pen_suspended) pen_present(0);
        pthread_mutex_unlock(&pen_mu);
        if (!running) return NULL;
    }
}

static void pen_suspend(int suspended) {
    pthread_mutex_lock(&pen_mu);
    pen_suspended = suspended;
    pthread_mutex_unlock(&pen_mu);
}

/* Called after the decoder is joined, before unmapping or a new seek. */
static void pen_stop_refresh(void) {
    pthread_mutex_lock(&pen_mu);
    int join = pen_running;
    pen_running = pen_valid = 0;
    pthread_mutex_unlock(&pen_mu);
    if (join) pthread_join(pen_thread, NULL);
    free(pen_cache);
    pen_cache = NULL;
    pen_capacity = 0;
}

/* 等下一次垂直同步，让每帧恰好占整数个刷新周期。本机内核 HZ=300 且没有高精度定时器，
 * usleep 粒度约 3.3ms，靠定时器对不齐 60Hz。返回 -1 = 不可用（熄屏等），由调用方改用定时器。 */
union pen_vblank {
    struct { uint32_t type, sequence; unsigned long signal; } request;
    struct { uint32_t type, sequence; long sec, usec; } reply;
};
static uint32_t pen_vblank_seq; /* 最近一次得到的刷新计数（诊断用） */
static int pen_vblank_query(uint32_t ahead) {
    union pen_vblank v = { .request = { 1 /* RELATIVE */, ahead, 0 } };
    if (pen_drm_fd < 0 || ioctl(pen_drm_fd, _IOWR('d', 0x3a, union pen_vblank), &v) != 0) return -1;
    pen_vblank_seq = v.reply.sequence;
    return 0;
}
static int pen_wait_vblank(void) { return pen_vblank_query(1); }

/* dm_pos >= 0：在私有副本上直接叠加该时刻的弹幕（物理竖屏方向，无需整帧旋转） */
static int pen_blit(const unsigned char *frame, int x, int y, int w, int h, long dm_pos) {
    x += 113;
    y += 80;
    if (!frame || !pen_nmaps || w <= 0 || h <= 0 || x < 107 || x+w > 373 || y < 0 || y+h > 960) return -1;
    size_t bytes = (size_t)w * h * 4;
    pthread_mutex_lock(&pen_mu);
    if (bytes > pen_capacity) {
        unsigned char *next = realloc(pen_cache, bytes);
        if (!next) { pthread_mutex_unlock(&pen_mu); return -1; }
        pen_cache = next;
        pen_capacity = bytes;
    }
    memcpy(pen_cache, frame, bytes);
    if (dm_pos >= 0) dm_overlay_portrait(pen_cache, w, h, dm_pos);
    pen_x = x; pen_y = y; pen_w = w; pen_h = h;
    pen_valid = 1;
    /* 面板打开期间只更新私有副本：关闭面板后立刻显示当前画面，而不是打开前的旧画面 */
    if (!pen_suspended) pen_present(1);
    if (!pen_running)
        pen_running = pthread_create(&pen_thread, NULL, pen_refresh, NULL) == 0;
    pthread_mutex_unlock(&pen_mu);
    return 0;
}
static int fb_blit(const unsigned char *frame, int x, int y, int w, int h) {
    return pen_blit(frame, x, y, w, h, -1);
}
static int fb_current_buffer(void) {return 0;}
