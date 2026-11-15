// 点赞与收藏接口的双向操作回归，不访问真实账号。
const assert = require('assert');

async function main() {
  const { fetchLikeState, likeVideo } = await import('../src/services/bili/social.js');
  const { changeFavorite } = await import('../src/services/bili/account.js');
  const sent = [];
  let liked = 1;
  const client = {
    request: async (url, query) => {
      assert.strictEqual(url, '/x/web-interface/archive/has/like');
      assert.strictEqual(query.aid, 123);
      return { ok: true, data: liked };
    },
    postForm: async (url, body) => {
      sent.push({ url, body });
      return { ok: true, data: {} };
    }
  };
  assert.deepStrictEqual(await fetchLikeState(client, 123), { ok: true, liked: true });
  assert.strictEqual((await likeVideo(client, 123, 'csrf', 'BV1234567890', false)).liked, false);
  assert.strictEqual(sent.pop().body.like, 2);
  liked = 0;
  assert.strictEqual((await fetchLikeState(client, 123)).liked, false);
  assert.strictEqual((await likeVideo(client, 123, 'csrf', 'BV1234567890', true)).liked, true);
  assert.strictEqual(sent.pop().body.like, 1);
  const csrf = 'a'.repeat(32);
  await changeFavorite(client, 123, 456, true, csrf);
  assert.strictEqual(sent.pop().body.add_media_ids, '456');
  await changeFavorite(client, 123, 456, false, csrf);
  assert.strictEqual(sent.pop().body.del_media_ids, '456');
  console.log('Social: like toggle and favorite add/remove passed');
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
