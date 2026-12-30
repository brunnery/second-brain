/* ================================================================
   WEB PUSH — RFC 8291 payload encryption (aes128gcm) + RFC 8292 VAPID,
   with WebCrypto only (works in Deno edge functions and Node ≥ 20).
   Copied 1:1 into supabase/functions/push/webpush.js.
   ================================================================ */
const te = new TextEncoder();
const subtle = () => globalThis.crypto.subtle;

export const b64u = {
  enc(bytes) {
    let s = "";
    for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  },
  dec(str) {
    const b = atob(str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4));
    return Uint8Array.from(b, (c) => c.charCodeAt(0));
  },
};

export const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) { out.set(p, i); i += p.length; }
  return out;
};

export async function hkdf(salt, ikm, info, length) {
  const key = await subtle().importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await subtle().deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8));
}

/**
 * Encrypt a payload for one push subscription.
 * @param keys { p256dh, auth } base64url from PushSubscription.toJSON().keys
 * @param opts { salt, asKeys } only for tests
 */
export async function encryptPayload(keys, payload, opts = {}) {
  const uaPub = b64u.dec(keys.p256dh);
  const authSecret = b64u.dec(keys.auth);
  const asKeys = opts.asKeys || await subtle().generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await subtle().exportKey("raw", asKeys.publicKey));
  const uaKey = await subtle().importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await subtle().deriveBits({ name: "ECDH", public: uaKey }, asKeys.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, concat(te.encode("WebPush: info\0"), uaPub, asPub), 32);
  const salt = opts.salt || globalThis.crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const key = await subtle().importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const plain = concat(te.encode(payload), new Uint8Array([2])); // 0x02 = last record
  const cipher = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv: nonce }, key, plain));
  const header = concat(salt, new Uint8Array([0, 0, 0x10, 0]), new Uint8Array([asPub.length]), asPub); // rs = 4096
  return concat(header, cipher);
}

/** "vapid t=<jwt>, k=<public key>" for the push service of `endpoint`. */
export async function vapidAuth(endpoint, jwk, subject, nowSec = Math.floor(Date.now() / 1000)) {
  const head = b64u.enc(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u.enc(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: nowSec + 12 * 3600, sub: subject })));
  const unsigned = `${head}.${claims}`;
  const { kty, crv, x, y, d } = jwk;
  const key = await subtle().importKey("jwk", { kty, crv, x, y, d }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = new Uint8Array(await subtle().sign({ name: "ECDSA", hash: "SHA-256" }, key, te.encode(unsigned)));
  const pub = concat(new Uint8Array([4]), b64u.dec(x), b64u.dec(y));
  return `vapid t=${unsigned}.${b64u.enc(sig)}, k=${b64u.enc(pub)}`;
}

/** Send one notification. Returns the push service's HTTP status (201 = ok, 404/410 = subscription gone). */
export async function sendPush(sub, message, { jwk, subject, ttl = 3600, fetchFn = fetch }) {
  const body = await encryptPayload({ p256dh: sub.p256dh, auth: sub.auth }, JSON.stringify(message));
  const res = await fetchFn(sub.endpoint, {
    method: "POST",
    headers: {
      Authorization: await vapidAuth(sub.endpoint, jwk, subject),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(ttl),
      Urgency: "high",
    },
    body,
  });
  return res.status;
}
