/* 真机（X7）硬解测试：从标准输入读 MPEG-TS，报告速度，可导出指定帧。
 * 用法：ffmpeg -ss 7 -i a.mp4 -an -c:v copy -muxdelay 0 -muxpreload 0 -output_ts_offset 100 \
 *          -f mpegts pipe:1 | hwbench avc|hevc <fps> [导出帧号 输出文件]
 *       hwbench avc|hevc <fps> stress <ts 文件> [轮数]
 * 构建：zig cc -target aarch64-linux-gnu.2.29 -O2 test/hw_decoder_bench.c -lpthread -ldl -lm */
#define _GNU_SOURCE 1
#include <stdio.h>
#include <sys/resource.h>
#include <time.h>
#include "../native/csrc/hw_decoder.h"

static double now(void) {
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec + t.tv_nsec / 1e9;
}

int main(int argc, char **argv) {
    static struct hw_decoder h;
    long n = 0, distinct = 0, want = argc > 4 ? atol(argv[3]) : -1;
    int prev = -1, fd;
    double t0 = now(), first = 0;
    unsigned char t;
    struct rusage u;
    if (argc < 3 || !hw_available()) { puts("hw unavailable"); return 2; }
    h.codec = strcmp(argv[1], "hevc") ? HW_CODEC_AVC : HW_CODEC_HEVC;
    h.fps = atoi(argv[2]);
    h.w = 254;
    h.h = 452;
    h.transpose = 2;
    if (argc > 4 && !strcmp(argv[3], "stress")) { /* 随机帧数处中途停止，模拟看到一半返回列表 */
        int rounds = argc > 5 ? atoi(argv[5]) : 30;
        srand((unsigned)time(NULL));
        for (int i = 0; i < rounds; i++) {
            long stop_at = rand() % 160, got = 0;
            fd = hw_start(&h, open(argv[4], O_RDONLY | O_CLOEXEC));
            if (fd < 0) { puts("start failed"); return 2; }
            while (got < stop_at && read(fd, &t, 1) == 1) { hw_release(&h, t & 0x7f); got++; }
            close(fd);
            hw_stop(&h);
            if (h.failed) { printf("round %d failed\n", i); return 1; }
        }
        hw_free(&h);
        printf("stress ok: %d rounds, %.0f ms each\n", rounds, (now() - t0) * 1000 / rounds);
        return 0;
    }
    fd = hw_start(&h, dup(0));
    if (fd < 0) { puts("start failed"); return 2; }
    while (read(fd, &t, 1) == 1) {
        if (t & HW_TOKEN_PREVIEW) {
            printf("preview after %.0fms\n", (now() - t0) * 1000);
            hw_release(&h, t & 0x7f);
            continue;
        }
        if (!n) first = now() - t0;
        if (t != prev) distinct++;
        if (n == want) {
            FILE *f = fopen(argv[4], "wb");
            fwrite(h.frames[t], 1, h.frame_bytes, f);
            fclose(f);
        }
        prev = t;
        n++;
        hw_release(&h, t);
    }
    {
        double d = now() - t0;
        getrusage(RUSAGE_SELF, &u);
        printf("out=%ld distinct=%ld decoded=%ld errors=%ld failed=%d first=%.0fms wall=%.2fs decode_fps=%.0f cpu=%.2fs rga=%.1fms/frame\n",
               n, distinct, h.decoded, h.errors, h.failed, first * 1000, d, h.decoded / d,
               u.ru_utime.tv_sec + u.ru_stime.tv_sec + (u.ru_utime.tv_usec + u.ru_stime.tv_usec) / 1e6,
               distinct ? h.convert_us / 1000.0 / distinct : 0);
    }
    hw_free(&h);
    return h.failed ? 1 : 0;
}
