/* Tệp hồ sơ khách hàng mã hóa (.nftc) — Giai đoạn 4.
 * Hồ sơ KHÔNG ghi localStorage. Người dùng tự tải về tệp mã hóa và tự giữ mật khẩu; ứng dụng không lưu khóa.
 * Mã hóa: AES-GCM 256 bit, khóa dẫn xuất từ mật khẩu bằng PBKDF2-SHA-256 (310.000 vòng), salt 16 byte, IV 12 byte ngẫu nhiên.
 * Chạy bằng Web Crypto (trình duyệt) hoặc globalThis.crypto (Node ≥ 20) để kiểm thử.
 */
(function (G) {
  'use strict';
  const NFT = (G.NFT = G.NFT || {});
  const ITER = 310000, KIND = 'client-vault';
  const C = () => G.crypto && G.crypto.subtle ? G.crypto : null;
  const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); };
  const unb64 = (s) => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; };
  async function key(pass, salt, iter) {
    const base = await C().subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    return C().subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  /* Trả về chuỗi JSON của tệp .nftc (chỉ có dữ liệu đã mã hóa + tham số công khai). */
  async function encrypt(obj, pass) {
    if (!C()) throw new Error('Trình duyệt không hỗ trợ Web Crypto (cần HTTPS hoặc localhost).');
    if (typeof pass !== 'string' || pass.length < 8) throw new Error('Mật khẩu phải có ít nhất 8 ký tự.');
    const salt = C().getRandomValues(new Uint8Array(16)), iv = C().getRandomValues(new Uint8Array(12));
    const k = await key(pass, salt, ITER);
    const ct = new Uint8Array(await C().subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(obj))));
    return JSON.stringify({ app: 'NGOC FINANCE TERMINAL', kind: KIND, v: 1, alg: 'AES-GCM-256', kdf: 'PBKDF2-SHA-256', iter: ITER, salt: b64(salt), iv: b64(iv), ct: b64(ct) });
  }
  async function decrypt(text, pass) {
    if (!C()) throw new Error('Trình duyệt không hỗ trợ Web Crypto (cần HTTPS hoặc localhost).');
    let f;
    try { f = JSON.parse(text); } catch (e) { throw new Error('Tệp không đúng định dạng .nftc.'); }
    if (!f || f.app !== 'NGOC FINANCE TERMINAL' || f.kind !== KIND || f.v !== 1) throw new Error('Không phải tệp hồ sơ mã hóa của NGOC FINANCE TERMINAL.');
    const iter = Number.isInteger(f.iter) && f.iter >= 100000 && f.iter <= 5000000 ? f.iter : null;
    if (!iter) throw new Error('Tham số tệp không hợp lệ.');
    const k = await key(String(pass || ''), unb64(f.salt), iter);
    let pt;
    try { pt = await C().subtle.decrypt({ name: 'AES-GCM', iv: unb64(f.iv) }, k, unb64(f.ct)); } catch (e) { throw new Error('Sai mật khẩu hoặc tệp đã bị sửa đổi.'); }
    return JSON.parse(new TextDecoder().decode(pt));
  }
  NFT.vault = { encrypt, decrypt, ITER };
  if (typeof module !== 'undefined' && module.exports) module.exports = NFT.vault;
})(typeof window !== 'undefined' ? window : globalThis);
