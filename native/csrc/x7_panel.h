#ifndef PEN_X7_PANEL_H
#define PEN_X7_PANEL_H
#include <stddef.h>
#include <stdint.h>

/* Physical columns [107,373) run from logical top to bottom. The panel
 * slides over a flat gutter in the player. Find the start of the exposed
 * suffix, rather than suppressing the whole video for a partial panel. */
static int pen_edge(const volatile uint32_t *p) {
    const uint32_t mask = 0xffffff;
    uint32_t bg = p[265] & mask;
    if ((p[0] & mask) == bg && (p[132] & mask) == bg &&
        (p[248] & mask) == bg) return 0;
    int i = 264;
    while (i >= 0 && (p[i] & mask) == bg) --i;
    /* Fully open panel has a small black strip under the controls. */
    return i >= 252 ? 266 : i + 1;
}

static int pen_visible_start(const unsigned char *pixels, uint32_t pitch,
                             int video_y, int video_h) {
    int edge[3];
    for (int i = 0; i < 3; i++) {
        int row = 959 - (210 + i * 16);
        if (row >= video_y && row < video_y + video_h) return 107;
        edge[i] = pen_edge((const volatile uint32_t *)
                          (pixels + (size_t)row * pitch) + 107);
    }
    int a = edge[0], b = edge[1], c = edge[2];
    int lo = a < b ? a : b, hi = a > b ? a : b;
    return 107 + (c < lo ? lo : c > hi ? hi : c);
}
#endif
