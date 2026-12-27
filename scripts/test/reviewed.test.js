import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {verifiedInput} from '../reviewed.js';

test('reviewed copies stay bound to the original sanitized Beijing day and bytes', () => {
  const day = '2026-12-27';
  const data = {generatedAt:'2026-12-26T23:00:00Z', config:{language:'zh-CN'}};
  const feed = Buffer.from(JSON.stringify(data));
  const pack = bytes => ({sha256:createHash('sha256').update(bytes).digest('hex'), content:{lead:{ref:'P1'}}});
  const review = pack(feed);
  assert.deepEqual(JSON.parse(verifiedInput(feed, review, day, day)), review.content);
  assert.throws(() => verifiedInput(feed, review, day, '2026-12-28'));
  assert.throws(() => verifiedInput(feed, review, '2026-12-26', '2026-12-26'));
  assert.throws(() => verifiedInput(feed, {...review, sha256:'no'}, day, day));
  const privateFeed = Buffer.from(JSON.stringify({...data, config:{delivery:{}}}));
  assert.throws(() => verifiedInput(privateFeed, pack(privateFeed), day, day));
});
