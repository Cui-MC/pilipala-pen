#ifndef PEN_X7_PANEL_H
#define PEN_X7_PANEL_H

#include <stddef.h>
#include <stdint.h>

/* X7 960x266, rotated 270 degrees, physical strip starts at column 107.
 * The player sidebar has a uniform gutter at logical x=210..242.
 * Compare colors within each column so the theme need not be known.
 * If video overlaps a probe, it cannot serve as a UI reference. */
static int pen_panel_visible(const unsigned char *pixels, uint32_t pitch,
                             int video_y, int video_h) {
    int votes = 0;
    for (int x = 210; x <= 242; x += 16) {
        int row = 959 - x;
        if (row >= video_y && row < video_y + video_h) return 0;
        const volatile uint32_t *p =
            (const volatile uint32_t *)(pixels + (size_t)row * pitch) + 107;
        uint32_t top = p[3] & 0xffffff;
        if (top != (p[56] & 0xffffff) || top != (p[124] & 0xffffff) ||
            top != (p[216] & 0xffffff)) {
            ++votes;
        }
    }
    return votes >= 2;
}

#endif
