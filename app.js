'use strict';
// Minusgradern – negative numbers, fractions and decimals for åk 8.
// core.js (stations, stars, sound, result) stays as it is. num.js has the exact numbers, tasks.js the task
// generators. This file: the number pad, the task engine (levels, hints in three steps, repetition of missed
// tasks), the five models to explore, and the stations.

const LV = [null, ['Nivå 1', 'åk 7'], ['Nivå 2', 'åk 8'], ['Nivå 3', 'åk 9'], ['Kluring', 'extra svår']];
const lvName = (l) => `${LV[l][0]} · ${LV[l][1]}`;
const svgEl = (tag, attrs, text) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}>${text ?? ''}</${tag}>`;

// =====================================================================================================
// The number pad: digits, minus sign, decimal comma, fraction bar and mixed form (a b/c). Keyboard too.
// =====================================================================================================
let activePad = null;
document.addEventListener('keydown', (e) => {
  if (!activePad || activePad.off || !activePad.host.isConnected) return;
  if (e.target && e.target.matches && e.target.matches('input, textarea, select')) return;
  const k = e.key;
  if (/^[0-9]$/.test(k)) activePad.press(k);
  else if (k === '-' || k === MINUS) activePad.press('neg');
  else if (k === ',' || k === '.') activePad.press(',');
  else if (k === '/') activePad.press('/');
  else if (k === ' ' && activePad.input === 'frac') { e.preventDefault(); activePad.press('mix'); }
  else if (k === 'Backspace') { e.preventDefault(); activePad.press('del'); }
  else if (k === 'Enter') { e.preventDefault(); activePad.press('ok'); }
});
function padHTML(neg, s) {
  if (!s && !neg) return '<span class="ph">?</span>';
  let whole = ''; let frac = null;
  if (s.includes(' ')) [whole, frac] = s.split(' '); else if (s.includes('/')) frac = s; else whole = s;
  let h = neg ? `<span class="sg">${MINUS}</span>` : '';
  h += whole;
  if (frac !== null) { const [n, d] = frac.split('/'); h += `${whole ? '<span class="gap"></span>' : ''}<span class="fr"><span class="nu">${n || '▢'}</span><span class="de">${d ? d : '▢'}</span></span>`; }
  return h || '<span class="ph">?</span>';
}
function numpad(host, { input = 'int', onSubmit }) {
  let s = ''; let neg = false;
  const extra = [['neg', MINUS, 'Minustecken (tryck igen för att ta bort)']];
  if (input === 'dec') extra.push([',', ',', 'Decimalkomma']);
  if (input === 'frac') extra.push(['/', '⁄  bråkstreck', 'Bråkstreck'], ['mix', 'a b/c', 'Blandad form: heltalet är klart, skriv bråkdelen']);
  const key = ([k, label, aria]) => `<button type="button" class="key${k === 'ok' ? ' ok' : ''}${k.length > 1 && k !== 'ok' && k !== 'del' ? ' wide' : ''}" data-k="${k}" aria-label="${aria}">${label}</button>`;
  host.innerHTML = `<div class="pad"><output class="padout" aria-live="polite" aria-label="Ditt svar"></output>
    <div class="keys">${['1', '2', '3', '4', '5', 'del', '6', '7', '8', '9', '0', 'ok'].map((k) => key([k, k === 'del' ? '⌫' : k === 'ok' ? 'Svara' : k, k === 'del' ? 'Sudda' : k === 'ok' ? 'Svara' : k])).join('')}</div>
    <div class="keys extra">${extra.map(key).join('')}</div></div>`;
  const out = host.querySelector('.padout');
  const show = () => { out.innerHTML = padHTML(neg, s); };
  const part = () => s.split(/[ /,]/).pop();
  const pad = { host, input, off: false,
    press(k) {
      if (pad.off) return;
      if (/^\d$/.test(k)) { if (part().length >= 6) return; if (part() === '0' && !/,/.test(s.slice(-2))) s = s.slice(0, -1); s += k; }
      else if (k === 'del') { if (s) s = s.slice(0, -1); else neg = false; }
      else if (k === 'neg') neg = !neg;
      else if (k === ',') { if (input !== 'dec' || /[,/ ]/.test(s)) return; s = (s || '0') + ','; }
      else if (k === '/') { if (input !== 'frac' || !/\d$/.test(s) || s.includes('/')) return; s += '/'; }
      else if (k === 'mix') { if (input !== 'frac' || !/^\d+$/.test(s)) return; s += ' '; }
      else if (k === 'ok') { if (s) onSubmit((neg ? '-' : '') + s); return; }
      show();
    },
    typed: () => (neg ? '-' : '') + s,
    clear() { s = ''; neg = false; show(); },
    lock() { pad.off = true; host.querySelectorAll('button').forEach((b) => { b.disabled = true; }); },
  };
  host.querySelector('.pad').addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) pad.press(b.dataset.k); });
  activePad = pad; show();
  return pad;
}

// =====================================================================================================
// The screens and the round: explore first (with a guess and a worked example), then six tasks that climb
// =====================================================================================================
const myStore = makeStore('minusgradern:');
const reached = myStore.get('reached', {});
const klar = myStore.get('klar', {});
for (const s of document.querySelectorAll('section.st')) {
  s.innerHTML = `<div class="head"><h2>${s.dataset.title}</h2><span class="lvl" id="${s.id}-lvl"></span></div>
    <div class="prog" id="${s.id}-prog"></div>
    <div class="split"><div class="taskbox card" id="${s.id}-task"></div>${s.classList.contains('nomodel') ? '' : `<div class="model card" id="${s.id}-model"></div>`}</div>`;
}
const SIDS = ['termo', 'minus', 'brak', 'rakna', 'dec', 'quiz'];
function showReach() {
  for (const id of SIDS) {
    const el = $('reach-' + id); if (!el) continue;
    el.textContent = reached[id] ? `Högsta nivå: ${LV[reached[id]][0]}${klar[id] ? ' · klar ✓' : ''}` : '';
  }
}

function round({ sid, gens, n = 6, model = null, explore = null, learned = '', toolUpTo = 0 }) {
  const box = $(sid + '-task'); const prog = $(sid + '-prog'); const badge = $(sid + '-lvl');
  const startLevel = Math.max(1, Math.min(3, (reached[sid] || 1) - 1));
  let level = sid === 'quiz' ? Math.max(2, startLevel) : startLevel;
  let top = level; let got = 0; let hintsAll = 0; let streak = 0; let bestStreak = 0; let idx = 0; let extras = 0; let lastGen = null; let alive = true;
  const plan = Array.from({ length: n }, () => ({ scored: true, res: null }));
  G.cleanups.push(() => { alive = false; activePad = null; });
  const setBadge = (l) => { badge.textContent = lvName(l); badge.classList.toggle('kluring', l === 4); };
  function drawProg() {
    const sym = { first: '✓', late: '↻', shown: '–' };
    prog.innerHTML = plan.map((s, k) => {
      const cls = s.res || (k === idx ? 'cur' : 'todo');
      const label = `${s.scored ? 'Uppgift' : 'Repetition'} ${k + 1}: ${s.res === 'first' ? 'rätt på första försöket' : s.res === 'late' ? 'rätt efter flera försök' : s.res === 'shown' ? 'lösningen visades' : k === idx ? 'nu' : 'kommer'}`;
      return `<span class="dot ${cls}${s.scored ? '' : ' rep'}" role="img" aria-label="${label}">${s.res ? sym[s.res] : k === idx ? '▸' : '·'}</span>`;
    }).join('') + (streak >= 2 ? `<span class="streak">🔥 ${streak} i rad</span>` : '');
  }
  function pickGen(lv) { const list = gens[lv]; const other = list.filter((x) => x !== lastGen); return pick(other.length ? other : list); }

  function showTask() {
    if (!alive) return;
    const slot = plan[idx];
    if (!slot.level) slot.level = level;
    if (!slot.gen) slot.gen = pickGen(slot.level);
    lastGen = slot.gen;
    const lv = slot.level; const t = slot.task || (slot.task = slot.gen(lv));
    if (window.__mgDebug) window.__mgDebug.t = t;   // read only by the automated test run
    top = Math.max(top, lv); setBadge(lv); drawProg();
    if (model) { if (t.kind === 'live') model.live(t.start); else if (lv <= toolUpTo && model.tool) model.tool(); else model.idle(); }
    const no = plan.slice(0, idx + 1).filter((s) => s.scored).length;
    box.innerHTML = `<p class="kicker">${slot.scored ? `Uppgift ${no} av ${n}` : '↻ Repetition: en liknande uppgift igen (räknas inte)'}${lv === 4 ? ' · <span class="klu">Kluring</span>' : ''}</p>
      <div class="prompt">${t.prompt}</div><div class="answer"></div><div class="hints"></div>
      <p class="feedback" aria-live="polite"></p>
      <div class="row actions"><button type="button" class="ghost hintbtn"></button><button type="button" class="ghost showbtn" hidden>👁 Se det i modellen</button><button type="button" class="primary next" hidden>Nästa</button></div>`;
    const ans = box.querySelector('.answer'); const fb = box.querySelector('.feedback'); const hb = box.querySelector('.hintbtn');
    const nx = box.querySelector('.next'); const hl = box.querySelector('.hints'); const sb = box.querySelector('.showbtn');
    let attempts = 0; let hints = 0; let over = false; let pad = null;
    const H = (h) => (typeof h === 'function' ? h() : h);
    const canShow = model && t.model && model.show && t.kind !== 'live';
    const hintLabel = () => { hb.textContent = `💡 Ledtråd ${hints + 1} av ${t.hints.length}`; hb.hidden = hints >= t.hints.length || over; };
    hintLabel();
    hb.onclick = () => { if (over) return; hl.insertAdjacentHTML('beforeend', `<p class="hint"><b>Ledtråd ${hints + 1}:</b> ${H(t.hints[hints])}</p>`); hints++; hintsAll++; sk('hint'); hintLabel(); };
    sb.onclick = () => { model.show(t.model); model.el?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); };
    function lockAll() { over = true; hb.hidden = true; pad?.lock(); ans.querySelectorAll('button').forEach((b) => { b.disabled = true; }); }
    function right() { if (over) return; lockAll(); G.feedback(fb, true, `<b>✓ Rätt!</b> ${H(t.why)}`); if (canShow) model.show(t.model); end(attempts === 0 ? 'first' : 'late'); }
    function soft(msg) { fb.className = 'feedback soft'; fb.innerHTML = `<b>↻</b> ${msg}`; G.tone(440, 0.07, 0.12); pad?.clear(); }
    function wrong(msg) {
      if (over) return; attempts++; sk('hint');
      if (attempts >= 2) {
        lockAll(); t.reveal?.(ans);
        G.feedback(fb, false, `<b>✗ ${msg || 'Inte riktigt.'}</b><br><b>Lösning:</b> ${H(t.solution) || ''}. ${H(t.why)}`);
        if (canShow) model.show(t.model);
        if (t.kind === 'live') model.set(t.answer);
        end('shown');
      } else G.feedback(fb, false, `<b>✗ ${msg || 'Inte riktigt.'}</b> Prova igen – eller ta en ledtråd.`);
      pad?.clear();
    }
    function end(res) {
      slot.res = res;
      if (slot.scored && res === 'first') got++;
      if (res === 'first') { streak++; bestStreak = Math.max(bestStreak, streak); } else streak = 0;
      if (res === 'first' && hints <= 1) level = Math.min(4, lv + 1);
      else if (res === 'shown' || attempts >= 2) level = Math.max(1, lv - 1);
      else level = lv;
      if (slot.scored && res !== 'first' && extras < 2) { plan.push({ scored: false, level: lv, gen: slot.gen, res: null }); extras++; }
      drawProg();
      hb.hidden = true; if (canShow) sb.hidden = false;   // the model shows the task only once it is over – never the answer before
      nx.hidden = false; nx.textContent = idx < plan.length - 1 ? 'Nästa uppgift →' : 'Se resultatet';
      nx.onclick = () => { idx++; if (idx < plan.length) showTask(); else done(); };
      nx.focus({ preventScroll: true });
    }
    const judge = (typed) => { const r = t.check(parseEntry(typed)); if (r === true) right(); else if (r && r.soft) soft(r.soft); else wrong(r); };
    if (t.kind === 'num') pad = numpad(ans, { input: t.input, onSubmit: judge });
    else if (t.kind === 'live') {
      ans.innerHTML = `<p class="tip">${t.tip}</p><button type="button" class="primary submit">Svara</button>`;
      ans.querySelector('.submit').onclick = () => { if (!over) judge(String(model.value().n)); };
    } else if (t.kind === 'choice') {
      ans.innerHTML = '<div class="choices"></div>'; const c = ans.firstChild;
      const opts = t.options.map((o, k) => ({ ...o, ok: k === 0 }));
      for (const o of shuffle(opts)) {
        const b = document.createElement('button'); b.type = 'button'; b.innerHTML = o.t; b.dataset.ok = o.ok ? '1' : '';
        b.onclick = () => {
          if (over || b.classList.contains('wrong')) return;
          if (o.ok) { b.classList.add('right'); right(); } else { b.classList.add('wrong'); wrong(o.miss); if (over) c.querySelector('[data-ok="1"]').classList.add('right'); }
        };
        c.append(b);
      }
    }
  }

  function done() {
    const bonus = hintsAll === 0 && got >= n - 2 ? 1 : 0;
    reached[sid] = Math.max(reached[sid] || 0, top); myStore.set('reached', reached);
    if (bestStreak >= 4) { klar[sid] = true; myStore.set('klar', klar); }
    badge.textContent = `Högsta nivå: ${LV[top][0]}`; badge.classList.remove('kluring'); drawProg();
    model?.free();
    activePad = null;
    G.finish(sid, got + bonus, n + 1, box, `stjärnor<br><span class="sub">${got} av ${n} rätt på första försöket${bonus ? ' + 1 ⭐ för att du klarade dig utan ledtrådar' : hintsAll ? ` · ${hintsAll} ${hintsAll === 1 ? 'ledtråd' : 'ledtrådar'}` : ''}. Högsta nivå: <b>${lvName(top)}</b>.${bestStreak >= 4 ? ' Stationen är klar ✓ (minst fyra rätt i rad).' : ' Fyra rätt i rad gör stationen klar.'}</span>
      <p class="learned"><b>Det här kan du nu:</b> ${learned}</p>`);
    showReach();
  }

  function startExplore() {
    model.free(); badge.textContent = 'Utforska'; badge.classList.remove('kluring'); prog.innerHTML = '';
    const ex = explore.example ? explore.example() : null;
    box.innerHTML = `<p class="kicker">Utforska först</p><div class="prompt">${explore.text}</div>
      <div class="predict"><p class="pq"><b>Gissa först:</b> ${explore.q}</p><div class="choices"></div><p class="feedback" aria-live="polite"></p></div>
      ${ex ? `<details class="example"><summary>Ett räknat exempel</summary><div class="exq">${ex.prompt}</div><p class="exa"><b>Så här:</b> ${ex.why}</p></details>` : ''}
      <button type="button" class="primary go">Starta övningen →</button>`;
    const c = box.querySelector('.choices'); const fb = box.querySelector('.feedback'); let said = false;
    explore.options.forEach((o, k) => {
      const b = document.createElement('button'); b.type = 'button'; b.innerHTML = o; b.dataset.ok = k ? '' : '1';
      b.onclick = () => {
        if (said) return; said = true;
        c.querySelectorAll('button').forEach((x) => { x.disabled = true; if (x.dataset.ok) x.classList.add('right'); });
        if (k) b.classList.add('wrong');
        fb.className = 'feedback ' + (k ? 'no' : 'ok');
        fb.innerHTML = `${k ? '<b>Inte riktigt – men bra att du gissade först.</b>' : '<b>✓ Bra gissning!</b>'} ${explore.why}`;
        if (explore.show) model.show(explore.show, true);
      };
      c.append(b);
    });
    shuffle([...c.children]).forEach((b) => c.append(b));
    box.querySelector('.go').onclick = () => showTask();
  }
  if (explore && model) startExplore(); else showTask();
}

// =====================================================================================================
// Model 1: the thermometer – a number line standing up. Drag the red column; pin one temperature and
// see the distance to another, split at 0.
// =====================================================================================================
function ThermoModel(el) {
  const LO = -20; const HI = 20; const Y0 = 34; const PX = 9.5; const TX = 104;
  const yOf = (t) => Y0 + (HI - t) * PX; const yB = yOf(LO) + 30;
  el.innerHTML = `<div class="thermo-wrap"><svg class="thermo" viewBox="0 0 250 ${yB + 34}" tabindex="0" role="slider" aria-label="Termometer, dra för att ändra temperaturen" aria-valuemin="${LO}" aria-valuemax="${HI}"></svg>
    <div class="thermo-side"><p class="tread" aria-live="polite"></p>
      <div class="row tbtns"><button type="button" class="key" data-step="1" aria-label="En grad varmare">▲</button><button type="button" class="key" data-step="-1" aria-label="En grad kallare">▼</button></div>
      <div class="row pinrow"><button type="button" class="secondary pin">📌 Markera</button><button type="button" class="ghost unpin" hidden>Ta bort 📌</button></div>
      <div class="mnote" aria-live="polite"></div></div></div>`;
  const svg = el.querySelector('svg'); const read = el.querySelector('.tread'); const note = el.querySelector('.mnote');
  const pinB = el.querySelector('.pin'); const unpinB = el.querySelector('.unpin'); const tbtns = el.querySelector('.tbtns'); const pinrow = el.querySelector('.pinrow');
  let v = q(0); let pin = null; let mode = 'free';
  let stat = `<rect x="140" y="${yOf(HI) - 6}" width="64" height="${yOf(0) - yOf(HI) + 6}" class="warm"/><rect x="140" y="${yOf(0)}" width="64" height="${yOf(LO) - yOf(0) + 6}" class="cold"/>`;
  stat += `<rect x="${TX - 6}" y="${Y0 - 22}" width="28" height="${yB - Y0 + 10}" rx="14" class="tube"/><circle cx="${TX + 8}" cy="${yB}" r="24" class="bulb-glass"/><circle cx="${TX + 8}" cy="${yB}" r="18" class="bulb"/>`;
  for (let t = LO; t <= HI; t++) {
    const big = t % 5 === 0; const y = yOf(t).toFixed(1);
    stat += `<line class="tk${big ? ' big' : ''}${t === 0 ? ' zero' : ''}" x1="${TX + 22}" y1="${y}" x2="${TX + (big ? 46 : 34)}" y2="${y}"/>`;
    if (big) stat += `<text class="tl${t === 0 ? ' zero' : ''}" x="${TX + 52}" y="${y}" dy=".35em">${I(t)}</text>`;
  }
  stat += `<text class="tl unit" x="${TX + 52}" y="${Y0 - 18}">°C</text>`;
  function render() {
    const y = yOf(Math.max(LO, Math.min(HI, v.toNumber())));
    let s = stat + `<rect x="${TX + 2}" y="${y.toFixed(1)}" width="12" height="${(yB - y).toFixed(1)}" class="liquid"/><line x1="${TX - 8}" y1="${y.toFixed(1)}" x2="${TX + 24}" y2="${y.toFixed(1)}" class="level"/>`;
    if (pin !== null) {
      const yp = yOf(pin.toNumber());
      s += `<path d="M${TX - 10} ${yp} l-12 -8 v16 z" class="pinmk"/><text x="${TX - 26}" y="${yp}" dy=".35em" text-anchor="end" class="pintx">📌 ${D(pin)}</text>`;
      if (!pin.eq(v)) {
        const x = 34; const y1 = Math.min(yp, y); const y2 = Math.max(yp, y);
        s += `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" class="br"/><line x1="${x - 6}" y1="${y1}" x2="${x + 6}" y2="${y1}" class="br"/><line x1="${x - 6}" y1="${y2}" x2="${x + 6}" y2="${y2}" class="br"/>`;
        if (pin.sign() * v.sign() < 0) s += `<circle cx="${x}" cy="${yOf(0)}" r="4.5" class="brz"/>`;
      }
    }
    svg.innerHTML = s;
    svg.setAttribute('aria-valuenow', String(v.toNumber())); svg.setAttribute('aria-valuetext', `${D(v)} grader`);
    read.innerHTML = `<b>${D(v)} °C</b>`;
    if (mode === 'idle') return;
    if (pin !== null && !pin.eq(v)) {
      const d = v.sub(pin).abs(); const hiT = v.gt(pin) ? v : pin; const loT = v.gt(pin) ? pin : v; const cross = pin.sign() * v.sign() < 0;
      note.innerHTML = `<p>Från ${D(pin)} till ${D(v)}: <b>${D(d)} ${d.eq(1) ? 'grad' : 'grader'} ${v.gt(pin) ? 'varmare' : 'kallare'}</b>.</p>${cross ? `<p>Dela vägen vid 0: ${D(loT.abs())} ${loT.abs().eq(1) ? 'grad' : 'grader'} upp till 0 och ${D(hiT)} till – ${D(loT.abs())} + ${D(hiT)} = ${D(d)}.</p>` : ''}<p class="calc">${D(hiT)} − ${pD(loT)} = ${D(d)}</p>`;
    } else if (mode === 'free' || mode === 'tool') note.innerHTML = pin === null ? `<p>${v.lt(0) ? `${D(v)} °C: ${D(v.abs())} grader under noll.` : v.gt(0) ? `${D(v)} °C: ${D(v)} grader över noll.` : 'Noll grader.'} Längre ner är kallare – och mindre.</p><p>Tryck på 📌 för att markera, och dra sedan vidare.</p>` : '<p>Dra nu till en annan temperatur.</p>';
    else note.innerHTML = '';
  }
  const set = (t) => { const nv = q(Math.max(LO, Math.min(HI, Math.round(t)))); if (!nv.eq(v)) { v = nv; G.tone(400 + v.n * 12, 0.04, 0.05); render(); } };
  const fromEvent = (e) => { const r = svg.getBoundingClientRect(); const vb = svg.viewBox.baseVal; const yy = ((e.clientY - r.top) / r.height) * vb.height; return HI - (yy - Y0) / PX; };
  let drag = false;
  svg.addEventListener('pointerdown', (e) => { if (mode === 'idle' || mode === 'show') return; drag = true; svg.setPointerCapture(e.pointerId); set(fromEvent(e)); });
  svg.addEventListener('pointermove', (e) => { if (drag) set(fromEvent(e)); });
  const stop = () => { drag = false; };
  svg.addEventListener('pointerup', stop); svg.addEventListener('pointercancel', stop);
  svg.addEventListener('keydown', (e) => { if (mode === 'idle' || mode === 'show') return; if (e.key === 'ArrowUp') { e.preventDefault(); set(v.toNumber() + 1); } if (e.key === 'ArrowDown') { e.preventDefault(); set(v.toNumber() - 1); } });
  tbtns.addEventListener('click', (e) => { const b = e.target.closest('[data-step]'); if (b && mode !== 'idle' && mode !== 'show') set(Math.round(v.toNumber()) + +b.dataset.step); });
  pinB.addEventListener('click', () => { pin = v; unpinB.hidden = false; G.tone(620, 0.08, 0.1); render(); });
  unpinB.addEventListener('click', () => { pin = null; unpinB.hidden = true; render(); });
  const ui = (pinOk, btns) => { pinrow.hidden = !pinOk; tbtns.hidden = !btns; el.classList.toggle('still', !btns); };
  return { el,
    free() { mode = 'free'; v = q(0); pin = null; unpinB.hidden = true; ui(true, true); render(); },
    tool() { mode = 'tool'; v = q(0); pin = null; unpinB.hidden = true; ui(true, true); render(); note.insertAdjacentHTML('afterbegin', '<p><b>Termometern är ditt kladdpapper.</b></p>'); },
    idle() { mode = 'idle'; pin = null; v = q(0); ui(false, false); render(); note.innerHTML = '<p><b>Kom ihåg</b></p><ul class="rules"><li>Längre ner = kallare = mindre: −12 &lt; −3.</li><li>Skillnad = det högre minus det lägre: 5 − (−8) = 13.</li><li>Går du förbi 0: dela upp vägen vid 0.</li></ul>'; },
    live(start) { mode = 'live'; pin = null; v = q(start || 0); ui(false, true); render(); },
    show({ pin: p, at }, free = false) { mode = free ? 'free' : 'show'; pin = Q.of(p); v = Q.of(at); unpinB.hidden = !free; ui(free, free); render(); },
    set(x) { v = Q.of(x); render(); },
    value: () => v,
  };
}

// =====================================================================================================
// Model 2: jumps on the number line – plus, minus, minus a negative number, and times
// =====================================================================================================
function JumpModel(el) {
  el.innerHTML = `<div class="tabs" role="tablist"><button type="button" class="tab" role="tab" data-m="add">+ och −</button><button type="button" class="tab" role="tab" data-m="mul">· gånger</button></div>
    <svg class="jump" viewBox="0 0 640 150" role="img" aria-label="Tallinje med ett hopp"></svg>
    <p class="eq" aria-live="polite"></p>
    <div class="jctl"><label class="sl"><span class="la"></span><input type="range" class="ra" aria-label="Första talet"></label>
      <div class="row ops"><button type="button" class="chip tog opb" data-op="+" aria-label="Plus">+</button><button type="button" class="chip tog opb" data-op="-" aria-label="Minus">${MINUS}</button></div>
      <label class="sl"><span class="lb"></span><input type="range" class="rb" aria-label="Andra talet"></label></div>
    <div class="mnote" aria-live="polite"></div>`;
  const qs = (s) => el.querySelector(s);
  const svg = qs('svg'); const eq = qs('.eq'); const note = qs('.mnote'); const ra = qs('.ra'); const rb = qs('.rb'); const ctl = qs('.jctl'); const tabs = qs('.tabs');
  let mode = 'add'; let a = q(2); let b = q(-3); let op = '-'; let still = false;
  const R0 = { add: 20, mul: 25 };
  function line(R, from, to) {
    const W = 640; const x0 = 22; const x1 = 618; const X = (t) => x0 + ((x1 - x0) * (t + R)) / (2 * R);
    let s = `<line class="ax" x1="${x0 - 8}" y1="110" x2="${x1 + 8}" y2="110"/>`;
    const every = R > 30 ? 10 : 5; const minor = R > 30 ? 5 : 1;
    for (let t = -R; t <= R; t += minor) { const big = t % every === 0; s += `<line class="tk${big ? ' big' : ''}${t === 0 ? ' zero' : ''}" x1="${X(t)}" y1="${110 - (big ? 9 : 5)}" x2="${X(t)}" y2="${110 + (big ? 9 : 5)}"/>`; if (big) s += `<text class="tl${t === 0 ? ' zero' : ''}" x="${X(t)}" y="138" text-anchor="middle">${I(t)}</text>`; }
    return { s, X, W };
  }
  const arc = (X, f, t, y, cls, label) => {
    const xa = X(f); const xb = X(t); const h = Math.min(60, 18 + Math.abs(xb - xa) / 3); const mid = (xa + xb) / 2;
    return `<path class="hop ${cls}" d="M${xa} 106 Q${mid} ${106 - 2 * h + (y || 0)} ${xb} 106" marker-end="url(#ah-${cls})"/>${label ? `<text class="hl ${cls}" x="${mid}" y="${106 - h - 6 + (y || 0)}" text-anchor="middle">${label}</text>` : ''}`;
  };
  const defs = '<defs>' + ['r', 'l', 'f'].map((c) => `<marker id="ah-${c}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="ahd ${c}"/></marker>`).join('') + '</defs>';
  function draw() {
    tabs.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.m === mode)));
    el.querySelectorAll('.opb').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.op === op)));
    qs('.ops').hidden = mode === 'mul';
    qs('.la').innerHTML = mode === 'add' ? `Start: <b>${D(a)}</b>` : `Antal hopp: <b>${D(a)}</b>`;
    qs('.lb').innerHTML = mode === 'add' ? `Talet: <b>${D(b)}</b>` : `Hoppets längd: <b>${D(b)}</b>`;
    ctl.hidden = still; tabs.hidden = still;
    if (mode === 'add') {
      const r = op === '+' ? a.add(b) : a.sub(b);
      const R = Math.max(R0.add, Math.ceil(Math.max(a.abs().toNumber(), r.abs().toNumber()) / 5) * 5);
      const L = line(R); const right = r.gt(a);
      const lab = `${OP[op]} ${P(D(b), b)}`;
      let s = defs + L.s + `<circle class="sd" cx="${L.X(a.toNumber())}" cy="110" r="7"/>`;
      if (!b.eq(0)) s += arc(L.X, a.toNumber(), r.toNumber(), 0, right ? 'r' : 'l', lab);
      s += `<circle class="en" cx="${L.X(r.toNumber())}" cy="110" r="7"/>`;
      svg.innerHTML = s;
      eq.innerHTML = `${D(a)} ${OP[op]} ${P(D(b), b)} = <b>${D(r)}</b>`;
      const st = b.abs(); const steg = `${D(st)} ${st.eq(1) ? 'steg' : 'steg'}`;
      let why;
      if (b.eq(0)) why = 'Noll steg – du står kvar.';
      else if (op === '+' && b.gt(0)) why = `+ ${D(b)}: ${steg} åt höger.`;
      else if (op === '-' && b.gt(0)) why = `${MINUS} ${D(b)}: ${steg} åt vänster.`;
      else if (op === '+') why = `+ (${D(b)}): att lägga till något negativt drar ner – ${steg} åt <b>vänster</b>. Som att få en skuld på ${D(st)} kr.`;
      else why = `${MINUS} (${D(b)}): att dra bort något negativt är motsatsen – ${steg} åt <b>höger</b>. Som när någon stryker en skuld på ${D(st)} kr.`;
      note.innerHTML = `<p>${why}</p>${!b.eq(0) && a.sign() * r.sign() < 0 ? `<p>Du passerar 0: ${D(a.abs())} steg till 0, sedan ${D(r.abs())} till.</p>` : ''}`;
    } else {
      const r = a.mul(b); const k = Math.abs(a.n); const R = Math.max(R0.mul, Math.ceil(Math.max(k * b.abs().toNumber(), 1) / 5) * 5);
      const L = line(R); let s = defs + L.s;
      for (let i = 0; i < k; i++) s += arc(L.X, b.toNumber() * i, b.toNumber() * (i + 1), 0, a.lt(0) ? 'f' : b.gt(0) ? 'r' : 'l', i === 0 && a.gt(0) ? D(b) : '');
      if (a.lt(0) && !b.eq(0)) s += `<path class="mirror" d="M${L.X(b.toNumber() * k)} 96 Q${L.X(0)} 10 ${L.X(r.toNumber())} 96" marker-end="url(#ah-${r.gt(0) ? 'r' : 'l'})"/><text class="hl ${r.gt(0) ? 'r' : 'l'}" x="${L.X(0)}" y="34" text-anchor="middle">motsatsen</text>`;
      s += `<circle class="sd" cx="${L.X(0)}" cy="110" r="6"/><circle class="en" cx="${L.X(r.toNumber())}" cy="110" r="7"/>`;
      svg.innerHTML = s;
      eq.innerHTML = `${P(D(a), a)} · ${P(D(b), b)} = <b>${D(r)}</b>`;
      let why;
      if (a.eq(0) || b.eq(0)) why = 'Noll gånger något är noll.';
      else if (a.gt(0)) why = `${k} hopp på ${D(b)} från 0: ${D(r)}. ${b.lt(0) ? 'Olika tecken ger minus.' : ''}`;
      else why = `(${D(a)}) · ${P(D(b), b)} är <b>motsatsen</b> till ${k} · ${P(D(b), b)} = ${D(b.mul(k))}. Alltså ${D(r)}. ${b.lt(0) ? 'Minus gånger minus blir plus.' : 'Olika tecken ger minus.'}`;
      note.innerHTML = `<p>${why}</p>`;
    }
  }
  function setRanges() {
    const lim = mode === 'add' ? 10 : 5;
    ra.min = rb.min = String(-lim); ra.max = rb.max = String(lim);
    a = q(Math.max(-lim, Math.min(lim, Math.round(a.toNumber())))); b = q(Math.max(-lim, Math.min(lim, Math.round(b.toNumber()))));
    ra.value = String(a.n); rb.value = String(b.n);
  }
  tabs.addEventListener('click', (e) => { const t = e.target.closest('.tab'); if (!t) return; mode = t.dataset.m; if (mode === 'mul') { a = q(-3); b = q(-2); } else { a = q(2); b = q(-3); op = '-'; } setRanges(); draw(); });
  ra.addEventListener('input', () => { a = q(+ra.value); draw(); });
  rb.addEventListener('input', () => { b = q(+rb.value); draw(); });
  el.querySelector('.ops').addEventListener('click', (e) => { const x = e.target.closest('.opb'); if (!x) return; op = x.dataset.op; G.tone(op === '+' ? 660 : 520, 0.06, 0.08); draw(); });
  return { el,
    free() { still = false; mode = 'add'; a = q(2); b = q(-3); op = '-'; el.classList.remove('idle'); setRanges(); draw(); },
    idle() { still = true; el.classList.add('idle'); svg.innerHTML = ''; eq.innerHTML = ''; note.innerHTML = `<p><b>Kom ihåg</b></p><ul class="rules"><li>+ 3: åt höger. ${MINUS} 3: åt vänster.</li><li>+ (${MINUS}3) = ${MINUS} 3: att få en skuld.</li><li>${MINUS} (${MINUS}3) = + 3: att bli av med en skuld.</li><li>Gånger och delat med: lika tecken ger plus, olika tecken ger minus.</li></ul><p>När du har svarat visas uppgiften här.</p>`; ctl.hidden = true; tabs.hidden = true; },
    show(sp) { still = true; el.classList.remove('idle'); mode = sp.op === '*' ? 'mul' : 'add'; a = Q.of(sp.a); b = Q.of(sp.b); if (sp.op !== '*') op = sp.op; draw(); },
  };
}

// =====================================================================================================
// Model 3: pieces – bars split into equal pieces, the same number on a number line, ± and finer pieces
// =====================================================================================================
function PiecesModel(el) {
  el.innerHTML = `<svg class="pieces" role="img" aria-label="Staplar delade i bitar"></svg>
    <svg class="pline" viewBox="0 0 480 74" role="img" aria-label="Talet på tallinjen"></svg>
    <p class="eq" aria-live="polite"></p>
    <div class="pctl"><label class="sl"><span>Nämnare: <b class="vd"></b> bitar per hel</span><input type="range" class="rd" min="2" max="12" aria-label="Nämnare"></label>
      <label class="sl"><span>Täljare: <b class="vn"></b> bitar</span><input type="range" class="rn" min="0" max="36" aria-label="Täljare"></label>
      <label class="sl"><span>Dela varje bit i: <b class="vk"></b></span><input type="range" class="rk" min="1" max="4" aria-label="Dela varje bit"></label>
      <button type="button" class="chip tog sgn" aria-pressed="false">± negativt</button></div>
    <div class="mnote" aria-live="polite"></div>`;
  const qs = (s) => el.querySelector(s);
  const bars = qs('.pieces'); const pl = qs('.pline'); const eq = qs('.eq'); const note = qs('.mnote'); const ctl = qs('.pctl');
  const rd = qs('.rd'); const rn = qs('.rn'); const rk = qs('.rk'); const sg = qs('.sgn');
  let d = 4; let n = 7; let k = 1; let neg = false; let still = false;
  function draw() {
    const x = q(neg ? -n : n, d); const wholes = Math.max(1, Math.ceil(n / d)); const bw = 440; const bh = 34; const gap = 10; const pcs = d * k;
    let s = '';
    for (let w = 0; w < wholes; w++) {
      for (let i = 0; i < pcs; i++) { const idx = w * pcs + i; s += `<rect class="pc${idx < n * k ? ' on' : ''}${neg ? ' neg' : ''}" x="${(20 + (i * bw) / pcs).toFixed(2)}" y="${w * (bh + gap) + 4}" width="${(bw / pcs).toFixed(2)}" height="${bh}"/>`; }
      for (let i = 0; i <= d; i++) s += `<line class="cut" x1="${(20 + (i * bw) / d).toFixed(2)}" y1="${w * (bh + gap) + 4}" x2="${(20 + (i * bw) / d).toFixed(2)}" y2="${w * (bh + gap) + 4 + bh}"/>`;
    }
    bars.setAttribute('viewBox', `0 0 480 ${wholes * (bh + gap) + 4}`); bars.innerHTML = s;
    const R = Math.max(3, Math.ceil(n / d)); const X = (t) => 20 + (440 * (t + R)) / (2 * R);
    let l = `<line class="ax" x1="12" y1="30" x2="468" y2="30"/>`;
    for (let i = -R * d; i <= R * d; i++) { const t = i / d; const big = i % d === 0; l += `<line class="tk${big ? ' big' : ''}${i === 0 ? ' zero' : ''}" x1="${X(t).toFixed(2)}" y1="${30 - (big ? 9 : 4)}" x2="${X(t).toFixed(2)}" y2="${30 + (big ? 9 : 4)}"/>`; if (big) l += `<text class="tl${i === 0 ? ' zero' : ''}" x="${X(t).toFixed(2)}" y="60" text-anchor="middle">${I(i / d)}</text>`; }
    l += `<circle class="en" cx="${X(x.toNumber()).toFixed(2)}" cy="30" r="7"/>`;
    pl.innerHTML = l;
    const fr = `${neg ? MINUS : ''}${Fp(n, d)}`; const parts = [fr];
    if (k > 1) parts.push(`${neg ? MINUS : ''}${Fp(n * k, d * k)}`);
    if (gcdI(n, d) > 1 && n) parts.push(F(x));
    if (n > d && n % d) parts.push(M(x));
    if (n % d === 0) parts.push(I(x.n));
    parts.push(x.places() !== null ? D(x) : `≈ ${D(roundQ(x, 3))}`);
    eq.innerHTML = [...new Set(parts)].join(' = ');
    const w = Math.floor(n / d); const r = n % d;
    note.innerHTML = `<p>${n} ${del(d)}${d === 2 && n === 1 ? '' : ''}: ${w ? `${w} ${w > 1 ? 'hela' : 'hel'}${r ? ` och ${r} ${r === 1 ? del1(d) : del(d)}` : ''}` : `${n} av ${d} bitar i en hel`}.</p>${k > 1 ? `<p>Varje bit delad i ${k}: ${k} gånger fler bitar, men ${k} gånger mindre. Samma värde – bråket är förlängt med ${k}.</p>` : ''}${neg ? `<p>${fr} ligger lika långt från 0 som ${Fp(n, d)}, men åt vänster.</p>` : ''}`;
    qs('.vd').textContent = d; qs('.vn').textContent = n; qs('.vk').textContent = k; sg.setAttribute('aria-pressed', String(neg));
    ctl.hidden = still;
  }
  rd.addEventListener('input', () => { d = +rd.value; rn.max = String(3 * d); n = Math.min(n, 3 * d); rn.value = n; draw(); });
  rn.addEventListener('input', () => { n = +rn.value; draw(); });
  rk.addEventListener('input', () => { k = +rk.value; G.tone(500 + k * 80, 0.05, 0.08); draw(); });
  sg.addEventListener('click', () => { neg = !neg; draw(); });
  const sync = () => { rd.value = d; rn.max = String(3 * d); rn.value = n; rk.value = k; };
  return { el,
    free() { still = false; el.classList.remove('idle'); d = 4; n = 7; k = 1; neg = false; sync(); draw(); },
    idle() { still = true; el.classList.add('idle'); bars.innerHTML = ''; pl.innerHTML = ''; eq.innerHTML = ''; ctl.hidden = true;
      note.innerHTML = `<p><b>Kom ihåg</b></p><ul class="rules"><li>Nämnaren: hur många bitar en hel är delad i. Täljaren: hur många bitar.</li><li>${Fp(11, 4)} = 2 ${Fp(3, 4)}: två hela och tre fjärdedelar.</li><li>${MINUS}2 ${Fp(3, 4)} = ${MINUS}(2 + ${Fp(3, 4)}).</li><li>Förkorta och förläng: dela eller multiplicera täljare och nämnare med samma tal.</li></ul><p>När du har svarat visas uppgiften här.</p>`; },
    show({ x }, free = false) { x = Q.of(x); still = !free; el.classList.remove('idle'); d = x.d; n = Math.abs(x.n); k = 1; neg = x.lt(0); if (free) sync(); draw(); },
  };
}

// =====================================================================================================
// Model 4: calculating with fractions – the same piece size for + and −, a square for ·, "how many fit" for /
// =====================================================================================================
function FracModel(el) {
  el.innerHTML = `<div class="tabs" role="tablist"><button type="button" class="tab" role="tab" data-m="add">+ och −</button><button type="button" class="tab" role="tab" data-m="mul">·</button><button type="button" class="tab" role="tab" data-m="div">/</button></div>
    <svg class="fops" role="img" aria-label="Bråken som bitar"></svg>
    <p class="eq" aria-live="polite"></p>
    <div class="fctl"><div class="fpick"><span class="tlabel">Första bråket</span><label class="sl"><span>täljare <b class="va"></b></span><input type="range" class="ra" min="1" max="12" aria-label="Första bråkets täljare"></label><label class="sl"><span>nämnare <b class="vb"></b></span><input type="range" class="rb" min="2" max="12" aria-label="Första bråkets nämnare"></label></div>
      <div class="row ops"><button type="button" class="chip tog opb" data-op="+" aria-label="Plus">+</button><button type="button" class="chip tog opb" data-op="-" aria-label="Minus">${MINUS}</button></div>
      <div class="fpick"><span class="tlabel">Andra bråket</span><label class="sl"><span>täljare <b class="vc"></b></span><input type="range" class="rc" min="1" max="12" aria-label="Andra bråkets täljare"></label><label class="sl"><span>nämnare <b class="vdd"></b></span><input type="range" class="rd" min="2" max="12" aria-label="Andra bråkets nämnare"></label></div></div>
    <div class="mnote" aria-live="polite"></div>`;
  const qs = (s) => el.querySelector(s);
  const svg = qs('svg'); const eq = qs('.eq'); const note = qs('.mnote'); const ctl = qs('.fctl'); const tabs = qs('.tabs');
  const R = { a: qs('.ra'), b: qs('.rb'), c: qs('.rc'), d: qs('.rd') };
  let mode = 'add'; let a = 1; let b = 2; let c = 1; let d = 3; let op = '+'; let still = false;
  const bar = (y, num, den, cls, label, fine = den, x0 = 58, w = 378) => {
    let s = `<text class="bl" x="${x0 - 8}" y="${y + 17}" text-anchor="end">${label}</text>`;
    for (let i = 0; i < fine; i++) s += `<rect class="pc${i < (num * fine) / den ? ' on ' + cls : ''}" x="${(x0 + (i * w) / fine).toFixed(2)}" y="${y}" width="${(w / fine).toFixed(2)}" height="26"/>`;
    for (let i = 0; i <= den; i++) s += `<line class="cut" x1="${(x0 + (i * w) / den).toFixed(2)}" y1="${y}" x2="${(x0 + (i * w) / den).toFixed(2)}" y2="${y + 26}"/>`;
    return s;
  };
  function draw() {
    tabs.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.m === mode)));
    el.querySelectorAll('.opb').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.op === op)));
    const amax = mode === 'div' ? 2 * b : b; if (a > amax) a = amax; if (c > d) c = d;
    R.a.max = String(amax); R.c.max = String(d); R.a.value = a; R.b.value = b; R.c.value = c; R.d.value = d;
    qs('.va').textContent = a; qs('.vb').textContent = b; qs('.vc').textContent = c; qs('.vdd').textContent = d;
    qs('.ops').hidden = mode !== 'add'; ctl.hidden = still; tabs.hidden = still;
    const x = q(a, b); const y = q(c, d); let s = ''; let h = 0;
    if (mode === 'add') {
      const L = lcmI(b, d); const r = op === '+' ? x.add(y) : x.sub(y);
      s += bar(4, a, b, 'ca', `${a}/${b}`) + bar(38, c, d, 'cb', `${c}/${d}`);
      s += `<text class="bl small" x="58" y="92">samma bitstorlek: ${L}-delar</text>`;
      s += bar(100, a * (L / b), L, 'ca', `${a * (L / b)}/${L}`, L) + bar(134, c * (L / d), L, 'cb', `${c * (L / d)}/${L}`, L);
      // the result on a number line from −1 to 2
      const X = (t) => 30 + (400 * (t + 1)) / 3; const yl = 196;
      s += `<line class="ax" x1="24" y1="${yl}" x2="436" y2="${yl}"/>`;
      for (let i = -L; i <= 2 * L; i++) { const big = i % L === 0; s += `<line class="tk${big ? ' big' : ''}${i === 0 ? ' zero' : ''}" x1="${X(i / L).toFixed(2)}" y1="${yl - (big ? 8 : 4)}" x2="${X(i / L).toFixed(2)}" y2="${yl + (big ? 8 : 4)}"/>`; if (big) s += `<text class="tl" x="${X(i / L)}" y="${yl + 26}" text-anchor="middle">${I(i / L)}</text>`; }
      s += `<path class="hop ca" d="M${X(0)} ${yl - 4} Q${(X(0) + X(x.toNumber())) / 2} ${yl - 34} ${X(x.toNumber())} ${yl - 4}"/>`;
      s += `<path class="hop cb" d="M${X(x.toNumber())} ${yl - 4} Q${(X(x.toNumber()) + X(r.toNumber())) / 2} ${yl - 40} ${X(r.toNumber())} ${yl - 4}"/>`;
      s += `<circle class="en" cx="${X(r.toNumber())}" cy="${yl}" r="6"/>`;
      h = yl + 34;
      eq.innerHTML = `${F(x)} ${OP[op]} ${F(y)} = ${Fp(a * (L / b), L)} ${OP[op]} ${Fp(c * (L / d), L)} = <b>${Fs(a * (L / b) + (op === '+' ? 1 : -1) * c * (L / d), L)}</b>${gcdI(a * (L / b) + (op === '+' ? 1 : -1) * c * (L / d), L) > 1 && r.n ? ` = <b>${F(r)}</b>` : ''}`;
      note.innerHTML = `<p>${b === d ? 'Samma nämnare – bitarna är redan lika stora.' : `${del(b)[0].toUpperCase() + del(b).slice(1)} och ${del(d)} är olika stora bitar. I ${L}-delar går de att räkna ihop.`} Täljarna räknas – nämnaren talar bara om bitarnas storlek.</p>${r.lt(0) ? '<p>Svaret är negativt: du drar bort mer än du har.</p>' : ''}`;
    } else if (mode === 'mul') {
      const S = 200; const x0 = 110; const y0 = 6;
      for (let i = 0; i < b; i++) for (let j = 0; j < d; j++) {
        const inA = i < a; const inB = j < c;
        s += `<rect class="cell${inA && inB ? ' both' : inA ? ' ca' : inB ? ' cb' : ''}" x="${(x0 + (i * S) / b).toFixed(2)}" y="${(y0 + (j * S) / d).toFixed(2)}" width="${(S / b).toFixed(2)}" height="${(S / d).toFixed(2)}"/>`;
      }
      s += `<rect class="frame" x="${x0}" y="${y0}" width="${S}" height="${S}"/><text class="bl" x="${x0 + S / 2}" y="${y0 + S + 22}" text-anchor="middle">${a}/${b} av bredden</text><text class="bl" x="${x0 - 8}" y="${y0 + S / 2}" text-anchor="end">${c}/${d} av</text><text class="bl" x="${x0 - 8}" y="${y0 + S / 2 + 20}" text-anchor="end">höjden</text>`;
      h = y0 + S + 34;
      const r = x.mul(y);
      eq.innerHTML = `${F(x)} · ${F(y)} = ${Fp(a * c, b * d)}${gcdI(a * c, b * d) > 1 ? ` = <b>${F(r)}</b>` : ''}`;
      note.innerHTML = `<p>Rutan är en hel, delad i ${b} · ${d} = ${b * d} rutor. Den mörka delen – ${F(y)} av ${F(x)} – är ${a} · ${c} = ${a * c} rutor: ${Fp(a * c, b * d)}.</p><p>Täljare gånger täljare, nämnare gånger nämnare. Ingen gemensam nämnare behövs.</p>`;
    } else {
      const r = x.div(y); const max = Math.max(2, Math.ceil(x.toNumber())); const X = (t) => 30 + (400 * t) / max; const yl = 40;
      s += `<rect class="pc on ca" x="${X(0)}" y="${yl - 30}" width="${X(x.toNumber()) - X(0)}" height="22"/><text class="bl" x="${X(x.toNumber()) + 6}" y="${yl - 14}">${a}/${b}</text>`;
      const full = Math.floor(r.toNumber() + 1e-12);
      for (let i = 0; i < full; i++) s += `<rect class="seg cb" x="${X(i * y.toNumber()) + 1}" y="${yl + 18}" width="${X(y.toNumber()) - X(0) - 2}" height="22" rx="4"/><text class="segn" x="${X((i + 0.5) * y.toNumber())}" y="${yl + 34}" text-anchor="middle">${i + 1}</text>`;
      if (!r.isInt()) s += `<rect class="seg part" x="${X(full * y.toNumber()) + 1}" y="${yl + 18}" width="${X(y.toNumber()) - X(0) - 2}" height="22" rx="4"/>`;
      s += `<line class="ax" x1="24" y1="${yl + 64}" x2="436" y2="${yl + 64}"/>`;
      for (let i = 0; i <= max * 12; i++) { const t = i / 12; if (!(q(i, 12).mul(b).isInt() || q(i, 12).mul(d).isInt())) continue; const big = i % 12 === 0; s += `<line class="tk${big ? ' big' : ''}" x1="${X(t)}" y1="${yl + 64 - (big ? 8 : 4)}" x2="${X(t)}" y2="${yl + 64 + (big ? 8 : 4)}"/>`; if (big) s += `<text class="tl" x="${X(t)}" y="${yl + 90}" text-anchor="middle">${i / 12}</text>`; }
      h = yl + 100;
      eq.innerHTML = `${F(x)} / ${F(y)} = ${F(x)} · ${F(q(d, c))} = <b>${F(r)}</b>${Math.abs(r.n) > r.d && !r.isInt() ? ` = <b>${M(r)}</b>` : ''}`;
      note.innerHTML = `<p>Hur många ${F(y)} ryms i ${F(x)}? ${r.isInt() ? `Precis ${r.n}.` : `${full} hela och en bit till: ${M(r)}.`}</p><p>Att dela med ${F(y)} är att multiplicera med ${F(q(d, c))}.</p>`;
    }
    svg.setAttribute('viewBox', `0 0 460 ${h}`); svg.innerHTML = s;
  }
  tabs.addEventListener('click', (e) => { const t = e.target.closest('.tab'); if (!t) return; mode = t.dataset.m; draw(); });
  for (const [kk, r] of Object.entries(R)) r.addEventListener('input', () => { if (kk === 'a') a = +r.value; if (kk === 'b') b = +r.value; if (kk === 'c') c = +r.value; if (kk === 'd') d = +r.value; draw(); });
  qs('.ops').addEventListener('click', (e) => { const x = e.target.closest('.opb'); if (!x) return; op = x.dataset.op; draw(); });
  return { el,
    free() { still = false; el.classList.remove('idle'); mode = 'add'; a = 1; b = 2; c = 1; d = 3; op = '+'; draw(); },
    idle() { still = true; el.classList.add('idle'); svg.innerHTML = ''; svg.setAttribute('viewBox', '0 0 460 1'); eq.innerHTML = ''; ctl.hidden = true; tabs.hidden = true;
      note.innerHTML = `<p><b>Kom ihåg</b></p><ul class="rules"><li>+ och ${MINUS}: samma nämnare först, sedan räknas täljarna.</li><li>·: täljare · täljare, nämnare · nämnare.</li><li>/: multiplicera med det inverterade bråket.</li><li>Blandad form: gör om till bråk först.</li></ul><p>När du har svarat visas uppgiften här.</p>`; },
    show({ x, y, op: o }) {
      x = Q.of(x); y = Q.of(y);
      if (x.lt(0) || y.lt(0) || x.gt(1) || y.gt(1) || x.d > 12 || y.d > 12) return;
      still = true; el.classList.remove('idle'); a = x.n; b = x.d; c = y.n; d = y.d; mode = o === '*' ? 'mul' : o === '/' ? 'div' : 'add'; if (o === '+' || o === '-') op = o; draw();
    },
  };
}

// =====================================================================================================
// Model 5: a number line you can zoom – tenths, hundredths, thousandths – and see what rounding does
// =====================================================================================================
function ZoomModel(el) {
  const UNIT = 10000; const WID = [100000, 10000, 1000, 100, 10]; const STEP = [1000, 100, 10, 1, 1]; const RU = [10000, 1000, 100];
  el.innerHTML = `<p class="zread" aria-live="polite"></p>
    <svg class="zoom" viewBox="0 0 560 128" role="slider" tabindex="0" aria-label="Tallinje att zooma, dra punkten"></svg>
    <div class="row ztools"><button type="button" class="key zstep" data-dir="-1" aria-label="Lite åt vänster">◀</button><button type="button" class="key zstep" data-dir="1" aria-label="Lite åt höger">▶</button><button type="button" class="secondary zin">🔍 Zooma in</button><button type="button" class="ghost zout">Zooma ut</button></div>
    <div class="row rsel"><span class="tlabel">Avrunda till</span><button type="button" class="chip tog" data-k="0">heltal</button><button type="button" class="chip tog" data-k="1">tiondelar</button><button type="button" class="chip tog" data-k="2">hundradelar</button></div>
    <div class="mnote" aria-live="polite"></div>`;
  const qs = (s) => el.querySelector(s);
  const svg = qs('svg'); const read = qs('.zread'); const note = qs('.mnote'); const tools = qs('.ztools'); const rsel = qs('.rsel');
  let V = 24370; let z = 0; let k = 1; let start = 0; let still = false; let exact = true;
  const fit = () => { start = Math.floor(V / WID[z]) * WID[z]; };
  const val = () => q(V, UNIT);
  const NAMES = ['heltal', 'tiondelar', 'hundradelar'];
  function digitsHTML() {
    const x = val(); const s = D(x, Math.max(x.places() ?? 4, k + 1)); const pos = s.indexOf(',') + k + 1;   // the digit that decides
    return [...s].map((ch, i) => (i === pos ? `<u class="key-digit">${ch}</u>` : ch)).join('');
  }
  function draw() {
    const W = WID[z]; const X = (t) => 30 + (500 * (t - start)) / W; const yl = 70;
    let s = `<line class="ax" x1="20" y1="${yl}" x2="540" y2="${yl}"/>`;
    const minor = W / 100 >= 1 ? W / 100 : 0;
    if (minor) for (let i = 0; i <= 100; i++) { if (i % 10) s += `<line class="tk" x1="${X(start + i * minor).toFixed(2)}" y1="${yl - 4}" x2="${X(start + i * minor).toFixed(2)}" y2="${yl + 4}"/>`; }
    for (let i = 0; i <= 10; i++) {
      const t = start + (i * W) / 10; const isZero = t === 0;
      s += `<line class="tk big${isZero ? ' zero' : ''}" x1="${X(t).toFixed(2)}" y1="${yl - 11}" x2="${X(t).toFixed(2)}" y2="${yl + 11}"/>`;
      if (z < 2 || i % 2 === 0) s += `<text class="tl" x="${X(t).toFixed(2)}" y="${yl + 36}" text-anchor="middle">${D(q(t, UNIT))}</text>`;
    }
    // rounding: the two neighbours and the middle, when they are in view
    const u = RU[k]; const x = val(); const r = roundQ(x, k); const lo = Math.floor(V / u) * u; const hi = lo + u; const mid = lo + u / 2;
    if (lo >= start - 1e-9 && hi <= start + W + 1e-9) {
      s += `<line class="midl" x1="${X(mid)}" y1="${yl - 30}" x2="${X(mid)}" y2="${yl + 14}"/><text class="midt" x="${X(mid)}" y="${yl - 34}" text-anchor="middle">mitten</text>`;
      const rv = Math.round(r.toNumber() * UNIT);
      for (const t of [lo, hi]) s += `<rect class="rn${t === rv ? ' win' : ''}" x="${X(t) - 5}" y="${yl - 22}" width="10" height="44" rx="5"/>`;
    }
    s += `<path class="ptr" d="M${X(V).toFixed(2)} ${yl - 8} l-10 -18 h20 z"/><circle class="en" cx="${X(V).toFixed(2)}" cy="${yl}" r="6"/>`;
    svg.innerHTML = s;
    svg.setAttribute('aria-valuetext', D(x));
    read.innerHTML = `<span class="zval">${exact ? '' : '≈ '}${digitsHTML()}</span>${!x.isInt() && x.places() !== null && x.d <= 1000 ? ` <span class="zfr">= ${F(x)}${Math.abs(x.n) > x.d ? ` = ${M(x)}` : ''}</span>` : ''}`;
    const dg = Math.floor((Math.abs(x.n) * 10 ** (k + 1)) / x.d) % 10;
    note.innerHTML = `<p>Avrundat till ${NAMES[k]}: <b>${D(r, k)}</b>. Avgör: siffran efter – <b>${dg}</b> – ${dg >= 5 ? (x.lt(0) ? 'är 5 eller mer, så talet avrundas bort från 0 (nedåt).' : 'är 5 eller mer, så talet avrundas uppåt.') : (x.lt(0) ? 'är mindre än 5, så talet avrundas mot 0 (uppåt).' : 'är mindre än 5, så talet avrundas nedåt.')}</p>${u > W ? '<p>Zooma ut för att se de två strecken du väljer mellan.</p>' : '<p>De två markerade strecken är dina val. Punkten ligger på samma sida om mitten som det tal den avrundas till.</p>'}`;
    rsel.querySelectorAll('.tog').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.k === k)));
    qs('.zin').disabled = z >= 3 && !still; qs('.zout').disabled = z === 0;
    tools.hidden = still; rsel.hidden = still;
  }
  const setV = (nv) => { exact = true; V = Math.max(-500000, Math.min(500000, nv)); if (V < start || V > start + WID[z]) fit(); draw(); };
  const fromEvent = (e) => { const r = svg.getBoundingClientRect(); const xx = ((e.clientX - r.left) / r.width) * 560; const t = start + ((xx - 30) / 500) * WID[z]; const st = STEP[z]; return Math.max(start, Math.min(start + WID[z], Math.round(t / st) * st)); };
  let drag = false;
  svg.addEventListener('pointerdown', (e) => { if (still) return; drag = true; svg.setPointerCapture(e.pointerId); exact = true; V = fromEvent(e); draw(); });
  svg.addEventListener('pointermove', (e) => { if (drag) { V = fromEvent(e); draw(); } });
  svg.addEventListener('pointerup', () => { drag = false; }); svg.addEventListener('pointercancel', () => { drag = false; });
  svg.addEventListener('keydown', (e) => { if (still) return; if (e.key === 'ArrowRight') { e.preventDefault(); setV(V + STEP[z]); } if (e.key === 'ArrowLeft') { e.preventDefault(); setV(V - STEP[z]); } });
  tools.addEventListener('click', (e) => { const b = e.target.closest('.zstep'); if (b) setV(V + +b.dataset.dir * STEP[z]); });
  qs('.zin').addEventListener('click', () => { if (z < 3) { z++; fit(); G.tone(500 + z * 120, 0.06, 0.1); draw(); } });
  qs('.zout').addEventListener('click', () => { if (z > 0) { z--; fit(); G.tone(500 + z * 120, 0.06, 0.1); draw(); } });
  rsel.addEventListener('click', (e) => { const b = e.target.closest('.tog'); if (b) { k = +b.dataset.k; draw(); } });
  return { el,
    free() { still = false; el.classList.remove('idle'); V = 24370; z = 1; k = 1; exact = true; fit(); draw(); },
    idle() { still = true; el.classList.add('idle'); svg.innerHTML = ''; read.innerHTML = ''; tools.hidden = true; rsel.hidden = true;
      note.innerHTML = '<p><b>Kom ihåg</b></p><ul class="rules"><li>Titta bara på siffran direkt efter den du avrundar till: 0–4 nedåt, 5–9 uppåt.</li><li>Avrunda i ett steg, aldrig två.</li><li>Bråkstrecket betyder division: 3/4 = 3 / 4 = 0,75.</li><li>Lika många decimaler gör det lätt att jämföra: 0,7 = 0,70.</li></ul><p>När du har svarat visas uppgiften här.</p>'; },
    show({ x, k: kk }, free = false) { x = Q.of(x); still = !free; el.classList.remove('idle'); const t = x.mul(UNIT); exact = t.isInt(); V = Math.round(t.toNumber()); k = kk ?? 1; z = Math.min(3, k + 1); fit(); draw(); },
  };
}

// =====================================================================================================
// The stations
// =====================================================================================================
const LEARN = {
  termo: 'läsa av negativa tal på en tallinje och en termometer, jämföra dem och räkna ut skillnaden mellan två temperaturer (MA.7-9.1.1).',
  minus: 'addera, subtrahera, multiplicera och dividera med negativa tal – också två tecken i rad – och förklara varför med tallinjen eller med skulder (MA.7-9.1.1, MA.7-9.1.4).',
  brak: 'skriva tal i bråkform och blandad form, förkorta, förlänga och jämföra bråk – också negativa (MA.7-9.1.1, MA.7-9.1.4).',
  rakna: 'räkna med bråk med olika nämnare, i blandad form och med negativa bråk, och förklara varför man gör om till samma nämnare (MA.7-9.1.4, MA.7-9.1.5).',
  dec: 'avrunda decimaltal, byta mellan bråkform och decimalform och räkna med decimaltal (MA.7-9.1.4, MA.7-9.1.5).',
  quiz: 'blanda negativa tal, bråk och decimaltal i samma uppgifter och välja metod själv (MA.7-9.1.1, MA.7-9.1.4, MA.7-9.1.5).',
};
const exampleOf = (gen, lv) => () => { const t = gen(lv); return { prompt: t.prompt.replace(/Räkna ut:/, 'Exempel:'), why: t.why }; };
let MODELS = {};
const G = game({ id: 'minusgradern', stations: [
  { id: 'termo', max: 7, start: () => round({ sid: 'termo', model: MODELS.termo, learned: LEARN.termo, gens: GENS.termo, toolUpTo: 2,
    explore: { text: 'Termometern är en <b>tallinje som står upp</b>. Dra i den röda stapeln (eller tryck ▲ ▼). Tryck på <b>📌 Markera</b>, dra sedan till en annan temperatur – och se hur många grader det skiljer.',
      q: 'Det är −6 °C på morgonen och 5 °C på eftermiddagen. Hur många grader varmare blev det?', options: ['11', '1', `${MINUS}1`, '6'],
      why: '6 grader upp till 0 och 5 grader till: 6 + 5 = 11. Som räkning: 5 − (−6) = 11. Prova i termometern: markera −6 och dra till 5.',
      show: { pin: -6, at: 5 }, example: exampleOf(GENS.termo[2][0], 2) } }) },
  { id: 'minus', max: 7, start: () => round({ sid: 'minus', model: MODELS.minus, learned: LEARN.minus, gens: GENS.minus,
    explore: { text: 'Välj ett starttal, plus eller minus, och ett tal. Pilen visar vart du hamnar. Prova att dra bort ett <b>negativt</b> tal. Under fliken <b>· gånger</b> ser du hopp – och vad ett negativt antal hopp betyder.',
      q: `Vad blir 2 ${MINUS} (${MINUS}3)?`, options: ['5', `${MINUS}1`, `${MINUS}5`, '1'],
      why: `Att dra bort ${MINUS}3 är motsatsen till att dra bort 3: tre steg åt <b>höger</b>. 2 ${MINUS} (${MINUS}3) = 2 + 3 = 5 – som när någon stryker en skuld på 3 kr.`,
      show: null, example: exampleOf(GENS.minus[2][0], 2) } }) },
  { id: 'brak', max: 7, start: () => round({ sid: 'brak', model: MODELS.brak, learned: LEARN.brak, gens: GENS.brak,
    explore: { text: 'Välj <b>nämnaren</b> (hur många bitar en hel delas i) och <b>täljaren</b> (hur många bitar du har). Dela varje bit i mindre bitar – ändras värdet? Tryck på <b>± negativt</b> och se var talet hamnar på tallinjen.',
      q: `Vilket tal är lika stort som ${Fp(7, 4)}?`, options: [M(q(7, 4)), `1 ${Fp(4, 7)}`, `7 ${Fp(1, 4)}`, `3 ${Fp(1, 4)}`],
      why: `Sju fjärdedelar: fyra av dem är en hel, och tre blir över. ${Fp(7, 4)} = 1 ${Fp(3, 4)}. Ställ in nämnaren 4 och täljaren 7 och se.`,
      show: { x: q(7, 4) }, example: exampleOf(GENS.brak[2][2], 2) } }) },
  { id: 'rakna', max: 7, start: () => round({ sid: 'rakna', model: MODELS.rakna, learned: LEARN.rakna, gens: GENS.rakna,
    explore: { text: 'Välj två bråk. Vid <b>+ och −</b> gör modellen om dem till samma bitstorlek. Vid <b>·</b> ser du en del av en del, och vid <b>/</b> hur många gånger det ena bråket ryms i det andra.',
      q: `Vad blir ${Fp(1, 2)} + ${Fp(1, 3)}?`, options: [Fp(5, 6), Fp(2, 5), Fp(2, 6), Fp(1, 5)],
      why: `Halvor och tredjedelar är olika stora bitar. I sjättedelar: ${Fp(3, 6)} + ${Fp(2, 6)} = ${Fp(5, 6)}. ${Fp(2, 5)} får man om man lägger ihop nämnarna – men ${Fp(2, 5)} är mindre än ${Fp(1, 2)}, så det kan inte stämma.`,
      show: null, example: exampleOf(GENS.rakna[2][0], 2) } }) },
  { id: 'dec', max: 7, start: () => round({ sid: 'dec', model: MODELS.dec, learned: LEARN.dec, gens: GENS.dec,
    explore: { text: 'Dra punkten längs tallinjen (eller tryck ◀ ▶). <b>Zooma in</b> för att se hundradelar och tusendelar. Välj vad du avrundar till: vilket av de två markerade strecken ligger punkten närmast?',
      q: 'Vad är 2,449 avrundat till en decimal?', options: ['2,4', '2,5', '2,45', '2,44'],
      why: 'Titta bara på hundradelssiffran: 4. Den är mindre än 5, så det blir 2,4. Att först avrunda till 2,45 och sedan till 2,5 är ett vanligt fel – 2,449 ligger närmare 2,4 än 2,5.',
      show: { x: qd('2.449'), k: 1 }, example: exampleOf(GENS.dec[2][0], 2) } }) },
  { id: 'quiz', max: 9, start: () => round({ sid: 'quiz', n: 8, learned: LEARN.quiz, gens: GENS.quiz }) },
] });
MODELS = { termo: ThermoModel($('termo-model')), minus: JumpModel($('minus-model')), brak: PiecesModel($('brak-model')), rakna: FracModel($('rakna-model')), dec: ZoomModel($('dec-model')) };
showReach();
// the revision again as the last line of the grown-up part (same source: the meta tags, via core.js)
if ($('version-adult')) $('version-adult').textContent = $('version').textContent;
