#ifndef PENBILI_DANMAKU_H
#define PENBILI_DANMAKU_H

/* 原生弹幕层：JS 传文本时间线，C 在视频帧上烧录（freetype 替代：stb_truetype）。 */

/* 设置弹幕文本时间线：每行 "timeMs\tmode\tcolor\tfontSize\ttext"。 */
void dm_set(const char *text, int len);
void dm_clear(void);
void dm_set_enabled(int on);
int dm_enabled(void);
int dm_count(void);
/* 在 BGRA 帧缓冲上叠加当前位置的弹幕；返回本帧是否绘制了内容。 */
int dm_overlay(unsigned char *fb, int w, int h, long pos_ms);
/* 逻辑屏幕 sw×sh 上按逻辑坐标绘制，fb 是物理帧缓冲 fw×fh（对应逻辑原点 ox,oy）。 */
int dm_overlay_view(unsigned char *fb, int fw, int fh, int ox, int oy, int sw, int sh, long pos_ms);

#endif
