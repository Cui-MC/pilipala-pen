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
#define DM_MAX_ITEMS 30000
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
static long g_last_pos = 0; /* 上一帧的播放位置：识别 seek，并让新分段不重放已过去的弹幕 */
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
    g_last_pos = 0;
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
        int nt, nm, nc, nf, nx, mode;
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
        if (nx <= 0) continue;
        if (nx > DM_TEXT_CAP) { /* 在完整字符边界截断，而不是整条丢掉 */
            nx = DM_TEXT_CAP;
            while (nx && ((unsigned char)ftext[nx] & 0xC0) == 0x80) nx--;
        }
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

/* 该时刻没有任何弹幕需要画：画面不变时可以整帧跳过重绘 */
int dm_idle(long pos_ms) {
    int r;
    pthread_mutex_lock(&g_mu);
    r = !g_enabled || (g_active_n == 0 && (g_cursor >= g_n || g_items[g_cursor].time_ms > pos_ms));
    pthread_mutex_unlock(&g_mu);
    return r;
}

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

/* 逻辑坐标 (x, y) 的像素地址 = base + x*dx + y*dy；同一套绘制代码覆盖横屏和物理竖屏 */
struct dm_surface { unsigned char *base; ptrdiff_t dx, dy; int w, h; };

static void dm_blit(DmItem *it, const struct dm_surface *f, int x0, int y0) {
    int cr = (it->color >> 16) & 255, cg = (it->color >> 8) & 255, cb = it->color & 255;
    int xa = x0 < 0 ? -x0 : 0, xb = x0 + it->mw > f->w ? f->w - x0 : it->mw;
    int ya = y0 < 0 ? -y0 : 0, yb = y0 + it->mh > f->h ? f->h - y0 : it->mh;
    if (!it->mask || !it->stroke) return;
    for (int y = ya; y < yb; y++) {
        const unsigned char *mask = it->mask + (size_t)y * it->mw, *stroke = it->stroke + (size_t)y * it->mw;
        unsigned char *p = f->base + (ptrdiff_t)(x0 + xa) * f->dx + (ptrdiff_t)(y0 + y) * f->dy;
        for (int x = xa; x < xb; x++, p += f->dx) {
            if (!stroke[x]) continue; /* 描边是字形的膨胀，必然包含字形本身 */
            /* 先描边后填字：小字号笔画的覆盖率多在 200 以下，反过来画会把字本身涂黑 */
            if (mask[x] < 255) blend_px(p, 0, 0, 0, 170);
            if (mask[x]) blend_px(p, cr, cg, cb, mask[x]);
        }
    }
}

/* 位置倒退（seek、循环）时重新定位游标；不处理的话，要等播放追回原处才会再出现弹幕 */
static void dm_rewind_locked(long pos_ms) {
    int lo = 0, hi = g_n;
    for (int i = 0; i < g_active_n; i++) dm_release_runtime(&g_items[g_active[i]]);
    g_active_n = 0;
    memset(g_lane_free, 0, sizeof(g_lane_free));
    while (lo < hi) {
        int mid = (lo + hi) / 2;
        if (g_items[mid].time_ms < pos_ms) lo = mid + 1;
        else hi = mid;
    }
    g_cursor = lo;
}

static int dm_draw(const struct dm_surface *f, int ox, int oy, int sw, int sh, long pos_ms) {
    int drew = 0, i;
    int lanes;
    if (!f->base || f->w <= 0 || f->h <= 0 || sw <= 0 || sh <= 0) return 0;
    pthread_mutex_lock(&g_mu);
    if (!g_enabled || g_n == 0 || !dm_font_init()) { pthread_mutex_unlock(&g_mu); return 0; }
    if (pos_ms + 1000 < g_last_pos) dm_rewind_locked(pos_ms);
    g_last_pos = pos_ms;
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
            dm_blit(it, f, x0 - ox, y0 - oy);
            drew = 1;
        }
        i++;
    }
    pthread_mutex_unlock(&g_mu);
    return drew;
}

int dm_overlay_view(unsigned char *fb, int fw, int fh, int ox, int oy, int sw, int sh, long pos_ms) {
    struct dm_surface f = { fb, 4, (ptrdiff_t)fw * 4, fw, fh };
    return dm_draw(&f, ox, oy, sw, sh, pos_ms);
}

int dm_overlay(unsigned char *fb, int w, int h, long pos_ms) {
    return dm_overlay_view(fb, w, h, 0, 0, w, h, pos_ms);
}

/* 逻辑 (x 左→右, y 上→下) ↔ 物理 (列 = y, 行 = h-1-x) */
int dm_overlay_portrait(unsigned char *fb, int w, int h, long pos_ms) {
    struct dm_surface f = { fb ? fb + (size_t)(h - 1) * (size_t)w * 4u : NULL, -(ptrdiff_t)w * 4, 4, h, w };
    return dm_draw(&f, 0, 0, h, w, pos_ms);
}

/* ---------------- seg.so 分段（protobuf）----------------
 * DmSegMobileReply.elems = 1；DanmakuElem: progress=2 mode=3 fontsize=4 color=5 content=7。
 * 一段约 1MB、数千条：在 JS 里逐字节解析要卡住界面线程一秒以上，这里只需几毫秒。 */
static const unsigned char *pb_varint(const unsigned char *p, const unsigned char *end, unsigned long long *v) {
    unsigned long long r = 0;
    for (int shift = 0; p < end && shift < 70; shift += 7) {
        unsigned char c = *p++;
        if (shift < 64) r |= (unsigned long long)(c & 0x7f) << shift;
        if (!(c & 0x80)) { *v = r; return p; }
    }
    return NULL;
}

/* 读一个字段；返回下一个字段的位置，NULL = 数据损坏。长度类型的内容在 [*s, *s + *n) */
static const unsigned char *pb_field(const unsigned char *p, const unsigned char *end, int *field, int *wire,
                                     unsigned long long *v, const unsigned char **s, size_t *n) {
    unsigned long long tag;
    if (!(p = pb_varint(p, end, &tag))) return NULL;
    *field = (int)(tag >> 3);
    *wire = (int)(tag & 7);
    if (*wire == 0) return pb_varint(p, end, v);
    if (*wire == 1) return end - p >= 8 ? p + 8 : NULL;
    if (*wire == 5) return end - p >= 4 ? p + 4 : NULL;
    if (*wire != 2 || !(p = pb_varint(p, end, v)) || *v > (unsigned long long)(end - p)) return NULL;
    *s = p;
    *n = (size_t)*v;
    return p + *n;
}

/* 控制字符换成空格、去掉首尾空白，并在完整字符边界截到 DM_TEXT_CAP 字节 */
static char *dm_clean_text(const unsigned char *s, size_t n) {
    char *out;
    size_t k = 0;
    while (n && s[0] <= ' ') { s++; n--; }
    while (n && s[n - 1] <= ' ') n--;
    if (n > DM_TEXT_CAP) {
        n = DM_TEXT_CAP;
        while (n && (s[n] & 0xC0) == 0x80) n--;
    }
    if (!n || !(out = (char *)malloc(n + 1))) return NULL;
    for (size_t i = 0; i < n; i++) out[k++] = s[i] < ' ' ? ' ' : (char)s[i];
    out[k] = 0;
    return out;
}

int dm_add_segment(const unsigned char *data, size_t len) {
    const unsigned char *p = data, *end = data + len;
    DmItem *fresh = NULL;
    int n = 0, cap = 0, rc;
    while (p && p < end) {
        const unsigned char *s = NULL, *q, *qe;
        unsigned long long v = 0;
        size_t sn = 0;
        int field, wire;
        long long t = 0;
        int mode = 1, size = 25;
        unsigned color = 0xffffff;
        const unsigned char *text = NULL;
        size_t tn = 0;
        if (!(p = pb_field(p, end, &field, &wire, &v, &s, &sn))) break;
        if (field != 1 || wire != 2) continue;
        for (q = s, qe = s + sn; q && q < qe;) {
            const unsigned char *fs = NULL;
            size_t fn = 0;
            if (!(q = pb_field(q, qe, &field, &wire, &v, &fs, &fn))) break;
            if (wire == 0 && field == 2) t = (long long)v;
            else if (wire == 0 && field == 3) mode = (int)v;
            else if (wire == 0 && field == 4) size = (int)v;
            else if (wire == 0 && field == 5) color = (unsigned)v & 0xffffff;
            else if (wire == 2 && field == 7) { text = fs; tn = fn; }
        }
        if (!text || mode < 1 || mode > 6 || t < 0 || t > 6LL * 3600 * 1000) continue;
        if (n == cap) {
            int want = cap ? cap * 2 : 512;
            DmItem *q2 = (DmItem *)realloc(fresh, (size_t)want * sizeof(DmItem));
            if (!q2) break;
            fresh = q2;
            cap = want;
        }
        memset(&fresh[n], 0, sizeof(DmItem));
        if (!(fresh[n].text = dm_clean_text(text, tn))) continue;
        fresh[n].time_ms = (long)t;
        fresh[n].mode = mode;
        fresh[n].color = (int)color;
        fresh[n].font_size = size < 12 ? 12 : size > 40 ? 40 : size;
        n++;
    }
    if (!n) { free(fresh); return 0; }

    pthread_mutex_lock(&g_mu);
    if (g_n + n > DM_MAX_ITEMS) { /* 超长视频：丢弃早已放完的弹幕，给后面的分段腾位置 */
        int keep = 0;
        dm_rewind_locked(g_last_pos);
        for (int i = 0; i < g_n; i++) {
            if (g_items[i].time_ms < g_last_pos - 30000) free(g_items[i].text);
            else g_items[keep++] = g_items[i];
        }
        g_n = keep;
    }
    while (n > 0 && g_n + n > DM_MAX_ITEMS) free(fresh[--n].text);
    rc = n;
    if (n) {
        DmItem *all = (DmItem *)realloc(g_items, (size_t)(g_n + n) * sizeof(DmItem));
        if (!all) {
            while (n > 0) free(fresh[--n].text);
            rc = -1;
        } else {
            g_items = all;
            memcpy(g_items + g_n, fresh, (size_t)n * sizeof(DmItem));
            g_n += n;
            /* 正在显示的条目靠位图识别：排序会移动它们，之后重建索引 */
            qsort(g_items, (size_t)g_n, sizeof(DmItem), dm_cmp_time);
            g_active_n = 0;
            g_cursor = 0;
            for (int i = 0; i < g_n; i++) {
                if (g_items[i].mask && g_active_n < DM_MAX_ACTIVE) g_active[g_active_n++] = i;
                if (g_items[i].time_ms <= g_last_pos) g_cursor = i + 1;
            }
        }
    }
    pthread_mutex_unlock(&g_mu);
    free(fresh);
    return rc;
}
