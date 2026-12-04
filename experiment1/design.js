/* Experiment 1: trial lists.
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

  /* ---------- bare block: 46 trials ---------- */
  const expBare = [];
  pairs.forEach(([P, Q]) => ["HOLD", "LIN"].forEach(form => ["pos", "neg"].forEach(pol => ["DUR", "SEQ"].forEach(tm =>
    expBare.push(exp(P, Q, form, pol, tm, "bare"))))));
  const two = (pr, form, pol, anim, label, cls, correct, kind, extra) => other(Object.assign({block: "bare", kind, form, pol, frame: pol,
    clip: {type: form === "HOLD" ? "hold" : "lin", P: pr[0], Q: pr[1]}, anim, anim_label: label, anim_class: cls,
    pair: pairKey(pr), P: pr[0], Q: pr[1], correct}, extra || {}));
  const single = (X, pol, anim, label, cls, correct, kind, block) => other({block: block || "bare", kind, form: "single", pol, frame: pol,
    clip: {type: "single", X}, X, anim, anim_label: label, anim_class: cls, correct});
  const pp = shuffle(pairs);   /* pairs for the missing-event items */
  const missing = [
    two(pp[0], "LIN", "neg", aLong(pp[0][0]), "only P", "other", D, "missing"),
    two(pp[1], "LIN", "neg", aShort(pp[1][1], pick(["DUR", "SEQ"])), "only Q", "other", D, "missing")];
  const rep = (pr, form) => { const [P, Q] = pr, R = pick(others(P, Q)), which = pick(["P", "Q"]);
    const tm = form === "HOLD" ? "DUR" : "SEQ";
    const anim = which === "P" ? a2(R, Q, tm) : a2(P, R, tm);
    return two(pr, form, "pos", anim, `replaced ${which} (${R}), ${tm}`, tm, Y, "control", {replaced: true}); };
  const qq = shuffle(pairs);
  const warm1 = two(qq[0], "LIN", "neg", a2(...others(...qq[0]), "SEQ"), "two other events", "other", D, "control", {warmup: 1});
  const warm2 = two(qq[1], pick(["HOLD", "LIN"]), "pos", [], "no change", "none", Y, "control", {warmup: 2});
  const ctrlBare = [
    two(qq[2], warm2.form === "HOLD" ? "LIN" : "HOLD", "pos", [], "no change", "none", Y, "control"),
    rep(qq[3], "HOLD"), rep(qq[0], "LIN"),
    two(qq[1], "LIN", "neg", [], "no change", "none", D, "control")];
  { const xs = shuffle(EV);
    const o1 = pick(others(xs[0])), o2 = pick(others(xs[1])), o3 = pick(others(xs[2]));
    ctrlBare.push(single(xs[0], "pos", a2(xs[0], o1, "SEQ"), "X + other, SEQ", "SEQ", D, "control"));
    ctrlBare.push(single(xs[1], "pos", a2(o2, xs[1], "DUR"), "other + X, DUR", "DUR", D, "control"));
    ctrlBare.push(single(xs[2], "neg", a2(o3, xs[2], "DUR"), "other + X, DUR", "DUR", Y, "control"));
    ctrlBare.push(single(xs[3], "neg", a2(...others(xs[3]).slice(0, 2), "SEQ"), "two other events", "SEQ", D, "control")); }
  const whole = shuffle(EV).slice(0, 2).map(X => single(X, "neg", aLong(X), "long version of X", "other", Y, "wholeclip"));

  /* halves: each experimental cell twice per half */
  const cells = {};
  expBare.forEach(t => { const k = t.form + t.pol + t.anim_label; (cells[k] = cells[k] || []).push(t); });
  const h1 = [], h2 = [];
  Object.values(cells).forEach(c => { const s = shuffle(c); h1.push(...s.slice(0, 2)); h2.push(...s.slice(2)); });
  const rest = shuffle(missing.concat(ctrlBare, whole));
  /* replaced-event controls go to the second half, which is always after the first HOLD trials */
  const repl = rest.filter(t => t.replaced), nonrep = rest.filter(t => !t.replaced);
  const r1 = nonrep.slice(0, 5), r2 = nonrep.slice(5).concat(repl);
  const seq1 = orderTrials(h1.concat(r1), [warm1, warm2], rand);
  const seq2 = orderTrials(h2.concat(r2), seq1, rand);
  const bare = seq1.concat(seq2.slice(seq1.length));

  /* ---------- forced choice: 8 HOLD + 4 LIN, positive frame (v1.2) ----------
   * Two passes. Pass 1 = the v1.1 set (each pair once as HOLD, two pairs as LIN).
   * Pass 2 = each pair again as HOLD with the DUR side swapped, and the other two pairs as LIN. */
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

  /* ---------- overt-adverb block: 10 trials (v1.7; was 18) ---------- */
  const adv = [];
  /* v1.7: the aynı anda + LIN baseline items were removed (most participants found them contradictory) */
  pairs.forEach(([P, Q]) => ["DUR", "SEQ"].forEach(tm => { adv.push(exp(P, Q, "HOLD", "neg", tm, "adverb")); }));
  { const [x1, x2] = shuffle(EV); const o1 = pick(others(x1)), o2 = pick(others(x2));
    adv.push(single(x1, "pos", a2(o1, x1, "DUR"), "other + X, DUR", "DUR", D, "control", "adverb"));
    adv.push(single(x2, "neg", a2(x2, o2, "SEQ"), "X + other, SEQ", "SEQ", Y, "control", "adverb")); }
  /* almost every trial here is negative, so polarity is not balanced in this block */
  const adverb = orderTrials(adv, [], rand, ["form", "anim_class", "h1"]);

  /* ---------- inference task: 4 message types x 2 inferences x 3 pairs (v1.7; v1.2-v1.6: 3 types) ---------- */
  const infPairs = shuffle(pairs).slice(0, 3);
  const infRaw = [];
  /* v1.7: baseline is the bare negated LIN form (was aynı anda + LIN); new: yes/no question with HOLD ("q_hold") */
  infPairs.forEach(pr => [["neg", "HOLD", "neg_hold"], ["pos", "HOLD", "pos_hold"], ["neg", "LIN", "baseline"], ["q", "HOLD", "q_hold"]].forEach(([frame, form, type]) =>
    ["target", "control"].forEach(inference => infRaw.push(item({block: "inference", kind: "inference", type, inference, form, frame,
      pol: frame === "pos" ? "pos" : frame === "q" ? "q" : "neg", clip: {type: form === "HOLD" ? "hold" : "lin", P: pr[0], Q: pr[1]},
      P: pr[0], Q: pr[1], pair: pairKey(pr)})))));
  const inference = orderSimple(infRaw, rand);

  /* ---------- three-answer block (v1.7): Doğru / Yanlış / Uymuyor, 8 trials ----------
     4 critical HOLD items after SEQ (2 pos, 2 neg), 2 Turkish presupposition benchmarks
     ("Tobi X-mayı bırakmadı" after an animation without X; swell is excluded because the instructions use it),
     2 single-sign controls (one true, one false) */
  const tp = shuffle(pairs);
  const triRaw = [
    exp(tp[0][0], tp[0][1], "HOLD", "pos", "SEQ", "tri"), exp(tp[1][0], tp[1][1], "HOLD", "pos", "SEQ", "tri"),
    exp(tp[2][0], tp[2][1], "HOLD", "neg", "SEQ", "tri"), exp(tp[3][0], tp[3][1], "HOLD", "neg", "SEQ", "tri")];
  /* v1.8: one negated ("bırakmadı") and one positive ("bıraktı") benchmark */
  shuffle(["rise", "turn", "pulse"]).slice(0, 2).forEach((X, bi) => { const R = pick(others(X, "swell"));
    triRaw.push(other({block: "tri", kind: "benchmark", form: "text", pol: bi === 0 ? "neg" : "pos", frame: "text", text: X, X,
      anim: aLong(R), anim_label: `only ${R} (no ${X})`, anim_class: "other", correct: "U"})); });
  { const [x1, x2] = shuffle(EV); const r2 = pick(others(x2));
    triRaw.push(single(x1, "pos", aLong(x1), "X alone", "other", D, "control3", "tri"));
    triRaw.push(single(x2, "pos", aLong(r2), "other alone", "other", Y, "control3", "tri")); }
  triRaw.forEach(t => { if (t.block === "tri" && t.kind === "experimental") { t.kind = "tri_critical"; t.critical = false; t.invariant = false; } });
  triRaw.forEach(t => { if (!t.pair) { t.pair = "tmp_" + t.id; t._tmpPair = true; } });   /* only the HOLD items may not repeat a pair */
  const tri = orderSimple(triRaw, rand);
  tri.forEach(t => { if (t._tmpPair) { t.pair = ""; delete t._tmpPair; } });

  /* ---------- post-tests: 4 + 4 items, each pair once in each ---------- */
  const wp = shuffle(pairs);
  const which = orderSimple(wp.map((pr, i) => ({pr, tm: i < 3 ? "DUR" : "SEQ"}))
    .map(o => item({block: "which", kind: "which_changes", P: o.pr[0], Q: o.pr[1], pair: pairKey(o.pr), anim: a2(o.pr[0], o.pr[1], o.tm), anim_label: o.tm})), rand);
  const rp = shuffle(pairs);
  const recovery = orderSimple(rp.map((pr, i) => item({block: "recovery", kind: "recovery", form: i < 2 ? "HOLD" : "LIN",
    clip: {type: i < 2 ? "hold" : "lin", P: pr[0], Q: pr[1]}, P: pr[0], Q: pr[1], pair: pairKey(pr)})), rand);

  /* ---------- v1.8: two-sign practice: 2 negated LIN sentences with feedback ----------
     only the first action (Doğru), both in sequence (Yanlış). Generated last so earlier random draws are unchanged. */
  const p2p = shuffle(pairs);
  const practice2 = shuffle([
    Object.assign(exp(p2p[0][0], p2p[0][1], "LIN", "neg", "SEQ", "practice"), {anim: aLong(p2p[0][0]), anim_label: "only first", anim_class: "other", correct: D}),
    Object.assign(exp(p2p[1][0], p2p[1][1], "LIN", "neg", "SEQ", "practice"), {correct: Y})]);
  practice2.forEach(t => { t.kind = "practice2"; t.critical = false; t.invariant = false; t.h1 = t.h2 = t.h3 = t.correct; });

  /* ---------- v1.10: slider block after Tieu et al. (2018): the same HOLD message with and without "aynı anda" ----------
     3 pairs x 4 messages (pos, aynı anda pos, neg, aynı anda neg), target statement only (12 trials).
     Projection under negation = neg_hold − aneg_hold (at-issue control); ignore estimate = apos_hold − pos_hold. */
  const i2p = shuffle(pairs).slice(0, 3), inf2Raw = [];
  i2p.forEach(pr => [["pos", "pos_hold"], ["apos", "apos_hold"], ["neg", "neg_hold"], ["aneg", "aneg_hold"]].forEach(([frame, type]) =>
    inf2Raw.push(item({block: "inference2", kind: "inference", type, inference: "target", form: "HOLD", frame,
      pol: frame === "pos" || frame === "apos" ? "pos" : "neg", clip: {type: "hold", P: pr[0], Q: pr[1]},
      P: pr[0], Q: pr[1], pair: pairKey(pr)}))));
  const inference2 = orderSimple(inf2Raw, rand);

  return {cond, list, reversed, mapName, map: MAPS[mapName], dogruLeft, pairs, pairSet, learn: learn1.concat(learn2),
    practice, practice2, inference2, bare, fc, adverb, inference, tri, which, recovery};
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
