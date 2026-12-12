/* Write an MT touch tap/swipe into the panel input node.
 * zig cc -target aarch64-linux-gnu.2.31 -O2 tools/touch_inject.c -o touch_inject
 * Device: ./touch_inject X Y          (tap)
 *         ./touch_inject X1 Y1 X2 Y2  (swipe)
 */
#include <fcntl.h>
#include <linux/input.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/time.h>
#include <unistd.h>

#define NODE "/dev/input/event4"

static void emit(int fd, int type, int code, int value) {
    struct input_event ev;
    memset(&ev, 0, sizeof(ev));
    gettimeofday(&ev.time, NULL);
    ev.type = type;
    ev.code = code;
    ev.value = value;
    if (write(fd, &ev, sizeof(ev)) != (ssize_t)sizeof(ev)) {
        perror("write");
    }
}

static void down(int fd, int x, int y) {
    emit(fd, EV_ABS, ABS_MT_SLOT, 0);
    emit(fd, EV_ABS, ABS_MT_TRACKING_ID, 1234);
    emit(fd, EV_ABS, ABS_MT_POSITION_X, x);
    emit(fd, EV_ABS, ABS_MT_POSITION_Y, y);
    emit(fd, EV_KEY, BTN_TOUCH, 1);
    emit(fd, EV_SYN, SYN_REPORT, 0);
}

static void move(int fd, int x, int y) {
    emit(fd, EV_ABS, ABS_MT_POSITION_X, x);
    emit(fd, EV_ABS, ABS_MT_POSITION_Y, y);
    emit(fd, EV_SYN, SYN_REPORT, 0);
}

static void up(int fd) {
    emit(fd, EV_ABS, ABS_MT_TRACKING_ID, -1);
    emit(fd, EV_KEY, BTN_TOUCH, 0);
    emit(fd, EV_SYN, SYN_REPORT, 0);
}

int main(int argc, char **argv) {
    int fd = open(NODE, O_WRONLY);
    if (fd < 0) {
        perror("open " NODE);
        return 1;
    }
    if (argc == 3) {
        int x = atoi(argv[1]);
        int y = atoi(argv[2]);
        down(fd, x, y);
        usleep(80000);
        up(fd);
        close(fd);
        return 0;
    }
    if (argc == 5) {
        int x1 = atoi(argv[1]), y1 = atoi(argv[2]);
        int x2 = atoi(argv[3]), y2 = atoi(argv[4]);
        int i;
        down(fd, x1, y1);
        for (i = 1; i <= 10; ++i) {
            usleep(40000);
            move(fd, x1 + (x2 - x1) * i / 10, y1 + (y2 - y1) * i / 10);
        }
        usleep(60000);
        up(fd);
        close(fd);
        return 0;
    }
    fprintf(stderr, "usage: %s X Y | %s X1 Y1 X2 Y2\n", argv[0], argv[0]);
    return 2;
}
