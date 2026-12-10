// Compatibility for whatsapp-web.js MediaData leaking its private ID into Msg.
// https://github.com/wwebjs/whatsapp-web.js/issues/201922
function patchMediaMessageId(source) {
  if (source.includes('delete message.__x_id;')) return source;
  const marker = "// Bot's won't reply if canonicalUrl is set (linking)";
  if (!source.includes(marker)) {
    throw new Error('WhatsApp media compatibility patch requires review after library update');
  }
  return source.replace(marker, 'delete message.__x_id;\n        ' + marker);
}

function install() {
  const injected = require('whatsapp-web.js/src/util/Injected/Utils');
  injected.LoadUtils = new Function('return (' + patchMediaMessageId(injected.LoadUtils.toString()) + ')')();
}

module.exports = { install, patchMediaMessageId };
