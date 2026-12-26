/* 도전장. 끝없는 굴 한 판을 영어 글자와 숫자 몇십 개로 접는다. 받은 사람은 같은 씨앗의 굴에 내려가 층마다 견준다.
   서버가 없으므로 판의 모든 것이 이 글자 안에 들어 있다. 여기 있는 함수는 화면이나 저장을 건드리지 않는다.

   적히는 것: 형식, 씨앗, 처음 고른 셋, 다다른 층, 마지막 층을 채운 정도, 층마다 남긴 시간과 고른 카드, 이름, 틀린 글자를 찾는 값
   카드는 cards.js에 놓인 차례의 번호로, 연장은 config.js에 놓인 차례의 번호로 적는다. 그래서 새 카드와 새 연장은 맨 뒤에만 붙인다 */
'use strict';
const LETTER = (() => {
  const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', NAME = 6;   // NAME은 이름의 가장 긴 글자 수
  /* 형식마다 굴에 나오는 연장의 수. 새 연장을 붙이면 맨 뒤에 하나를 더 적는다. 그래야 예전 도전장을 열었을 때 그때와 같은 굴이 나온다.
     앞의 두 형식은 연장이 스물여덟이던 예전 판의 것이다. 하는 일이 바뀐 연장이 있어서 견줄 수 없으므로 0으로 두고 읽지 않는다 */
  const POOL = [0, 0, 0, 28], FORM = POOL.length - 1;
  const clip = (n, bits) => BigInt(Math.max(0, Math.min(2 ** bits - 1, Math.round(n) || 0)));
  /* 앞의 값들을 다 섞은 12비트. 한 글자라도 바뀌면 달라진다 */
  const seal = n => { let h = 2166136261; for (; n > 0n; n >>= 16n) { h = Math.imul(h ^ Number(n & 0xffffn), 16777619); h ^= h >>> 13; } return BigInt((h ^ h >>> 12) & 0xfff); };
  /* o: form, seed, trio, floor, part(0~1), log [[남은 초, 카드 번호, 연장 번호] …], name */
  function pack(o) {
    let n = 1n; const put = (v, bits) => { n = n << BigInt(bits) | clip(v, bits); }, name = [...String(o.name || '')].slice(0, NAME);
    put(o.form || FORM, 3); put(o.seed, 30); put(o.trio, 2); put(o.floor, 7); put((o.part || 0) * 100, 7); put(o.log.length, 7);
    for (const [s, c, a] of o.log) { put(s, 7); put(c, 7); put(a, 6); }
    put(name.length, 3); for (const ch of name) put(ch.charCodeAt(0), 16);
    n = n << 12n | seal(n);
    let text = ''; for (; n > 0n; n /= 62n) text = ABC[Number(n % 62n)] + text;
    return text;
  }
  /* 글 속에서 도전장을 찾아 편다. 도전장이 아니거나 글자가 틀렸으면 null, 모르는 형식이면 { old: true } */
  function open(text) {
    const code = /(?:^|#|\b)d-([0-9A-Za-z]{12,900})/.exec(String(text))?.[1] || /^\s*([0-9A-Za-z]{12,900})\s*$/.exec(String(text))?.[1]; if (!code) return null;
    let n = 0n; for (const ch of code) n = n * 62n + BigInt(ABC.indexOf(ch));
    const body = n >> 12n; if (seal(body) !== (n & 0xfffn)) return null;
    let at = BigInt(body.toString(2).length - 1), bad = false;
    const get = bits => { at -= BigInt(bits); if (at < 0n) { bad = true; return 0; } return Number(body >> at & (1n << BigInt(bits)) - 1n); };
    const form = get(3); if (!POOL[form]) return { old: true };
    const o = { code, form, seed: get(30), trio: get(2), floor: get(7), part: get(7) / 100, log: [] }, n0 = get(7);
    for (let i = 0; i < n0 && !bad; i++) o.log.push([get(7), get(7), get(6)]);
    const l = get(3); o.name = ''; for (let i = 0; i < l && !bad; i++) o.name += String.fromCharCode(get(16));
    o.name = o.name.replace(/[\u0000-\u001f<>&"'`]/g, '');
    return bad || at !== 0n || o.trio > 2 || o.floor < 1 ? null : o;
  }
  /* 더 깊이 내려간 쪽이 앞선다. 같은 층이면 그 층을 더 채운 쪽이다 */
  const rank = (a, b) => b.floor - a.floor || b.part - a.part;
  return { pack, open, rank, NAME, FORM, POOL };
})();
if (typeof module !== 'undefined') module.exports = LETTER;
