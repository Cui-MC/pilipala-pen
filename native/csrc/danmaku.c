/* 原生弹幕绘制：stb_truetype 渲染字形 → 预生成 alpha 位图 → 逐帧合成到 BGRA 帧缓存。
 *
 * 时间线由 JS 传入（每行 "timeMs\tmode\tcolor\tfontSize\ttext"），
 * 播放位置由 player.c 在贴帧时传进来（与视频画面同帧，不会漂移）。
 */
#include "danmaku.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <pthread.h>

#define STB_TRUETYPE_IMPLEMENTATION
#include "stb_truetype.h"

#define DM_FONT_PATH "/etc/miniapp/resources/fonts/HarmonyOS_Sans_SC_Regular.ttf"
#define DM_MAX_ITEMS 12000
#define DM_MAX_ACTIVE 64
#define DM_MAX_LANES 16
#define DM_LANE_H 22
#define DM_FIXED_MS 4000
#define DM_TEXT_CAP 200
#define DM_PAD 1

typedef struct {
    long time_ms;
    int mode;      /* 1-3 滚动 / 4 底部 / 5 顶部 / 6 逆向滚动 */
    int color;     /* 0xRRGGBB */
    int font_size; /* B 站字号（25 默认） */
    char *text;
    /* 运行时（激活后） */
    unsigned char *mask;
    unsigned char *stroke;
    int mw, mh;
    long end_ms;
    int lane;
    float speed; /* px/s，仅滚动类 */
} DmItem;

static pthread_mutex_t g_mu = PTHREAD_MUTEX_INITIALIZER;
static DmItem *g_items = NULL;
static int g_n = 0;
static int g_cursor = 0;
static int g_enabled = 1;
static int g_active[DM_MAX_ACTIVE];
static int g_active_n = 0;
static long g_lane_free[DM_MAX_LANES];

static unsigned char *g_font_data = NULL;
static stbtt_fontinfo g_font;
static int g_font_tried = 0;
static int g_font_ok = 0;

static int dm_font_init(void) {
    FILE *f;
    long sz;
    if (g_font_tried) return g_font_ok;
    g_font_tried = 1;
    f = fopen(DM_FONT_PATH, "rb");
    if (!f) return 0;
    if (fseek(f, 0, SEEK_END) != 0) { fclose(f); return 0; }
    sz = ftell(f);
    if (sz <= 0 || sz > 32 * 1024 * 1024) { fclose(f); return 0; }
    rewind(f);
    g_font_data = (unsigned char *)malloc((size_t)sz);
    if (!g_font_data) { fclose(f); return 0; }
    if (fread(g_font_data, 1, (size_t)sz, f) != (size_t)sz) { fclose(f); free(g_font_data); g_font_data = NULL; return 0; }
    fclose(f);
    if (!stbtt_InitFont(&g_font, g_font_data, stbtt_GetFontOffsetForIndex(g_font_data, 0))) {
        free(g_font_data);
        g_font_data = NULL;
        return 0;
    }
    g_font_ok = 1;
    return 1;
}

static void dm_release_runtime(DmItem *it) {
    free(it->mask); it->mask = NULL;
    free(it->stroke); it->stroke = NULL;
    it->mw = 0; it->mh = 0; it->end_ms = 0;
}

static void dm_clear_locked(void) {
    int i;
    for (i = 0; i < g_n; i++) {
        dm_release_runtime(&g_items[i]);
        free(g_items[i].text);
    }
    free(g_items);
    g_items = NULL;
    g_n = 0;
    g_cursor = 0;
    g_active_n = 0;
    memset(g_lane_free, 0, sizeof(g_lane_free));
}

static int utf8_next(const unsigned char *s, int len, int *pos, unsigned int *cp) {
    int p = *pos;
    unsigned int c;
    if (p >= len) return 0;
    c = s[p];
    if (c < 0x80) { *cp = c; *pos = p + 1; return 1; }
    if ((c & 0xE0) == 0xC0 && p + 1 < len) { *cp = ((c & 0x1F) << 6) | (s[p+1] & 0x3F); *pos = p + 2; return 1; }
    if ((c & 0xF0) == 0xE0 && p + 2 < len) { *cp = ((c & 0x0F) << 12) | ((s[p+1] & 0x3F) << 6) | (s[p+2] & 0x3F); *pos = p + 3; return 1; }
    if ((c & 0xF8) == 0xF0 && p + 3 < len) { *cp = ((c & 0x07) << 18) | ((s[p+1] & 0x3F) << 12) | ((s[p+2] & 0x3F) << 6) | (s[p+3] & 0x3F); *pos = p + 4; return 1; }
    *cp = '?'; *pos = p + 1; return 1;
}

/* 预渲染文本 → alpha 位图 + 1px 描边位图。 */
static int dm_render(DmItem *it, int px) {
    float scale;
    int asc, desc, gap, line_h, tw = 0, W, H, baseline;
    int pos = 0, len, i, j, x, y;
    float fx = 0.0f;
    int prev_cp = 0;
    unsigned int cp;
    unsigned char *mask, *stroke;

    if (!g_font_ok || !it->text || !it->text[0]) return 0;
    if (px < 10) px = 10;
    if (px > 48) px = 48;
    scale = stbtt_ScaleForPixelHeight(&g_font, (float)px);
    stbtt_GetFontVMetrics(&g_font, &asc, &desc, &gap);
    line_h = (int)((asc - desc) * scale + 0.5f);
    if (line_h <= 0) return 0;

    len = (int)strlen(it->text);
    /* 量宽 */
    while (utf8_next((const unsigned char *)it->text, len, &pos, &cp)) {
        int adv = 0, lsb = 0;
        if (prev_cp) fx += stbtt_GetCodepointKernAdvance(&g_font, prev_cp, (int)cp) * scale;
        stbtt_GetCodepointHMetrics(&g_font, (int)cp, &adv, &lsb);
        fx += adv * scale;
        prev_cp = (int)cp;
    }
    tw = (int)(fx + 0.5f);
    if (tw <= 0) return 0;
    W = tw + 2 * DM_PAD;
    H = line_h + 2 * DM_PAD;
    if (W > 2048 || H > 128) return 0;
    mask = (unsigned char *)calloc((size_t)W * (size_t)H, 1);
    stroke = (unsigned char *)calloc((size_t)W * (size_t)H, 1);
    if (!mask || !stroke) { free(mask); free(stroke); return 0; }

    baseline = DM_PAD + (int)(asc * scale);
    pos = 0;
    prev_cp = 0;
    fx = (float)DM_PAD;
    while (utf8_next((const unsigned char *)it->text, len, &pos, &cp)) {
        int adv = 0, lsb = 0, gx = 0, gy = 0, gw = 0, gh = 0;
        unsigned char *gb;
        if (prev_cp) fx += stbtt_GetCodepointKernAdvance(&g_font, prev_cp, (int)cp) * scale;
        stbtt_GetCodepointHMetrics(&g_font, (int)cp, &adv, &lsb);
        gb = stbtt_GetCodepointBitmap(&g_font, 0, scale, (int)cp, &gw, &gh, &gx, &gy);
        if (gb && gw > 0 && gh > 0) {
            int bx = (int)fx + gx;
            int by = baseline + gy;
            for (j = 0; j < gh; j++) {
                int yy = by + j;
                if (yy < 0 || yy >= H) continue;
                for (i = 0; i < gw; i++) {
                    int xx = bx + i;
                    int v;
                    if (xx < 0 || xx >= W) continue;
                    v = gb[j * gw + i];
                    if (v > mask[yy * W + xx]) mask[yy * W + xx] = (unsigned char)v;
                }
            }
            stbtt_FreeBitmap(gb, NULL);
        }
        fx += adv * scale;
        prev_cp = (int)cp;
    }

    /* 1px 传播描边（上下左右 + 对角） */
    for (y = 0; y < H; y++) {
        for (x = 0; x < W; x++) {
            if (!mask[y * W + x]) continue;
            for (j = -1; j <= 1; j++) {
                int yy = y + j;
                if (yy < 0 || yy >= H) continue;
                for (i = -1; i <= 1; i++) {
                    int xx = x + i;
                    if (xx < 0 || xx >= W) continue;
                    stroke[yy * W + xx] = 255;
                }
            }
        }
    }

    it->mask = mask;
    it->stroke = stroke;
    it->mw = W;
    it->mh = H;
    return 1;
}

struct dm_parse_ctx { const char *s; int len; int pos; };
static int dm_next_line(struct dm_parse_ctx *c, const char **line, int *llen) {
    int start = c->pos, p;
    if (start >= c->len) return 0;
    p = start;
    while (p < c->len && c->s[p] != '\n') p++;
    *line = c->s + start;
    *llen = p - start;
    c->pos = p + 1;
    return 1;
}
static int dm_field(const char *line, int llen, int idx, const char **out, int *olen) {
    int i, start = 0, f = 0;
    for (i = 0; i <= llen; i++) {
        if (i == llen || line[i] == '\t') {
            if (f == idx) {
                *out = line + start;
                *olen = i - start;
                return 1;
            }
            f++;
            start = i + 1;
        }
    }
    return 0;
}
static long dm_atol(const char *s, int n) {
    char buf[32];
    int k = n < 31 ? n : 31;
    memcpy(buf, s, (size_t)k);
    buf[k] = 0;
    return atol(buf);
}

static int dm_cmp_time(const void *a, const void *b) {
    const DmItem *x = (const DmItem *)a, *y = (const DmItem *)b;
    if (x->time_ms < y->time_ms) return -1;
    if (x->time_ms > y->time_ms) return 1;
    return 0;
}

void dm_set(const char *text, int len) {
    struct dm_parse_ctx c;
    const char *line;
    int llen, cap = 256;
    DmItem *arr;

    pthread_mutex_lock(&g_mu);
    dm_clear_locked();
    if (!text || len <= 0) { pthread_mutex_unlock(&g_mu); return; }
    arr = (DmItem *)calloc((size_t)cap, sizeof(DmItem));
    if (!arr) { pthread_mutex_unlock(&g_mu); return; }
    c.s = text; c.len = len; c.pos = 0;
    while (dm_next_line(&c, &line, &llen)) {
        const char *ft, *fm, *fc, *ff, *ftext;
        int nt, nm, nc, nf, nx, tlen, mode;
        long tms;
        char *copy;
        if (llen <= 0) continue;
        if (line[llen - 1] == '\r') llen--;
        if (!dm_field(line, llen, 0, &ft, &nt)) continue;
        if (!dm_field(line, llen, 1, &fm, &nm)) continue;
        if (!dm_field(line, llen, 2, &fc, &nc)) continue;
        if (!dm_field(line, llen, 3, &ff, &nf)) continue;
        if (!dm_field(line, llen, 4, &ftext, &nx)) continue;
        tms = dm_atol(ft, nt);
        mode = (int)dm_atol(fm, nm);
        if (tms < 0 || tms > 6L * 3600L * 1000L) continue;
        if (mode < 1 || mode > 6) continue;
        if (nx <= 0 || nx > DM_TEXT_CAP) continue;
        if (g_n >= cap) {
            DmItem *narr;
            if (cap >= DM_MAX_ITEMS) break;
            cap = cap * 2 > DM_MAX_ITEMS ? DM_MAX_ITEMS : cap * 2;
            narr = (DmItem *)realloc(arr, (size_t)cap * sizeof(DmItem));
            if (!narr) break;
            arr = narr;
            /* realloc 不清零：未激活条目的 mask/stroke 会是野指针，dm_clear 时 free 即崩溃 */
            memset(arr + g_n, 0, (size_t)(cap - g_n) * sizeof(DmItem));
        }
        copy = (char *)malloc((size_t)nx + 1);
        if (!copy) break;
        memcpy(copy, ftext, (size_t)nx);
        copy[nx] = 0;
        {
            /* 去掉文本里可能残留的换行/回车 */
            int k;
            for (k = 0; k < nx; k++) if (copy[k] == '\n' || copy[k] == '\r') copy[k] = ' ';
        }
        arr[g_n].time_ms = tms;
        arr[g_n].mode = mode;
        arr[g_n].color = (int)dm_atol(fc, nc) & 0xFFFFFF;
        arr[g_n].font_size = (int)dm_atol(ff, nf);
        arr[g_n].text = copy;
        g_n++;
    }
    g_items = arr;
    if (g_n > 1) qsort(g_items, (size_t)g_n, sizeof(DmItem), dm_cmp_time);
    g_cursor = 0;
    g_active_n = 0;
    memset(g_lane_free, 0, sizeof(g_lane_free));
    pthread_mutex_unlock(&g_mu);
}

void dm_clear(void) {
    pthread_mutex_lock(&g_mu);
    dm_clear_locked();
    pthread_mutex_unlock(&g_mu);
}

void dm_set_enabled(int on) {
    pthread_mutex_lock(&g_mu);
    g_enabled = on ? 1 : 0;
    pthread_mutex_unlock(&g_mu);
}

int dm_enabled(void) { return g_enabled; }

int dm_count(void) {
    int n;
    pthread_mutex_lock(&g_mu);
    n = g_n;
    pthread_mutex_unlock(&g_mu);
    return n;
}

static inline void blend_px(unsigned char *p, int r, int g, int b, int a) {
    if (a >= 255) { p[0] = (unsigned char)b; p[1] = (unsigned char)g; p[2] = (unsigned char)r; p[3] = 255; return; }
    {
        int inv = 255 - a;
        p[0] = (unsigned char)((p[0] * inv + b * a) / 255);
        p[1] = (unsigned char)((p[1] * inv + g * a) / 255);
        p[2] = (unsigned char)((p[2] * inv + r * a) / 255);
        p[3] = 255;
    }
}

static void dm_blit(DmItem *it, unsigned char *fb, int w, int h, int x0, int y0) {
    int x, y;
    int cr = (it->color >> 16) & 255, cg = (it->color >> 8) & 255, cb = it->color & 255;
    if (!it->mask) return;
    for (y = 0; y < it->mh; y++) {
        int yy = y0 + y;
        if (yy < 0 || yy >= h) continue;
        for (x = 0; x < it->mw; x++) {
            int xx = x0 + x;
            unsigned char *p;
            int m, s;
            if (xx < 0 || xx >= w) continue;
            m = it->mask[y * it->mw + x];
            if (!m) continue;
            p = fb + ((size_t)yy * (size_t)w + (size_t)xx) * 4u;
            blend_px(p, cr, cg, cb, m);
        }
        if (it->stroke) {
            for (x = 0; x < it->mw; x++) {
                int xx = x0 + x;
                unsigned char *p;
                int m, s;
                if (xx < 0 || xx >= w) continue;
                m = it->mask[y * it->mw + x];
                s = it->stroke[y * it->mw + x];
                if (!s || m >= 200) continue;
                p = fb + ((size_t)yy * (size_t)w + (size_t)xx) * 4u;
                blend_px(p, 0, 0, 0, 170);
            }
        }
    }
}

int dm_overlay_view(unsigned char *fb, int fw, int fh, int ox, int oy, int sw, int sh, long pos_ms) {
    int drew = 0, i;
    int lanes;
    if (!fb || fw <= 0 || fh <= 0 || sw <= 0 || sh <= 0) return 0;
    pthread_mutex_lock(&g_mu);
    if (!g_enabled || g_n == 0 || !dm_font_init()) { pthread_mutex_unlock(&g_mu); return 0; }
    lanes = (sh - 4) / DM_LANE_H;
    if (lanes < 1) lanes = 1;
    if (lanes > DM_MAX_LANES) lanes = DM_MAX_LANES;

    /* 激活到点的弹幕 */
    while (g_cursor < g_n && g_items[g_cursor].time_ms <= pos_ms) {
        DmItem *it = &g_items[g_cursor++];
        int px, tw, lane = -1, k;
        float speed;
        if (g_active_n >= DM_MAX_ACTIVE) continue;
        if (pos_ms - it->time_ms > 15000) continue;
        px = it->font_size > 0 ? it->font_size * sh / 430 : 15;
        if (px < 11) px = 11;
        if (px > 22) px = 22;
        if (!dm_render(it, px)) continue;
        tw = it->mw - 2 * DM_PAD;
        if (it->mode == 5 || it->mode == 4) {
            /* 顶部（5）用上方固定行，底部（4）用下方固定行 */
            if (it->mode == 5) {
                for (k = 0; k < lanes / 2 && k < 2; k++) {
                    if (g_lane_free[k] <= pos_ms) { lane = k; break; }
                }
            } else {
                for (k = 0; k < lanes / 2 && k < 2; k++) {
                    int l = lanes - 1 - k;
                    if (g_lane_free[l] <= pos_ms) { lane = l; break; }
                }
            }
        } else {
            speed = (float)sw * 0.26f;
            if (speed < 30.0f) speed = 30.0f;
            for (k = 0; k < lanes; k++) {
                if (g_lane_free[k] <= pos_ms) { lane = k; break; }
            }
        }
        if (lane < 0) { dm_release_runtime(it); continue; }
        it->lane = lane;
        if (it->mode == 5 || it->mode == 4) {
            speed = 0.0f;
            it->end_ms = it->time_ms + DM_FIXED_MS;
            /* 固定弹幕占半屏宽，给同轨道留足间隔 */
            g_lane_free[lane] = it->end_ms + 400;
        } else {
            float dur_ms;
            speed = (float)sw * 0.26f;
            if (speed < 30.0f) speed = 30.0f;
            dur_ms = (float)(sw + tw) * 1000.0f / speed;
            it->end_ms = it->time_ms + (long)dur_ms;
            g_lane_free[lane] = it->end_ms;
        }
        it->speed = speed;
        g_active[g_active_n++] = (int)(it - g_items);
    }

    /* 绘制并回收过期项 */
    for (i = 0; i < g_active_n; ) {
        DmItem *it = &g_items[g_active[i]];
        if (pos_ms >= it->end_ms) {
            dm_release_runtime(it);
            g_active[i] = g_active[--g_active_n];
            continue;
        }
        {
            int x0, y0 = 4 + it->lane * DM_LANE_H;
            if (it->mode == 4 || it->mode == 5) {
                x0 = (sw - it->mw) / 2;
            } else {
                float moved = (float)(pos_ms - it->time_ms) * it->speed / 1000.0f;
                x0 = (int)((float)sw - moved);
                if (x0 > sw || x0 + it->mw < 0) { i++; continue; }
            }
            dm_blit(it, fb, fw, fh, x0 - ox, y0 - oy);
            drew = 1;
        }
        i++;
    }
    pthread_mutex_unlock(&g_mu);
    return drew;
}

int dm_overlay(unsigned char *fb, int w, int h, long pos_ms) {
    return dm_overlay_view(fb, w, h, 0, 0, w, h, pos_ms);
}
