export function touchX(event) {
  const touches = event && (event.touches && event.touches.length ? event.touches : event.changedTouches);
  const point = touches && touches[0];
  if (!point) return null;
  for (const key of ['clientX', 'pageX', 'x']) {
    if (typeof point[key] === 'number' && isFinite(point[key])) return point[key];
  }
  return null;
}

export function draggedRatio(startRatio, startX, currentX, width) {
  const delta = startX == null || currentX == null || !(width > 0) ? 0 : (currentX - startX) / width;
  return Math.max(0, Math.min(1, startRatio + delta));
}
