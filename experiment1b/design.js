/* Experiment 1b (follow-up, Dec 2026): trial lists.
 * Same learning, practice and pretest as Experiment 1. The main part is one three-answer block with one-event scenes.
 * Pure functions with no page code, so the lists can be checked outside the browser.
 * Design: SBİNAREK application (Part B) and the design appendix (Tables A1, A2). */
"use strict";

const EV = ["rise", "turn", "swell", "pulse"];
const PAIRS = [["rise", "turn"], ["rise", "swell"], ["rise", "pulse"], ["turn", "swell"], ["turn", "pulse"], ["swell", "pulse"]];
/* the three ways to pick 4 pairs so that each event is in exactly two of them (indices into PAIRS) */
const CYCLES = [[0, 4, 5, 1], [0, 3, 5, 2], [1, 3, 4, 2]];
/* two handshape mappings, counterbalanced across lists */
const MAPS = {
  A: {rise: "index", turn: "flat", swell: "fist", pulse: "claw"},
  B: {rise: "claw", turn: "fist", swell: "index", pulse: "flat"}
};
/* timing of two-event animations (seconds): P lasts 2.0 s, Q lasts 1.0 s */
const TIM = {DUR: {P: 0.5, Q: 1.0}, SEQ: {P: 0.5, Q: 3.3}};
const a2 = (P, Q, tm) => [{ev: P, t0: TIM[tm].P, dur: 2}, {ev: Q, t0: TIM[tm].Q, dur: 1}];
const aLong = X => [{ev: X, t0: TIM.DUR.P, dur: 2}];
const aShort = (X, tm) => [{ev: X, t0: TIM[tm || "SEQ"].Q, dur: 1}];
const D = "D", Y = "Y";   /* Doğru, Yanlış */

/* predicted answers when both events occur (brief, Table 1) */
function preds(form, pol, tm, adverb) {
  if (!adverb) {
    if (form === "HOLD") {
      if (pol === "pos") return tm === "DUR" ? {H1: D, H2: D, H3: D} : {H1: Y, H2: Y, H3: D};
      return tm === "DUR" ? {H1: Y, H2: Y, H3: Y} : {H1: D, H2: Y, H3: Y};
    }
    return pol === "pos" ? {H1: D, H2: D, H3: D} : {H1: Y, H2: Y, H3: Y};
  }
  if (form === "HOLD") return tm === "DUR" ? {H1: Y, H2: Y, H3: Y} : {H1: D, H2: "D/Y", H3: D};
  return tm === "SEQ" ? {H1: D, H2: D, H3: D} : {H1: Y, H2: Y, H3: Y};
}

function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

function buildDesign(cond, seed) {
  const rand = makeRng(seed);
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = a => a[Math.floor(rand() * a.length)];
  const others = (...ex) => EV.filter(e => !ex.includes(e));

  /* condition 0..7: list = which event of each pair is P (2) x handshape map (2); Doğru side (2) */
  cond = ((cond % 8) + 8) % 8;
  const list = cond % 4, reversed = list % 2 === 1, mapName = list < 2 ? "A" : "B", dogruLeft = cond < 4;
  /* four of the six pairs, chosen so that each event is in exactly two pairs (a cycle of the four events);
     which of the three possible cycles is used is random */
  const pairSet = Math.floor(rand() * 3);
  const pairs = CYCLES[pairSet].map(i => PAIRS[i]).map(p => reversed ? [p[1], p[0]] : p.slice());
  const pairKey = pr => pr.slice().sort().join("-");

  let nid = 0;
  const item = (o) => Object.assign({id: ++nid}, o);
  const exp = (P, Q, form, pol, tm, block) => {
    const adverb = block === "adverb";
    const p = preds(form, pol, tm, adverb);
    return item({block, kind: adverb && form === "LIN" ? "baseline" : "experimental", form, pol, frame: adverb ? "aneg" : pol,
      clip: {type: form === "HOLD" ? "hold" : "lin", P, Q}, anim: a2(P, Q, tm), anim_label: tm, anim_class: tm, pair: pairKey([P, Q]), P, Q,
      h1: p.H1, h2: p.H2, h3: p.H3,
      correct: p.H1 === p.H2 && p.H2 === p.H3 ? p.H1 : null,
      invariant: !adverb && ((form === "HOLD" && pol === "neg" && tm === "DUR") || (form === "LIN" && tm === "SEQ")),
      critical: form === "HOLD" && pol === "neg" && tm === "SEQ"});
  };
  const other = (o) => item(Object.assign({h2: o.correct, h3: o.correct, h1: o.correct}, o));

  /* ---------- sign learning: two passes, each in a new order ---------- */
  const learn1 = shuffle(EV);
  let learn2 = shuffle(EV);
  for (let g = 0; g < 50 && learn2[0] === learn1[3]; g++) learn2 = shuffle(EV);

  /* ---------- practice: 6 single-sign trials with feedback ---------- */
  /* the named sign: all four signs, and never the same sign twice in a row */
  const pracX = shuffle(EV);
  while (pracX.length < 6) pracX.push(pick(EV.filter(e => e !== pracX[pracX.length - 1])));
  const practice = shuffle([
    {frame: "pos", an: (X, B, C) => aLong(X), correct: D, anim_label: "X alone"},
    {frame: "pos", an: (X, B, C) => aLong(B), correct: Y, anim_label: "other alone"},
    {frame: "neg", an: (X, B, C) => a2(B, C, "SEQ"), correct: D, anim_label: "two other events"},
    {frame: "neg", an: (X, B, C) => aLong(X), correct: Y, anim_label: "X alone"},
    {frame: "pos", an: (X, B, C) => a2(X, B, "SEQ"), correct: D, anim_label: "X + other, SEQ"},
    {frame: "neg", an: (X, B, C) => a2(X, B, "DUR"), correct: Y, anim_label: "X + other, DUR"}
  ]).map((p, i) => { const X = pracX[i], [B, C] = shuffle(others(X));
    return item({block: "practice", kind: "practice", form: "single", pol: p.frame, frame: p.frame, clip: {type: "single", X}, X,
      anim: p.an(X, B, C), anim_label: p.anim_label, anim_class: "other", correct: p.correct, h1: p.correct}); });

  const two = (pr, form, pol, anim, label, cls, correct, kind, extra) => other(Object.assign({block: "tri", kind, form, pol, frame: pol,
    clip: {type: form === "HOLD" ? "hold" : "lin", P: pr[0], Q: pr[1]}, anim, anim_label: label, anim_class: cls,
    pair: pairKey(pr), P: pr[0], Q: pr[1], correct}, extra || {}));
  const single = (X, pol, anim, label, cls, correct, kind, block) => other({block: block || "tri", kind, form: "single", pol, frame: pol,
    clip: {type: "single", X}, X, anim, anim_label: label, anim_class: cls, correct});

  /* ---------- forced choice pretest: 8 HOLD + 4 LIN, as in Experiment 1 (v1.9) ---------- */
  const linOrder = shuffle(pairs), linPairs = linOrder.slice(0, 2), linPairs2 = linOrder.slice(2);
  const fcItem = (form, pr, durLeft, pass) => item({block: "fc", kind: "forced_choice", form, pol: "pos", frame: "pos",
    clip: {type: form === "HOLD" ? "hold" : "lin", P: pr[0], Q: pr[1]}, P: pr[0], Q: pr[1], pair: pairKey(pr),
    dur_left: durLeft, fc_pass: pass});
  const holdLeft = pairs.map(() => rand() < 0.5);
  const linLeft = shuffle([true, false, true, false]);
  const fc1 = pairs.map((pr, i) => fcItem("HOLD", pr, holdLeft[i], 1)).concat(linPairs.map((pr, i) => fcItem("LIN", pr, linLeft[i], 1)));
  const fc2 = pairs.map((pr, i) => fcItem("HOLD", pr, !holdLeft[i], 2)).concat(linPairs2.map((pr, i) => fcItem("LIN", pr, linLeft[i + 2], 2)));
  let fc = orderSimple(fc1, rand);
  { let o2 = orderSimple(fc2, rand), k = 0;
    while (o2[0].pair === fc[fc.length - 1].pair && k++ < 50) o2 = orderSimple(fc2, rand);
    fc = fc.concat(o2); }

  /* ---------- two-sign practice: 2 negated LIN sentences with feedback (as in Exp 1 v1.8) ---------- */
  const p2p = shuffle(pairs);
  /* Exp 1b: no one-event scene here, because one-event scenes are the critical cells of the main block.
     Doğru item: two other events. Yanlış item: both events, one after the other. */
  const practice2 = shuffle([
    Object.assign(exp(p2p[0][0], p2p[0][1], "LIN", "neg", "SEQ", "practice"), {anim: a2(...others(...p2p[0]), "SEQ"), anim_label: "two other events", anim_class: "other", correct: D}),
    Object.assign(exp(p2p[1][0], p2p[1][1], "LIN", "neg", "SEQ", "practice"), {correct: Y})]);
  practice2.forEach(t => { t.kind = "practice2"; t.critical = false; t.invariant = false; t.h1 = t.h2 = t.h3 = t.correct; });

  /* ---------- follow-up three-answer block: Doğru / Yanlış / Uymuyor, 26 trials ----------
     Scenes: DUR (together), SEQ (one after the other), "only Q" (first event missing), "only P" (second event missing).
     Predicted answers are saved as h1 = r (rule: timing asserted, nothing presupposed), h2 = both (both events presupposed),
     h3 = ken (first event presupposed, like Turkish "P-ken Q"). U = Uymuyor.
     "only Q" uses the Q timing of a SEQ animation, "only P" the long P event, as in the Exp 1 missing items. */
  const U = "U";
  const fu = [];
  const P4 = shuffle(pairs);   /* the four pairs of this list in random order */
  const mk = (pr, form, pol, tm, kind) => {
    const anim = tm === "onlyQ" ? aShort(pr[1], "SEQ") : tm === "onlyP" ? aLong(pr[0]) : a2(pr[0], pr[1], tm);
    const label = tm === "onlyQ" ? "only Q" : tm === "onlyP" ? "only P" : tm;
    let r, ken, both;
    if (pol === "neg") {
      if (tm === "DUR") { r = Y; ken = Y; both = Y; } else if (tm === "SEQ") { r = D; ken = D; both = "U/D"; }
      else if (tm === "onlyQ") { r = D; ken = U; both = U; } else { r = D; ken = D; both = U; }
    } else {   /* positive held, only Q */
      r = Y; ken = U; both = U;
    }
    return two(pr, form, pol, anim, label, tm.startsWith("only") ? "other" : tm, null, kind, {r, ken, both}); };
  /* held, negated: DUR x2, SEQ x2, only Q x4 (all four pairs), only P x2 */
  fu.push(mk(P4[0], "HOLD", "neg", "DUR", "held_neg"), mk(P4[1], "HOLD", "neg", "DUR", "held_neg"));
  fu.push(mk(P4[2], "HOLD", "neg", "SEQ", "held_neg"), mk(P4[3], "HOLD", "neg", "SEQ", "held_neg"));
  P4.forEach(pr => fu.push(mk(pr, "HOLD", "neg", "onlyQ", "held_neg")));
  fu.push(mk(P4[1], "HOLD", "neg", "onlyP", "held_neg"), mk(P4[2], "HOLD", "neg", "onlyP", "held_neg"));
  /* held, positive, only Q x2: rule Yanlış, ken and both Uymuyor */
  fu.push(mk(P4[0], "HOLD", "pos", "onlyQ", "held_pos"), mk(P4[3], "HOLD", "pos", "onlyQ", "held_pos"));
  /* sequential, negated, only Q x2 */
  fu.push(mk(P4[1], "LIN", "neg", "onlyQ", "lin_neg"), mk(P4[2], "LIN", "neg", "onlyQ", "lin_neg"));
  /* Turkish-only sentences, shown as text (field "tx" says which) */
  const txt = (tx, X, Z, anim, label, correct, kind, extra) => other(Object.assign({block: "tri", kind, form: "text", pol: "neg", frame: "text", tx, text: X, X, Z: Z || "",
    pair: Z ? pairKey([X, Z]) : "", anim, anim_label: label, anim_class: "other", correct}, extra || {}));
  /* "Tobi P-ken Q-madı": only Q x4 (same pairs as the held only-Q items; U if -ken presupposes P),
     only P x2 (Doğru), DUR x2 (Yanlış). The last two keep "text sentence" from meaning "Uymuyor". */
  P4.forEach(pr => fu.push(txt("ken", pr[0], pr[1], aShort(pr[1], "SEQ"), "only Q", U, "ken")));
  [P4[0], P4[3]].forEach(pr => fu.push(txt("ken", pr[0], pr[1], aLong(pr[0]), "only P", D, "ken")));
  [P4[1], P4[2]].forEach(pr => fu.push(txt("ken", pr[0], pr[1], a2(pr[0], pr[1], "DUR"), "DUR", Y, "ken")));
  /* "Tobi X-mayı bırakmadı" after an animation without X x2; turn is excluded because the instruction example uses it */
  shuffle(["rise", "swell", "pulse"]).slice(0, 2).forEach(X => { const R = pick(others(X, "turn"));
    fu.push(txt("birak", X, "", aLong(R), `only ${R} (no ${X})`, U, "benchmark")); });
  /* single-sign controls: one true, one false */
  { const [x1, x2] = shuffle(EV); const r2 = pick(others(x2));
    fu.push(single(x1, "pos", aLong(x1), "X alone", "other", D, "control3"));
    fu.push(single(x2, "pos", aLong(r2), "other alone", "other", Y, "control3")); }
  fu.forEach(t => { if (t.r) { t.h1 = t.r; t.h2 = t.both; t.h3 = t.ken; } });
  /* animation key: the same one-event animation should not come twice in a row */
  fu.forEach(t => { t.anim_key = t.anim.map(a => a.ev + a.t0).join("+"); });
  fu.forEach(t => { if (!t.pair) { t.pair = "tmp_" + t.id; t._tmpPair = true; } });
  const tri = orderTrials(fu, [], rand, ["kind", "anim_label", "h1"]);
  tri.forEach(t => { if (t._tmpPair) { t.pair = ""; delete t._tmpPair; } });

  return {cond, list, reversed, mapName, map: MAPS[mapName], dogruLeft, pairs, pairSet, learn: learn1.concat(learn2),
    practice, practice2, fc, tri};
}

/* order trials so that the same pair never comes twice in a row and no more than three
 * trials in a row share polarity, form, animation or the answer under H1.
 * `prefix` is a fixed start (already ordered); the result includes it. */
function orderTrials(items, prefix, rand, keys) {
  keys = keys || ["pol", "form", "anim_class", "h1"];
  for (let attempt = 0; attempt < 20000; attempt++) {
    const seq = prefix.slice();
    let pool = items.slice();
    let ok = true;
    while (pool.length) {
      const cand = pool.filter(t => fits(seq, t, keys));
      if (!cand.length) { ok = false; break; }
      const t = cand[Math.floor(rand() * cand.length)];
      seq.push(t); pool = pool.filter(x => x !== t);
    }
    if (ok) return seq;
  }
  throw new Error("could not order trials");
}
function fits(seq, t, keys) {
  const n = seq.length;
  if (n && t.pair && seq[n - 1].pair && seq[n - 1].pair === t.pair) return false;
  if (n && t.X && seq[n - 1].X === t.X) return false;
  if (n && t.anim_key && seq[n - 1].anim_key === t.anim_key) return false;
  if (n >= 3) for (const k of keys) {
    if (t[k] != null && seq[n - 1][k] === t[k] && seq[n - 2][k] === t[k] && seq[n - 3][k] === t[k]) return false;
  }
  return true;
}
/* shorter tasks: only the same pair never twice in a row */
function orderSimple(items, rand) {
  for (let attempt = 0; attempt < 5000; attempt++) {
    const s = items.slice();
    for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; }
    if (s.every((t, i) => i === 0 || t.pair !== s[i - 1].pair)) return s;
  }
  return items.slice();
}

if (typeof module !== "undefined") module.exports = {buildDesign, preds, orderTrials, EV, PAIRS, CYCLES, MAPS, TIM};
