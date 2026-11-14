#ifndef PILIPALA_MEDIA_CONTROLS_H
#define PILIPALA_MEDIA_CONTROLS_H
#include <stddef.h>
#include <stdint.h>

/* s16le PCM 增益：只改写 writer 的临时副本，不改变采样数与音频时钟。 */
static void pcm_volume(unsigned char *data, size_t size, int percent) {
    if (percent == 100) return;
    for (size_t i = 0; i + 1 < size; i += 2) {
        int sample = (int16_t)((unsigned int)data[i] | ((unsigned int)data[i + 1] << 8));
        int value = sample * percent / 100;
        data[i] = (unsigned char)(value & 255);
        data[i + 1] = (unsigned char)((value >> 8) & 255);
    }
}

/* 在既有视频矩形内缩放；1x 调用方直接走 memcpy，避免常态额外计算。
 * 预计算横向映射，逐帧无浮点、无分配；放大居中裁切，缩小留黑边。 */
static void zoom_rgba(const uint32_t *src, uint32_t *dst, int width, int height, int percent) {
    int map[800];
    for (int x = 0; x < width; x++) map[x] = ((2 * x + 1 - width) * 100 + width * percent) / (2 * percent);
    for (int y = 0; y < height; y++) {
        int numerator = (2 * y + 1 - height) * 100 + height * percent;
        int sy = numerator / (2 * percent);
        for (int x = 0; x < width; x++) {
            int sx = map[x];
            int inside_x = (2 * x + 1 - width) * 100 + width * percent >= 0;
            dst[y * width + x] = numerator >= 0 && sy < height && inside_x && sx < width ? src[sy * width + sx] : 0;
        }
    }
}
#endif
