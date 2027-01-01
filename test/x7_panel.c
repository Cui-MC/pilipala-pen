#include <assert.h>
#include <string.h>
#include "../native/csrc/x7_panel.h"

/* Include padding to catch assumptions about the DRM row stride. */
static uint32_t fb[960][496];
static int covered(void) {
    return pen_panel_visible((const unsigned char *)fb, sizeof fb[0], 254, 452);
}

int main(void) {
    memset(fb, 0x18, sizeof fb);
    assert(!covered());
    fb[959 - 210][107 + 3] ^= 0xff000000;
    assert(!covered()); /* alpha only */
    fb[959 - 226][107 + 56] = 0;
    assert(!covered()); /* one noisy column */
    fb[959 - 242][107 + 216] = 0;
    assert(covered());
    assert(!pen_panel_visible((const unsigned char *)fb, sizeof fb[0], 0, 960));
    memset(fb, 0xff, sizeof fb);
    assert(!covered()); /* panel dismissed, light theme */
    return 0;
}
