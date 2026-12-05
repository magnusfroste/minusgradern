'use strict';
// Minusgradern – exact numbers. Every number the app shows and every answer it checks is a rational
// number made of two integers, so 0,1 + 0,2 is 0,3 and 2/3 stays 2/3. Works in the browser and in Node
// (the tests load this file and tasks.js on their own). Names here must not clash with core.js
// ($, sk, shuffle, fmt, makeStore, game).

const MINUS = '−';
const gcdI = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const lcmI = (a, b) => Math.abs((a / gcdI(a, b)) * b);

class Q {
  constructor(n, d = 1) {
    if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d === 0) throw new Error(`Q(${n}, ${d})`);
    if (d < 0) { n = -n; d = -d; }
    const g = gcdI(n, d) || 1;
    this.n = n / g || 0; this.d = d / g;
  }
  static of(x) { if (x instanceof Q) return x; if (Number.isInteger(x)) return new Q(x, 1); throw new Error('Q.of ' + x); }
  // '2,45', '-0.375', '7' -> exact
  static dec(s) {
    s = String(s).replace(MINUS, '-').replace(',', '.');
    const m = /^(-?)(\d*)(?:\.(\d+))?$/.exec(s); if (!m) throw new Error('Q.dec ' + s);
    const f = m[3] || ''; const n = Number((m[2] || '0') + f); return new Q(m[1] ? -n : n, 10 ** f.length);
  }
  add(o) { o = Q.of(o); return new Q(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o) { o = Q.of(o); return new Q(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o) { o = Q.of(o); return new Q(this.n * o.n, this.d * o.d); }
  div(o) { o = Q.of(o); return new Q(this.n * o.d, this.d * o.n); }
  neg() { return new Q(-this.n, this.d); }
  abs() { return new Q(Math.abs(this.n), this.d); }
  cmp(o) { o = Q.of(o); return Math.sign(this.n * o.d - o.n * this.d); }
  eq(o) { o = Q.of(o); return this.n === o.n && this.d === o.d; }
  lt(o) { return this.cmp(o) < 0; }
  gt(o) { return this.cmp(o) > 0; }
  isInt() { return this.d === 1; }
  sign() { return Math.sign(this.n); }
  // the number of decimals it needs (null when it never ends)
  places() { let d = this.d; let k = 0; while (d % 10 === 0) { d /= 10; k++; } while (d % 2 === 0) { d /= 2; k++; } while (d % 5 === 0) { d /= 5; k++; } return d === 1 ? Math.max(k, 0) : null; }
  toNumber() { return this.n / this.d; }
  key() { return `${this.n}/${this.d}`; }
}
const q = (n, d = 1) => new Q(n, d);
const qd = (s) => Q.dec(s);

// round half away from zero to k decimals (k may be 0)
function roundQ(x, k) {
  const p = 10 ** k; const a = Math.abs(x.n) * p;
  const m = Math.floor((2 * a + x.d) / (2 * x.d));
  return new Q(x.n < 0 ? -m : m, p);
}
// cut off after k decimals (the classic mistake)
function truncQ(x, k) { const p = 10 ** k; const m = Math.floor((Math.abs(x.n) * p) / x.d); return new Q(x.n < 0 ? -m : m, p); }

// ---------- showing numbers ----------
const grp = (s) => (s.length > 4 ? s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : s);
const sgn = (neg) => (neg ? MINUS : '');
// an integer
function I(n) { if (n instanceof Q) { if (!n.isInt()) throw new Error('I: not an integer ' + n.key()); n = n.n; } n = Number(n); return sgn(n < 0) + grp(String(Math.abs(n))); }
// decimal form: exact; with k it shows exactly k decimals (the number must fit)
function D(x, k) {
  x = Q.of(x);
  const need = x.places(); if (need === null) throw new Error('D: never ends ' + x.key());
  const kk = k === undefined ? need : k; if (kk < need) throw new Error(`D: ${x.key()} needs ${need} decimals`);
  const s = String(Math.round((Math.abs(x.n) * 10 ** kk) / x.d)).padStart(kk + 1, '0');
  const whole = s.slice(0, s.length - kk); const frac = s.slice(s.length - kk);
  return sgn(x.n < 0) + grp(whole) + (kk ? ',' + frac : '');
}
// a stacked fraction (HTML); improper as it is
function F(x) {
  x = Q.of(x); if (x.isInt()) return I(x.n);
  return `${sgn(x.n < 0)}<span class="fr" role="math" aria-label="${x.n < 0 ? 'minus ' : ''}${Math.abs(x.n)} delat med ${x.d}"><span class="nu">${Math.abs(x.n)}</span><span class="de">${x.d}</span></span>`;
}
const Fp = (n, d) => `<span class="fr" role="math" aria-label="${n} delat med ${d}"><span class="nu">${n}</span><span class="de">${d}</span></span>`; // unreduced
// mixed form (HTML): 2 3/4
function M(x) {
  x = Q.of(x); const a = Math.abs(x.n); const w = Math.floor(a / x.d); const r = a - w * x.d;
  if (!r) return I(x.n < 0 ? -w : w); if (!w) return F(x);
  return `${sgn(x.n < 0)}${w} ${Fp(r, x.d)}`;
}
// plain text (for aria and logs): 3/4, −2 3/4
function T(x) { x = Q.of(x); if (x.isInt()) return I(x.n); return `${sgn(x.n < 0)}${Math.abs(x.n)}/${x.d}`; }
// in brackets when negative, for a number after an operator: 4 − (−3)
const P = (html, x) => (Q.of(x).sign() < 0 ? `(${html})` : html);
const pI = (n) => P(I(n), n);
const pD = (x) => P(D(x), x);
const pF = (x) => P(F(x), x);
const pM = (x) => P(M(x), x);

// ---------- what the number pad gives: the typed text, parsed ----------
// form: 'int' | 'dec' | 'frac' | 'mixed'. Typed text uses '-' for minus, ',' for decimals, '/' and a space for mixed.
function parseEntry(s) {
  s = String(s).trim().replace(MINUS, '-').replace('.', ',');
  let m;
  const neg = s.startsWith('-'); const b = neg ? s.slice(1) : s;
  const sign = (x) => (neg ? x.neg() : x);
  if (!b) return { err: 'Skriv ett tal först.' };
  if ((m = /^(\d+)$/.exec(b))) return { q: sign(q(+m[1])), form: 'int', neg };
  if ((m = /^(\d*),(\d+)$/.exec(b))) return { q: sign(Q.dec(`${m[1] || '0'}.${m[2]}`)), form: 'dec', decimals: m[2].length, neg };
  if (/,$/.test(b)) return { err: 'Skriv decimalerna efter kommat.' };
  if ((m = /^(\d+)\/(\d+)$/.exec(b))) {
    if (+m[2] === 0) return { err: 'Nämnaren kan inte vara 0.' };
    return { q: sign(q(+m[1], +m[2])), form: 'frac', num: +m[1], den: +m[2], neg };
  }
  if ((m = /^(\d+) (\d+)\/(\d+)$/.exec(b))) {
    if (+m[3] === 0) return { err: 'Nämnaren kan inte vara 0.' };
    return { q: sign(q(+m[1]).add(q(+m[2], +m[3]))), form: 'mixed', whole: +m[1], num: +m[2], den: +m[3], proper: +m[2] < +m[3] && +m[2] > 0, neg };
  }
  if (/\/$/.test(b)) return { err: 'Skriv nämnaren under bråkstrecket också.' };
  if (/ \d*$/.test(b)) return { err: 'Skriv bråkdelen efter heltalet, till exempel 2 3/4.' };
  return { err: 'Det där går inte att läsa som ett tal.' };
}
// the text to type for x in a form: 'mixed' -> '-2 3/4', 'frac' -> '-11/4', 'dec' -> '-2,75'
function entryOf(x, form) {
  x = Q.of(x); const neg = x.n < 0 ? '-' : ''; const a = Math.abs(x.n);
  if (x.isInt()) return neg + a;
  if (form === 'dec') return neg + D(x.abs());
  if (form === 'mixed') { const w = Math.floor(a / x.d); return w ? `${neg}${w} ${a - w * x.d}/${x.d}` : `${neg}${a}/${x.d}`; }
  return `${neg}${a}/${x.d}`;
}

// ---------- chance ----------
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const mix = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const nz = (a, b) => { for (;;) { const v = ri(a, b); if (v) return v; } };

if (typeof module === 'object' && module.exports) module.exports = { Q, q, qd, gcdI, lcmI, roundQ, truncQ, I, D, F, Fp, M, T, P, pI, pD, pF, pM, parseEntry, entryOf, ri, pick, mix, nz, MINUS };
