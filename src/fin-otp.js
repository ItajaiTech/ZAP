const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");

function makeApp(client, ready, key) {
  const app = express();
  const used = new Map();
  const cooldown = new Map();
  app.post("/otp", express.raw({ type: "application/json", limit: 1024 }), async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (!Buffer.isBuffer(req.body)) return res.sendStatus(400);
    const mac = crypto.createHmac("sha256", key).update(req.body).digest();
    const signature = Buffer.from(req.get("X-Fin-Signature") || "", "hex");
    if (mac.length !== signature.length || !crypto.timingSafeEqual(mac, signature)) return res.sendStatus(403);
    try {
      const { phone, code, ts, nonce, afterLogout } = JSON.parse(req.body.toString("utf8"));
      const now = Date.now();
      if (!/^55[1-9]\d(?:9\d{8}|[2-5]\d{7})$/.test(phone) || !/^\d{8}$/.test(code) ||
          !Number.isInteger(ts) || Math.abs(now - ts * 1000) > 30000 ||
          !/^[a-f0-9]{32}$/.test(nonce)) return res.sendStatus(400);
      if (!ready()) return res.sendStatus(503);
      for (const [id, end] of used) if (end <= now) used.delete(id);
      for (const [number, entry] of cooldown) if (entry.end <= now) cooldown.delete(number);
      const current = cooldown.get(phone);
      if (used.has(nonce) || (current && current.nonce !== afterLogout) || used.size + cooldown.size >= 40) return res.sendStatus(429);
      used.set(nonce, now + 65000);
      cooldown.set(phone, { nonce, end: now + 60000 });
      const dest = await client.getNumberId(phone);
      if (!dest || (dest.server !== "c.us" && dest.server !== "lid")) {
        console.error("FIN OTP 422: getNumberId sem conta WhatsApp, final", phone.slice(-4), "retorno:", dest ? dest.server : dest);
        return res.sendStatus(422);
      }
      // O whatsapp-web.js pode retornar undefined para lid mesmo com a mensagem entregue; falha real lança exceção.
      await client.sendMessage(dest._serialized,
        "Keepdata Financeiro\nCódigo: " + code + "\nVálido por 5 minutos. Não compartilhe este código.",
        { sendSeen: false });
      return res.json({ ok: true });
    } catch (erro) {
      console.error("FIN OTP 502:", erro);
      return res.sendStatus(502);
    }
  });
  return app;
}

function start(client, ready) {
  const file = path.join(__dirname, "..", ".fin-private", "key");
  if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(32), { flag: "wx", mode: 0o600 });
  const key = fs.readFileSync(file);
  if (key.length !== 32) throw new Error("Chave FIN inválida");
  makeApp(client, ready, key).listen(8788, "127.0.0.1");
}
module.exports = { makeApp, start };
