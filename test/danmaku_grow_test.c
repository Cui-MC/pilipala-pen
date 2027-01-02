/* 回归：弹幕超过 256 条触发 realloc 扩容后，未激活条目的 mask/stroke 必须为 NULL，
 * 否则 dm_clear() 会 free 野指针，整个 miniapp 崩溃（返回列表时）。
 * realloc 被替换为"新增区域填 0xA5"，让缺陷必现。
 * 构建：zig cc -target aarch64-linux-musl -static -Inative/third_party test/danmaku_grow_test.c -lm */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <malloc.h>
static void *poison_realloc(void *p, size_t n) {
    size_t old = malloc_usable_size(p);
    unsigned char *q = malloc(n);
    if (!q) return NULL;
    memset(q, 0xA5, n);
    memcpy(q, p, old < n ? old : n);
    free(p);
    return q;
}
#define realloc poison_realloc
#include "../native/csrc/danmaku.c"

int main(void) {
    static const int sizes[] = { 1, 255, 256, 257, 911, 2100, 12000, 13000 };
    static char text[13000 * 32];
    for (size_t t = 0; t < sizeof(sizes) / sizeof(sizes[0]); t++) {
        int off = 0, want = sizes[t] > DM_MAX_ITEMS ? DM_MAX_ITEMS : sizes[t];
        for (int i = 0; i < sizes[t]; i++)
            off += sprintf(text + off, "%d\t1\t16777215\t25\tdm%d\n", (sizes[t] - i) * 10, i);
        dm_set(text, off);
        if (dm_count() != want) { printf("FAIL count %d != %d\n", dm_count(), want); return 1; }
        for (int i = 0; i < g_n; i++)
            if (g_items[i].mask || g_items[i].stroke) {
                printf("FAIL n=%d item %d has uninitialized pointers\n", sizes[t], i);
                return 1;
            }
        dm_clear();
    }
    puts("danmaku grow: passed");
    return 0;
}
