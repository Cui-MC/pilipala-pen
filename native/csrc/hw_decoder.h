/* X7 (RK3562) 硬件解码。
 *
 * ffmpeg 子进程只负责下载和拆封装（-c copy → MPEG-TS），本模块的线程完成：
 *   TS → 一帧一个访问单元 → MPP 解码 → RGA 一次完成缩放 + 旋转 + 转 BGRA → 帧环。
 * 每输出一帧就往令牌管道写 1 字节（槽位号）。令牌读端充当 session.video_fd，
 * 所以 video_thread 的 poll / EOF / 断流重连逻辑不需要区分软硬解。
 *
 * 帧按固定帧率输出：第 n 帧对应 start + n/fps。源帧率低于输出帧率时重复上一帧
 * （只多发一个令牌，不拷贝），seek 落点之前的帧只解码不输出。
 *
 * 库在运行时加载；缺失、初始化或转换失败时 failed=1，由调用方回退到软解。 */
#ifndef PEN_HW_DECODER_H
#define PEN_HW_DECODER_H
#include <dlfcn.h>
#include <errno.h>
#include <fcntl.h>
#include <math.h>
#include <poll.h>
#include <pthread.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

#define HW_SLOTS 10
#define HW_TOKEN_PREVIEW 0x80 /* seek 落点之前的关键帧：先给画面反馈，不计入播放进度 */
/* ffmpeg 侧加 100 秒偏移：seek 时关键帧早于落点，时间戳为负会被 mpegts 复用器整体平移 */
#define HW_TS_OFFSET_SEC 100
#define HW_TS_OFFSET_STR "100"
#define HW_CODEC_AVC 7           /* MPP_VIDEO_CodingAVC */
#define HW_CODEC_HEVC 0x01000004 /* MPP_VIDEO_CodingHEVC */
#define HW_DEC_INFO_CHANGE_READY 0x00310003 /* MPP_DEC_SET_INFO_CHANGE_READY */
#define HW_DEC_SPLIT_MODE 0x00310005        /* MPP_DEC_SET_PARSER_SPLIT_MODE */
#define HW_RGA_NV12 0x0a00
#define HW_RGA_BGRA 0x0300

struct hw_mpi { /* MppApi */
    uint32_t size, version;
    int (*decode)(void *, void *, void **);
    int (*put_packet)(void *, void *);
    int (*get_frame)(void *, void **);
    void *unused[9];
    int (*reset)(void *);
    int (*control)(void *, int, void *);
    uint32_t reserved[16];
};
struct hw_rga_rect { int x, y, w, h, wstride, hstride, format, size; };
struct hw_rga { /* rga_info_t 的稳定前缀，其余字段清零 */
    int fd;
    void *vir, *phy;
    unsigned hnd;
    int format;
    struct hw_rga_rect rect;
    unsigned blend;
    int buffer_size, rotation, color, test_log, mmu;
    int colorkey[4];
    int scale_mode, color_space_mode, sync_mode;
    unsigned char rest[1024];
};

static struct {
    int state; /* 0=未加载 1=可用 -1=不可用 */
    int (*create)(void **, struct hw_mpi **);
    int (*init)(void *, int, int);
    int (*destroy)(void *);
    int (*packet_init)(void **, void *, size_t);
    void (*packet_set_pts)(void *, int64_t);
    int (*packet_set_eos)(void *);
    int (*packet_deinit)(void **);
    int (*frame_deinit)(void **);
    uint32_t (*width)(void *), (*height)(void *), (*hstride)(void *), (*vstride)(void *);
    uint32_t (*info_change)(void *), (*eos)(void *), (*errinfo)(void *), (*discard)(void *);
    int (*fmt)(void *);
    int64_t (*pts)(void *);
    void *(*buffer)(void *);
    int (*buffer_fd)(void *, const char *);
    int (*rga_init)(void);
    int (*rga_blit)(struct hw_rga *, struct hw_rga *, struct hw_rga *);
} hw_lib;
static pthread_mutex_t hw_lib_mu = PTHREAD_MUTEX_INITIALIZER;

static int hw_available(void) {
    pthread_mutex_lock(&hw_lib_mu);
    if (!hw_lib.state) {
        void *mpp = access("/dev/mpp_service", R_OK | W_OK) == 0 && access("/dev/rga", R_OK | W_OK) == 0
                        ? dlopen("librockchip_mpp.so.1", RTLD_NOW | RTLD_LOCAL) : NULL;
        void *rga = mpp ? dlopen("librga.so.2", RTLD_NOW | RTLD_LOCAL) : NULL;
        int ok = mpp && rga;
#define HW_SYM(lib, field, name) if (ok && !(*(void **)&hw_lib.field = dlsym(lib, name))) ok = 0
        HW_SYM(mpp, create, "mpp_create");
        HW_SYM(mpp, init, "mpp_init");
        HW_SYM(mpp, destroy, "mpp_destroy");
        HW_SYM(mpp, packet_init, "mpp_packet_init");
        HW_SYM(mpp, packet_set_pts, "mpp_packet_set_pts");
        HW_SYM(mpp, packet_set_eos, "mpp_packet_set_eos");
        HW_SYM(mpp, packet_deinit, "mpp_packet_deinit");
        HW_SYM(mpp, frame_deinit, "mpp_frame_deinit");
        HW_SYM(mpp, width, "mpp_frame_get_width");
        HW_SYM(mpp, height, "mpp_frame_get_height");
        HW_SYM(mpp, hstride, "mpp_frame_get_hor_stride");
        HW_SYM(mpp, vstride, "mpp_frame_get_ver_stride");
        HW_SYM(mpp, info_change, "mpp_frame_get_info_change");
        HW_SYM(mpp, eos, "mpp_frame_get_eos");
        HW_SYM(mpp, errinfo, "mpp_frame_get_errinfo");
        HW_SYM(mpp, discard, "mpp_frame_get_discard");
        HW_SYM(mpp, fmt, "mpp_frame_get_fmt");
        HW_SYM(mpp, pts, "mpp_frame_get_pts");
        HW_SYM(mpp, buffer, "mpp_frame_get_buffer");
        HW_SYM(mpp, buffer_fd, "mpp_buffer_get_fd_with_caller");
        HW_SYM(rga, rga_init, "c_RkRgaInit");
        HW_SYM(rga, rga_blit, "c_RkRgaBlit");
#undef HW_SYM
        if (ok) hw_lib.rga_init();
        hw_lib.state = ok ? 1 : -1;
    }
    int r = hw_lib.state > 0;
    pthread_mutex_unlock(&hw_lib_mu);
    return r;
}

struct hw_decoder {
    /* 参数 */
    int ts_fd, codec, fps, w, h, transpose;
    /* 帧环：refs = 解码线程持有的"上一帧" + 尚未消费的令牌数 */
    unsigned char *frames[HW_SLOTS];
    size_t frame_bytes;
    int refs[HW_SLOTS];
    long serial[HW_SLOTS]; /* 每转换一帧换一个号：槽位会复用，判断"同一画面"要看它 */
    pthread_mutex_t mu;
    pthread_cond_t cv;
    /* 运行状态 */
    pthread_t th;
    int started, token_fd, last;
    long next, count;
    int previewed, max_tid;
    _Atomic int stop, failed;
    _Atomic long decoded, errors, convert_us; /* 诊断：已解帧数、坏帧数、RGA 累计耗时 */
    void *ctx;
    struct hw_mpi *mpi;
};

static int hw_acquire(struct hw_decoder *h) {
    int got = -1;
    pthread_mutex_lock(&h->mu);
    while (got < 0 && !h->stop) {
        for (int i = 0; i < HW_SLOTS && got < 0; i++)
            if (h->refs[i] == 0) got = i;
        if (got < 0) pthread_cond_wait(&h->cv, &h->mu);
    }
    if (got >= 0) h->refs[got] = 1;
    pthread_mutex_unlock(&h->mu);
    return got;
}

static void hw_release(struct hw_decoder *h, int slot) {
    if (slot < 0 || slot >= HW_SLOTS) return;
    pthread_mutex_lock(&h->mu);
    if (h->refs[slot] > 0 && --h->refs[slot] == 0) pthread_cond_signal(&h->cv);
    pthread_mutex_unlock(&h->mu);
}

static int hw_token(struct hw_decoder *h, int slot, int flag) {
    unsigned char t = (unsigned char)(slot | flag);
    ssize_t r;
    pthread_mutex_lock(&h->mu);
    h->refs[slot]++;
    pthread_mutex_unlock(&h->mu);
    do { r = write(h->token_fd, &t, 1); } while (r < 0 && errno == EINTR);
    if (!flag) h->next++;
    return r == 1 ? 0 : -1;
}

static int hw_convert(struct hw_decoder *h, void *frame, void *buffer, unsigned char *dst) {
    struct hw_rga a, b;
    int w = (int)hw_lib.width(frame), ht = (int)hw_lib.height(frame);
    memset(&a, 0, sizeof(a));
    memset(&b, 0, sizeof(b));
    a.fd = hw_lib.buffer_fd(buffer, "pen");
    a.mmu = b.mmu = 1;
    a.rotation = h->transpose == 2 ? 0x07 : 0x04; /* ffmpeg transpose=2 即逆时针 90° = ROT_270 */
    a.rect = (struct hw_rga_rect){ 0, 0, w & ~1, ht & ~1, (int)hw_lib.hstride(frame), (int)hw_lib.vstride(frame), HW_RGA_NV12, 0 };
    b.fd = -1;
    b.vir = dst;
    b.rect = (struct hw_rga_rect){ 0, 0, h->w, h->h, h->w, h->h, HW_RGA_BGRA, 0 };
    b.color_space_mode = 3; /* YUV→RGB BT.709 limited */
    struct timespec t0, t1;
    int rc;
    if (a.fd < 0) return -1;
    clock_gettime(CLOCK_MONOTONIC, &t0);
    rc = hw_lib.rga_blit(&a, &b, NULL);
    clock_gettime(CLOCK_MONOTONIC, &t1);
    h->convert_us += (t1.tv_sec - t0.tv_sec) * 1000000L + (t1.tv_nsec - t0.tv_nsec) / 1000;
    return rc;
}

/* 返回 0=继续，-1=无法继续（消费端已关闭或转换失败） */
static int hw_emit(struct hw_decoder *h, void *frame, void *buffer) {
    double ms = (double)(hw_lib.pts(frame) - (int64_t)HW_TS_OFFSET_SEC * 90000) / 90.0;
    long k = lround(ms * h->fps / 1000.0);
    int slot;
    h->decoded++;
    if (k < 0 && !h->previewed && h->next == 0) {
        h->previewed = 1;
        if ((slot = hw_acquire(h)) < 0) return -1;
        if (hw_convert(h, frame, buffer, h->frames[slot]) != 0) { h->failed = 1; return -1; }
        h->serial[slot] = ++h->count;
        if (hw_token(h, slot, HW_TOKEN_PREVIEW) != 0) return -1;
        hw_release(h, slot);
        return 0;
    }
    if (k < h->next) return 0;
    if (k - h->next > 10L * h->fps) k = h->next; /* 时间戳跳变：不补帧 */
    slot = hw_acquire(h);
    if (slot < 0) return -1;
    if (hw_convert(h, frame, buffer, h->frames[slot]) != 0) {
        h->failed = 1;
        return -1;
    }
    h->serial[slot] = ++h->count;
    while (h->next < k)
        if (hw_token(h, h->last >= 0 ? h->last : slot, 0) != 0) return -1;
    if (hw_token(h, slot, 0) != 0) return -1;
    if (h->last >= 0) hw_release(h, h->last);
    h->last = slot;
    return 0;
}

/* 取走所有已解出的帧。返回 0=暂无更多，1=流结束，-1=停止 */
static int hw_drain(struct hw_decoder *h) {
    for (;;) {
        void *f = NULL;
        int rc = 0;
        if (h->stop) return -1;
        if (h->mpi->get_frame(h->ctx, &f) != 0 || !f) return 0;
        if (hw_lib.info_change(f)) {
            if ((hw_lib.fmt(f) & 0xfffff) != 0) { /* 只支持 8 位 NV12 */
                h->failed = 1;
                rc = -1;
            } else {
                h->mpi->control(h->ctx, HW_DEC_INFO_CHANGE_READY, NULL);
            }
        } else {
            void *b = hw_lib.buffer(f);
            if (b && !hw_lib.discard(f) && !hw_lib.errinfo(f)) rc = hw_emit(h, f, b);
            else if (b) h->errors++;
            if (!rc && hw_lib.eos(f)) rc = 1;
        }
        hw_lib.frame_deinit(&f);
        if (rc) return rc;
    }
}

/* 非参考帧：丢掉不影响其他帧解码。seek 后从关键帧追到落点时用它省掉约一半解码量 */
static int hw_disposable(struct hw_decoder *h, const unsigned char *d, size_t n) {
    for (size_t i = 0; i + 4 < n && i < 4096; i++) {
        int type;
        if (d[i] || d[i + 1] || d[i + 2] != 1) continue;
        if (h->codec == HW_CODEC_AVC) {
            type = d[i + 3] & 31;
            if (type >= 1 && type <= 5) return type == 1 && !(d[i + 3] & 0x60);
        } else {
            type = d[i + 3] >> 1 & 63;
            if (type < 32) {
                int tid = (d[i + 4] & 7) - 1;
                if (tid > h->max_tid) h->max_tid = tid;
                return type <= 14 && !(type & 1) && tid == h->max_tid;
            }
        }
        i += 3;
    }
    return 0;
}

static int hw_send(struct hw_decoder *h, unsigned char *data, size_t size, int64_t pts, int eos) {
    void *p = NULL;
    int rc = 0;
    /* 留 100ms 余量：帧率换算的取整不该误删落点附近的帧 */
    if (!eos && hw_disposable(h, data, size) && pts < (int64_t)HW_TS_OFFSET_SEC * 90000 - 9000) return hw_drain(h);
    if (hw_lib.packet_init(&p, data, size) != 0) return -1;
    hw_lib.packet_set_pts(p, pts);
    if (eos) hw_lib.packet_set_eos(p);
    while (rc == 0 && h->mpi->put_packet(h->ctx, p) != 0) {
        rc = hw_drain(h);
        if (rc == 0) usleep(1000);
    }
    hw_lib.packet_deinit(&p);
    return rc < 0 ? -1 : hw_drain(h);
}

static void *hw_thread(void *arg) {
    struct hw_decoder *h = (struct hw_decoder *)arg;
    static const size_t TS = 188;
    unsigned char *in = (unsigned char *)malloc(TS * 256), *au = NULL;
    size_t have = 0, len = 0, cap = 0;
    int64_t pts = 0;
    int rc = 0, split = 0, eof = 0, ready = 0;
    if (!in || hw_lib.create(&h->ctx, &h->mpi) != 0 || !h->mpi) { h->failed = 1; goto out; }
    h->mpi->control(h->ctx, HW_DEC_SPLIT_MODE, &split); /* 每个包就是完整访问单元 */
    if (hw_lib.init(h->ctx, 0, h->codec) != 0) { h->failed = 1; goto out; }
    ready = 1;
    while (!h->stop && !eof && rc == 0) {
        struct pollfd p = { h->ts_fd, POLLIN, 0 };
        int pr = poll(&p, 1, 20);
        ssize_t n;
        size_t off = 0;
        if (pr <= 0) { /* 网络慢：把解码器里剩下的帧先送出去 */
            if (pr < 0 && errno != EINTR) break;
            rc = hw_drain(h);
            continue;
        }
        n = read(h->ts_fd, in + have, TS * 256 - have);
        if (n < 0) { if (errno == EINTR || errno == EAGAIN) continue; break; }
        if (n == 0) eof = 1;
        have += (size_t)(n > 0 ? n : 0);
        for (; rc == 0 && have - off >= TS; off += TS) {
            const unsigned char *t = in + off, *d = t + 4;
            int pid = (t[1] & 0x1f) << 8 | t[2];
            size_t dl;
            if (t[0] != 0x47) { h->failed = 1; rc = -1; break; }
            if (pid != 0x100 || !(t[3] & 0x10)) continue;
            if (t[3] & 0x20) d += 1 + d[0];
            if (d >= t + TS) continue;
            dl = (size_t)(t + TS - d);
            if (t[1] & 0x40) { /* 新的 PES：上一个访问单元已完整 */
                size_t hdr;
                if (len) rc = hw_send(h, au, len, pts, 0);
                len = 0;
                if (dl < 14 || d[0] || d[1] || d[2] != 1) continue;
                if (d[7] & 0x80)
                    pts = ((int64_t)(d[9] >> 1 & 7) << 30) | (int64_t)d[10] << 22 | (int64_t)(d[11] >> 1) << 15 |
                          (int64_t)d[12] << 7 | d[13] >> 1;
                hdr = 9u + d[8];
                if (hdr > dl) continue;
                d += hdr;
                dl -= hdr;
            }
            if (len + dl > cap) {
                size_t want = cap ? cap * 2 : 256 * 1024;
                unsigned char *q = (unsigned char *)realloc(au, want);
                if (!q) { h->failed = 1; rc = -1; break; }
                au = q;
                cap = want;
            }
            memcpy(au + len, d, dl);
            len += dl;
        }
        have -= off < have ? off : have;
        if (have) memmove(in, in + off, have);
    }
    if (!h->stop && rc == 0) { /* 正常播完：送出最后一帧并清空解码器 */
        if (len) rc = hw_send(h, au, len, pts, 0);
        if (rc == 0) rc = hw_send(h, au, 0, pts, 1);
        for (int i = 0; rc == 0 && i < 100; i++) { usleep(5000); rc = hw_drain(h); }
    }
out:
    if (h->ctx) {
        /* 必须先 reset：本机 MPP 在仍持有参考帧时直接 destroy，会在 h265d_deinit 里访问已释放的锁 */
        if (ready) h->mpi->reset(h->ctx);
        hw_lib.destroy(h->ctx);
    }
    h->ctx = NULL;
    h->mpi = NULL;
    free(in);
    free(au);
    close(h->token_fd); /* 消费端读完剩余令牌后得到 EOF */
    return NULL;
}

/* 启动解码线程；成功返回令牌管道读端，并接管 ts_fd */
static int hw_start(struct hw_decoder *h, int ts_fd) {
    int p[2];
    size_t bytes = (size_t)h->w * (size_t)h->h * 4u;
    if (h->frame_bytes != bytes) {
        for (int i = 0; i < HW_SLOTS; i++) {
            free(h->frames[i]);
            h->frames[i] = NULL;
        }
        h->frame_bytes = 0;
        for (int i = 0; i < HW_SLOTS; i++)
            if (posix_memalign((void **)&h->frames[i], 4096, (bytes + 4095) & ~(size_t)4095) != 0) return -1;
        h->frame_bytes = bytes;
    }
    if (pipe2(p, O_CLOEXEC) != 0) return -1;
    pthread_mutex_init(&h->mu, NULL);
    pthread_cond_init(&h->cv, NULL);
    memset(h->refs, 0, sizeof(h->refs));
    h->ts_fd = ts_fd;
    h->token_fd = p[1];
    h->last = -1;
    h->next = h->count = 0;
    h->previewed = h->max_tid = 0;
    h->stop = h->failed = 0;
    h->decoded = h->errors = h->convert_us = 0;
    if (pthread_create(&h->th, NULL, hw_thread, h) != 0) {
        close(p[0]);
        close(p[1]);
        return -1;
    }
    h->started = 1;
    return p[0];
}

static void hw_stop(struct hw_decoder *h) {
    if (!h->started) return;
    pthread_mutex_lock(&h->mu);
    h->stop = 1;
    pthread_cond_broadcast(&h->cv);
    pthread_mutex_unlock(&h->mu);
    pthread_join(h->th, NULL);
    h->started = 0;
    close(h->ts_fd);
    h->ts_fd = -1;
}

static void hw_free(struct hw_decoder *h) {
    hw_stop(h);
    for (int i = 0; i < HW_SLOTS; i++) {
        free(h->frames[i]);
        h->frames[i] = NULL;
    }
    h->frame_bytes = 0;
}
#endif
