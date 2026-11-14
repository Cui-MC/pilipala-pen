#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "../native/csrc/media_controls.h"

int main(void) {
    unsigned char samples[] = { 0xff, 0x7f, 0x00, 0x80, 0x10, 0x27, 0xf0, 0xd8 };
    unsigned char copy[sizeof(samples)];
    memcpy(copy, samples, sizeof(samples));
    pcm_volume(copy, sizeof(copy), 100);
    assert(memcmp(copy, samples, sizeof(copy)) == 0);
    pcm_volume(copy, sizeof(copy), 50);
    assert((int16_t)(copy[0] | copy[1] << 8) == 16383);
    assert((int16_t)(copy[2] | copy[3] << 8) == -16384);
    assert((int16_t)(copy[4] | copy[5] << 8) == 5000);
    assert((int16_t)(copy[6] | copy[7] << 8) == -5000);
    pcm_volume(copy, sizeof(copy), 0);
    for (size_t i = 0; i < sizeof(copy); i++) assert(copy[i] == 0);

    uint32_t src[16], dst[18];
    for (int i = 0; i < 16; i++) src[i] = (uint32_t)i + 1;
    dst[0] = dst[17] = 0xdeadbeef;
    zoom_rgba(src, dst + 1, 4, 4, 100);
    assert(memcmp(src, dst + 1, sizeof(src)) == 0);
    zoom_rgba(src, dst + 1, 4, 4, 200);
    assert(dst[1] == src[5] && dst[16] == src[10]);
    zoom_rgba(src, dst + 1, 4, 4, 50);
    assert(dst[1] == 0 && dst[16] == 0);
    assert(dst[6] == src[5]);
    assert(dst[0] == 0xdeadbeef && dst[17] == 0xdeadbeef);

    // Odd dimensions and all supported settings must stay within the output allocation.
    uint32_t odd_src[15], odd_dst[17];
    for (int i = 0; i < 15; i++) odd_src[i] = i + 1;
    odd_dst[0] = odd_dst[16] = 0xdeadbeef;
    const int levels[] = { 75, 100, 125, 150 };
    for (int i = 0; i < 4; i++) {
        zoom_rgba(odd_src, odd_dst + 1, 3, 5, levels[i]);
        assert(odd_dst[0] == 0xdeadbeef && odd_dst[16] == 0xdeadbeef);
        for (int j = 1; j <= 15; j++) assert(odd_dst[j] <= 15);
    }
    puts("PCM gain and centered zoom tests passed");
    return 0;
}
