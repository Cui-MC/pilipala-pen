#ifndef PENBILI_DANMAKU_H
#define PENBILI_DANMAKU_H
#include <stddef.h>

/* 原生弹幕层：JS 传文本时间线，C 在视频帧上烧录（freetype 替代：stb_truetype）。 */

/* 设置弹幕文本时间线：每行 "timeMs\tmode\tcolor\tfontSize\ttext"。 */
void dm_set(const char *text, int len);
void dm_clear(void);
void dm_set_enabled(int on);
int dm_enabled(void);
int dm_count(void);
int dm_idle(long pos_ms);
/* 在 BGRA 帧缓冲上叠加当前位置的弹幕；返回本帧是否绘制了内容。 */
int dm_overlay(unsigned char *fb, int w, int h, long pos_ms);
/* 直接画在物理竖屏帧上（w×h = 254×452，逻辑画面是它逆时针旋转 90° 的结果） */
int dm_overlay_portrait(unsigned char *fb, int w, int h, long pos_ms);
/* 追加一个 seg.so 分段（protobuf 原始字节）；返回新增条数，-1 = 内存不足 */
int dm_add_segment(const unsigned char *data, size_t len);
/* 逻辑屏幕 sw×sh 上按逻辑坐标绘制，fb 是物理帧缓冲 fw×fh（对应逻辑原点 ox,oy）。 */
int dm_overlay_view(unsigned char *fb, int fw, int fh, int ox, int oy, int sw, int sh, long pos_ms);

#endif
