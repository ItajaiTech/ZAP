const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { makeApp } = require("../src/fin-otp");

test("FIN: private signed messages, disconnected, invalid, replay and cooldown", async t => {
  const key = crypto.randomBytes(32);
  let online = false, count = 0;
  const client = {
    getNumberId: async phone => ({ server: "c.us", _serialized: phone + "@c.us" }),
    sendMessage: async (to, text) => {
      assert.ok(["5511900000000@c.us", "554720000000@c.us"].includes(to));
      assert.match(text, /12345678/);
      count++;
      return { id: true };
    },
  };
  const server = makeApp(client, () => online, key).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise(resolve => server.once("listening", resolve));
  const payload = {phone: "5511900000000", code: "12345678", ts: Math.floor(Date.now()/1000), nonce: crypto.randomBytes(16).toString("hex")};
  async function post(data, valid = true) {
    const body = JSON.stringify(data);
    const signature = crypto.createHmac("sha256", key).update(body).digest("hex");
    return (await fetch("http://127.0.0.1:" + server.address().port + "/otp", {
      method:"POST", body, headers:{"Content-Type":"application/json","X-Fin-Signature":valid ? signature : "bad"},
    })).status;
  }
  assert.equal(await post(payload, false), 403);
  assert.equal(await post(payload), 503);
  online = true;
  assert.equal(await post({...payload, phone:"123@g.us"}), 400);
  assert.equal(await post({...payload, ts:0}), 400);
  assert.equal(await post(payload), 200);
  assert.equal(await post(payload), 429);
  assert.equal(await post({...payload, nonce:crypto.randomBytes(16).toString("hex")}), 429);
  assert.equal(await post({...payload, phone:"554720000000",nonce:crypto.randomBytes(16).toString("hex")}), 200);
  const next = {...payload, afterLogout:payload.nonce, nonce:crypto.randomBytes(16).toString("hex")};
  assert.equal(await post(next, false), 403);
  assert.equal(await post(next), 200);
  assert.equal(await post(next), 429);
  assert.equal(await post({...next, nonce:crypto.randomBytes(16).toString("hex")}), 429);
  assert.equal(count, 3);
});
