'use strict';
// Minusgradern – the tasks. Every generator draws its numbers, computes the answer with exact numbers
// (num.js), and returns the task: the prompt, the answer, hints in three steps, the typical wrong answers
// with an explanation of that very mistake, and why the answer is right. No DOM here: the tests run every
// generator in Node against an independent computation.

// ---------- making a task ----------
const tr = (v, msg) => ({ v: Q.of(v), msg });
const OP = { '+': '+', '-': MINUS, '*': '·', '/': '/' };
const BOX = '<span class="box" aria-label="rutan">□</span>';
const DEL = { 2: 'halvor', 3: 'tredjedelar', 4: 'fjärdedelar', 5: 'femtedelar', 6: 'sjättedelar', 7: 'sjundedelar', 8: 'åttondelar', 9: 'niondelar', 10: 'tiondelar', 12: 'tolftedelar' };
const del = (d) => DEL[d] || `${d}-delar`;
const DEL1 = { 2: 'halv', 3: 'tredjedel', 4: 'fjärdedel', 5: 'femtedel', 6: 'sjättedel', 7: 'sjundedel', 8: 'åttondel', 9: 'niondel', 10: 'tiondel', 12: 'tolftedel' };
const del1 = (d) => DEL1[d] || `${d}-del`;
const grader = (n) => `${n} ${Math.abs(Number(n)) === 1 ? 'grad' : 'grader'}`;
const gang = (n) => `${n} ${n === 1 ? 'gång' : 'gånger'}`;
const ORD = ['noll', 'en', 'två', 'tre', 'fyra'];
const Fs = (n, d) => `${n < 0 ? MINUS : ''}${Fp(Math.abs(n), d)}`; // a signed fraction as written, not reduced

// a task answered on the number pad. input: 'int' | 'dec' | 'frac'; form: null | 'mixed' | 'frac' | 'simplest' | 'dec'
function numTask(o) {
  const t = { kind: 'num', input: 'dec', form: null, ...o };
  const seen = new Set([t.answer.key()]);
  t.traps = (o.traps || []).filter((x) => x && !seen.has(x.v.key()) && seen.add(x.v.key()));
  t.typed = entryOf(t.answer, t.form === 'mixed' ? 'mixed' : t.input === 'dec' ? 'dec' : 'frac');
  t.check = (e) => checkEntry(t, e);
  return t;
}
// true, a message about the mistake, or { soft } – a right value in the wrong form (not counted as a miss)
function checkEntry(t, e) {
  if (!e || e.err) return { soft: e ? e.err : 'Skriv ett tal först.' };
  const x = e.q; const f = t.form;
  if (x.eq(t.answer)) {
    const red = e.den ? gcdI(e.num, e.den) : 1;
    if (f === 'mixed' && !t.answer.isInt()) {
      if (e.form !== 'mixed') return { soft: 'Rätt värde! Skriv det nu i blandad form: heltal och bråk (knappen <b>a b/c</b>).' };
      if (!e.proper) return { soft: 'Rätt värde, men i blandad form ska bråkdelen vara mindre än 1.' };
      if (red > 1) return { soft: `Rätt värde! Förkorta bråkdelen också: både ${e.num} och ${e.den} är delbara med ${red}.` };
    }
    if (f === 'frac' && e.form === 'mixed') return { soft: 'Rätt värde! Men skriv det som ett enda bråk, utan heltal framför.' };
    if ((f === 'frac' || f === 'simplest') && e.form === 'dec') return { soft: 'Rätt värde! Men svara i bråkform.' };
    if (f === 'simplest' && red > 1) return { soft: `Rätt värde, men det går att förkorta mer: både ${e.num} och ${e.den} är delbara med ${red}.` };
    if (f === 'dec' && (e.form === 'frac' || e.form === 'mixed')) return { soft: 'Rätt värde! Men svara i decimalform.' };
    return true;
  }
  for (const x2 of t.traps) if (x.eq(x2.v)) return x2.msg;
  if (t.miss) { const m = t.miss(x, e); if (m) return m; }
  return t.generic || 'Inte riktigt.';
}
// a multiple-choice task: options [{ t, v?, miss }], the first one right
const choiceTask = (o) => ({ kind: 'choice', ...o });
const opt = (t, v, miss = '') => ({ t, v, miss });
// a number as text in a comparison: exact when short, else about three decimals
const approx = (x) => { const p = x.places(); return p !== null && p <= 3 ? D(x) : '≈ ' + D(roundQ(x, 3)); };

// ---------- a number line (SVG) ----------
function lineSVG({ from, to, step, every, marks = [] }) {
  const W = 480; const x0 = 26; const x1 = 450; const y = 46; const span = to.sub(from).toNumber();
  const X = (v) => (x0 + ((x1 - x0) * Q.of(v).sub(from).toNumber()) / span).toFixed(1);
  const n = Math.round(to.sub(from).div(step).toNumber());
  let s = `<svg class="nline" viewBox="0 0 ${W} 92" role="img" aria-label="Tallinje från ${T(from)} till ${T(to)}${marks.length ? ' med en pil' : ''}">`;
  s += `<line class="ax" x1="${x0 - 14}" y1="${y}" x2="${x1 + 16}" y2="${y}"/><path class="ax-end" d="M${x1 + 24} ${y} l-11 -6 v12 z"/>`;
  for (let i = 0; i <= n; i++) {
    const v = from.add(step.mul(i)); const big = v.div(every).isInt(); const h = big ? 13 : 7;
    s += `<line class="tk${big ? ' big' : ''}" x1="${X(v)}" y1="${y - h}" x2="${X(v)}" y2="${y + h}"/>`;
    if (big) s += `<text class="tl" x="${X(v)}" y="${y + 36}" text-anchor="middle">${D(v)}</text>`;
  }
  for (const m of marks) s += `<path class="mk" d="M${X(m)} ${y - 9} l-9 -16 h18 z"/><circle class="mkdot" cx="${X(m)}" cy="${y}" r="5"/>`;
  return s + '</svg>';
}

// =====================================================================================================
// Station 1: Tallinjen och termometern – negative numbers, comparing, distance between temperatures
// =====================================================================================================
function gRead(lv) {
  let step; let every; let from; let to; let v;
  if (lv <= 1) { step = q(1); every = q(5); from = q(pick([-20, -15, -10])); to = from.add(15); do v = q(ri(from.n + 1, -1)); while (v.div(every).isInt()); }
  else if (lv === 2) { step = q(1, 2); every = q(1); from = q(-ri(4, 7)); to = from.add(6); do v = from.add(q(ri(1, 11), 2)); while (v.isInt() || !v.lt(0)); }
  else { step = q(1, 10); every = q(1); from = q(-ri(2, 5)); to = from.add(2); do v = from.add(q(ri(1, 19), 10)); while (v.isInt()); }
  const lo = q(Math.floor(v.div(every).toNumber())).mul(every); const hi = lo.add(every);
  const k = hi.sub(v).div(step).n; const per = every.div(step).n;
  return numTask({ id: 'read', lv, input: 'dec', answer: v, data: { v, from, to, step },
    prompt: `Vilket tal pekar pilen på?${lineSVG({ from, to, step, every, marks: [v] })}`,
    traps: [tr(v.neg(), 'Pilen pekar till vänster om 0 – där är talen negativa. Glöm inte minustecknet.'),
      tr(lo.add(hi).sub(v), `Du räknade från fel håll. Åt vänster blir talen mindre: ${D(hi)}, ${D(hi.sub(step))}, ${D(hi.sub(step.mul(2)))} … Pilen är ${k} streck till vänster om ${D(hi)}.`),
      tr(v.add(every), `Pilen står mellan ${D(lo)} och ${D(hi)} – talet ska ligga mellan dem.`), tr(v.sub(every), `Pilen står mellan ${D(lo)} och ${D(hi)} – talet ska ligga mellan dem.`)],
    generic: `Räkna strecken från ${D(hi)} åt vänster. Varje streck är ${D(step)}.`,
    hints: [`Hur mycket är ett streck värt? Från ${D(lo)} till ${D(hi)} är det ${per} streck, så varje streck är ${D(step)}.`,
      `Åt vänster blir talen mindre. Börja vid ${D(hi)} och räkna åt vänster.`, `Pilen är ${k} streck till vänster om ${D(hi)}: ${D(hi)} − ${D(step.mul(k))} = ?`],
    solution: D(v), why: `Pilen är ${k} streck till vänster om ${D(hi)}, och varje streck är ${D(step)}: ${D(hi)} − ${D(step.mul(k))} = ${D(v)}.` });
}

const CMP3 = [[q(-1, 2), 'F'], [q(-2, 3), 'F'], [q(-3, 4), 'F'], [q(-3, 5), 'F'], [q(-4, 5), 'F'], [q(-5, 8), 'F'], [q(-7, 10), 'F'],
  [qd('-0.6'), 'D'], [qd('-0.65'), 'D'], [qd('-0.7'), 'D'], [qd('-0.72'), 'D'], [qd('-0.8'), 'D'], [qd('-0.55'), 'D'], [qd('-0.67'), 'D']];
const CMP4 = [[q(-4, 3), 'M'], [q(-5, 4), 'M'], [q(-11, 8), 'M'], [q(-13, 10), 'F'], [qd('-1.3'), 'D'], [qd('-1.35'), 'D'], [qd('-1.32'), 'D'], [qd('-1.4'), 'D'], [qd('-1.29'), 'D']];
const showItem = ([v, how]) => ({ v, h: how === 'F' ? F(v) : how === 'M' ? M(v) : D(v) });
function drawDistinct(pool, n, need) {
  for (;;) { const s = mix(pool).slice(0, n); if (new Set(s.map(([v]) => v.key())).size === n && (!need || need(s))) return s.map(showItem); }
}
function gCompare(lv) {
  let items;
  if (lv <= 1) { for (;;) { const s = new Set(); while (s.size < 4) s.add(ri(-15, 9)); const v = [...s]; if (v.filter((x) => x < 0).length >= 3) { items = v.map((x) => ({ v: q(x), h: I(x) })); break; } } }
  else if (lv === 2) { const a = ri(0, 3); items = mix([5, 50, 45, 40, 55, 8, 80]).slice(0, 4).map((h) => q(-(a * 100 + h), 100)).map((v) => ({ v, h: D(v) })); }
  else if (lv === 3) items = drawDistinct(CMP3, 4, (s) => s.filter(([, k]) => k === 'F').length === 2);
  else items = drawDistinct(CMP4, 4, (s) => s.filter(([, k]) => k !== 'D').length >= 2);
  const ask = pick(['minst', 'störst']);
  const sorted = [...items].sort((x, y) => x.v.cmp(y.v)); const ans = ask === 'minst' ? sorted[0] : sorted[sorted.length - 1];
  const par = (x) => (x.h === approx(x.v) ? '' : ` (${approx(x.v)})`);
  const miss = (x) => {
    if (ask === 'minst') return x.v.sign() >= 0 ? `${x.h} är inte negativt – alla negativa tal är mindre.` : `${x.h}${par(x)} är större än ${ans.h}${par(ans)}: ${ans.h} ligger längre till vänster på tallinjen, längre från 0.`;
    if (ans.v.sign() >= 0) return `${ans.h} är ${ans.v.sign() > 0 ? 'positivt' : 'noll'} – och därför större än alla negativa tal.`;
    return `${x.h}${par(x)} är mindre än ${ans.h}${par(ans)}: det ligger längre från 0 åt vänster. Bland negativa tal är det som ligger närmast 0 störst – som −3 °C är varmare än −12 °C.`;
  };
  return choiceTask({ id: 'compare', lv, answer: ans.v, data: { vals: items.map((x) => x.v), ask },
    prompt: `Vilket tal är <b>${ask}</b>?`,
    options: [opt(ans.h, ans.v), ...items.filter((x) => x !== ans).map((x) => opt(x.h, x.v, miss(x)))],
    hints: ['Tänk dig talen på en tallinje eller en termometer: ju längre åt vänster (eller ner), desto mindre.',
      lv <= 1 ? 'Ett negativt tal är mindre ju längre det är från 0: −12 °C är kallare än −3 °C.' : `Skriv talen som decimaltal med lika många decimaler: ${items.map((x) => { const p = x.v.places(); const kk = Math.max(...items.map((y) => y.v.places() ?? 0).filter((z) => z <= 3), 1); const dd = p !== null && p <= kk ? D(x.v, kk) : '≈ ' + D(roundQ(x.v, 3)); return x.h === approx(x.v) ? dd : `${x.h} ${dd.startsWith('≈') ? dd : '= ' + dd}`; }).join(', ')}.`,
      `Från minst till störst: ${sorted.map((x) => x.h).join(' &lt; ')}.`],
    solution: ans.h, why: `Från minst till störst: ${sorted.map((x) => x.h).join(' &lt; ')}.` });
}

function gDiff(lv) {
  let a; let b; let when;
  if (lv <= 1) { a = q(-ri(2, 12)); b = q(ri(1, 12)); when = ['Klockan 06', 'klockan 14']; }
  else if (lv === 2) { const x = ri(2, 9); const y = ri(x + 3, 22); [a, b] = pick([[q(-x), q(-y)], [q(-y), q(-x)]]); when = ['På kvällen', 'mitt i natten']; if (b.gt(a)) when = ['Mitt i natten', 'på morgonen']; }
  else { for (;;) { a = q(-ri(11, 99), 10); b = pick([q(ri(5, 80), 10), q(-ri(5, 80), 10)]); if (!a.isInt() && !b.isInt() && !a.eq(b)) break; } when = ['Klockan 06', 'klockan 14']; }
  const up = b.gt(a); const d = b.sub(a).abs(); const big = up ? b : a; const small = up ? a : b;
  const cross = a.sign() !== b.sign();
  const neg = cross ? (a.lt(0) ? a : b) : null; const pos = cross ? (a.lt(0) ? b : a) : null;
  const traps = [tr(d.neg(), 'Frågan gäller hur många grader – svara med ett antal, utan minustecken.')];
  if (cross) traps.push(tr(neg.abs().sub(pos).abs(), `Du räknade ${D(neg.abs().cmp(pos) > 0 ? neg.abs() : pos)} − ${D(neg.abs().cmp(pos) > 0 ? pos : neg.abs())}. Men ${D(neg)} ligger under noll: från ${D(neg)} till 0 är ${D(neg.abs())} grader, och från 0 till ${D(pos)} är det ${D(pos)} grader till: ${D(neg.abs())} + ${D(pos)} = ${D(d)}.`));
  else traps.push(tr(a.abs().add(b.abs()), `Båda temperaturerna är under noll, så du ska inte lägga ihop dem. Avståndet mellan ${D(a)} och ${D(b)} är ${D(small.abs())} − ${D(big.abs())} = ${D(d)} grader.`));
  return numTask({ id: 'diff', lv, input: 'dec', answer: d, data: { a, b }, model: { pin: a, at: b },
    prompt: `${when[0]} visade termometern <b>${D(a)} °C</b>. ${when[1][0].toUpperCase() + when[1].slice(1)} visade den <b>${D(b)} °C</b>. Hur många grader ${up ? 'varmare' : 'kallare'} var det ${when[1]}?`,
    traps, generic: 'Använd termometern: hur många grader är det från den ena temperaturen till den andra?',
    hints: ['Hur många grader är det från den ena temperaturen till den andra? Termometern kan hjälpa dig.',
      cross ? `Dela upp vägen vid 0: från ${D(neg)} till 0, och sedan från 0 till ${D(pos)}.` : `Båda är under noll. Hur långt är det från ${D(a)} till ${D(b)}?`,
      cross ? `${D(neg.abs())} + ${D(pos)} = ?` : `${D(small.abs())} − ${D(big.abs())} = ?`],
    solution: `${D(d)} grader`, why: `Skillnaden är det högre minus det lägre: ${D(big)} − ${pD(small)} = ${D(d)} grader.${cross ? ` (${D(neg.abs())} grader upp till 0 och ${D(pos)} till.)` : ''}` });
}

function gChange(lv) {
  let a; let c; let down;
  if (lv <= 1) { for (;;) { a = q(ri(-8, 5)); c = q(ri(3, 12)); down = true; if (a.n && a.sub(c).lt(0)) break; } }
  else if (lv === 2) { for (;;) { a = q(-ri(3, 12)); c = q(ri(4, 18)); down = Math.random() < 0.35; const r = down ? a.sub(c) : a.add(c); if (r.n && r.gt(-25)) break; } }
  else { for (;;) { a = q(-ri(5, 60), 10); c = q(ri(15, 90), 10); down = Math.random() < 0.5; const r = down ? a.sub(c) : a.add(c); if (!a.isInt() && !c.isInt() && r.n) break; } }
  const r = down ? a.sub(c) : a.add(c); const op = down ? MINUS : '+'; const cross = a.sign() !== r.sign();
  const traps = [tr(r.neg(), `Rätt antal grader från noll – men fel sida om noll. Det blir ${r.lt(0) ? 'under noll, alltså minus' : 'över noll'}.`),
    tr(down ? a.add(c) : a.sub(c), `${down ? 'Sjunker betyder nedåt – kallare' : 'Stiger betyder uppåt – varmare'}: räkna ${D(a)} ${op} ${D(c)}.`)];
  if (a.lt(0) && down) traps.push(tr(a.add(c).neg(), `Du räknade ${D(c)} − ${D(a.abs())}. Men du startar ${D(a.abs())} grader under noll och ska ${D(c)} grader längre ner: ${D(a)} − ${D(c)} = ${D(r)}.`));
  if (a.lt(0) && !down && cross) traps.push(tr(a.abs().add(c), `Du lade ihop ${D(a.abs())} och ${D(c)}. Men de första ${D(a.abs())} graderna går åt till att komma upp till 0 – sedan är det ${D(c)} − ${D(a.abs())} = ${D(r)} grader kvar.`));
  return numTask({ id: 'change', lv, input: 'dec', answer: r, data: { a, c, down }, model: { pin: a, at: r },
    prompt: `Termometern visar <b>${D(a)} °C</b>. Sedan ${down ? 'sjunker' : 'stiger'} temperaturen <b>${D(c)} grader</b>. Vad visar termometern nu?`,
    traps, generic: `Börja på ${D(a)} och gå ${D(c)} grader ${down ? 'nedåt' : 'uppåt'}.`,
    hints: [`Börja på ${D(a)} °C på termometern.`, `${down ? 'Kallare = nedåt' : 'Varmare = uppåt'}: räkna ${D(a)} ${op} ${D(c)}.`,
      cross ? `Först ${D(a.abs())} grader till 0, sedan ${D(c.sub(a.abs()))} grader till.` : `Från ${D(a)} går du ${D(c)} grader längre ${down ? 'ner' : 'upp'}.`],
    solution: `${D(r)} °C`, why: `${D(a)} ${op} ${D(c)} = ${D(r)}.${cross ? ` ${D(a.abs())} grader till 0, och ${D(c.sub(a.abs()))} grader på andra sidan.` : ''}` });
}

// drag the thermometer: kind 'live', the model holds the answer
function gLive(lv) {
  let target; let prompt; let start = 0; const traps = []; let data;
  if (lv <= 1) { target = q(-ri(3, 18)); start = ri(0, 10); prompt = `Dra i termometern så att den visar <b>${I(target)} °C</b>.`; data = { kind: 'show', target: target.n }; }
  else if (lv === 2) { let a; let c; for (;;) { a = ri(-5, 8); c = ri(6, 15); if (a - c >= -20 && a - c < 0 && a) break; } target = q(a - c); start = a;
    prompt = `Termometern visar <b>${I(a)} °C</b>. Det blir <b>${c} grader kallare</b>. Dra termometern dit.`; traps.push(tr(a + c, 'Kallare betyder nedåt på termometern.')); data = { kind: 'colder', a, c }; }
  else { let a; let b; for (;;) { a = -ri(6, 16); b = ri(2, 14); if ((a + b) % 2 === 0 && a + b) break; } target = q((a + b) / 2); start = 0;
    prompt = `Vilken temperatur ligger <b>mitt emellan</b> ${I(a)} °C och ${I(b)} °C? Dra termometern dit.`;
    traps.push(tr((b - a) / 2, `${(b - a) / 2} grader är halva avståndet. Gå halva avståndet uppåt från ${I(a)}: ${I(a)} + ${(b - a) / 2} = ${I((a + b) / 2)}.`)); data = { kind: 'mid', a, b }; }
  traps.unshift(tr(target.neg(), 'Fel sida om noll: talet ska vara negativt, under nollstrecket.'));
  return numTask({ id: 'live', kind: 'live', lv, input: 'int', answer: target, data, start, prompt, traps,
    tip: 'Dra i den röda stapeln (eller använd pilknapparna) och tryck sedan på <b>Svara</b>.',
    miss: (x) => `Termometern visar ${I(x.n)} °C. ${x.gt(target) ? 'Det ska vara kallare – längre ner.' : 'Det ska vara varmare – längre upp.'}`,
    hints: ['Nollstrecket är mitten av skalan. Under det är temperaturen negativ.', 'Varje streck är 1 grad, och siffrorna står vid var femte grad.', `${I(target)} ligger ${Math.abs(target.n)} streck ${target.lt(0) ? 'under' : 'över'} noll.`],
    solution: `${I(target)} °C`, why: `${I(target)} °C ligger ${grader(Math.abs(target.n))} ${target.lt(0) ? 'under' : 'över'} noll.` });
}

function gMid(lv) {
  let a; let b;
  if (lv <= 3) { for (;;) { a = q(-ri(3, 15)); b = q(ri(1, 12)); if ((a.n + b.n) % 2 && a.add(b).n) break; } }
  else { for (;;) { a = q(-ri(11, 49), 10); b = q(ri(3, 39), 10); if (!a.isInt() && !b.isInt() && a.add(b).n) break; } }
  const mid = a.add(b).div(2); const half = b.sub(a).div(2);
  return numTask({ id: 'mid', lv, input: 'dec', answer: mid, data: { a, b },
    prompt: `Vilket tal ligger <b>mitt emellan</b> ${D(a)} och ${D(b)} på tallinjen?`,
    traps: [tr(half, `${D(half)} är halva avståndet mellan talen. Mittpunkten får du om du går halva avståndet från ${D(a)}: ${D(a)} + ${D(half)} = ${D(mid)}.`),
      tr(mid.neg(), `Fel sida om noll: ${D(a)} ligger längre från 0 än ${D(b)}, så mittpunkten ligger på ${mid.lt(0) ? 'den negativa' : 'den positiva'} sidan.`),
      tr(a.abs().sub(b.abs()).abs().div(2).mul(mid.sign()), `Avståndet mellan talen är ${D(b)} − ${pD(a)} = ${D(b.sub(a))}, inte ${D(a.abs().sub(b.abs()).abs())}.`)],
    hints: ['Mitt emellan betyder lika långt till båda talen.', `Avståndet mellan talen är ${D(b)} − ${pD(a)} = ${D(b.sub(a))}. Vad är hälften av det?`, `Gå halva avståndet från ${D(a)}: ${D(a)} + ${D(half)} = ?`],
    solution: D(mid), why: `Avståndet är ${D(b.sub(a))}, hälften är ${D(half)}: ${D(a)} + ${D(half)} = ${D(mid)}. (Eller: (${D(a)} + ${D(b)}) / 2 = ${D(mid)}.)` });
}

function gMean() {
  let v;
  for (;;) { v = Array.from({ length: 5 }, () => ri(-12, 6)); const s = v.reduce((x, y) => x + y, 0); if (v.filter((x) => x < 0).length >= 3 && s % 5 === 0 && s < 0 && new Set(v).size >= 4) break; }
  const s = v.reduce((x, y) => x + y, 0); const m = q(s, 5); const absMean = q(v.reduce((x, y) => x + Math.abs(y), 0), 5);
  return numTask({ id: 'mean', lv: 4, input: 'dec', answer: m, data: { v },
    prompt: `Temperaturen klockan 07 fem dagar i rad: <b>${v.map((x) => I(x)).join(' °C, ')} °C</b>. Vad är medeltemperaturen?`,
    traps: [tr(absMean, 'Du räknade som om alla temperaturer var positiva. Minusgraderna drar ner summan.'), tr(q(s), `${I(s)} är summan. Dela med antalet dagar, 5.`), tr(m.neg(), 'Fel tecken: summan av temperaturerna är negativ, så medelvärdet blir negativt.')],
    hints: ['Medeltemperatur = summan av temperaturerna delat med antalet dagar.', 'Lägg ihop de positiva och de negativa var för sig och räkna sedan ihop dem.', `Summan är ${I(s)}. ${I(s)} / 5 = ?`],
    solution: `${D(m)} °C`, why: `Summan är ${v.map((x, i) => (i ? pI(x) : I(x))).join(' + ')} = ${I(s)}, och ${I(s)} / 5 = ${D(m)} °C.` });
}

function gRecord() {
  const hi = qd('38.0'); const lo = qd('-52.6'); const d = hi.sub(lo);
  return numTask({ id: 'record', lv: 4, input: 'dec', answer: d, data: { hi, lo },
    prompt: 'Den högsta temperatur som uppmätts i Sverige är <b>38,0 °C</b> och den lägsta <b>−52,6 °C</b> (SMHI). Hur många grader skiljer det?',
    traps: [tr(lo.abs().sub(hi), 'Du räknade 52,6 − 38,0. Men −52,6 ligger under noll: först 52,6 grader upp till 0, sedan 38,0 till.'), tr(d.neg(), 'Svara med ett antal grader, utan minus.')],
    hints: ['Dela upp vägen vid 0.', 'Från −52,6 till 0 är 52,6 grader. Från 0 till 38,0 är 38,0 grader.', '52,6 + 38,0 = ?'],
    solution: '90,6 grader', why: '38,0 − (−52,6) = 38,0 + 52,6 = 90,6 grader. (Rekorden: 38,0 °C i Ultuna 1933 och Målilla 1947, −52,6 °C i Vuoggatjålme 1966.)' });
}

// =====================================================================================================
// Station 2: Räkna med minus – addition, subtraction, "minus minus", the sign rules
// =====================================================================================================
function gAddSub(lv) {
  let a; let b; let op;
  for (;;) {
    if (lv <= 1) { a = q(ri(-9, 9)); b = q(ri(1, 12)); } else if (lv === 2) { a = q(ri(-40, 25)); b = q(ri(5, 40)); } else { a = q(ri(-60, 30), 10); b = q(ri(5, 60), 10); }
    op = pick(['+', '-']); const r0 = op === '+' ? a.add(b) : a.sub(b);
    if (a.n && r0.n && (a.lt(0) || r0.lt(0)) && (lv < 3 || !a.isInt() || !b.isInt())) break;
  }
  const r = op === '+' ? a.add(b) : a.sub(b); const dir = op === '+' ? 'höger' : 'vänster'; const expr = `${D(a)} ${OP[op]} ${D(b)}`;
  const cross = a.sign() !== r.sign();
  const traps = [tr(r.neg(), `Rätt avstånd från noll men fel tecken. Börja på ${D(a)} och gå ${D(b)} steg åt ${dir} – då hamnar du ${r.lt(0) ? 'under' : 'över'} noll.`)];
  if (a.lt(0) && op === '-') traps.push(tr(b.sub(a.abs()), `Du räknade ${D(b)} − ${D(a.abs())}. Men du börjar under noll, på ${D(a)}, och ska ${D(b)} steg till åt vänster – längre bort från noll.`));
  if (a.lt(0) && op === '+') traps.push(tr(a.sub(b), `+ ${D(b)} betyder ${D(b)} steg åt höger – uppåt, mot noll. Inte nedåt.`), tr(a.abs().add(b), `Starten är ${D(a)}, inte ${D(a.abs())}.`));
  if (a.gt(0) && op === '-') traps.push(tr(a.add(b), `Minus ${D(b)} betyder ${D(b)} steg åt vänster.`));
  return numTask({ id: 'addsub', lv, input: lv >= 3 ? 'dec' : 'int', answer: r, data: { a, b, op }, model: { a, b, op },
    prompt: `Räkna ut: <span class="expr">${expr}</span>`, traps, generic: `Börja på ${D(a)} på tallinjen och gå ${D(b)} steg åt ${dir}.`,
    hints: ['Tänk på tallinjen: + betyder steg åt höger, − betyder steg åt vänster.', `Börja på ${D(a)} och gå ${D(b)} steg åt ${dir}.`,
      cross ? `Från ${D(a)} till 0 är ${D(a.abs())} steg. Sedan är det ${D(b.sub(a.abs()))} steg kvar.` : `Du rör dig bort från 0: ${D(a.abs())} + ${D(b)} = ${D(r.abs())}, och tecknet blir minus.`],
    solution: D(r), why: `${expr} = ${D(r)}.${cross ? ` Från ${D(a)} är det ${D(a.abs())} steg till 0 och sedan ${D(b.sub(a.abs()))} till.` : ''}` });
}

function gMM(lv) {
  let a; let b;
  for (;;) { if (lv <= 2) { a = q(ri(-9, 9)); b = q(ri(2, 9)); } else { a = q(ri(-80, 40), 10); b = q(ri(5, 60), 10); } if (a.n && (lv < 3 || !a.isInt() || !b.isInt())) break; }
  const kind = pick(['--', '+-']); const nb = b.neg();
  const r = kind === '--' ? a.add(b) : a.sub(b);
  const expr = `${D(a)} ${kind === '--' ? MINUS : '+'} (${D(nb)})`; const re = `${D(a)} ${kind === '--' ? '+' : MINUS} ${D(b)}`;
  const traps = kind === '--'
    ? [tr(a.sub(b), `Två minustecken i rad: att dra bort ${D(nb)} är samma sak som att lägga till ${D(b)}. ${expr} = ${re}.`), tr(r.neg(), `Rätt steg men fel tecken: ${re} = ${D(r)}.`)]
    : [tr(a.add(b), `Att lägga till ${D(nb)} är samma sak som att dra bort ${D(b)}: ${expr} = ${re}.`), tr(r.neg(), `Rätt steg men fel tecken: ${re} = ${D(r)}.`)];
  return numTask({ id: 'mm', lv, input: lv >= 3 ? 'dec' : 'int', answer: r, data: { a, b, kind }, model: { a, b: nb, op: kind === '--' ? '-' : '+' },
    prompt: `Räkna ut: <span class="expr">${expr}</span>`, traps, generic: `Skriv om först: ${expr} = ${re}.`,
    hints: ['Två tecken i rad: lika tecken (− −) blir plus, olika tecken (+ −) blir minus.', `${expr} = ${re}.`, `Börja på ${D(a)} och gå ${D(b)} steg åt ${kind === '--' ? 'höger' : 'vänster'}.`],
    solution: D(r), why: `${expr} = ${re} = ${D(r)}. ${kind === '--' ? `Att ta bort en skuld på ${D(b)} kr gör dig ${D(b)} kr rikare.` : `Att få en skuld på ${D(b)} kr gör dig ${D(b)} kr fattigare.`}` });
}

function gMulDiv(lv) {
  const three = lv >= 3 && Math.random() < 0.5; let fs; let op; let r;
  if (three) { fs = [ri(2, 5), ri(2, 5), ri(2, 6)].map((x) => (Math.random() < 0.6 ? -x : x)); if (!fs.some((x) => x < 0)) fs[0] = -fs[0]; op = '*'; r = fs.reduce((x, y) => x * y, 1); }
  else {
    const big = lv >= 3 ? 12 : 9; const x = ri(2, big); const y = ri(2, 9); const sx = pick([-1, 1]); let sy = pick([-1, 1]); if (sx > 0 && sy > 0) sy = -1;
    op = pick(['*', '/']);
    if (op === '*') { fs = [sx * x, sy * y]; r = fs[0] * fs[1]; } else { r = sx * sy * x; fs = [r * (sy * y), sy * y]; r = fs[0] / fs[1]; }
  }
  const expr = fs.map((x, i) => (i ? pI(x) : P(I(x), x))).join(` ${OP[op]} `);
  const negs = fs.filter((x) => x < 0).length; const word = op === '*' ? 'gånger' : 'delat med';
  const rule = three ? `${negs} negativa faktorer: ${negs % 2 ? 'udda antal ger minus' : 'jämnt antal ger plus'}.`
    : negs === 2 ? `Minus ${word} minus blir plus.` : `Olika tecken ger minus.`;
  const absR = Math.abs(r);
  const traps = [tr(-r, `Rätt tal men fel tecken. ${rule}`)];
  if (op === '*' && !three) traps.push(tr(fs[0] + fs[1], 'Det där är summan. Här ska talen multipliceras.'));
  return numTask({ id: 'muldiv', lv, input: 'int', answer: q(r), data: { fs, op }, model: !three && op === '*' ? { a: q(fs[0]), b: q(fs[1]), op: '*' } : null,
    prompt: `Räkna ut: <span class="expr">${expr}</span>`, traps, generic: 'Räkna först utan tecken. Bestäm sedan tecknet.',
    hints: ['Räkna först ut svaret utan tecken. Bestäm sedan tecknet.', three ? 'Räkna minustecknen: ett jämnt antal ger plus, ett udda antal ger minus.' : 'Lika tecken ger plus, olika tecken ger minus.',
      `Utan tecken: ${fs.map((x) => Math.abs(x)).join(` ${OP[op]} `)} = ${absR}. ${rule}`],
    solution: I(r), why: `${expr} = ${I(r)}. ${rule}${!three && op === '*' && negs === 2 ? ` ${Math.abs(fs[0])} · ${pI(fs[1])} = ${I(-absR)}, och (${I(fs[0])}) är motsatsen till ${Math.abs(fs[0])} – så produkten byter tecken till ${absR}.` : ''}` });
}

function gExpr(lv) {
  const form = lv >= 4 ? pick(['C', 'D']) : pick(['A', 'B', 'C', 'D']);
  let expr; let r; let steps; const traps = [];
  if (form === 'A') { const a = ri(-9, 9) || 4; const b = ri(2, 9); const c = ri(2, 9); r = a + b - c;
    expr = `${I(a)} − (${I(-b)}) + (${I(-c)})`; steps = `${I(a)} + ${b} − ${c}`;
    traps.push(tr(a - b - c, `Två minus i rad: − (${I(-b)}) betyder + ${b}.`), tr(a + b + c, `+ (${I(-c)}) betyder − ${c}.`)); }
  else if (form === 'B') { const p = ri(2, 6); const qq = ri(2, 6); const rr = ri(3, 20); r = -p * qq + rr;
    expr = `(${I(-p)}) · ${qq} − (${I(-rr)})`; steps = `${I(-p * qq)} + ${rr}`;
    traps.push(tr(-p * qq - rr, `− (${I(-rr)}) betyder + ${rr}.`), tr(p * qq + rr, `(${I(-p)}) · ${qq} är negativt: olika tecken ger minus.`)); }
  else if (form === 'C') { const p = ri(2, 6); const q2 = ri(2, 6); const rr = ri(2, 6); const s = ri(2, 6); r = p * q2 - rr * s;
    expr = `${I(-p)} · (${I(-q2)}) + (${I(-rr)}) · ${s}`; steps = `${p * q2} + (${I(-rr * s)}) = ${p * q2} − ${rr * s}`;
    traps.push(tr(-p * q2 - rr * s, `${I(-p)} · (${I(-q2)}) = +${p * q2}: minus gånger minus blir plus.`), tr(p * q2 + rr * s, `(${I(-rr)}) · ${s} = ${I(-rr * s)}: olika tecken ger minus.`)); }
  else { const a = ri(-8, 8) || -3; const b = ri(2, 6); const c = ri(2, 7); r = a + b * c;
    expr = `${I(a)} − ${b} · (${I(-c)})`; steps = `${I(a)} − (${I(-b * c)}) = ${I(a)} + ${b * c}`;
    traps.push(tr((a - b) * -c, 'Multiplikation går före subtraktion: räkna ' + `${b} · (${I(-c)})` + ' först.'), tr(a - b * c, `${b} · (${I(-c)}) = ${I(-b * c)}, och − (${I(-b * c)}) blir + ${b * c}.`)); }
  traps.push(tr(-r, 'Kontrollera tecknen ett steg i taget.'));
  return numTask({ id: 'expr', lv, input: 'int', answer: q(r), data: { form, expr }, prompt: `Räkna ut: <span class="expr">${expr}</span>`, traps,
    generic: 'Ta ett steg i taget: multiplikation först, sedan plus och minus från vänster.',
    hints: ['Multiplikation först, sedan plus och minus från vänster.', 'Skriv om tecknen: − (−) blir +, + (−) blir −, och minus gånger minus blir plus.', `${expr} = ${steps} = ?`],
    solution: I(r), why: `${expr} = ${steps} = ${I(r)}.` });
}

function gDebt(lv) {
  const v2 = Math.random() < 0.45;
  if (!v2) {
    let s0; let ins; let fee; for (;;) { s0 = -ri(5, 30) * 10; ins = ri(2, 15) * 10; fee = ri(1, 8) * 10; if (s0 + ins - fee !== 0) break; }
    const r = s0 + ins - fee;
    return numTask({ id: 'debt', lv, input: 'int', answer: q(r), data: { s0, ins, fee, v2 },
      prompt: `Ditt konto har saldot <b>${I(s0)} kr</b> – du är skyldig banken ${-s0} kr. Du sätter in <b>${ins} kr</b>. Sedan drar banken en avgift på <b>${fee} kr</b>. Vad är saldot nu?`,
      traps: [tr(s0 - ins - fee, 'En insättning gör saldot större – också när det är negativt. Skulden minskar.'), tr(s0 + ins + fee, 'En avgift drar bort pengar från saldot.'), tr(-r, 'Kontrollera tecknet: är du fortfarande skyldig banken pengar?')],
      hints: ['Skriv det som en räkning: saldo + insättning − avgift.', `${I(s0)} + ${ins} − ${fee} = ?`, `${I(s0)} + ${ins} = ${I(s0 + ins)}. Dra sedan bort ${fee}.`],
      solution: `${I(r)} kr`, why: `${I(s0)} + ${ins} − ${fee} = ${I(r)} kr.` });
  }
  const s0 = -ri(4, 25) * 10; const fee = ri(2, 6) * 10; const r = s0 + fee;
  return numTask({ id: 'debt', lv, input: 'int', answer: q(r), data: { s0, fee, v2 },
    prompt: `Ditt konto har saldot <b>${I(s0)} kr</b>. Banken upptäcker att en avgift på ${fee} kr var fel och <b>tar bort</b> den, alltså − (${I(-fee)} kr). Vad blir saldot?`,
    traps: [tr(s0 - fee, `Att ta bort en avgift gör saldot större: − (${I(-fee)}) = + ${fee}.`), tr(-r, 'Kontrollera tecknet: är saldot fortfarande negativt?')],
    hints: ['Avgiften drog ner saldot. Vad händer när den tas bort?', `${I(s0)} − (${I(-fee)}) = ${I(s0)} + ${fee}.`, `${I(s0)} + ${fee} = ?`],
    solution: `${I(r)} kr`, why: `${I(s0)} − (${I(-fee)}) = ${I(s0)} + ${fee} = ${I(r)} kr. Att ta bort något negativt gör summan större.` });
}

function gBox() {
  const form = pick(['sub', 'mul', 'div', 'sub2']); let left; let c; let x; let calc; let b = 0; let a = 0;
  if (form === 'sub') { a = ri(-9, 9) || 5; for (;;) { c = ri(-12, 12); if (c !== a && c) break; } x = a - c; left = `${I(a)} − ${BOX}`; calc = (v) => q(a).sub(v); }
  else if (form === 'sub2') { a = ri(2, 12); for (;;) { c = ri(-15, -1); if (c + a) break; } x = c + a; left = `${BOX} − ${a}`; calc = (v) => v.sub(a); }
  else if (form === 'mul') { b = ri(2, 9); x = nz(-9, 9); c = x * -b; left = `${BOX} · (${I(-b)})`; calc = (v) => v.mul(-b); }
  else { b = ri(2, 9); c = nz(-9, 9); x = c * -b; left = `${BOX} / (${I(-b)})`; calc = (v) => v.div(-b); }
  return numTask({ id: 'box', lv: 4, input: 'int', answer: q(x), data: { form, c, a, b },
    prompt: `Vilket tal ska stå i rutan? <span class="expr">${left} = ${I(c)}</span>`,
    traps: [tr(-x, `Fel tecken. Sätt in ${I(-x)} i rutan: det ger ${fracOrDec(calc(q(-x)))}, inte ${I(c)}.`)],
    miss: (v) => `Sätt in ${fracOrDec(v)} i rutan och räkna: det ger ${fracOrDec(calc(v))}, inte ${I(c)}.`,
    hints: ['Prova ett tal i rutan och räkna efter. Stämmer det?', form.startsWith('sub') ? 'Tänk på tallinjen: hur långt och åt vilket håll?' : form === 'mul' ? 'Vilket tal gånger ett negativt tal ger svaret? Bestäm talet först, sedan tecknet.' : 'Division går baklänges med multiplikation.', `Rutan = ${I(x)}? Kontrollera: ${left.replace(BOX, pI(x))} = ${I(c)}.`],
    solution: I(x), why: `${left.replace(BOX, pI(x))} = ${I(c)}.` });
}
const fracOrDec = (x) => (x.places() !== null && x.places() <= 3 ? D(x) : F(x));

function gPow() {
  const minusSq = Math.random() < 0.35;
  if (minusSq) {
    const a = ri(2, 9);
    return numTask({ id: 'pow', lv: 4, input: 'int', answer: q(-a * a), data: { a, minusSq },
      prompt: `Räkna ut: <span class="expr">${MINUS}${a}<sup>2</sup></span>`,
      traps: [tr(a * a, `${MINUS}${a}<sup>2</sup> betyder −(${a} · ${a}). Potensen gäller bara ${a}, inte minustecknet. (${I(-a)})<sup>2</sup> = ${a * a} är något annat.`), tr(-2 * a, 'Potens betyder upprepad multiplikation, inte gånger 2.')],
      hints: ['Potensen räknas före minustecknet framför.', `${MINUS}${a}<sup>2</sup> = −(${a} · ${a}).`, `${a} · ${a} = ${a * a}. Sätt minus framför.`],
      solution: I(-a * a), why: `${MINUS}${a}<sup>2</sup> = −(${a} · ${a}) = ${I(-a * a)}. Med parentes blir det annorlunda: (${I(-a)})<sup>2</sup> = ${a * a}.` });
  }
  let a; let n; for (;;) { a = ri(2, 5); n = ri(2, 5); if (a ** n <= 1024) break; }
  const r = (-a) ** n;
  return numTask({ id: 'pow', lv: 4, input: 'int', answer: q(r), data: { a, n, minusSq },
    prompt: `Räkna ut: <span class="expr">(${I(-a)})<sup>${n}</sup></span>`,
    traps: [tr(-r, `Räkna minustecknen: ${n} faktorer (${I(-a)}) – ${n % 2 ? 'udda antal ger minus' : 'jämnt antal ger plus'}.`), tr(-a * n, `Potens betyder upprepad multiplikation: ${Array(n).fill(`(${I(-a)})`).join(' · ')}, inte (${I(-a)}) · ${n}.`)],
    hints: [`(${I(-a)})<sup>${n}</sup> = ${Array(n).fill(`(${I(-a)})`).join(' · ')}.`, 'Räkna först utan tecken. Ett jämnt antal minustecken ger plus, ett udda antal ger minus.', `${a}<sup>${n}</sup> = ${a ** n}, och tecknet blir ${n % 2 ? 'minus' : 'plus'}.`],
    solution: I(r), why: `(${I(-a)})<sup>${n}</sup> = ${Array(n).fill(`(${I(-a)})`).join(' · ')} = ${I(r)}. ${n} minustecken: ${n % 2 ? 'udda antal ger minus' : 'jämnt antal ger plus'}.` });
}

function gSigns() {
  const n = ri(3, 9); const p = ri(1, 5); const negAns = n % 2 === 1;
  const pos = 'Positivt'; const neg = 'Negativt';
  return choiceTask({ id: 'signs', lv: 4, answer: negAns ? neg : pos, data: { n, p },
    prompt: `Du multiplicerar <b>${n} negativa tal</b> och <b>${p} ${p === 1 ? 'positivt' : 'positiva'} tal</b> med varandra. Inget av talen är 0. Vilket tecken får produkten?`,
    options: [opt(negAns ? neg : pos), opt(negAns ? pos : neg, null, `Para ihop minustecknen två och två: varje par blir plus. ${n} är ${negAns ? 'udda, så ett minustecken blir över' : 'jämnt, så inget minustecken blir över'}.`),
      opt('Det går inte att veta utan talen', null, 'Tecknet beror bara på hur många faktorer som är negativa – inte på vilka tal det är.'),
      opt('Produkten blir 0', null, 'En produkt blir 0 bara om någon faktor är 0.')],
    hints: ['Två negativa faktorer ger plus. Vad händer med tre?', 'De positiva talen ändrar aldrig tecknet. Räkna bara de negativa.', `${n} negativa: para ihop dem två och två – blir något över?`],
    solution: negAns ? neg : pos, why: `${n} negativa faktorer – ${negAns ? 'ett udda antal, så produkten blir negativ' : 'ett jämnt antal, så produkten blir positiv'}. ${p === 1 ? 'Det positiva talet' : `De ${p} positiva`} ändrar inte tecknet.` });
}

// =====================================================================================================
// Station 3: Bråk och blandad form – read, convert, simplify, compare
// =====================================================================================================
function barsSVG(n, d, wholes) {
  const W = 420; const bw = 400; const bh = 38; const gap = 12; const H = wholes * (bh + gap);
  let s = `<svg class="bars" viewBox="0 0 ${W} ${H}" role="img" aria-label="${wholes} staplar, var och en delad i ${d} bitar, ${n} bitar färgade">`;
  for (let w = 0; w < wholes; w++) for (let i = 0; i < d; i++) {
    const k = w * d + i; s += `<rect class="pc${k < n ? ' on' : ''}" x="${(10 + (i * bw) / d).toFixed(1)}" y="${w * (bh + gap) + 4}" width="${(bw / d).toFixed(1)}" height="${bh}"/>`;
  }
  return s + '</svg>';
}
function gBars(lv) {
  const d = pick([3, 4, 5, 6, 8]); const wholes = pick([2, 3]); let n; do n = ri(d + 1, wholes * d - 1); while (n % d === 0);
  const ans = q(n, d); const full = Math.floor(n / d);
  return numTask({ id: 'bars', lv, input: 'frac', answer: ans, data: { n, d, wholes }, model: { x: ans },
    prompt: `Varje stapel är <b>en hel</b>. Hur mycket är färgat? Svara med ett bråk eller i blandad form.${barsSVG(n, d, wholes)}`,
    traps: [tr(q(n, wholes * d), `Nämnaren ska vara antalet bitar i <b>en</b> hel (${d}), inte i alla staplar (${wholes * d}). Det färgade är mer än en hel!`),
      tr(q(n - full * d, d), `Glöm inte de${full > 1 ? ' hela' : 'n hela'} stapeln${full > 1 ? 'a' : ''}: ${full} hel${full > 1 ? 'a' : ''} och ${n - full * d} bitar till.`),
      tr(q(wholes * d - n, d), 'Du räknade de vita bitarna. Räkna de färgade.')],
    hints: [`Varje stapel är delad i ${d} lika stora bitar. Varje bit är alltså en ${del1(d)}, ${Fp(1, d)}.`, `Räkna de färgade bitarna. Hur många ${del(d)} är det?`, `${full === 1 ? '1 hel stapel är' : `${full} hela staplar är`} ${full * d} bitar. Lägg till de färgade bitarna i nästa stapel.`],
    solution: `${F(ans)} = ${M(ans)}`, why: `${n} ${del(d)}: ${Fp(n, d)}${gcdI(n, d) > 1 ? ` = ${F(ans)}` : ''} = ${M(ans)} – ${full} ${full > 1 ? 'hela' : 'hel'} och ${Fp(n - full * d, d)}.` });
}

function gToMixed(lv) {
  const d = ri(3, 9); const w = ri(1, lv >= 2 ? 6 : 4); let r; do r = ri(1, d - 1); while (gcdI(r, d) > 1); const n = w * d + r;
  const neg = lv >= 2 && Math.random() < 0.5; const x = q(neg ? -n : n, d);
  const traps = [];
  if (neg) traps.push(tr(q(-(w + 1) * d - (d - r), d), `Blandad form med minus betyder −(heltal + bråk): ${M(x)} = −(${w} + ${Fp(r, d)}). Gör om ${Fp(n, d)} först och sätt sedan minus framför.`));
  traps.push(tr(x.neg(), 'Glöm inte tecknet.'));
  return numTask({ id: 'tomixed', lv, input: 'frac', form: 'mixed', answer: x, data: { n: neg ? -n : n, d }, model: { x },
    prompt: `Skriv ${F(x)} i <b>blandad form</b>.`, traps,
    generic: `${Fp(n, d)} = ${n} ${del(d)}. Hur många hela ryms – en hel är ${d} ${del(d)} – och hur många ${del(d)} blir över?`,
    hints: [`En hel är ${Fp(d, d)}. Hur många gånger ryms ${d} i ${n}?`, `${w} · ${d} = ${w * d}. Hur många ${del(d)} blir över?`, `${n} − ${w * d} = ${r}, så ${Fp(n, d)} = ${w} ${w > 1 ? 'hela' : 'hel'} och ${Fp(r, d)}.${neg ? ' Sätt minus framför alltihop.' : ''}`],
    solution: M(x), why: `${F(x)}: ${d} ryms ${gang(w)} i ${n} (${w} · ${d} = ${w * d}), och ${r} blir över. ${F(x)} = ${M(x)}.${neg ? ` Minus gäller hela talet: −(${w} + ${Fp(r, d)}).` : ''}` });
}

function gToImproper(lv) {
  const b = ri(2, 9); const w = ri(1, lv >= 2 ? 7 : 4); let a; do a = ri(1, b - 1); while (gcdI(a, b) > 1);
  const neg = lv >= 2 && Math.random() < 0.5; const x = q(neg ? -(w * b + a) : w * b + a, b); const sg = neg ? -1 : 1;
  const traps = [tr(q(sg * (w * a + b), b), `Du multiplicerade heltalet med täljaren. En hel är ${Fp(b, b)}, så ${w === 1 ? '1 hel' : `${w} hela`} är ${Fp(w * b, b)}.`),
    tr(q(sg * (w + a), b), `Heltalet ${w} är ${w * b} ${del(b)}, inte ${w}.`)];
  if (neg) traps.push(tr(q(-w * b + a, b), `${M(x)} betyder −(${w} + ${Fp(a, b)}), inte −${w} + ${Fp(a, b)}. Gör om ${w} ${Fp(a, b)} och sätt minus framför.`));
  return numTask({ id: 'toimproper', lv, input: 'frac', form: 'frac', answer: x, data: { w: sg * w, a, b, neg }, model: { x },
    prompt: `Skriv ${M(x)} som ett <b>bråk</b> (utan heltal).`, traps,
    generic: `Hur många ${del(b)} är ${w} hela? Lägg sedan till ${Fp(a, b)}.`,
    hints: [`En hel är ${Fp(b, b)}.`, `${w === 1 ? '1 hel' : `${w} hela`} är ${w} · ${b} = ${w * b} ${del(b)}.`, `${w * b} + ${a} = ${w * b + a} ${del(b)}.${neg ? ' Och minus framför.' : ''}`],
    solution: F(x), why: `${w === 1 ? '1 hel' : `${w} hela`} = ${Fp(w * b, b)}, och ${Fp(w * b, b)} + ${Fp(a, b)} = ${Fp(w * b + a, b)}.${neg ? ` Alltså ${M(x)} = ${F(x)}.` : ''}` });
}

function gSimplify(lv) {
  let a; let b; do { b = ri(2, 9); a = lv >= 3 ? ri(1, 2 * b) : ri(1, b - 1); } while (gcdI(a, b) > 1 || a % b === 0);
  const k = pick(lv >= 3 ? [6, 8, 9, 12, 14, 15] : [4, 6, 8, 9, 10]); const neg = lv >= 3 && Math.random() < 0.5;
  const x = q(neg ? -a : a, b);
  return numTask({ id: 'simplify', lv, input: 'frac', form: 'simplest', answer: x, data: { n: (neg ? -a : a) * k, d: b * k }, model: { x },
    prompt: `Förkorta ${neg ? MINUS : ''}${Fp(a * k, b * k)} så långt det går.`,
    traps: [tr(x.neg(), 'Glöm inte tecknet.'), tr(q(b, a).mul(neg ? -1 : 1), 'Du har vänt på bråket. Täljaren ska stå kvar upptill.')],
    generic: 'Förkorta betyder att dela täljaren och nämnaren med samma tal. Värdet får inte ändras.',
    hints: [`Hitta ett tal som går jämnt upp i både ${a * k} och ${b * k}.`, `Den största gemensamma delaren till ${a * k} och ${b * k} är ${k}.`, `${a * k} / ${k} = ${a} och ${b * k} / ${k} = ${b}.`],
    solution: F(x), why: `Dela täljare och nämnare med ${k}: ${Fp(a * k, b * k)} = ${Fp(a, b)}. ${a} och ${b} har ingen gemensam faktor, så det går inte att förkorta mer.` });
}

function gCmpFr(lv) {
  let x; let y;
  const equal = lv <= 2 && Math.random() < 0.2;
  for (;;) {
    const b = ri(3, 9); const d = ri(3, 12); if (b === d) continue;
    const a = ri(1, b - 1); const c = ri(1, d - 1); if (gcdI(a, b) > 1) continue;
    x = q(a, b); y = q(c, d);
    if (equal) { const k = ri(2, 3); y = { v: x, h: Fp(a * k, b * k) }; break; }
    if (gcdI(c, d) > 1 || x.eq(y)) continue;
    if (Math.abs(x.toNumber() - y.toNumber()) > 0.2) continue;
    if (lv >= 3) { x = x.neg(); y = y.neg(); }
    break;
  }
  const X = { v: x, h: F(x) }; const Y = equal ? y : { v: y, h: F(y) };
  const same = 'De är lika stora';
  if (equal) {
    return choiceTask({ id: 'cmpfr', lv, answer: same, data: { x: X.v, y: Y.v, eq: true },
      prompt: `Vilket bråk är störst: ${X.h} eller ${Y.h}?`,
      options: [opt(same), opt(X.h, X.v, `Förkorta ${Y.h}: det blir ${X.h}. De är lika stora.`), opt(Y.h, Y.v, `${Y.h} har större tal, men bitarna är mindre. Förkorta: ${Y.h} = ${X.h}.`)],
      hints: ['Kan något av bråken förkortas?', `Förkorta ${Y.h}.`, `${Y.h} = ${X.h}.`], solution: same, why: `${Y.h} = ${X.h} – samma värde, uttryckt med mindre bitar.` });
  }
  const big = X.v.gt(Y.v) ? X : Y; const small = big === X ? Y : X;
  const Lc = lcmI(X.v.d, Y.v.d);
  const toC = (z) => `${z.v.sign() < 0 ? MINUS : ''}${Fp(Math.abs(z.v.n) * (Lc / z.v.d), Lc)}`;
  const eqC = (z) => (z.v.d === Lc ? z.h : `${z.h} = ${toC(z)}`);
  let m = `Med gemensam nämnare: ${eqC(small)} och ${eqC(big)}.`;
  if (lv >= 3) m += ' För negativa tal är det tvärtom: det tal som ligger längst från 0 är minst.';
  else if (small.v.d > big.v.d) m = `En större nämnare betyder mindre bitar. ${m}`;
  return choiceTask({ id: 'cmpfr', lv, answer: big.v, data: { x: X.v, y: Y.v },
    prompt: `Vilket tal är störst: ${X.h} eller ${Y.h}?`,
    options: [opt(big.h, big.v), opt(small.h, small.v, m), opt(same, null, `Inte samma värde: ${toC(small)} och ${toC(big)}.`)],
    hints: ['Gör om bråken så att de har samma nämnare – samma bitstorlek.', `En gemensam nämnare är ${Lc}.`, `${eqC(X)} och ${eqC(Y)}.${lv >= 3 ? ' Vilket ligger närmast 0?' : ''}`],
    solution: big.h, why: `${toC(small)} &lt; ${toC(big)}, alltså är ${big.h} störst.${lv >= 3 ? ` På tallinjen ligger ${small.h} längre åt vänster.` : ''}` });
}

function gMidFr(lv) {
  let x; let y; for (;;) { const b = ri(2, 6); const d = ri(2, 8); const a = ri(1, b - 1); const c = ri(1, d - 1); x = q(a, b); y = q(c, d); if (x.lt(y) && x.d !== y.d && gcdI(a, b) === 1 && gcdI(c, d) === 1) break; }
  if (lv >= 4 && Math.random() < 0.5) x = x.neg();
  const mid = x.add(y).div(2); const med = q(x.n + y.n, x.d + y.d); const L = lcmI(x.d, y.d);
  const toL = (z) => `${z.sign() < 0 ? MINUS : ''}${Fp(Math.abs(z.n) * (L / z.d), L)}`;
  return numTask({ id: 'midfr', lv, input: 'frac', answer: mid, data: { x, y },
    prompt: `Vilket tal ligger <b>mitt emellan</b> ${F(x)} och ${F(y)}? Svara i bråkform.`,
    traps: [tr(med, `${F(med)} ligger mellan talen, men inte mitt emellan. Täljare + täljare och nämnare + nämnare ger inte mittpunkten. Räkna (${F(x)} + ${F(y)}) / 2.`), tr(x.add(y), 'Det där är summan. Mittpunkten är summan delad med 2.'), tr(y.sub(x).div(2), 'Det där är halva avståndet. Lägg det till det minsta talet.')],
    hints: ['Mitt emellan = summan delad med 2.', `Gemensam nämnare ${L}: ${[x, y].map((z) => (z.d === L ? F(z) : `${F(z)} = ${toL(z)}`)).join(' och ')}.`, `(${toL(x)} + ${toL(y)}) / 2 = ${toL(x.add(y))} / 2 = ?`],
    solution: F(mid), why: `(${F(x)} + ${F(y)}) / 2 = ${F(x.add(y))} / 2 = ${F(mid)}.` });
}

function gMissing() {
  let a; let b; do { b = ri(2, 9); a = ri(1, b + 3); } while (gcdI(a, b) > 1);
  const k = ri(2, 7); const neg = Math.random() < 0.4; const sa = neg ? -a : a; const where = pick(['num', 'den']);
  const lhs = `${neg ? MINUS : ''}${Fp(a, b)}`;
  if (where === 'num') {
    const D2 = b * k; const ans = sa * k;
    return numTask({ id: 'missing', lv: 4, input: 'int', answer: q(ans), data: { a: sa, b, k, where },
      prompt: `Vilket tal ska stå i rutan? <span class="expr">${lhs} = <span class="fr"><span class="nu">${BOX}</span><span class="de">${D2}</span></span></span>`,
      traps: [tr(sa + (D2 - b), `Från ${b} till ${D2} har nämnaren <b>multiplicerats</b> med ${k} – inte ökat med ${D2 - b}. Täljaren ska också multipliceras med ${k}.`), tr(-ans, `Bråket är ${neg ? 'negativt' : 'positivt'}, så täljaren ska vara ${neg ? 'negativ' : 'positiv'}.`)],
      hints: [`Hur har nämnaren ändrats från ${b} till ${D2}?`, `${b} · ${k} = ${D2}.`, `Täljaren: ${I(sa)} · ${k} = ?`],
      solution: I(ans), why: `${lhs} = ${Fs(ans, D2)}: både täljaren och nämnaren multipliceras med ${k}.` });
  }
  const N2 = a * k; const ans = b * k;
  return numTask({ id: 'missing', lv: 4, input: 'int', answer: q(ans), data: { a: sa, b, k, where },
    prompt: `Vilket tal ska stå i rutan? <span class="expr">${lhs} = ${neg ? MINUS : ''}<span class="fr"><span class="nu">${N2}</span><span class="de">${BOX}</span></span></span>`,
    traps: [tr(b + (N2 - a), `Från ${a} till ${N2} har täljaren <b>multiplicerats</b> med ${k} – inte ökat med ${N2 - a}. Nämnaren ska också multipliceras med ${k}.`)],
    hints: [`Hur har täljaren ändrats från ${a} till ${N2}?`, `${a} · ${k} = ${N2}.`, `Nämnaren: ${b} · ${k} = ?`],
    solution: I(ans), why: `Täljaren och nämnaren multipliceras med samma tal, ${k}: ${Fp(a, b)} = ${Fp(N2, ans)}.` });
}

// =====================================================================================================
// Station 4: Räkna med bråk – + − · / with unlike denominators, mixed numbers, negative fractions
// =====================================================================================================
function properFrac(dmin, dmax) { for (;;) { const d = ri(dmin, dmax); const n = ri(1, d - 1); if (gcdI(n, d) === 1) return q(n, d); } }
const ex = (x, y, op) => `${F(x)} ${OP[op]} ${pF(y)}`;
function fracSteps(x, y, op) {
  const L = lcmI(x.d, y.d); const nx = x.n * (L / x.d); const ny = y.n * (L / y.d); const r = op === '+' ? x.add(y) : x.sub(y);
  const rn = op === '+' ? nx + ny : nx - ny;
  return { L, text: `${F(x)} ${OP[op]} ${pF(y)} = ${x.n < 0 ? MINUS : ''}${Fp(Math.abs(nx), L)} ${OP[op]} ${P(`${y.n < 0 ? MINUS : ''}${Fp(Math.abs(ny), L)}`, y)} = ${rn < 0 ? MINUS : ''}${Fp(Math.abs(rn), L)}${gcdI(rn, L) > 1 ? ` = ${F(r)}` : ''}${Math.abs(r.n) > r.d && !r.isInt() ? ` = ${M(r)}` : ''}`, nx, ny, r };
}
function gAddFr(lv) {
  let x; let y; let op;
  for (;;) { x = properFrac(2, lv <= 1 ? 6 : 9); y = properFrac(2, lv <= 1 ? 6 : 9); op = lv <= 1 ? '+' : pick(['+', '-']); if (x.d !== y.d && (lv > 1 || x.d % y.d && y.d % x.d) && !(op === '-' && x.eq(y))) break; }
  const st = fracSteps(x, y, op); const r = st.r;
  const traps = [tr(q(op === '+' ? x.n + y.n : x.n - y.n, op === '+' ? x.d + y.d : (x.d - y.d) || 1).mul(1), op === '+'
    ? `Du lade ihop nämnarna också. Nämnaren talar om hur stora bitarna är – gör om till samma bitstorlek först: ${st.L}-delar.`
    : 'Du drog bort nämnarna från varandra. Nämnaren talar om bitarnas storlek – gör om till samma nämnare först.'),
  tr(q(op === '+' ? x.n + y.n : x.n - y.n, st.L), `Gemensam nämnare ${st.L} är rätt, men täljarna ska förlängas lika mycket som nämnarna: ${F(x)} = ${Fp(Math.abs(st.nx), st.L)} och ${F(y)} = ${Fp(Math.abs(st.ny), st.L)}.`)];
  if (r.n) traps.push(tr(r.neg(), `Rätt storlek men fel tecken. ${r.lt(0) ? `${F(y)} är större än ${F(x)}, så svaret blir negativt.` : 'Svaret är positivt.'}`));
  return numTask({ id: 'addfr', lv, input: 'frac', answer: r, data: { x, y, op }, model: { x, y, op },
    prompt: `Räkna ut: <span class="expr">${ex(x, y, op)}</span>`, traps, generic: `Gör om till gemensam nämnare (${st.L}) först.`,
    hints: ['Bitarna är olika stora. Gör om båda bråken till samma nämnare.', `En gemensam nämnare är ${st.L}: ${F(x)} = ${Fp(st.nx, st.L)} och ${F(y)} = ${Fp(st.ny, st.L)}.`, `${Fp(st.nx, st.L)} ${OP[op]} ${Fp(st.ny, st.L)} = ? Täljarna räknas, nämnaren står kvar.`],
    solution: F(r), why: `${st.text}.` });
}

function gMixedFr(lv) {
  let w1; let w2; let x; let y; let op;
  for (;;) { w1 = ri(2, 5); w2 = ri(1, w1 - 1); x = properFrac(2, 6); y = properFrac(2, 6); op = pick(['+', '-', '-']); if (x.d !== y.d && lcmI(x.d, y.d) <= 15 && (op === '+' || x.lt(y))) break; }
  const A = x.add(w1); const B = y.add(w2); const r = op === '+' ? A.add(B) : A.sub(B);
  const traps = [];
  if (op === '-') traps.push(tr(y.sub(x).add(w1 - w2), `Du tog ${F(y)} − ${F(x)} i stället för ${F(x)} − ${F(y)}. ${F(x)} är mindre än ${F(y)} – växla in en hel: ${M(A)} = ${w1 - 1} ${Fp(x.n + x.d, x.d)}.`));
  traps.push(tr(q(op === '+' ? x.n + y.n : x.n - y.n, op === '+' ? x.d + y.d : Math.abs(x.d - y.d) || 1).add(op === '+' ? w1 + w2 : w1 - w2), 'Nämnarna ska inte räknas ihop. Gör om till gemensam nämnare först.'));
  const L = lcmI(x.d, y.d);
  return numTask({ id: 'mixedfr', lv, input: 'frac', answer: r, data: { A, B, op },
    prompt: `Räkna ut: <span class="expr">${M(A)} ${OP[op]} ${M(B)}</span>`, traps,
    generic: 'Gör om båda talen till bråk (eller räkna heltal och bråk för sig, men växla när bråkdelen inte räcker).',
    hints: ['Ett sätt: gör om båda talen till bråk utan heltal.', `${M(A)} = ${F(A)} och ${M(B)} = ${F(B)}. Gemensam nämnare: ${L}.`, `${Fp(A.n * (L / A.d), L)} ${OP[op]} ${Fp(B.n * (L / B.d), L)} = ?`],
    solution: M(r), why: `${M(A)} ${OP[op]} ${M(B)} = ${Fp(A.n * (L / A.d), L)} ${OP[op]} ${Fp(B.n * (L / B.d), L)} = ${Fp(r.n * (L / r.d), L)}${gcdI(r.n * (L / r.d), L) > 1 ? ` = ${F(r)}` : ''} = ${M(r)}.` });
}

function gMulFr(lv) {
  const form = lv <= 2 ? pick(['kx', 'xy']) : pick(['kx', 'xy', 'mixk']); let prompt; let r; const traps = []; let why; let hints; let data;
  if (form === 'kx') {
    const k = ri(2, 6); const x = properFrac(3, 9); r = x.mul(k); data = { k, x };
    prompt = `Räkna ut: <span class="expr">${k} · ${F(x)}</span>`;
    traps.push(tr(q(k * x.n, k * x.d), `Du multiplicerade både täljaren och nämnaren med ${k} – då är det samma tal som förut (du har förlängt). ${k} · ${F(x)} betyder ${Array(Math.min(k, 4)).fill(F(x)).join(' + ')}${k > 4 ? ' + …' : ''}.`), tr(q(x.n, k * x.d), `Du multiplicerade nämnaren. Då blir bitarna mindre – men ${k} · ${F(x)} ska bli större än ${F(x)}.`));
    hints = [`${k} · ${F(x)} = ${F(x)} + ${F(x)}${k > 2 ? ' + …' : ''} (${k} gånger).`, 'Bara täljaren multipliceras: antalet bitar blir fler, bitarna är lika stora.', `${k} · ${x.n} = ${k * x.n}, så ${Fp(k * x.n, x.d)}.`];
    why = `${k} · ${F(x)} = ${Fp(k * x.n, x.d)}${gcdI(k * x.n, x.d) > 1 ? ` = ${F(r)}` : ''}${r.n > r.d && !r.isInt() ? ` = ${M(r)}` : ''}.`;
  } else if (form === 'xy') {
    let x; let y; do { x = properFrac(2, 9); y = properFrac(2, 9); } while (x.d === y.d && x.n === y.n);
    if (lv >= 3 && Math.random() < 0.5) x = x.neg();
    r = x.mul(y); data = { x, y };
    prompt = `Räkna ut: <span class="expr">${F(x)} · ${pF(y)}</span>`;
    traps.push(tr(q(x.n * y.n, x.d), 'Vid multiplikation behövs ingen gemensam nämnare: täljare · täljare och nämnare · nämnare.'), tr(x.add(y), 'Det där är summan. Här ska bråken multipliceras.'));
    if (r.n) traps.push(tr(r.neg(), 'Kontrollera tecknet: olika tecken ger minus.'));
    hints = ['Täljare gånger täljare, nämnare gånger nämnare.', `${Math.abs(x.n)} · ${y.n} = ${Math.abs(x.n * y.n)} och ${x.d} · ${y.d} = ${x.d * y.d}.`, `${Fp(Math.abs(x.n * y.n), x.d * y.d)} – går det att förkorta?${x.lt(0) ? ' Och tecknet blir minus.' : ''}`];
    why = `${F(x)} · ${F(y)} = ${x.lt(0) ? MINUS : ''}${Fp(Math.abs(x.n) * y.n, x.d * y.d)}${gcdI(x.n * y.n, x.d * y.d) > 1 ? ` = ${F(r)}` : ''}. ${x.lt(0) ? 'Olika tecken ger minus. ' : ''}(${F(y)} av ${F(x.abs())} – mindre än båda.)`;
  } else {
    const w = ri(1, 4); const x = properFrac(2, 6); const k = ri(2, 5); const A = x.add(w); r = A.mul(k); data = { A, k };
    prompt = `Räkna ut: <span class="expr">${M(A)} · ${k}</span>`;
    traps.push(tr(x.add(w * k), `Du multiplicerade bara heltalet. ${M(A)} · ${k} = ${w} · ${k} + ${F(x)} · ${k}.`), tr(x.mul(k).add(w), 'Du multiplicerade bara bråkdelen. Heltalet ska också gånger ' + k + '.'));
    hints = [`${M(A)} = ${w} + ${F(x)}. Båda delarna ska gånger ${k}.`, `${w} · ${k} = ${w * k} och ${F(x)} · ${k} = ${F(x.mul(k))}.`, `${w * k} + ${F(x.mul(k))} = ?`];
    why = `${M(A)} · ${k} = ${w} · ${k} + ${F(x)} · ${k} = ${w * k} + ${F(x.mul(k))} = ${M(r)}.`;
  }
  return numTask({ id: 'mulfr', lv, input: 'frac', answer: r, data: { form, ...data }, prompt, traps, hints, why, solution: M(r), model: form === 'xy' && data.x.gt(0) ? { x: data.x, y: data.y, op: '*' } : null,
    generic: 'Kontrollera ett steg i taget.' });
}

function gDivFr(lv) {
  const form = pick(['xy', 'kx', 'xk']); let r; let prompt; let why; let hints; const traps = []; let data;
  if (form === 'xy') {
    let x; let y; for (;;) { x = properFrac(2, 8); y = properFrac(2, 9); if (!x.eq(y) && x.div(y).d <= 12) break; }
    if (lv >= 3 && Math.random() < 0.4) y = y.neg();
    r = x.div(y); data = { x, y };
    prompt = `Räkna ut: <span class="expr">${F(x)} / ${pF(y)}</span>`;
    traps.push(tr(x.mul(y), `Du multiplicerade. Att dela med ${F(y)} är samma sak som att multiplicera med det inverterade talet ${F(q(y.d, y.n))}.`), tr(q(x.d, x.n).mul(y), 'Du vände på fel bråk. Det är talet du delar <b>med</b> som ska inverteras.'));
    if (r.n) traps.push(tr(r.neg(), 'Kontrollera tecknet: olika tecken ger minus.'));
    hints = [`Att dela med ett bråk är att multiplicera med det inverterade bråket (bråket upp och ner).`, `${F(x)} / ${pF(y)} = ${F(x)} · ${pF(q(y.d, y.n))}.`, `Täljare · täljare och nämnare · nämnare: ${Fp(x.n * y.d, x.d * Math.abs(y.n))}${y.lt(0) ? ' med minustecken' : ''}.`];
    why = `${F(x)} / ${pF(y)} = ${F(x)} · ${pF(q(y.d, y.n))} = ${F(r)}${Math.abs(r.n) > r.d && !r.isInt() ? ` = ${M(r)}` : ''}.`;
  } else if (form === 'kx') {
    const k = ri(2, 6); const x = properFrac(2, 6); r = q(k).div(x); data = { k, x };
    prompt = `Hur många ${F(x)} ryms i ${k}? Räkna ut: <span class="expr">${k} / ${F(x)}</span>`;
    traps.push(tr(x.mul(k), `Du multiplicerade. ${k} / ${F(x)} frågar hur många ${F(x)} som ryms i ${k} – svaret blir större än ${k}.`), tr(x.div(k), `Du delade ${F(x)} med ${k}. Frågan är tvärtom: hur många ${F(x)} ryms i ${k}?`));
    hints = [`I en hel ryms det ${x.d} stycken ${Fp(1, x.d)}.`, `${k} / ${F(x)} = ${k} · ${F(q(x.d, x.n))}.`, `${k} · ${x.d} = ${k * x.d}${x.n > 1 ? `, delat med ${x.n}` : ''}.`];
    why = `${k} / ${F(x)} = ${k} · ${F(q(x.d, x.n))} = ${F(r)}${r.isInt() ? '' : ` = ${M(r)}`}. Det ryms ${M(r)} stycken ${F(x)} i ${k}.`;
  } else {
    const x = properFrac(2, 9); const k = ri(2, 6); r = x.div(k); data = { x, k };
    prompt = `Räkna ut: <span class="expr">${F(x)} / ${k}</span>`;
    traps.push(tr(x.mul(k), `Du multiplicerade. Att dela ${F(x)} i ${k} delar ger mindre bitar.`), tr(q(x.n * k, x.d), `Du multiplicerade täljaren. Att dela med ${k} gör nämnaren ${k} gånger större.`));
    hints = [`Dela ${F(x)} i ${k} lika delar.`, `${F(x)} / ${k} = ${F(x)} · ${Fp(1, k)}.`, `Nämnaren blir ${x.d} · ${k} = ${x.d * k}.`];
    why = `${F(x)} / ${k} = ${F(x)} · ${Fp(1, k)} = ${Fp(x.n, x.d * k)}${gcdI(x.n, x.d * k) > 1 ? ` = ${F(r)}` : ''}.`;
  }
  return numTask({ id: 'divfr', lv, input: 'frac', answer: r, data: { form, ...data }, model: form === 'xy' && data.y.gt(0) ? { x: data.x, y: data.y, op: '/' } : null, prompt, traps, hints, why, solution: M(r), generic: 'Multiplicera med det inverterade talet.' });
}

function gNegFr(lv) {
  let x; let y; let op;
  for (;;) { x = properFrac(2, 8); y = properFrac(2, 8); op = pick(['+', '-', '*']); if (Math.random() < 0.6) x = x.neg(); if (Math.random() < 0.6 || x.gt(0)) y = y.neg(); if (x.d !== y.d || op === '*') break; }
  const r = op === '+' ? x.add(y) : op === '-' ? x.sub(y) : x.mul(y);
  const expr = `${F(x)} ${OP[op]} ${pF(y)}`; const traps = [];
  if (r.n) traps.push(tr(r.neg(), op === '*' ? 'Fel tecken: lika tecken ger plus, olika tecken ger minus.' : 'Rätt storlek men fel tecken. Tänk på tallinjen: var hamnar du?'));
  if (op !== '*') {
    const yy = op === '+' ? y : y.neg(); // what is really added
    if (y.lt(0)) traps.push(tr(x.sub(yy), op === '-' ? `− (${F(y)}) betyder + ${F(y.neg())}.` : `+ (${F(y)}) betyder − ${F(y.neg())}.`));
    traps.push(tr(q(x.n + (op === '+' ? y.n : -y.n), x.d + y.d), 'Nämnarna ska inte räknas ihop. Gör om till gemensam nämnare först.'));
  }
  const st = op === '*' ? null : fracSteps(x, op === '+' ? y : y.neg(), '+');
  return numTask({ id: 'negfr', lv, input: 'frac', answer: r, data: { x, y, op },
    prompt: `Räkna ut: <span class="expr">${expr}</span>`, traps, generic: 'Ta tecknen först, räkna sedan med bråken.',
    hints: op === '*' ? ['Täljare gånger täljare, nämnare gånger nämnare.', 'Lika tecken ger plus, olika tecken ger minus.', `${Fp(Math.abs(x.n * y.n), x.d * y.d)} – förkorta om det går och sätt rätt tecken.`]
      : [op === '-' && y.lt(0) ? `− (${F(y)}) = + ${F(y.neg())}.` : op === '+' && y.lt(0) ? `+ (${F(y)}) = − ${F(y.neg())}.` : 'Gör om till gemensam nämnare.', `Gemensam nämnare: ${lcmI(x.d, y.d)}.`, `${st.text.split(' = ').slice(0, 2).join(' = ')} = ?`],
    solution: F(r), why: op === '*' ? `${expr} = ${F(r)}. ${x.sign() === y.sign() ? 'Lika tecken ger plus.' : 'Olika tecken ger minus.'}` : `${expr} = ${st.text.split(' = ').slice(1).join(' = ')}.` });
}

function gWordFr(lv) {
  if (Math.random() < 0.5) {
    const g = pick([q(1, 4), q(3, 8), q(1, 3), q(2, 5), q(3, 4), q(1, 6)]); const c = ri(3, 9); const total = g.mul(c);
    return numTask({ id: 'wordfr', lv, input: 'frac', answer: q(c), data: { g, c, kind: 'glas' },
      prompt: `Du har <b>${M(total)} liter</b> saft. Ett glas rymmer <b>${F(g)} liter</b>. Hur många glas kan du fylla?`,
      traps: [tr(total.mul(g), `Du multiplicerade. Frågan är hur många ${F(g)} som ryms i ${M(total)} – det är division.`), tr(g.div(total), 'Du delade åt fel håll: saften delat med glaset, inte tvärtom.')],
      hints: [`Hur många gånger ryms ${F(g)} i ${M(total)}? Det är division.`, total.isInt() ? `${I(total)} liter = ${Fp(total.n * g.d, g.d)} liter.` : `${M(total)} = ${F(total)}.`, `${F(total)} / ${F(g)} = ${F(total)} · ${F(q(g.d, g.n))} = ?`],
      solution: `${c} glas`, why: `${M(total)} / ${F(g)} = ${F(total)} · ${F(q(g.d, g.n))} = ${c}. Du kan fylla ${c} glas.` });
  }
  const per = pick([2, 4]); const want = pick([3, 6, 5]); const x = pick([q(3, 4), q(2, 3), q(1, 2), q(5, 4), q(3, 2)]);
  const r = x.mul(want).div(per);
  return numTask({ id: 'wordfr', lv, input: 'frac', answer: r, data: { per, want, x, kind: 'recept' },
    prompt: `Ett recept för <b>${per} personer</b> behöver <b>${M(x)} dl</b> grädde. Hur mycket grädde behövs för <b>${want} personer</b>? Svara i dl.`,
    traps: [tr(x.mul(per).div(want), `Du räknade åt fel håll: ${want > per ? 'fler' : 'färre'} personer behöver ${want > per ? 'mer' : 'mindre'} grädde.`), tr(x.add(want - per), 'Du lade till antalet personer. Räkna först hur mycket en person behöver.')],
    hints: ['Hur mycket behöver en person?', `En person: ${M(x)} / ${per} = ${F(x.div(per))} dl.`, `${want} personer: ${want} · ${F(x.div(per))} = ?`],
    solution: `${M(r)} dl`, why: `En person: ${M(x)} / ${per} = ${F(x.div(per))} dl. ${want} personer: ${want} · ${F(x.div(per))} = ${F(r)}${r.isInt() ? '' : ` = ${M(r)}`} dl.` });
}

function gOrderFr() {
  if (Math.random() < 0.5) {
    const a = properFrac(2, 6); let b; let c; do { b = properFrac(2, 6); c = properFrac(2, 6); } while (b.d === c.d);
    const r = a.add(b.mul(c)); const wrongR = a.add(b).mul(c);
    return numTask({ id: 'orderfr', lv: 4, input: 'frac', answer: r, data: { a, b, c, form: 'add-mul' },
      prompt: `Räkna ut: <span class="expr">${F(a)} + ${F(b)} · ${F(c)}</span>`,
      traps: [tr(wrongR, 'Multiplikation går före addition: räkna ' + `${F(b)} · ${F(c)}` + ' först.')],
      hints: ['Vilket räknesätt går först?', `${F(b)} · ${F(c)} = ${F(b.mul(c))}.`, `${F(a)} + ${F(b.mul(c))} = ?`],
      solution: F(r), why: `${F(b)} · ${F(c)} = ${F(b.mul(c))}, och ${F(a)} + ${F(b.mul(c))} = ${F(r)}${r.n > r.d ? ` = ${M(r)}` : ''}.` });
  }
  let a; let b; let c; do { a = properFrac(2, 6); b = properFrac(2, 6); c = properFrac(2, 6); } while (!a.lt(b) || a.d === b.d);
  const r = a.sub(b).mul(c);
  return numTask({ id: 'orderfr', lv: 4, input: 'frac', answer: r, data: { a, b, c, form: 'paren' },
    prompt: `Räkna ut: <span class="expr">(${F(a)} − ${F(b)}) · ${F(c)}</span>`,
    traps: [tr(r.neg(), `${F(a)} &lt; ${F(b)}, så parentesen är negativ – och då blir produkten negativ.`), tr(a.sub(b.mul(c)), 'Parentesen ska räknas först.')],
    hints: ['Parentesen först.', `${F(a)} − ${F(b)} = ${F(a.sub(b))}.`, `${F(a.sub(b))} · ${F(c)} = ?`],
    solution: F(r), why: `(${F(a)} − ${F(b)}) · ${F(c)} = ${F(a.sub(b))} · ${F(c)} = ${F(r)}.` });
}

// =====================================================================================================
// Station 5: Decimaltal och avrundning – rounding, fraction ↔ decimal, comparing, calculating
// =====================================================================================================
const PLACE = ['heltal', 'en decimal (tiondelar)', 'två decimaler (hundradelar)'];
const PLACE_S = ['entalssiffran', 'tiondelssiffran', 'hundradelssiffran'];
const NEXT = ['tiondelssiffran', 'hundradelssiffran', 'tusendelssiffran'];
const digitAfter = (x, k) => Math.floor((Math.abs(x.n) * 10 ** (k + 1)) / x.d) % 10;
function gRound(lv) {
  let x; let k;
  if (lv <= 1) { k = pick([0, 1]); for (;;) { x = q(ri(101, 1999), 100); if (x.places() === 2) break; } }
  else if (lv === 2) {
    k = pick([1, 2]);
    if (Math.random() < 0.5) { const w = ri(0, 20); const pre = k === 1 ? ri(0, 8) : ri(0, 99); const c = ri(5, 9); x = k === 1 ? q(w * 1000 + pre * 100 + 40 + c, 1000) : q(w * 10000 + pre * 100 + 40 + c, 10000); }
    else for (;;) { x = q(ri(1001, 29999), 1000); if (x.places() === 3) break; }
  } else { k = pick([0, 1, 2]); for (;;) { x = q(-ri(1001, 49999), 1000); const dgt = digitAfter(x, k); const rest = x.abs().mul(10 ** (k + 1)); if (x.places() === 3 && !(dgt === 5 && rest.sub(Math.floor(rest.toNumber())).n === 0)) break; } }
  const r = roundQ(x, k); const t = truncQ(x, k); const dg = digitAfter(x, k); const traps = [];
  const up = (z) => (z.sign() < 0 ? z.sub(q(1, 10 ** k)) : z.add(q(1, 10 ** k)));
  if (!t.eq(r)) traps.push(tr(t, `Du strök bara decimalerna. Titta på ${NEXT[k]}: ${dg} – den är 5 eller mer, så avrunda ${x.lt(0) ? 'bort från 0' : 'uppåt'}.`));
  else traps.push(tr(up(t), `${NEXT[k][0].toUpperCase() + NEXT[k].slice(1)} är ${dg} – mindre än 5, så ${PLACE_S[k]} står kvar.`));
  const dbl = roundQ(roundQ(x, k + 1), k); if (!dbl.eq(r)) traps.push(tr(dbl, `Avrunda i ett enda steg: titta bara på ${NEXT[k]} (${dg}). Att först avrunda till en decimal till och sedan igen ger fel.`));
  if (k > 0) traps.push(tr(roundQ(x, k - 1), `Det där är avrundat till ${PLACE[k - 1]}. Svara med ${PLACE[k]}.`));
  if (k < 2) traps.push(tr(roundQ(x, k + 1), `Det där har för många decimaler. Avrunda till ${PLACE[k]}.`));
  return numTask({ id: 'round', lv, input: 'dec', answer: r, data: { x, k }, model: { x, k },
    prompt: `Avrunda <b>${D(x)}</b> till ${PLACE[k]}.`, traps, generic: `Titta på ${NEXT[k]}: 0–4 avrundas nedåt, 5–9 uppåt.`,
    hints: [`Du ska behålla ${PLACE_S[k]}. Titta på siffran direkt efter den: ${NEXT[k]}.`, `${NEXT[k][0].toUpperCase() + NEXT[k].slice(1)} är ${dg}. ${dg >= 5 ? '5 eller mer: avrunda bort från 0 (öka sista siffran).' : 'Mindre än 5: sista siffran står kvar.'}`, `Talet ligger mellan ${D(t, k)} och ${D(up(t), k)}. Vilket ligger det närmast?`],
    solution: `≈ ${D(r, k)}`, why: `${NEXT[k][0].toUpperCase() + NEXT[k].slice(1)} är ${dg}${dg >= 5 ? ' (5 eller mer)' : ' (mindre än 5)'}, så ${D(x)} ≈ ${D(r, k)}.` });
}

function gF2D(lv) {
  let x;
  if (lv <= 1) { for (;;) { const b = pick([2, 4, 5, 10, 20, 25]); const a = ri(1, b - 1); if (gcdI(a, b) === 1) { x = q(a, b); break; } } }
  else { for (;;) { const b = pick([4, 8, 5, 20, 25, 40]); const a = ri(1, 3 * b); if (gcdI(a, b) === 1 && a % b) { x = q(Math.random() < 0.5 ? -a : a, b); break; } } }
  const showMixed = lv >= 2 && x.abs().gt(1) && Math.random() < 0.5;
  const shown = showMixed ? M(x) : F(x); const a = Math.abs(x.n); const b = x.d;
  const traps = [tr(qd(`${x.n < 0 ? '-' : ''}${a}.${b}`), `Bråkstrecket betyder division: ${Fp(a, b)} = ${a} / ${b}, inte ${a},${b}.`), tr(x.neg(), 'Glöm inte tecknet.')];
  const inv = q(b, a); if (inv.places() !== null) traps.push(tr(inv.mul(x.sign()), `Du delade ${b} med ${a}. Det är täljaren som delas med nämnaren: ${a} / ${b}.`));
  const m = 10 ** x.places(); const ext = m / b;
  return numTask({ id: 'f2d', lv, input: 'dec', form: 'dec', answer: x, data: { x }, model: { x, k: 2 },
    prompt: `Skriv ${shown} i <b>decimalform</b>.`, traps, generic: `Förläng så att nämnaren blir 10, 100 eller 1000 – eller räkna ${a} / ${b}.`,
    hints: [`${Fp(a, b)} = ${a} / ${b}.`, Number.isInteger(ext) ? `Förläng med ${ext}: ${Fp(a, b)} = ${Fp(a * ext, m)}.` : `Räkna ${a} / ${b} med kort division.`, `${Fp(a * ext, m)} = ${D(x.abs())}.${x.lt(0) ? ' Sätt minus framför.' : ''}`],
    solution: D(x), why: `${shown} = ${x.lt(0) ? MINUS : ''}${Fp(a * ext, m)} = ${D(x)}.` });
}

function gD2F(lv) {
  let x; for (;;) { const k = lv >= 3 ? pick([2, 2, 3]) : pick([1, 2, 2]); const m = 10 ** k; const n = ri(1, lv >= 3 ? 3 * m : m - 1); x = q(n, m); if (x.places() === k && gcdI(n, m) > 1 && x.d <= (k === 3 ? 40 : 25)) break; }
  if (lv >= 3 && Math.random() < 0.5) x = x.neg();
  const k = x.places(); const m = 10 ** k; const n = Math.abs(x.n) * (m / x.d);
  const pl = ['', 'tiondelar', 'hundradelar', 'tusendelar'][k];
  return numTask({ id: 'd2f', lv, input: 'frac', form: 'simplest', answer: x, data: { x }, model: { x, k: 1 },
    prompt: `Skriv ${D(x)} i <b>bråkform</b> och förkorta så långt det går.`,
    traps: [tr(q(n * (x.n < 0 ? -1 : 1), m / 10 || 1), `${D(x)} är ${n} ${pl}: ${Fp(n, m)}. Nämnaren ska vara ${m}, inte ${m / 10}.`), tr(q(n * (x.n < 0 ? -1 : 1), m * 10), `${D(x)} är ${n} ${pl}: ${Fp(n, m)}, inte ${Fp(n, m * 10)}.`), tr(x.neg(), 'Glöm inte tecknet.')],
    generic: `${D(x.abs())} = ${n} ${pl}. Skriv det som ett bråk och förkorta.`,
    hints: [`Hur många decimaler har talet? ${k === 1 ? 'En decimal betyder tiondelar' : `${k} decimaler betyder ${pl}`}.`, `${D(x.abs())} = ${Fp(n, m)}.${x.lt(0) ? ' Och minus framför.' : ''}`, `Förkorta ${Fp(n, m)}: både ${n} och ${m} är delbara med ${gcdI(n, m)}.`],
    solution: F(x), why: `${D(x)} = ${x.lt(0) ? MINUS : ''}${Fp(n, m)} = ${F(x)}${Math.abs(x.n) > x.d ? ` = ${M(x)}` : ''} (dela med ${gcdI(n, m)}).` });
}

// long division, digit by digit, kept for the explanation
function longDiv(a, b, k) { let rest = a % b; let s = `${Math.floor(a / b)},`; for (let i = 0; i < k + 1; i++) { rest *= 10; s += Math.floor(rest / b); rest %= b; } return s; }
function gFRound(lv) {
  let x; for (;;) { const b = pick([3, 6, 7, 9, 11, 12, 13]); const a = ri(1, lv >= 4 ? 3 * b : b - 1); x = q(a, b); if (x.places() === null && !x.isInt()) break; }
  const k = pick([1, 2]); const r = roundQ(x, k); const t = truncQ(x, k); const shown = longDiv(x.n, x.d, k);
  const traps = []; if (!t.eq(r)) traps.push(tr(t, `Du strök decimalerna. Nästa siffra i ${shown}… är ${digitAfter(x, k)}, så avrunda uppåt.`));
  else traps.push(tr(t.add(q(1, 10 ** k)), `Nästa siffra i ${shown}… är ${digitAfter(x, k)} – mindre än 5, så avrunda nedåt.`));
  if (k === 2) traps.push(tr(roundQ(x, 1), 'Det där har bara en decimal. Svara med två.'));
  return numTask({ id: 'fround', lv, input: 'dec', answer: r, data: { x, k }, model: { x, k },
    prompt: `Skriv ${F(x)} som decimaltal, avrundat till ${PLACE[k]}.`, traps, generic: `Räkna ${x.n} / ${x.d} med en decimal mer än du ska ha, och avrunda sedan.`,
    hints: [`${F(x)} = ${x.n} / ${x.d}. Det tar aldrig slut – du får avrunda.`, `Räkna fram ${k + 1} decimaler: ${x.n} / ${x.d} = ${shown}…`, `Titta på decimal nummer ${k + 1}: ${digitAfter(x, k)}.`],
    solution: `≈ ${D(r, k)}`, why: `${x.n} / ${x.d} = ${shown}… ≈ ${D(r, k)}.` });
}

function gCmpDec(lv) {
  let x; let y; let xs; let ys;
  const kind = lv <= 2 ? pick(['short', 'short', 'eq', 'zero']) : pick(['neg', 'neg', 'frac']);
  if (kind === 'short') { const a = ri(1, 8); const b = ri(10, 99); x = q(a, 10); y = q(b, 100); if (x.eq(y)) y = y.add(q(1, 100)); xs = D(x); ys = D(y); }
  else if (kind === 'eq') { const a = ri(1, 9); x = q(a, 10); y = q(a * 10, 100); xs = D(x); ys = D(y, 2); }
  else if (kind === 'zero') { x = q(ri(1, 9), 100); y = q(ri(1, 9), 10); xs = D(x); ys = D(y); }
  else if (kind === 'neg') { const a = ri(1, 8); const b = ri(10, 99); x = q(-a, 10); y = q(-b, 100); if (x.eq(y)) y = y.sub(q(1, 100)); xs = D(x); ys = D(y); }
  else { x = pick([q(-2, 3), q(-3, 4), q(-1, 3), q(-5, 6), q(-4, 7)]); y = roundQ(x, 2); if (y.eq(x)) y = y.add(q(1, 100)); xs = F(x); ys = D(y); }
  if (Math.random() < 0.5) [x, y, xs, ys] = [y, x, ys, xs];
  const c = x.cmp(y); const sym = c < 0 ? '&lt;' : c > 0 ? '&gt;' : '='; const L = Math.max(x.places() ?? 3, y.places() ?? 3, 1);
  const same = `Med lika många decimaler: ${x.places() === null ? `${xs} ≈ ${D(roundQ(x, 3), 3)}` : D(x, L)} och ${y.places() === null ? `${ys} ≈ ${D(roundQ(y, 3), 3)}` : D(y, L)}.`;
  const miss = (s) => (s === '=' ? `De är inte lika stora. ${same}` : x.lt(0) && y.lt(0) ? `${same} För negativa tal är det som ligger längst från 0 minst.` : `${same} ${kind === 'short' || kind === 'zero' ? 'Fler siffror betyder inte ett större tal – jämför tiondelarna först.' : ''}`);
  const all = ['&lt;', '&gt;', '='];
  return choiceTask({ id: 'cmpdec', lv, answer: sym, data: { x, y }, prompt: `Vilket tecken ska stå i rutan? <span class="expr">${xs} ${BOX} ${ys}</span>`,
    options: [opt(sym), ...all.filter((s) => s !== sym).map((s) => opt(s, null, miss(s)))],
    hints: ['Skriv talen med lika många decimaler.', same, '&lt; betyder "mindre än", &gt; betyder "större än". Den spetsiga sidan pekar på det mindre talet.'],
    solution: sym, why: `${xs} ${sym} ${ys}. ${same}` });
}

function gDecCalc(lv) {
  const form = pick(['mul', 'sub', 'div', 'negmul']); let x; let y; let r; let expr; const traps = []; let hints; let why;
  if (form === 'mul') { const a = ri(2, 9); const b = ri(2, 9); const yk = pick([1, 2]); x = q(a, 10); y = q(b, 10 ** yk); r = x.mul(y); expr = `${D(x)} · ${D(y)}`; const dk = 1 + yk;
    traps.push(tr(q(a * b, 10 ** (dk - 1)), `Räkna decimalerna: ${D(x)} har en decimal och ${D(y)} har ${ORD[yk]}. Svaret ska ha ${ORD[dk]}: ${a} · ${b} = ${a * b} → ${D(r, dk)}.`), tr(q(a * b, 10 ** (dk + 1)), `För många decimaler. ${D(x)} · ${D(y)} ska ha ${dk} decimaler.`));
    hints = ['Räkna först som om det vore heltal.', `${a} · ${b} = ${a * b}.`, `Faktorerna har tillsammans ${dk} decimaler – det ska svaret också ha.`];
    why = `${a} · ${b} = ${a * b}, och ${dk} decimaler: ${expr} = ${D(r, dk)}. (Tiondelar · ${yk === 1 ? 'tiondelar' : 'hundradelar'} blir ${yk === 1 ? 'hundradelar' : 'tusendelar'}.)`; }
  else if (form === 'sub') { for (;;) { x = q(ri(5, 60), 10); y = q(ri(61, 999), 100); if (y.gt(x) && y.places() === 2) break; } r = x.sub(y); expr = `${D(x)} − ${D(y)}`;
    traps.push(tr(r.neg(), `Rätt storlek men fel tecken: ${D(y)} är större än ${D(x)}, så svaret blir negativt.`));
    hints = ['Vilket tal är störst? Då vet du tecknet.', `${D(y)} − ${D(x)} = ${D(y.sub(x))}.`, `${D(x)} − ${D(y)} är lika långt från 0, men negativt.`];
    why = `${D(y)} − ${D(x)} = ${D(y.sub(x))}, och eftersom ${D(y)} är större blir ${expr} = ${D(r)}.`; }
  else if (form === 'div') { const res = ri(2, 40); y = pick([q(ri(2, 9), 10), q(ri(2, 9), 100)]); x = y.mul(res); r = q(res); expr = `${D(x)} / ${D(y)}`; const m = 10 ** y.places();
    traps.push(tr(r.div(10), `Förläng så att nämnaren blir ett heltal: multiplicera båda med ${m}.`), tr(r.mul(10), `Förläng båda talen lika mycket: · ${m}.`), tr(r.div(100), 'Hur många gånger ryms ' + D(y) + ' i ' + D(x) + '? Kontrollera: svaret · ' + D(y) + ' ska bli ' + D(x) + '.'));
    hints = [`Förläng: multiplicera båda talen med ${m} så att du delar med ett heltal.`, `${D(x)} / ${D(y)} = ${D(x.mul(m))} / ${D(y.mul(m))}.`, `${D(x.mul(m))} / ${D(y.mul(m))} = ?`];
    why = `${D(x)} / ${D(y)} = ${D(x.mul(m))} / ${D(y.mul(m))} = ${D(r)}. Kontroll: ${D(r)} · ${D(y)} = ${D(x)}.`; }
  else { const a = ri(2, 9); const b = ri(2, 9); x = q(-a, 10); y = q(b, 10); r = x.mul(y); expr = `${D(x)} · ${D(y)}`;
    traps.push(tr(r.neg(), 'Fel tecken: olika tecken ger minus.'), tr(q(-a * b, 10), `Tiondelar · tiondelar blir hundradelar: ${a} · ${b} = ${a * b} hundradelar.`));
    hints = ['Räkna utan tecken och komma först.', `${a} · ${b} = ${a * b}. Två decimaler: ${D(q(a * b, 100))}.`, 'Olika tecken ger minus.'];
    why = `${D(x.abs())} · ${D(y)} = ${D(r.abs())}, och olika tecken ger minus: ${expr} = ${D(r)}.`; }
  return numTask({ id: 'deccalc', lv, input: 'dec', answer: r, data: { form, x, y }, prompt: `Räkna ut: <span class="expr">${expr}</span>`, traps, hints, why, solution: D(r), generic: 'Kontrollera decimalerna och tecknet.' });
}

function gRoundRange() {
  const t = q(ri(11, 99), 10); const least = Math.random() < 0.5; const ans = least ? t.sub(q(5, 100)) : t.add(q(4, 100));
  return numTask({ id: 'roundrange', lv: 4, input: 'dec', answer: ans, data: { t, least },
    prompt: `Ett tal med <b>två decimaler</b> blir ${D(t, 1)} när det avrundas till en decimal. Vilket är det <b>${least ? 'minsta' : 'största'}</b> talet det kan vara?`,
    miss: (x) => (x.places() !== null && x.places() <= 2 && roundQ(x, 1).eq(t) ? `${D(x)} avrundas till ${D(t, 1)}, men det finns ett ${least ? 'mindre' : 'större'} tal som också gör det.` : x.places() !== null && x.places() <= 2 ? `${D(x)} avrundas till ${D(roundQ(x, 1), 1)}, inte ${D(t, 1)}.` : 'Svara med ett tal med två decimaler.'),
    hints: [`Vilka tal med två decimaler hamnar närmast ${D(t, 1)}?`, least ? `Talen från ${D(t.sub(q(1, 10)), 1)}0 till ${D(t, 1)}0: vid vilken hundradel börjar de avrundas uppåt till ${D(t, 1)}?` : `Talen från ${D(t, 1)}0 och uppåt: när slutar de avrundas nedåt till ${D(t, 1)}?`, least ? 'Hundradelssiffran 5 avrundas uppåt.' : 'Hundradelssiffran 4 avrundas nedåt, 5 uppåt.'],
    solution: D(ans, 2), why: least ? `${D(ans, 2)} avrundas uppåt till ${D(t, 1)} (hundradelssiffran är 5), men ${D(ans.sub(q(1, 100)), 2)} avrundas nedåt till ${D(t.sub(q(1, 10)), 1)}.` : `${D(ans, 2)} avrundas nedåt till ${D(t, 1)} (hundradelssiffran är 4), men ${D(ans.add(q(1, 100)), 2)} avrundas uppåt till ${D(t.add(q(1, 10)), 1)}.` });
}

function gRoundMC() {
  const t = q(ri(101, 999), 100); // rounded to hundredths
  const right = t.sub(q(5, 1000)).add(q(ri(0, 9), 1000)).add(pick([q(0), q(ri(1, 9), 10000)]));
  const o1 = t.sub(q(ri(6, 9), 1000)); const o2 = t.add(q(5, 1000)); const o3 = t.add(q(ri(1, 9), 100));
  const tex = (x) => D(x); const mk = (x) => `${tex(x)} avrundas till ${D(roundQ(x, 2), 2)}, inte ${D(t, 2)}.`;
  return choiceTask({ id: 'roundmc', lv: 4, answer: right, data: { t, vals: [right, o1, o2, o3] },
    prompt: `Ett tal avrundas till två decimaler och blir <b>${D(t, 2)}</b>. Vilket av talen kan det vara?`,
    options: [opt(tex(right), right), opt(tex(o1), o1, mk(o1)), opt(tex(o2), o2, `${tex(o2)}: tusendelssiffran är 5, så det avrundas uppåt till ${D(roundQ(o2, 2), 2)}.`), opt(tex(o3), o3, mk(o3))],
    hints: ['Avrunda vart och ett av talen till två decimaler.', 'Titta på tusendelssiffran: 0–4 nedåt, 5–9 uppåt.', `Talen som avrundas till ${D(t, 2)} ligger från ${D(t.sub(q(5, 1000)), 3)} upp till (men inte med) ${D(t.add(q(5, 1000)), 3)}.`],
    solution: tex(right), why: `${tex(right)} ≈ ${D(t, 2)}. Alla tal från ${D(t.sub(q(5, 1000)), 3)} upp till ${D(t.add(q(5, 1000)), 3)} (utan att nå dit) avrundas till ${D(t, 2)}.` });
}

// ---------- the stations' task lists, per level (1 = åk 7, 2 = åk 8, 3 = åk 9, 4 = Kluring) ----------
const GENS = {
  termo: { 1: [gRead, gCompare, gChange, gLive, gDiff], 2: [gDiff, gCompare, gRead, gLive, gChange], 3: [gRead, gDiff, gChange, gMid, gCompare, gLive], 4: [gMean, (lv) => gMid(4), gCompare, gRecord] },
  minus: { 1: [gAddSub, gAddSub], 2: [gMM, gMulDiv, gAddSub], 3: [gExpr, gDebt, gMulDiv, gMM, gAddSub], 4: [gBox, gPow, gSigns, gExpr] },
  brak: { 1: [gBars, gToMixed, gToImproper], 2: [gSimplify, gCmpFr, gToMixed, gToImproper], 3: [gSimplify, gCmpFr, gMidFr, gToMixed], 4: [gMissing, gMidFr, gCmpFr] },
  rakna: { 1: [gAddFr, gMulFr], 2: [gAddFr, gMixedFr, gMulFr], 3: [gDivFr, gNegFr, gWordFr, gMixedFr], 4: [gOrderFr, gWordFr, gNegFr, gDivFr] },
  dec: { 1: [gRound, gF2D], 2: [gRound, gD2F, gF2D, gCmpDec], 3: [gFRound, gCmpDec, gDecCalc, gRound, gD2F], 4: [gRoundRange, gRoundMC, gFRound, gDecCalc] },
};
GENS.quiz = { 1: [gChange, gAddSub, gToMixed, gAddFr, gRound], 2: [gDiff, gCompare, gMM, gMulDiv, gSimplify, gCmpFr, gAddFr, gMixedFr, gMulFr, gRound, gD2F, gF2D],
  3: [gMid, gExpr, gDebt, gMidFr, gDivFr, gNegFr, gWordFr, gFRound, gDecCalc, gCmpDec], 4: [gMean, gBox, gPow, gMissing, gOrderFr, gRoundRange, gRoundMC] };

if (typeof module === 'object' && module.exports) module.exports = { GENS, checkEntry, lineSVG, barsSVG };
