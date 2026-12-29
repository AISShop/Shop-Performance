// เข้ารหัสข้อความแจ้งเตือนด้วย WebCrypto ล้วน ไม่พึ่งไลบรารีภายนอก
const te = new TextEncoder(), S = crypto.subtle, EC = { name: "ECDH", namedCurve: "P-256" }, SG = { name: "ECDSA", namedCurve: "P-256" };
export const b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const un = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const hkdf = async (salt, ikm, info, n) => new Uint8Array(await S.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, await S.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), n * 8));
export async function newKeys() { const k = await S.generateKey(SG, true, ["sign", "verify"]); return { pub: b64(await S.exportKey("raw", k.publicKey)), jwk: await S.exportKey("jwk", k.privateKey) }; }
export async function encrypt(d, text) {
  const ua = un(d.p256dh), k = await S.generateKey(EC, true, ["deriveBits"]), as = new Uint8Array(await S.exportKey("raw", k.publicKey)), salt = crypto.getRandomValues(new Uint8Array(16));
  const z = new Uint8Array(await S.deriveBits({ name: "ECDH", public: await S.importKey("raw", ua, EC, false, []) }, k.privateKey, 256));
  const ikm = await hkdf(un(d.auth), z, cat(te.encode("WebPush: info\0"), ua, as), 32), cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16), iv = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const c = new Uint8Array(await S.encrypt({ name: "AES-GCM", iv }, await S.importKey("raw", cek, "AES-GCM", false, ["encrypt"]), cat(te.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, 65]), as, c);
}
export async function vapid(endpoint, key) {
  const j = (o) => b64(te.encode(JSON.stringify(o))), t = j({ typ: "JWT", alg: "ES256" }) + "." + j({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: "https://aisshop.github.io/Shop-Performance/" });
  const p = await S.importKey("jwk", key.jwk, SG, false, ["sign"]); return `vapid t=${t}.${b64(await S.sign({ name: "ECDSA", hash: "SHA-256" }, p, te.encode(t)))}, k=${key.pub}`;
}
export async function send(d, key, text, ttl) {
  const r = await fetch(d.endpoint, { method: "POST", redirect: "error", signal: AbortSignal.timeout(8000), headers: { "Content-Type": "application/octet-stream", "Content-Encoding": "aes128gcm", "TTL": String(ttl), "Urgency": "high", "Authorization": await vapid(d.endpoint, key) }, body: await encrypt(d, text) });
  await r.body?.cancel(); return r.status;
}
