const assert = require('node:assert/strict');
const { patchMediaMessageId, install } = require('../src/media-compat');
const source = `function(mediaOptions) {
  const message = { id: { id: 'outgoing' }, ...mediaOptions };
  // Bot's won't reply if canonicalUrl is set (linking)
  return message;
}`;
const patched = patchMediaMessageId(source);
const build = new Function('return (' + patched + ')')();
const media = { __x_id: undefined, mimetype: 'image/png', caption: 'RMA' };
assert.deepEqual(build(media), { id: { id: 'outgoing' }, mimetype: 'image/png', caption: 'RMA' });
assert.deepEqual(build({}), { id: { id: 'outgoing' } });
assert.equal(patchMediaMessageId(patched), patched);
assert.throws(() => patchMediaMessageId('changed upstream'));
install();
assert.ok(require('whatsapp-web.js/src/util/Injected/Utils').LoadUtils.toString().includes('delete message.__x_id;'));
console.log('PASS: media ID collision, text, idempotency and installed library compatibility');
