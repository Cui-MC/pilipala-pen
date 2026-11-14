export function nextPlaybackItem(session, mode) {
  if (!session || session.live) return null;
  if (mode === 'loop') return Object.assign({}, session, { positionMs: 0, source: 'page' });
  if (mode !== 'next' || !Array.isArray(session.pages)) return null;
  const index = session.pages.findIndex((page) => page.cid === session.cid);
  const next = session.pages[index + 1];
  if (index < 0 || !next) return null;
  return Object.assign({}, session, { cid: next.cid, positionMs: 0, source: 'page' });
}
