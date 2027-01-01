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
static int pen_drm_fd=-1;
static void fb_close(void) {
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
    if(state) { char line[256]; while(fgets(line,sizeof(line),state)) {
        unsigned id; if(sscanf(line," fb=%u",&id)==1 && id && nids<16) ids[nids++]=id;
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
static int fb_blit(const unsigned char *frame,int x,int y,int w,int h) {
    /* UI: 960px viewport, physical 960x266 strip at offset 107, direction=270. */
    /* Center the 800x254 canvas inside the 960x266 strip. */
    x+=113;
    y+=80;
    if(!frame||!pen_nmaps||w<=0||h<=0||x<107||x+w>373||y<0||y+h>960)return -1;
    /* The system panel can appear without an app lifecycle transition.
       Check each buffer separately while the compositor switches frames. */
    for (int i = 0; i < pen_nmaps; i++) {
        const struct pen_mapping *map = &pen_maps[i];
        if (pen_panel_visible(map->p, map->pitch, y, h)) continue;
        for (int row = 0; row < h; row++) {
            unsigned char *dst = map->p + (size_t)(y + row) * map->pitch + x * 4;
            const unsigned char *src = frame + (size_t)row * w * 4;
            /* FFmpeg BGRA is opaque. Bulk copy avoids slow uncached stores. */
            memcpy(dst, src, (size_t)w * 4);
        }
    }
    return 0;
}
static int fb_current_buffer(void) {return 0;}
