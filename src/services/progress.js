export function touchX(event) {
  const touches = event && (event.touches && event.touches.length ? event.touches : event.changedTouches);
  const point = touches && touches[0];
  if (!point) return null;
  // X7 的 pageX 相对监听事件的元素：按下（小格）与移动（整条进度条）基准不同，相减会跳过头 → 先用屏幕坐标
  for (const key of ['clientX', 'screenX', 'pageX', 'x']) {
    if (typeof point[key] === 'number' && isFinite(point[key])) return point[key];
  }
  return null;
}

export function draggedRatio(startRatio, startX, currentX, width) {
  const delta = startX == null || currentX == null || !(width > 0) ? 0 : (currentX - startX) / width;
  return Math.max(0, Math.min(1, startRatio + delta));
}
