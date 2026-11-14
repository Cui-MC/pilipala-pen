/* Read-only capture of the same DRM scanout selected by the player backend.
 * zig cc -target aarch64-linux-gnu.2.31 -O2 tools/drm_capture.c -ldl -o drm_capture
 * Device: ./drm_capture /tmp/pilipala-screen.raw
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <fcntl.h>
#include <unistd.h>
#include <sys/mman.h>

static struct {
    int fd, line_length, bpp, xres_virtual, yres_virtual, visible_h, buffers;
    size_t map_len;
    unsigned char *map;
} g_fb;

static int read_text_file(const char *name, char *buffer, int size) {
    int fd = open(name, O_RDONLY);
    if (fd < 0) return -1;
    int count = read(fd, buffer, size - 1);
    close(fd);
    if (count <= 0) return -1;
    buffer[count] = 0;
    return count;
}

#include "../native/csrc/drm_display.h"

int main(int argc, char **argv) {
    if (argc != 2) { fprintf(stderr, "usage: drm_capture output.raw\n"); return 2; }
    if (pb_drm_open() != 0) { fprintf(stderr, "No mappable linear DRM scanout\n"); return 1; }
    FILE *output = fopen(argv[1], "wb");
    if (!output) return 1;
    size_t count = fwrite(g_fb.map, 1, g_fb.map_len, output);
    fclose(output);
    printf("fb=%u width=%d height=%d stride=%d bytes=%zu viewport-offset=%d,%d\n",
        pb_drm_fb_id, g_fb.xres_virtual, g_fb.yres_virtual, g_fb.line_length, count, pb_drm_x, pb_drm_y);
    munmap(g_fb.map, g_fb.map_len);
    close(g_fb.fd);
    return count == g_fb.map_len ? 0 : 1;
}
