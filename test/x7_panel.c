#include <assert.h>
#include <string.h>
#include "../native/csrc/x7_panel.h"
static uint32_t fb[960][496];
static int edge(void) {
    return pen_visible_start((const unsigned char *)fb, sizeof fb[0], 254, 452);
}
int main(void) {
    memset(fb, 0x18, sizeof fb);
    assert(edge() == 107);
    fb[959-210][107+3] ^= 0xff000000;
    assert(edge() == 107);
    fb[959-226][107+56] = 0;
    assert(edge() == 107);
    for (int depth = 1; depth < 253; depth++) {
        for (int i = 0; i < 3; ++i) fb[959-210-16*i][106+depth] = 0x403231;
        assert(edge() == 107 + depth);
    }
    for (int i = 0; i < 3; ++i)
        memset(&fb[959-210-16*i][107+258], 0, 8 * sizeof(uint32_t));
    assert(edge() == 373);
    assert(pen_visible_start((const unsigned char *)fb, sizeof fb[0], 0, 960) == 107);
    memset(fb, 0xff, sizeof fb);
    assert(edge() == 107);
    return 0;
}
