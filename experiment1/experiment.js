/* Experiment 1 (online): learning simultaneity, iconicity and negation in an artificial sign language.
 * Session: computer check, consent, sign learning to criterion, practice, bare block (46),
 * forced choice (12), break, overt-adverb block (18), inference task (18), post-test (4), debriefing.
 * v1.2: the sign-recovery post-test (4) and a sign review sit at the mid-block break of the bare block.
 * Trial lists are built in design.js. Data go to a private Google Drive folder through DataPipe (pipe.jspsych.org).
 *
 * URL options: ?test=1 runs a short version (a few trials per part, no upload, data downloaded at the end).
 *              ?test=1&fail=1 also fails the learning criterion, to check the early end.
 *              ?test=1&upload=1 sends the test data to DataPipe (files start with TEST_).
 *              ?test=1&from=<phase> starts at a phase: learn, id, practice, bare, fc, adverb, inference, post, debrief.
 *              ?cond=0..7 forces a condition (for checking lists). */
"use strict";

/* ---------------- settings ---------------- */
const DATAPIPE_ID = "dgiQ7IilCRxD";
const DATAPIPE_ID_KIMLIK = "jaF6qB0pCy7V";   /* separate DataPipe experiment for name, student number and course */          /* DataPipe experiment ID (12 characters). Empty: no upload, data are downloaded at the end. */
const N_CONDITIONS = 8;          /* must match the number of conditions set in DataPipe */
const CONTACT_EMAIL = "onur.keles1@bogazici.edu.tr";
const MIN_W = 900, MIN_H = 550;   /* minimum browser window size in pixels */

const params = new URLSearchParams(location.search);
const TEST = params.get("test") === "1";
/* test sessions upload only with ?upload=1; their files start with TEST_ */
const UPLOAD = !!DATAPIPE_ID && (!TEST || params.get("upload") === "1");

/* ---------------- state ---------------- */
let DESIGN = null, MAP = null, SUBJ = null, SEED = 0;
let ID_INFO = null;
let COURSE = "";                       /* course chosen in the consent form */
const OUTSIDER = "Boğaziçi Üniversitesi’nde herhangi bir ders almıyorum";
const LING203 = "LING 203";
const LING313 = "LING 313 (Arslan-Kechriotis)";
const COURSES = ["LING 101.02 (Gökgöz)", "LING 101.03 (Fiddler)", LING203, LING313, "TİD 101.01", "TİD 101.02", "Diğer", OUTSIDER];
/* compensation sentence in the consent form: standard text, or the LING 203 text (v1.5) */
const COMP_STD = `Bu çalışmaya katılacak Boğaziçi Üniversitesi öğrencileri almakta oldukları LING (Linguistics) veya TİD (Türk İşaret Dili) kodlu ders için deneyi tamamlamaları durumunda toplam ders puanına eklenecek artı “iki” puan kazanacaktır (örneğin toplam notunuz 59 ise 59+2=61, 72 ise 72+2=74, 88 ise 88+2=90 şeklinde). `;
const COMP_OUT = `Boğaziçi Üniversitesi’nde ders almayan katılımcılara ders puanı verilmeyecektir. `;
const COMP_203 = `LING 203 dersini alan öğrenciler, deneyi tamamlamaları durumunda toplam ders puanlarına eklenecek artı “bir” puan ve final sınavı puanlarına eklenecek artı “bir” puan kazanacaktır. `;
const COMP_313 = `LING 313 dersini alan öğrenciler, deneyi tamamlamaları durumunda toplam ders puanlarına eklenecek artı “bir” puan kazanacaktır. `;                    /* name, student number, course: saved in a separate file */
let ID_PASSED = false, ID_BLOCKS = [];
const CRIT_ANSWERS = [];               /* the participant's critical trials, for the debriefing */
let SAVE_OK = true;

const jsPsych = initJsPsych({display_element: "jspsych-target"});
const BTN = jsPsychHtmlButtonResponse, KB = jsPsychHtmlKeyboardResponse, FORM = jsPsychSurveyHtmlForm;
const $ = id => document.getElementById(id);
const rnd = a => a[Math.floor(Math.random() * a.length)];
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const plainBtn = c => `<button class="jspsych-btn">${c}</button>`;
const gloss = c => !c ? "" : c.type === "single" ? c.X.toUpperCase() : `${c.type.toUpperCase()}(${c.P.toUpperCase()},${c.Q.toUpperCase()})`;

/* ---------------- drawing ---------------- */
const SIGN_DUR = 4.0, ANIM_DUR = 4.8;
const SLOT_CV = id => `<canvas class="sg" id="${id}" data-w="200" data-h="200"></canvas>`;
const ANIM_CV = id => `<canvas class="an" id="${id}" data-w="320" data-h="246"></canvas>`;
const EMPTY_SLOT = '<div class="empty"></div>';
const EMPTY_STAGE = '<div class="stage"></div>';
function playSign(cv, clip, opt) { const tr = makeTracks(clip, MAP); play(cv, (c, w, h, t) => drawSigner(c, w, h, tr, t), clip.dur || SIGN_DUR, opt); }
function playAnim(cv, evs, opt) { play(cv, (c, w, h, t) => drawEvents(c, w, h, evs, t), ANIM_DUR, opt); }
const LOOP = {loop: true, pause: 0.8};

/* the written sentence; the sign clip fills the object position */
const VERB = {pos: "yaptı.", neg: "yapmadı.", aneg: "yapmadı.", apos: "yaptı.", q: "yaptı mı?"};
function frameHTML(frame, slot) {
  return `<div class="msg"><span>Tobi</span>${frame === "aneg" || frame === "apos" ? "<span>aynı anda</span>" : ""}<span class="slot">${slot || EMPTY_SLOT}</span><span>${VERB[frame]}</span></div>`;
}

/* ---------------- data helpers ---------------- */
function itemData(t) {
  if (!t) return {};
  return {item_id: t.id, block: t.block, kind: t.kind, form: t.form || "", polarity: t.pol || "", frame: t.frame || "",
    message: t.clip ? gloss(t.clip) : "", pair: t.pair || "", P: t.P || "", Q: t.Q || "", X: t.X || "",
    animation: t.anim_label || "", h1: t.h1 || "", h2: t.h2 || "", h3: t.h3 || "", correct_answer: t.correct || "",
    invariant: t.invariant ? 1 : 0, critical: t.critical ? 1 : 0, replaced: t.replaced ? 1 : 0, warmup: t.warmup || 0,
    inference: t.inference || "", inf_type: t.type || "", fc_pass: t.fc_pass || 0};
}
const ANS = {D: "Doğru", Y: "Yanlış"};

/* ---------------- generic screens ---------------- */
function instr(html, btn, extra) {
  return Object.assign({type: BTN, stimulus: `<div class="instr">${html}</div>`, choices: [btn || "İleri"], button_html: plainBtn,
    data: {task: "instructions"}, on_load: stopAll}, extra || {});
}
function readyKey() {
  return {type: KB, stimulus: '<p class="wait">Hazır olduğunuzda <b>boşluk tuşuna</b> basın.</p>', choices: [" "], data: {task: "ready"}, on_load: stopAll};
}
function timed(html, ms, onload, data) {
  return {type: KB, stimulus: html, choices: "NO_KEYS", trial_duration: ms, data: Object.assign({task: "display"}, data || {}),
    on_load: () => { stopAll(); onload && onload(); }};
}

/* ---------------- one true/false trial ----------------
 * Ready screen (space bar), fixation (0.5 s), sentence with an empty slot (1.0 s), sentence with the clip (4.0 s),
 * blank (0.3 s), sentence with the animation (4.8 s), then Doğru / Yanlış. Message and animation can be replayed
 * as often as the participant wants; every replay is logged. */
/* practice feedback: why the single-sign sentence is true or false (practice uses single signs only) */
function practiceWhy(t) {
  if (t.kind === "practice2") return t.correct === "D"
    ? "<p>Tobi hareketlerden yalnızca birini yaptı. Bu yüzden cümle doğru.</p>"
    : "<p>Tobi iki hareketi de yaptı. Bu yüzden cümle yanlış.</p>";
  const done = /^X/.test(t.anim_label || "");
  return `<p>Animasyonda Tobi, işaretin anlattığı eylemi <b>${done ? "yaptı" : "yapmadı"}</b>. ` +
    `Cümle “Tobi … <b>${t.frame === "pos" ? "yaptı" : "yapmadı"}</b>” diyor. Bu yüzden cümle <b>${t.correct === "D" ? "doğru" : "yanlış"}</b>.</p>`;
}
function tvjTrial(t, feedback) {
  let replays = 0, answer = null;
  const order = DESIGN.dogruLeft ? ["D", "Y"] : ["Y", "D"];
  const show = [
    timed('<div class="fix">+</div>', 500),
    timed(frameHTML(t.frame) + EMPTY_STAGE, 1000),
    timed(frameHTML(t.frame, SLOT_CV("cvS")) + EMPTY_STAGE, SIGN_DUR * 1000, () => playSign($("cvS"), t.clip)),
    timed('<div class="msg"></div>' + EMPTY_STAGE, 300),
    timed(frameHTML(t.frame) + `<div class="stage">${ANIM_CV("cvA")}</div>`, ANIM_DUR * 1000, () => playAnim($("cvA"), t.anim))
  ];
  const resp = {type: BTN,
    stimulus: frameHTML(t.frame) + EMPTY_STAGE + '<p class="q">Bu cümle, animasyona göre doğru mu?</p>',
    choices: () => order.concat(["replay"]), button_layout: "flex",
    button_html: c => c === "replay"
      ? '<div class="replay-row"><button class="jspsych-btn">Tekrar izle</button></div>'
      : `<button class="jspsych-btn resp-btn">${c === "D" ? "✓ Doğru" : "✗ Yanlış"}</button>`,
    data: Object.assign({task: feedback ? "practice" : "tvj"}, itemData(t)),
    on_load: stopAll,
    on_finish: d => {
      const c = order.concat(["replay"])[d.response];
      if (c === "replay") { replays++; d.replay = true; d.task = "replay_request"; return; }
      d.replay = false; answer = c;
      d.answer = c; d.accept = c === "D" ? 1 : 0; d.replays = replays;
      d.is_correct = t.correct ? (c === t.correct ? 1 : 0) : "";
      d.dogru_left = DESIGN.dogruLeft ? 1 : 0;
      if (t.critical && t.block === "bare") CRIT_ANSWERS.push({t, answer: c});
    }};
  const loop = {timeline: show.concat([resp]), loop_function: data => { const last = data.values().slice(-1)[0]; return !!(last && last.replay); }};
  const tl = [readyKey(), loop];
  if (feedback) tl.push({type: BTN, choices: ["Devam"], button_html: plainBtn,
    data: {task: "feedback"},
    stimulus: () => frameHTML(t.frame) + '<div class="stage"><div>' + (answer === t.correct ? '<p class="fbk ok">Doğru cevap!</p>'
      : '<p class="fbk bad">Yanlış cevap.</p>') + practiceWhy(t) + '</div></div>',
    on_load: stopAll});
  return {timeline: tl};
}

/* ---------------- three-answer trial (v1.7): Doğru / Yanlış / Uymuyor ----------------
 * Same timing as tvjTrial. Benchmark items are Turkish-only sentences ("Tobi parlamayı bırakmadı."), shown as text. */
const VERB_INF = {rise: "yükselmeyi", turn: "dönmeyi", swell: "büyümeyi", pulse: "parlamayı"};
function triSentence(t, slot) {
  if (t.frame === "text") return `<div class="msg"><span>Tobi</span><span>${VERB_INF[t.text]}</span><span>${t.pol === "pos" ? "bıraktı." : "bırakmadı."}</span></div>`;
  return frameHTML(t.frame, slot);
}
function triTrial(t) {
  let replays = 0;
  const order = (DESIGN.dogruLeft ? ["D", "Y"] : ["Y", "D"]).concat(["U"]);
  const LAB = {D: "✓ Doğru", Y: "✗ Yanlış", U: "? Uymuyor"};
  const show = t.frame === "text" ? [
    timed('<div class="fix">+</div>', 500),
    timed(triSentence(t) + EMPTY_STAGE, 2500),
    timed('<div class="msg"></div>' + EMPTY_STAGE, 300),
    timed(triSentence(t) + `<div class="stage">${ANIM_CV("cvA")}</div>`, ANIM_DUR * 1000, () => playAnim($("cvA"), t.anim))
  ] : [
    timed('<div class="fix">+</div>', 500),
    timed(frameHTML(t.frame) + EMPTY_STAGE, 1000),
    timed(frameHTML(t.frame, SLOT_CV("cvS")) + EMPTY_STAGE, SIGN_DUR * 1000, () => playSign($("cvS"), t.clip)),
    timed('<div class="msg"></div>' + EMPTY_STAGE, 300),
    timed(frameHTML(t.frame) + `<div class="stage">${ANIM_CV("cvA")}</div>`, ANIM_DUR * 1000, () => playAnim($("cvA"), t.anim))
  ];
  const resp = {type: BTN,
    stimulus: triSentence(t) + EMPTY_STAGE + '<p class="q">Bu cümle, animasyona göre doğru mu?</p>',
    choices: () => order.concat(["replay"]), button_layout: "flex",
    button_html: c => c === "replay"
      ? '<div class="replay-row"><button class="jspsych-btn">Tekrar izle</button></div>'
      : `<button class="jspsych-btn resp-btn">${LAB[c]}</button>`,
    data: Object.assign({task: "tri"}, itemData(t), t.frame === "text" ? {message: (t.pol === "pos" ? "bıraktı(" : "bırakmadı(") + t.text + ")"} : {}),
    on_load: stopAll,
    on_finish: d => {
      const c = order.concat(["replay"])[d.response];
      if (c === "replay") { replays++; d.replay = true; d.task = "replay_request"; return; }
      d.replay = false; d.answer = c; d.accept = c === "D" ? 1 : 0; d.replays = replays;
      d.is_correct = t.correct ? (c === t.correct ? 1 : 0) : "";
      d.dogru_left = DESIGN.dogruLeft ? 1 : 0;
    }};
  const loop = {timeline: show.concat([resp]), loop_function: data => { const last = data.values().slice(-1)[0]; return !!(last && last.replay); }};
  return {timeline: [readyKey(), loop]};
}

/* attention check, with the same buttons as the main task */
function attentionTrial(target) {
  const order = DESIGN.dogruLeft ? ["D", "Y"] : ["Y", "D"];
  return {timeline: [readyKey(), {type: BTN,
    stimulus: `<div class="attn">Dikkat kontrolü: Bu denemede mesaj ve animasyon yok. Lütfen “${ANS[target]}” düğmesine tıklayın.</div>` + EMPTY_STAGE,
    choices: order, button_layout: "flex",
    button_html: c => `<button class="jspsych-btn resp-btn">${c === "D" ? "✓ Doğru" : "✗ Yanlış"}</button>`,
    data: {task: "attention", correct_answer: target},
    on_finish: d => { d.answer = order[d.response]; d.is_correct = d.answer === target ? 1 : 0; }}]};
}

/* ---------------- sign learning ---------------- */
function learnScreen(e, i) {
  return {type: BTN,
    stimulus: `<div class="pair"><figure>${SLOT_CV("cvS").replace('class="sg"', 'class="sg" style="width:300px;height:300px"').replace('data-w="200" data-h="200"', 'data-w="300" data-h="300"')}</figure><figure>${ANIM_CV("cvA")}</figure></div>`,
    choices: ["İleri"], button_html: plainBtn, enable_button_after: TEST ? 300 : 4500,
    data: {task: "learning", event: e, handshape: MAP[e], pass: i < 4 ? 1 : 2},
    on_load: () => {
      stopAll();
      const tr = {dom: trSingle(MAP[e], 0.5).concat(trSingle(MAP[e], 2.4).slice(1)), non: []};
      play($("cvS"), (c, w, h, t) => drawSigner(c, w, h, tr, t), 3.9, {loop: true, pause: 0.6});
      play($("cvA"), (c, w, h, t) => drawEvents(c, w, h, [{ev: e, t0: 0.3, dur: 2}, {ev: e, t0: 2.9, dur: 1}], t), 4.1, {loop: true, pause: 0.6});
    }};
}

/* identification: a sign, then four animations; feedback after each trial */
function idTrial(getEv, block, k) {
  let opts = null, ev = null, chosen = null;
  const btnCv = (e, i) => `<canvas data-w="150" data-h="115" data-ev="${e}"></canvas>`;
  return [readyKey(),
    {type: KB, choices: "NO_KEYS", trial_duration: 2400, stimulus: '<div class="stage" style="height:320px">' + SLOT_CV("cvS") + '</div>',
      data: {task: "display"},
      on_start: () => { ev = getEv(k); opts = shuffle(EV); },
      on_load: () => { stopAll(); playSign($("cvS"), {type: "single", X: ev, dur: 2.4}); }},
    {type: BTN, stimulus: '<p class="q">Bu işaret hangi eylemi anlatıyor?</p>',
      choices: () => opts, button_layout: "flex", button_html: (c, i) => `<button class="jspsych-btn anim-btn">${btnCv(c, i)}</button>`,
      data: {task: "identification"},
      on_load: () => { stopAll(); document.querySelectorAll(".anim-btn canvas").forEach(cv => play(cv, (c, w, h, t) => drawEvents(c, w, h, [{ev: cv.dataset.ev, t0: 0.3, dur: 2}], t), 2.4, {loop: true, pause: 0.5})); },
      on_finish: d => { chosen = opts[d.response]; d.target = ev; d.chosen = chosen; d.is_correct = chosen === ev ? 1 : 0; d.id_block = block(); }},
    {type: KB, choices: "NO_KEYS", trial_duration: () => chosen === ev ? 1600 : 2800, data: {task: "feedback"},
      stimulus: () => `<p class="q">Bu işaret hangi eylemi anlatıyor?</p><div class="jspsych-btn-group-flex">` +
        opts.map(o => `<button disabled class="jspsych-btn anim-btn fbbtn" style="border-color:${o === ev ? "forestgreen" : o === chosen ? "#c00000" : "#cccccc"};opacity:${o === ev || o === chosen ? 1 : 0.4}">${btnCv(o)}</button>`).join("") +
        `</div><p class="fbk ${chosen === ev ? "ok" : "bad"}">${chosen === ev ? "Doğru cevap!" : "Yanlış cevap."}</p>`,
      on_load: () => { stopAll(); document.querySelectorAll(".fbbtn canvas").forEach(cv => {
        if (cv.dataset.ev === ev) play(cv, (c, w, h, t) => drawEvents(c, w, h, [{ev, t0: 0.2, dur: 1.2}], t), 1.6);
        else still(cv, (c, w, h) => drawEvents(c, w, h, [], 0)); }); }}];
}

/* ---------------- understanding checks ---------------- */
function quiz(title, intro, qs, again) {
  const instrHtml = again.stimulus.replace(/<\/?div[^>]*>/g, "");
  let tries = 0, allOk = false;
  const form = {type: FORM, button_label: "Cevapları gönder",
    html: () => `<div class="instr form"><h3>${title}</h3>${tries > 0 ? '<p class="err">Bazı cevaplar yanlıştı. Lütfen açıklamayı tekrar okuyun ve yeniden cevaplayın.</p>' : ""}<p>${intro}</p>` +
      `<details class="again"><summary>Açıklamayı tekrar göster</summary><div class="againbox">${instrHtml}</div></details>` +
      qs.map((q, i) => `<p><b>${i + 1}. ${q.q}</b> <span class="req">*</span></p><div class="radios col">${shuffle(q.opts.map((o, j) => [o, j])).map(([o, j]) =>
        `<label><input type="radio" name="q${i}" value="${j}" required> ${o}</label>`).join("")}</div>`).join("") + "</div>",
    data: {task: "quiz", quiz: title},
    on_finish: d => { tries++; allOk = qs.every((q, i) => +d.response["q" + i] === q.ok); d.quiz_ok = allOk ? 1 : 0; d.quiz_try = tries; }};
  return {timeline: [{timeline: [Object.assign({}, again, {data: {task: "instructions_again"}})], conditional_function: () => tries > 0}, form], loop_function: () => !allOk};
}

/* ---------------- forced choice ---------------- */
/* The two animations play one after the other (A, then B), each framed while it plays.
 * Then the participant can replay either one with its own button, or replay the sentence.
 * A and B can be chosen only after both have played once. */
function fcTrial(t) {
  const L = a2(t.P, t.Q, t.dur_left ? "DUR" : "SEQ"), R = a2(t.P, t.Q, t.dur_left ? "SEQ" : "DUR");
  let replays = 0, plays = {A: 0, B: 0};
  const fig = k => `<figure id="fig${k}">${ANIM_CV("fc" + k)}<figcaption>${k}</figcaption>` +
    `<button type="button" class="jspsych-btn playbtn" id="play${k}" disabled>▶ ${k} animasyonunu oynat</button></figure>`;
  const choose = {type: BTN, stimulus: frameHTML("pos") + '<p class="q">Bu cümle hangi animasyonu daha iyi anlatıyor?</p>' +
      `<div class="pair">${fig("A")}${fig("B")}</div>`,
    choices: ["A", "B", "replay"], button_layout: "flex",
    button_html: c => c === "replay" ? '<div class="replay-row"><button class="jspsych-btn">Cümleyi tekrar izle</button></div>' : `<button class="jspsych-btn resp-btn" disabled>${c}</button>`,
    data: Object.assign({task: "forced_choice", dur_left: t.dur_left ? 1 : 0}, itemData(t)),
    on_load: () => {
      stopAll();
      const ev = {A: L, B: R}, cv = {A: $("fcA"), B: $("fcB")};
      const blank = k => still(cv[k], (c, w, h) => drawEvents(c, w, h, [], 0));
      const show = (k, on) => $("fig" + k).classList.toggle("on", on);
      const once = k => { show(k, true); playAnim(cv[k], ev[k]); jsPsych.pluginAPI.setTimeout(() => show(k, false), ANIM_DUR * 1000); };
      blank("A"); blank("B");
      once("A");
      jsPsych.pluginAPI.setTimeout(() => { blank("A"); once("B"); }, ANIM_DUR * 1000 + 400);
      jsPsych.pluginAPI.setTimeout(() => {
        blank("B");
        document.querySelectorAll(".resp-btn, .playbtn").forEach(b => { b.disabled = false; });
        ["A", "B"].forEach(k => $("play" + k).addEventListener("click", () => { plays[k]++; once(k); }));
      }, TEST ? 400 : 2 * ANIM_DUR * 1000 + 600);
    },
    on_finish: d => {
      d.plays_A = plays.A; d.plays_B = plays.B;
      if (d.response === 2) { replays++; d.replay = true; d.task = "replay_request"; return; }
      d.replay = false; d.replays = replays; d.chose_dur = ((d.response === 0) === t.dur_left) ? 1 : 0; }};
  return {timeline: [readyKey(), {timeline: [timed(frameHTML("pos", SLOT_CV("cvS")), SIGN_DUR * 1000, () => playSign($("cvS"), t.clip)), choose],
    loop_function: data => { const last = data.values().slice(-1)[0]; return !!(last && last.replay); }}]};
}

/* ---------------- inference task ---------------- */
const STATEMENT = {
  neg: {target: "Tobi iki eylemi de yapmış olsaydı, ikinci eylem birincisi devam ederken olurdu.",
        control: "Tobi iki eylemi de yapmış olsaydı, ikinci eylem birincisi bittikten sonra olurdu."},
  pos: {target: "İkinci eylem birincisi devam ederken oldu.",
        control: "İkinci eylem birincisi bittikten sonra oldu."}
};
function infTrial(t) {
  const st = STATEMENT[t.frame === "pos" || t.frame === "apos" ? "pos" : "neg"][t.inference];
  return {timeline: [readyKey(),
    timed(frameHTML(t.frame, SLOT_CV("cvS")), SIGN_DUR * 1000, () => playSign($("cvS"), t.clip)),
    {type: jsPsychHtmlSliderResponse,
      stimulus: frameHTML(t.frame, SLOT_CV("cvS")) + `<p class="q">Bu ${t.frame === "q" ? "soru" : "cümle"} aşağıdaki ifadeyi ne kadar düşündürüyor?</p>` + `<p class="statement">“${st}”</p>`,
      labels: ["0<br>hiç", "100<br>çok güçlü"], min: 0, max: 100, slider_start: 50, require_movement: true, button_label: "İleri", slider_width: 560,
      data: Object.assign({task: "inference", statement: st}, itemData(t)),
      on_load: () => { stopAll(); playSign($("cvS"), t.clip, {loop: true, pause: 1.5}); },
      on_finish: d => { d.rating = d.response; }}]};
}

/* ---------------- post-tests ---------------- */
const evGrid = () => `<div class="evgrid">${shuffle(EV).map(e => `<label><canvas data-w="150" data-h="115" data-ev="${e}"></canvas><input type="checkbox" name="ev_${e}"></label>`).join("")}</div>`;
function gridOn(nExact) {
  stopAll();
  document.querySelectorAll(".evgrid canvas").forEach(cv => play(cv, (c, w, h, t) => drawEvents(c, w, h, [{ev: cv.dataset.ev, t0: 0.3, dur: 2}], t), 2.4, {loop: true, pause: 0.5}));
  const boxes = [...document.querySelectorAll(".evgrid input")], btn = document.querySelector("#jspsych-survey-html-form-next");
  const upd = () => { boxes.forEach(b => b.parentNode.classList.toggle("on", b.checked));
    const n = boxes.filter(b => b.checked).length; btn.disabled = nExact ? n !== nExact : n < 1; };
  boxes.forEach(b => b.addEventListener("change", upd)); upd();
}
/* the animation (or the two-sign clip) plays once at the top of the answer screen and can be replayed as often as wanted */
function replayRow(n) { return `<p><button type="button" class="jspsych-btn" id="replayT">▶ Tekrar oynat</button></p>`; }
function whichTrial(t) {
  let replays = 0;
  return {timeline: [readyKey(),
    {type: FORM, button_label: "İleri",
      html: `<div class="stage">${ANIM_CV("cvA")}</div>` + replayRow() +
        '<div class="instr form"><p><b>Animasyonda hangi eylemler oldu?</b> Olanların hepsini işaretleyin.</p>' + evGrid() +
        '<p><b>Bu eylemler nasıl oldu?</b> <span class="req">*</span></p><div class="radios col">' +
        '<label><input type="radio" name="when" value="overlap" required> Biri devam ederken öbürü de oldu.</label>' +
        '<label><input type="radio" name="when" value="after"> Biri bittikten sonra öbürü oldu.</label></div></div>',
      data: Object.assign({task: "which_changes"}, itemData(t)),
      on_load: () => { gridOn(0); playAnim($("cvA"), t.anim);
        $("replayT").addEventListener("click", () => { replays++; playAnim($("cvA"), t.anim); }); },
      on_finish: d => { const r = d.response; const ch = EV.filter(e => r["ev_" + e]);
        d.chosen = ch.join("+"); d.when = r.when; d.response = null; d.replays = replays;
        d.events_ok = ch.length === 2 && ch.includes(t.P) && ch.includes(t.Q) ? 1 : 0;
        d.timing_ok = (r.when === "overlap") === (t.anim_label === "DUR") ? 1 : 0; }}]};
}
function recoveryTrial(t) {
  let replays = 0;
  return {timeline: [readyKey(),
    {type: FORM, button_label: "İleri",
      html: `<div class="stage" style="height:210px">${SLOT_CV("cvS")}</div>` + replayRow() +
        '<div class="instr form"><p><b>Bu mesaj hangi iki eylemi anlatıyor?</b> İkisini işaretleyin.</p>' + evGrid() + "</div>",
      data: Object.assign({task: "recovery"}, itemData(t)),
      on_load: () => { gridOn(2); playSign($("cvS"), t.clip);
        $("replayT").addEventListener("click", () => { replays++; playSign($("cvS"), t.clip); }); },
      on_finish: d => { const ch = EV.filter(e => d.response["ev_" + e]); d.chosen = ch.join("+"); d.response = null; d.replays = replays;
        d.is_correct = ch.includes(t.P) && ch.includes(t.Q) ? 1 : 0; }}]};
}

/* ---------------- debriefing ---------------- */
function debriefTrial(k) {
  return {timeline: [{type: FORM, button_label: "İleri",
    html: () => { const c = CRIT_ANSWERS[k]; if (!c) return "";
      return `<div class="instr form"><h3>Son sorular (${k + 1}/2)</h3><p>Aşağıda daha önce gördüğünüz bir deneme yeniden oynatılıyor. Bu denemede <b>“${ANS[c.answer]}”</b> cevabını verdiniz.</p></div>` +
        frameHTML(c.t.frame, SLOT_CV("dbS")) + `<div class="stage">${ANIM_CV("dbA")}</div>` +
        '<div class="instr form"><p><b>Neden bu cevabı verdiniz?</b> <span class="req">*</span></p><textarea name="why" rows="3" required></textarea></div>'; },
    data: {task: "debrief_trial"},
    on_load: () => { stopAll(); const c = CRIT_ANSWERS[k]; if (!c) return;
      const tr = makeTracks(c.t.clip, MAP);
      play($("dbS"), (cx, w, h, t) => drawSigner(cx, w, h, tr, t), SIGN_DUR, {loop: true, pause: ANIM_DUR + 1.3});
      play($("dbA"), (cx, w, h, t) => { const tt = t - SIGN_DUR - 0.3; drawEvents(cx, w, h, c.t.anim, tt < 0 ? 0 : tt); }, SIGN_DUR + 0.3 + ANIM_DUR, {loop: true, pause: 1.0}); },
    on_finish: d => { const c = CRIT_ANSWERS[k]; Object.assign(d, itemData(c && c.t)); d.answer = c ? c.answer : ""; d.why = d.response.why; d.response = null; }}],
    conditional_function: () => !!CRIT_ANSWERS[k]};
}
const RECOVERY_INSTR = instr(`<h3>Kısa ara görev: iki işaretli mesajlar</h3>
    <p>Şimdi cümle ve animasyon olmadan, iki işaretten oluşan bir mesaj göreceksiniz. Mesajın hangi iki eylemi anlattığını seçeceksiniz. Mesajı istediğiniz kadar tekrar oynatabilirsiniz.</p>`);
const BACKGROUND = {type: FORM, button_label: "Gönder",
  html: `<div class="instr form"><h3>Son sorular</h3>
    <p><b>Bir işaret bir elde tutulurken diğer elin ikinci işareti yaptığı mesajlar sizce ne anlatıyordu?</b> <span class="req">*</span></p>
    <textarea name="held_meaning" rows="3" required></textarea>
    <p><b>Bazı cümlelerde geçen <i>aynı anda</i> ifadesi sizce ne anlama geliyordu?</b> <span class="req">*</span></p>
    <textarea name="aynianda_meaning" rows="2" required></textarea>
    <p><b>Deney sırasında işaretleri hatırlamak için aklınızdan bir isim verdiniz mi?</b> <span class="req">*</span></p>
    <div class="radios"><label><input type="radio" name="named" value="evet" required> Evet</label><label><input type="radio" name="named" value="hayir"> Hayır</label></div>
    <p>Evet ise, hangi kelimeleri kullandınız?</p><input type="text" name="named_words">
    <p><b>Deney sırasında not aldınız mı?</b> <span class="req">*</span></p>
    <div class="radios"><label><input type="radio" name="notes" value="evet" required> Evet</label><label><input type="radio" name="notes" value="hayir"> Hayır</label></div>
    <p><b>Deney sırasında dikkatiniz ne kadar dağıldı?</b> <span class="req">*</span></p><div class="radios"><label><input type="radio" name="distraction" value="hic" required> Hiç</label><label><input type="radio" name="distraction" value="biraz"> Biraz</label><label><input type="radio" name="distraction" value="cok"> Çok</label></div>
    <h3 style="margin-top:28px">Hakkınızda</h3>
    <p><b>Yaşınız</b> <span class="req">*</span></p><input type="number" name="age" min="18" max="99" required style="width:120px;font-size:16px;padding:6px">
    <p><b>Cinsiyetiniz</b> <span class="req">*</span></p><div class="radios"><label><input type="radio" name="gender" value="kadin" required> Kadın</label><label><input type="radio" name="gender" value="erkek"> Erkek</label><label><input type="radio" name="gender" value="diger"> Diğer</label><label><input type="radio" name="gender" value="belirtilmedi"> Belirtmek istemiyorum</label></div>
    <p><b>Yazı yazarken hangi elinizi kullanıyorsunuz?</b> <span class="req">*</span></p><div class="radios"><label><input type="radio" name="handedness" value="sag" required> Sağ</label><label><input type="radio" name="handedness" value="sol"> Sol</label><label><input type="radio" name="handedness" value="ikisi"> İkisini de</label></div>
    <p><b>Anadiliniz</b> (birden fazlaysa hepsini yazın) <span class="req">*</span></p><input type="text" name="native_languages" required>
    <p><b>Bildiğiniz diğer diller ve düzeyiniz</b> (örneğin: İngilizce ileri, Almanca başlangıç; yoksa boş bırakın)</p><input type="text" name="other_languages">
    <div id="student-q"><p><b>Bölümünüz</b> <span class="req">*</span></p><input type="text" name="department" required>
    <p><b>Sınıfınız</b> <span class="req">*</span></p><div class="radios"><label><input type="radio" name="year" value="hazirlik" required> Hazırlık</label><label><input type="radio" name="year" value="1"> 1</label><label><input type="radio" name="year" value="2"> 2</label><label><input type="radio" name="year" value="3"> 3</label><label><input type="radio" name="year" value="4"> 4</label><label><input type="radio" name="year" value="lisansustu"> Yüksek lisans / doktora</label><label><input type="radio" name="year" value="diger"> Diğer</label></div></div>
    <div id="outsider-q" style="display:none"><p><b>İşitme durumunuz nedir?</b> <span class="req">*</span></p><div class="radios"><label><input type="radio" name="hearing" value="isiten"> İşiten</label><label><input type="radio" name="hearing" value="sagir"> Sağır</label><label><input type="radio" name="hearing" value="agir_isiten"> Ağır işiten</label></div>
    <p><b>Anneniz veya babanız sağır mı?</b> <span class="req">*</span></p><div class="radios"><label><input type="radio" name="deaf_parents" value="ikisi"> Evet, ikisi de</label><label><input type="radio" name="deaf_parents" value="biri"> Evet, biri</label><label><input type="radio" name="deaf_parents" value="hayir"> Hayır</label></div>
    <p><b>Mesleğiniz nedir?</b> <span class="req">*</span></p><div class="radios"><label><input type="radio" name="occupation" value="tid_egitmeni"> TİD eğitmeni</label><label><input type="radio" name="occupation" value="tid_tercuman"> TİD tercümanı / çevirmeni</label><label><input type="radio" name="occupation" value="ogrenci"> Öğrenci</label><label><input type="radio" name="occupation" value="diger"> Diğer</label></div>
    <p>Diğer ise, mesleğiniz:</p><input type="text" name="occupation_other"></div>
    <p><b>LING 101 dışında bir dilbilim dersi aldınız mı?</b> <span class="req">*</span></p><div class="radios"><label><input type="radio" name="other_ling" value="evet" required> Evet</label><label><input type="radio" name="other_ling" value="hayir"> Hayır</label></div>
    <p><b>Ailenizde veya yakın çevrenizde işaret dili kullanan biri var mı?</b> <span class="req">*</span></p><div class="radios"><label><input type="radio" name="sign_contact" value="evet" required> Evet</label><label><input type="radio" name="sign_contact" value="hayir"> Hayır</label></div>
    <p><b>Türk İşaret Dili’ni (TİD) veya başka bir işaret dilini öğreniyor musunuz ya da biliyor musunuz?</b> <span class="req">*</span><br><small>TİD 101 veya başka bir işaret dili dersi alıyorsanız ya da aldıysanız “Evet” seçin.</small></p>
    <div class="radios"><label><input type="radio" name="signlang" value="evet" required> Evet</label><label><input type="radio" name="signlang" value="hayir"> Hayır</label></div>
    <p>Evet ise, hangi dili ve ne kadar süredir?</p><input type="text" name="signlang_which">
    <p>Evet ise, bu dildeki yeterliliğinizi 1 (çok düşük) ile 7 (çok yüksek) arasında değerlendirin.</p>
    <div class="radios">${[1, 2, 3, 4, 5, 6, 7].map(n => `<label><input type="radio" name="signlang_level" value="${n}"> ${n}</label>`).join("")}</div>
    <p>Evet ise: TİD derslerinde veya başka bir yerde, bir işaret bir elde tutulurken diğer elle başka bir işaret yapılan yapılar gördünüz mü? Gördüyseniz, ne anlama geliyordu?</p><textarea name="signlang_hold" rows="2"></textarea>
    <p><i>İsteğe bağlı:</i> Deneyle ilgili eklemek istediğiniz bir şey var mı?</p><textarea name="comments" rows="2"></textarea></div>`,
  data: {task: "background"},
  /* v1.4: people who take no course at Boğaziçi see hearing status, deaf parents and occupation instead of department and year */
  on_load: () => {
    if (COURSE !== OUTSIDER) return;
    document.getElementById("student-q").style.display = "none";
    document.querySelectorAll('#student-q input').forEach(x => { x.required = false; });
    document.getElementById("outsider-q").style.display = "";
    ["hearing", "deaf_parents", "occupation"].forEach(n => { document.querySelector(`#outsider-q input[name="${n}"]`).required = true; });
  },
  on_finish: d => { Object.assign(d, d.response); d.response = null; }};

/* ---------------- block list: students who signed up for the lab experiment (Exp 2) ----------------
 * Only PBKDF2-SHA256 hashes are stored here (salt "tobi-deney1-2026", 100000 iterations), never the numbers.
 * To update: python3 tools/hash_numbers.py numbers.txt and paste the output below. */
const BLOCK_SALT = "tobi-deney1-2026", BLOCK_ITER = 100000;
const BLOCKED = new Set([
  "035da4a44ba20a892e27875cf59ff84c9b4427bad8d661b33e81b17ed1c79aa5",
  "0413598c78cd8e2482cc6e27d455fb4dfe4292eff0859dd9f0a11571f1dc05ec",
  "04d8a63f6fd25ac068f09c6bc2ed9a1048855d7971e9685569d47f9a1449564e",
  "167fb79923f94ad966386e7825d7dc1932b77609c4b69031ae7832bc3d869d5a",
  "182661ab6f17c4157a28b5155f9ba189821dc80c7a1070811361a583dc5ef5bd",
  "1907f2562ffb8b2f435ea72172b0c4a13f84895b296f1dca2ced646547fcb676",
  "1f45e84ecbf314425ee3104e2ba8dc2ed948a6b0964b76f70d4c9e8e30e9a636",
  "2000b5e233c15c9c9c8ed4acf9fef321c5665a5ef9f321a407543b386c2ba7cf",
  "208e3e3d703f1fd6575515eeb4dc9b160145c7fdf26345c60eafa3600fe68f38",
  "215a7183937faf32349811d044c266bbb67c1a81f145fa4e11a4299c005973a7",
  "2acb0157360ea1b4a59509ae87a1e4c8ed86f7fc9f6c534859c1556fc590b12a",
  "2d4494d6a5e2d9e6787cb9f95812b05623087dc120d0aa24e5f783c3780a8bfb",
  "3d34bf406099221e134085d0a3a4be8bd08832976b607e5e3ea88dddb2da49bd",
  "3f22eaaae9c3160282e5e8d348388a739289b34c1f87dc1231cd4b61710ff1be",
  "44c44fd2905bca1a235a293078e0d1e252751a023a52c230f102a9df32de10c8",
  "470ddabbc026d5e942d341ad2759a85e92fb295abbe4fb7b5cd7717be0b290c5",
  "4c99e670a487466223d536207bc981f18a213cf25b7dba442e7461142b16b38a",
  "4d517f85363a3bd913bdb7e30f9fcd08d75333723212de9273ea6d861061aeb5",
  "4f0b7031d461a74b0cc580d224181a9c4beb0d3a1761eb208d78347c60b681e2",
  "5abce4fb5918b59e6bbcc01526231a99d61d100deb35d1109f91c0aa1c8bc62f",
  "60e79f95f157ba5a80249698fdca64fc51739d298c4ef18440ba67b6438eb7f4",
  "66915abcd7ddf8c9c0e790e8103abae317affb1d28d248b2d3397956c0c40ca5",
  "730d5383b48c883a832642d39dac3556744e693824dc1f48b8ab437c1b637448",
  "83947c5b0b53391b751d4d2f45cec922bf1b389225cf199dafeb29a7be08b68a",
  "8b469889deb4850b5f28d4ca98766e8f5b7e096c443200c0eb83329688c988bc",
  "90b400ef5706eec76b5244e06177c01aecd2d619b8734524abb73d5f4ca403ad",
  "91ea921f6dc51f3833eb6498ac0010f29e6d51e45ffd1b18ee1fb3f439485b71",
  "971c0ef6a782103627d9bf68261d7feb64f2f9c7912c0d83241f2784964ee787",
  "9c77a511a66e51fd5b45cefa1db79f4115f1acfd5c110ecc43b541c647355038",
  "a2ba53ab47af64ec802e35dfc6467bd3eb7d248d98edab6c0b47c04f350209f6",
  "a3225b3f70a4c20ad3a41b0c2a6985c04d724fdffadf556815756fa15942b564",
  "a8a676da501835be9502025aa4413454eaab9e7cf8d65834d6fea3fd0cbfcd12",
  "ae045cb924c54f4a2d0aa210807f25968c41f4c7539106db4534aa6e6b07e34d",
  "c1ae17754d2dea94a433bb48d8e3f8e8afa4bc59c814639029e9f4908b2cd7a1",
  "c2d4a58bdebaeebca9a983ea7a3604b8c233f765dcadaeb58cd7e9f7c8f50285",
  "cc60b51de606d6e269551058a575afe86186a3431154ada518d38db94612c6ee",
  "cd97c438f08bdddf24effdb8663fc296d05d5f069e633934a82fd5add94ad1a4",
  "cdc835dd6ddf7109124f013260032e8481c8f10c5cd75db98ae747d695a7551c",
  "ce0b39d6e4c2d01d00bb85223972a2161540bda2e817154cf014e723ac658315",
  "dad2d7ecfca2bebc295ce1461207d444ecee1b32268b8d9b37894333c30095c3",
  "dc91833a4206482f881046443e9001fd763e5e91664eed733ed810dedc45657c",
  "e381070d61901373d49249cc26182acdb96fd8c3f7069d0b9b132554d8fba66b",
  "e3d1510c527f3fabb9c87f4b98c1bf78aba148e6639119de4306da885a8b2d7c",
  "e80a930df7cbd4d8687c1c70a318be16ffe8e45d218bbce0018b2d444261f176",
  "ef6c46d41a4e3365b577ccf33e6e378ef6ec86b87d0ed4138a4533582d44400b",
  "f9d5e020670f95449dd235cb38b4ce10898b525347bb98baf0f349dba4e0e828"]);
async function hashNo(no) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(no), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({name: "PBKDF2", salt: enc.encode(BLOCK_SALT), iterations: BLOCK_ITER, hash: "SHA-256"}, key, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, "0")).join("");
}
const LAB_MSG = `<div class="instr"><h3>Teşekkür ederiz</h3>
        <p>Laboratuvar deneyine katılan veya o deney için tarih seçen öğrenciler bu çevrimiçi deneye katılamaz. Ders puanınızı laboratuvar deneyinden alacaksınız.</p>
        <p>Bu sayfayı kapatabilirsiniz.</p></div>`;
/* runs right after the consent form: ends the session (no data saved) if the student number is on the list */
const ID_CHECK = {type: KB, stimulus: '<div class="instr"><p>Lütfen bekleyin…</p></div>', choices: "NO_KEYS", data: {task: "id_check"},
  on_load: () => {
    const no = String((ID_INFO && ID_INFO.student_no) || "").replace(/\D/g, "");
    hashNo(no).then(h => {
      if (BLOCKED.has(h)) { ID_INFO = null; jsPsych.abortExperiment(LAB_MSG); }
      else jsPsych.finishTrial({blocked: 0});
    }).catch(() => jsPsych.finishTrial({blocked: -1}));
  }};

/* ---------------- consent ---------------- */
const TITLE = "Yapay Bir İşaret Dilinin Öğrenilmesi";
/* course page right after the screening question (v1.5) */
const COURSE_Q = {type: FORM, button_label: "Devam",
  html: `<div class="instr form"><h3>Dersiniz</h3>
    <p><b>Bu deneye hangi ders için katılıyorsunuz?</b> <span class="req">*</span></p>
    <select name="course" required><option value="">Seçiniz</option>${COURSES.map(c => `<option>${c}</option>`).join("")}</select></div>`,
  data: {task: "course"},
  on_finish: d => { COURSE = d.response.course; d.course = COURSE; d.response = null; }};

const CONSENT = {type: FORM, button_label: "Katılmayı kabul ediyorum",
  html: () => `<div class="instr form consent"><h3>Bilgilendirilmiş Onam Formu</h3>
  <p><b>Araştırmanın adı:</b> “${TITLE}”</p>
  <p>Sayın katılımcı,</p><p>Boğaziçi Üniversitesi Dilbilimi Bölümü doktora öğrencisi Onur Keleş tez çalışması için Doç. Dr. Kadir Gökgöz danışmanlığında “Yapay Bir İşaret Dilinin Öğrenilmesi” adında bir araştırma projesi gerçekleştirmektedir. Bu çalışmanın amacı, insanların yeni bir işaret sistemini nasıl öğrendiğini incelemektir. Bu araştırmada bize yardımcı olmanız için sizi projemize davet ediyoruz. Kararınızdan önce araştırma hakkında sizi bilgilendirmek istiyoruz. Bu bilgileri okuduktan sonra araştırmaya katılmak isterseniz lütfen formun sonundaki ifadeleri işaretleyin ve bilgilerinizi yazın.</p><p>Bu araştırmaya katılmayı kabul ettiğiniz takdirde, kendi bilgisayarınızda, bir internet tarayıcısında çevrimiçi bir deney yapacaksınız. Deney telefon veya tablette yapılamaz. Bu deneye katılmak için en az 18 yaşında olmanız, anadilinizin Türkçe olması ve normal ya da düzeltilmiş (gözlük veya lens ile) görmeye sahip olmanız gerekmektedir. Bu projenin başka bir bölümüne daha önce katıldıysanız lütfen tekrar katılmayınız. İlk aşamada, Tobi adlı yuvarlak bir çizgi karakterin yaptığı dört eylem için dört işaret öğreneceksiniz. İşaretler ekranda çizilmiş bir figür tarafından gösterilecektir. Daha sonra, içinde işaret bulunan kısa Türkçe cümleler (örneğin “Tobi [işaret] yapmadı.”) ve Tobi’nin animasyonlarını göreceksiniz ve her animasyondan sonra cümlenin doğru mu yanlış mı olduğuna karar vereceksiniz. Bazı bölümlerde iki animasyon arasından seçim yapmanız veya bir cümlenin bir ifadeyi ne kadar düşündürdüğünü 0 ile 100 arasında değerlendirmeniz istenecektir. Son olarak cevaplarınızı kısaca açıklamanız ve dil geçmişinizle ilgili birkaç soruyu yanıtlamanız istenecektir. Bu deneyde video veya ses kaydı alınmayacaktır. Deneyin tamamlanması, kısa bir ara ile birlikte yaklaşık 50 dakika sürmektedir. Lütfen deneyi sessiz bir yerde ve tek seferde dikkatli bir şekilde yapın.</p><p>Yapmak istediğimiz araştırmanın size günlük hayatta karşılaşılan risklerin ötesinde bir risk getirmesi beklenmemektedir. Kendinizi yorgun hissederseniz deneydeki ara ekranlarında istediğiniz kadar dinlenebilirsiniz.</p><p>Bu araştırma bilimsel bir amaçla yapılmaktadır ve katılımcı bilgilerinin gizliliği esas tutulmaktadır. Araştırmada toplanan veriler güvenli bir şekilde saklanacaktır. Verilerinizde isminiz kullanılmayacak, size tanımlayıcı bir numara verilecektir. Cevaplarınız, adınız olmadan yalnızca bu numarayla, DataPipe (pipe.jspsych.org) aracılığıyla araştırma ekibine ait, yalnızca araştırma ekibinin erişebildiği bir Google Drive klasörüne kaydedilecektir. Bu formda yazdığınız adınız, öğrenci numaranız ve dersiniz, cevaplarınızdan ayrı bir klasörde saklanacaktır. Veri toplama bittiğinde dosyalar şifreli ve parola korumalı ortamlara taşınacak ve Google Drive’dan silinecektir. Öğrenci numaranız yalnızca ders puanınızın ilgili öğretim üyesine bildirilmesi için kullanılacak ve puan bildirildikten sonra silinecektir. Verileriniz 6698 sayılı Kişisel Verilerin Korunması Kanunu’na uygun olarak işlenecek, şifreli ve parola korumalı ortamlarda saklanacak ve yalnızca araştırma ekibi tarafından görülebilecektir. Anonim hale getirilen veriler bilimsel nitelikteki konferans sunularında ve/veya bilimsel yayınlarda kullanılabilir ve açık bilim platformlarında (örneğin OSF) diğer araştırmacılarla paylaşılabilir. Çalışma bittikten sonra yayınlanması halinde dilerseniz çalışmanın bir kopyası sizlerle paylaşılacaktır.</p><p>Bu araştırmaya katılmak tamamen isteğe bağlıdır. Katıldığınız takdirde çalışmanın herhangi bir aşamasında herhangi bir sebep göstermeden onayınızı çekmek hakkına sahipsiniz. Bu durumda cevaplarınız ve verileriniz silinecek ve çalışmada kullanılmayacaktır. Deneyi tamamlamazsanız herhangi bir ceza olmayacaktır. Deneyi bitirmeden sayfayı kapatırsanız cevaplarınız kaydedilmez. Katılımınızdan sonraki iki hafta içinde araştırmacıya yazarak verilerinizin silinmesini de isteyebilirsiniz. ${COURSE === LING203 ? COMP_203 : COURSE === LING313 ? COMP_313 : COURSE === OUTSIDER ? COMP_OUT : COMP_STD}Bu çalışmaya katıldığınız dönemde birden fazla LING veya TİD dersi alıyorsanız, deneye lütfen yalnızca bir kez katılınız.</p><p>Araştırma projesi hakkında ek bilgi almak istediğiniz takdirde lütfen Boğaziçi Üniversitesi Dilbilimi Bölümü Öğretim Üyesi Doç. Dr. Kadir Gökgöz (Telefon: +90 212 359 4902, elektronik posta: kadir.gokgoz@bogazici.edu.tr) veya Dilbilimi Bölümü doktora öğrencisi ve araştırma görevlisi Onur Keleş (Telefon: +90 212 359 4908, elektronik posta: onur.keles1@bogazici.edu.tr) ile temasa geçiniz (Adres: Boğaziçi Üniversitesi, Dilbilimi Bölümü, 34342 Bebek, İstanbul). Araştırmayla ilgili haklarınız konusunda Boğaziçi Üniversitesi Sosyal ve Beşeri Bilimler İnsan Araştırmaları Etik Kurulu’na (sbinarek@bogazici.edu.tr) da danışabilirsiniz.</p>
  <p>Eğer bu araştırma projesine katılmayı kabul ediyorsanız, lütfen aşağıdaki ifadeleri işaretleyin ve adınızı ve öğrenci numaranızı yazın.</p>
  <div class="checks">
    <label><input type="checkbox" name="read" required> Yukarıdaki metni okudum ve katılmam istenen çalışmanın kapsamını ve amacını, gönüllü olarak üzerime düşen sorumlulukları tamamen anladım. Çalışma hakkında sorularımı araştırmacılara e-posta ile sorabileceğimi biliyorum. Bu çalışmayı istediğim zaman ve herhangi bir neden belirtmek zorunda kalmadan bırakabileceğimi ve bıraktığım takdirde herhangi bir olumsuzluk ile karşılaşmayacağımı anladım. <span class="req">*</span></label>
    <label><input type="checkbox" name="eligible" required> En az 18 yaşındayım, anadilim Türkçe ve normal ya da düzeltilmiş (gözlük veya lens ile) görmeye sahibim. <span class="req">*</span></label>
    <label><input type="checkbox" name="voluntary" required> Bu koşullarda söz konusu araştırmaya kendi isteğimle, hiçbir baskı ve zorlama olmaksızın katılmayı kabul ediyorum.  <span class="req">*</span></label>
    
  </div>
  <p><b>Adınız ve soyadınız</b> <span class="req">*</span></p><input type="text" name="name" required autocomplete="off">
  <div id="stno-wrap"${COURSE === OUTSIDER ? ' style="display:none"' : ""}><p><b>Öğrenci numaranız</b> (ders puanı için) <span class="req">*</span></p><input type="text" name="student_no" required inputmode="numeric" pattern="[0-9]{10}" title="Lütfen öğrenci numaranızı yalnızca 10 rakam olacak şekilde yazın." autocomplete="off"></div>
  <p><b>Dersiniz:</b> ${COURSE}</p>
  <p>Tarih: ${new Date().toLocaleDateString("tr-TR")}</p>
  <p>Bu formun bir örneğini almak isterseniz araştırmacıya e-posta ile yazabilirsiniz.</p></div>`,
  data: {task: "consent"},
  /* people who take no course at Boğaziçi give no student number */
  on_load: () => { if (COURSE === OUTSIDER) document.querySelector('input[name="student_no"]').required = false; },
  on_finish: d => {
    const r = d.response;
    ID_INFO = {subject: SUBJ, name: r.name, student_no: r.student_no || "", course: COURSE, date: new Date().toISOString()};
    d.consent = 1; d.course = COURSE; d.response = null;   /* name and student number are not kept with the answers */
  }};

/* ---------------- saving ---------------- */
function csvOf(rows) {
  const cols = [...new Set(rows.flatMap(r => Object.keys(r)))];
  const esc = v => { if (v == null) return ""; const s = typeof v === "object" ? JSON.stringify(v) : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return [cols.join(",")].concat(rows.map(r => cols.map(c => esc(r[c])).join(","))).join("\n");
}
function mainCSV(extra) {
  const rows = jsPsych.data.get().filterCustom(r => !["display", "ready", "replay_request"].includes(r.task)).values()
    .map(r => { const o = Object.assign({}, r); delete o.stimulus; return o; });
  if (extra) rows.push(extra);
  return csvOf(rows);
}
let SUMMARY = null;
function makeSummary(status) {
  const inter = jsPsych.data.getInteractionData().values();
  const all = jsPsych.data.get();
  const ctrl = all.filter({task: "tvj"}).values().filter(r => r.kind === "control");
  const base = all.values()[0] || {};
  const keep = ["subject", "condition", "cond_source", "seed", "list", "p_order", "handshape_map", "map_rise", "map_turn", "map_swell", "map_pulse", "dogru_left", "test_mode"];
  SUMMARY = Object.assign({}, ...keep.map(k => ({[k]: base[k]})), {task: "summary", status, total_ms: Math.round(performance.now() - T0),
    blur_count: inter.filter(e => e.event === "blur").length, fullscreen_exits: inter.filter(e => e.event === "fullscreenexit").length,
    id_blocks: ID_BLOCKS.join("|"), id_passed: ID_PASSED ? 1 : 0,
    controls_correct: ctrl.filter(r => r.is_correct === 1).length, controls_n: ctrl.length,
    attention_correct: all.filter({task: "attention"}).values().filter(r => r.is_correct === 1).length,
    attention_n: all.filter({task: "attention"}).count()});
  return SUMMARY;
}
function saveScreen(status) {
  return {type: KB, choices: "NO_KEYS", stimulus: '<p class="wait">Cevaplarınız kaydediliyor. Lütfen bekleyin…</p>', data: {task: "summary"},
    on_load: () => {
      const sum = makeSummary(status);
      if (!UPLOAD) { jsPsych.finishTrial(sum); return; }
      const idCsv = csvOf([ID_INFO || {subject: SUBJ}]);
      Promise.all([jsPsychPipe.saveData(DATAPIPE_ID, `${SUBJ}.csv`, mainCSV(sum)), jsPsychPipe.saveData(DATAPIPE_ID_KIMLIK, `kimlik_${SUBJ}.csv`, idCsv)])
        .then(rs => { SAVE_OK = rs.every(r => r && !r.error && !(r instanceof Error)); jsPsych.finishTrial(Object.assign({}, sum, {save_ok: SAVE_OK ? 1 : 0})); })
        .catch(() => { SAVE_OK = false; jsPsych.finishTrial(Object.assign({}, sum, {save_ok: 0})); });
    }};
}
function download(name, text) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], {type: "text/csv"})); a.download = name; a.click();
}
function endScreen(early) {
  return {type: BTN, choices: () => (!UPLOAD || !SAVE_OK) ? ["Veriyi indir"] : [], button_html: plainBtn,
    stimulus: () => `<div class="instr"><h3>Katıldığınız için teşekkür ederiz!</h3>` +
      (early ? "<p>İşaretleri öğrenme bölümü burada sona erdi ve deney sizin için tamamlandı. Ders puanınızı yine alacaksınız.</p>" : "") +
      `<p>Bu deneyde öğrendiğiniz işaret sistemi bu çalışma için oluşturuldu. Çalışmada, öğrenenlerin iki işaretin zamanlamasını (bir işaret elde tutulurken ikinci işaretin yapılmasını) iki olayın zamanlaması olarak okuyup okumadığını ve bu anlamın olumsuz cümlelerde nasıl davrandığını inceliyoruz.</p>
      <p>Lütfen deneyin içeriğini, bu çalışmaya katılabilecek arkadaşlarınızla <b>17 Aralık’a kadar</b> konuşmayın.</p>` +
      (UPLOAD && SAVE_OK ? "<p>Cevaplarınız kaydedildi. Bu sayfayı şimdi kapatabilirsiniz.</p>" : "") +
      (UPLOAD && !SAVE_OK ? `<p class="err">Cevaplarınız gönderilemedi. Lütfen aşağıdaki düğmeyle dosyayı indirip ${CONTACT_EMAIL} adresine e-postayla gönderin.</p>` : "") +
      (!UPLOAD ? "<p class=\"err\">Deneme sürümü: veriler gönderilmedi. Aşağıdaki düğmeyle indirebilirsiniz.</p>" : "") +
      '<p><button type="button" id="exitFs" class="jspsych-btn" style="display:none">Tam ekrandan çık</button></p></div>',
    data: {task: "end"},
    on_load: () => { stopAll(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      const b = $("exitFs"); if (!b) return;
      const upd = () => { b.style.display = document.fullscreenElement ? "" : "none"; };
      b.addEventListener("click", () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); });
      document.addEventListener("fullscreenchange", upd); upd(); },
    on_finish: () => { download(`${SUBJ}.csv`, mainCSV()); if (ID_INFO) download(`kimlik_${SUBJ}.csv`, csvOf([ID_INFO])); }};
}

/* ---------------- build the session ---------------- */
let T0 = performance.now();
function build() {
  const D = DESIGN, T = [], MARK = {};
  const cut = (a, n) => TEST ? a.slice(0, n) : a;

  /* 1. computer check */
  T.push({type: jsPsychBrowserCheck, minimum_width: MIN_W, minimum_height: MIN_H,
    features: ["width", "height", "browser", "browser_version", "mobile", "os"],
    window_resize_message: `<div class="instr"><p>Tarayıcı pencereniz bu deney için çok küçük. Lütfen pencereyi büyütün.</p>
      <p>En az genişlik: <span id="browser-check-min-width"></span> piksel. Şu anki genişlik: <span id="browser-check-actual-width"></span> piksel.</p>
      <p>En az yükseklik: <span id="browser-check-min-height"></span> piksel. Şu anki yükseklik: <span id="browser-check-actual-height"></span> piksel.</p></div>`,
    resize_fail_button_text: "Pencereyi daha fazla büyütemiyorum",
    inclusion_function: f => !f.mobile,
    exclusion_message: f => f.mobile
      ? "<div class=\"instr\"><p>Bu deney yalnızca bir <b>bilgisayarda</b> (dizüstü veya masaüstü) yapılabilir. Lütfen bağlantıyı bir bilgisayarda açın.</p></div>"
      : "<div class=\"instr\"><p>Ekranınız bu deney için çok küçük. Lütfen daha büyük ekranı olan bir bilgisayar kullanın.</p></div>",
    data: {task: "browser_check"}});

  /* 1b. screening: people who took part in (or signed up for) the lab experiment cannot take part */
  T.push({type: BTN, button_html: plainBtn, choices: ["Evet", "Hayır"], data: {task: "screening"}, on_load: stopAll,
    stimulus: `<div class="instr"><h3>Başlamadan önce</h3>
      <p><b>Bu dönem laboratuvarda (JF 311) yapılan işaret dili öğrenme deneyine katıldınız mı veya katılmak için kayıt formunda bir tarih seçtiniz mi?</b></p></div>`,
    on_finish: d => {
      d.lab_experiment = d.response === 0 ? "evet" : "hayir";
      if (d.response === 0) jsPsych.abortExperiment(LAB_MSG);
    }});

  /* 1c. course (v1.5) */
  T.push(COURSE_Q);

  /* 2. welcome, consent, fullscreen */
  T.push(instr(`<h3>Deneye hoş geldiniz</h3>
    <p>Bu deneyde, Tobi adlı bir karakterin dünyasında kullanılan küçük bir işaret dili öğreneceksiniz. Bu dilde, Tobi’nin yaptığı eylemleri tarif etmek için işaretler gösterilecek. Önce işaretleri öğreneceksiniz. Ardından, içinde öğrendiğiniz işaretlerin bulunduğu Türkçe cümleler ve Tobi’nin animasyonlarını göreceksiniz.</p>
    <p>Deneyin kısa bir ara ile birlikte yaklaşık 50 dakika sürmesini öngörüyoruz. <b>Lütfen deney boyunca not almayın ve kimseyle konuşmayın.</b> Lütfen deneyi sessiz bir yerde ve tek seferde yapın. Deneyde yeni bir işaret dili öğreneceğiniz için dikkatli bir şekilde yapıp işaretleri öğrenip anlamak için çaba sarf etmeniz çok önemli.</p>
    <p>Deney tam ekranda yapılacaktır. Lütfen deney bitene kadar tam ekrandan çıkmayın ve başka bir pencereye geçmeyin.</p>`));
  T.push(CONSENT);
  T.push(ID_CHECK);
  T.push({type: jsPsychFullscreen, fullscreen_mode: true, button_label: "Tam ekrana geç",
    message: '<div class="instr"><p>Deney tam ekranda yapılacak. Başlamak için aşağıdaki düğmeye tıklayın.</p></div>', data: {task: "fullscreen"}});

  MARK.learn = T.length;
  /* 2b. who is Tobi (5 Dec 2026): still pictures of Tobi and of the signer, before learning */
  T.push({type: BTN, choices: ["Devam"], button_html: plainBtn, enable_button_after: TEST ? 300 : 3000,
    stimulus: `<h3 style="text-align:center">Tobi ve işaretler</h3>
      <div style="display:flex;justify-content:center;align-items:flex-start;gap:60px">
      <figure style="margin:0;width:340px;text-align:center"><div style="height:250px;display:flex;align-items:flex-end;justify-content:center">${ANIM_CV("cvTobi")}</div>
        <p><b>Bu Tobi.</b> Animasyonlarda eylemleri Tobi yapıyor.</p></figure>
      <figure style="margin:0;width:340px;text-align:center"><div style="height:250px;display:flex;align-items:flex-end;justify-content:center">${SLOT_CV("cvSigner")}</div>
        <p>Bu çizilmiş figür, Tobi’nin yaptıklarını işaretlerle anlatıyor.</p></figure></div>`,
    data: {task: "intro_tobi"},
    on_load: () => { stopAll();
      still($("cvTobi"), (c, w, h) => drawEvents(c, w, h, [], 0));
      still($("cvSigner"), (c, w, h) => drawSigner(c, w, h, makeTracks({type: "single", X: "rise"}, MAP), 0)); }});

  /* 3. sign learning */
  T.push(instr(`<h3>İşaretleri öğrenme</h3>
    <p>Tobi dört farklı eylem yapabiliyor. Her eylemin bir işareti var. Şimdi her işareti, anlattığı eylemle birlikte göreceksiniz. Her eylemi iki kez göreceksiniz. Dört işareti iki tur hâlinde göreceksiniz.</p>
    <p><b>İşaretleri olabildiğince iyi öğrenmeye çalışın.</b> Deneyin geri kalanında bu işaretleri tanımanız gerekecek.</p>
    <p>Her ekranda “İleri” düğmesine birkaç saniye sonra tıklayabileceksiniz.</p>`));
  cut(D.learn, 4).forEach((e, i) => T.push(learnScreen(e, i)));

  /* identification blocks: 8 trials each; criterion 7 of 8 in any two blocks (v1.3; was two blocks in a row), at most 4 blocks */
  MARK.id = T.length;
  T.push(instr(`<h3>İşaretleri tanıma</h3>
    <p>Şimdi bir işaret göreceksiniz. Ardından ekranda dört animasyon belirecek. İşaretin anlattığı eylemi gösteren animasyona tıklayın.</p>
    <p>Her cevaptan sonra cevabınızın doğru olup olmadığını göreceksiniz. Doğru animasyon yeşil çerçeveyle gösterilecek.</p>
    <p>Her denemeyi başlatmak için boşluk tuşuna basacaksınız.</p>`));
  { const nPer = TEST ? 2 : 8;
    let order = [];
    const blockTl = [];
    for (let k = 0; k < nPer; k++) blockTl.push(...idTrial(kk => { if (kk === 0) order = shuffle(EV.concat(EV)); return order[kk]; }, () => ID_BLOCKS.length + 1, k));
    /* after a block below 7 of 8, the four signs are shown again before the next block */
    const review = {conditional_function: () => ID_BLOCKS.length > 0 && ID_BLOCKS[ID_BLOCKS.length - 1] < 7,
      timeline: [instr(`<h3>İşaretleri tekrar görelim</h3>
        <p>Dört işareti, anlattıkları eylemlerle birlikte bir kez daha göreceksiniz. Ardından tanıma bölümü tekrar başlayacak.</p>`)]
        .concat(shuffle(EV).map(e => Object.assign(learnScreen(e, 4), {data: {task: "learning_review", event: e, handshape: MAP[e]}})))};
    T.push({timeline: [review].concat(blockTl), loop_function: () => {
      const last = jsPsych.data.get().filter({task: "identification"}).last(nPer).values();
      ID_BLOCKS.push(last.filter(r => r.is_correct === 1).length);
      const n = ID_BLOCKS.length;
      ID_PASSED = (TEST && params.get("fail") !== "1") || (ID_BLOCKS.filter(x => x >= 7).length >= 2);
      return !ID_PASSED && n < 4;
    }}); }
  /* participants who do not reach the criterion end here */
  T.push({timeline: [saveScreen("criterion_not_reached"), endScreen(true), {type: KB, stimulus: "", choices: "NO_KEYS",
    on_load: () => jsPsych.abortExperiment('<div class="instr"><p>Teşekkür ederiz. Bu sayfayı kapatabilirsiniz.</p></div>')}],
    conditional_function: () => !ID_PASSED});

  MARK.practice = T.length;
  /* 4. task instructions, understanding check, practice */
  const taskInstr = instr(`<h3>Cümleler</h3>
    <p>Şimdi Tobi hakkında cümleler göreceksiniz. Cümlelerde bir kelimenin yerinde bir işaret olacak, örneğin: “Tobi [işaret] yaptı.” Ardından Tobi’nin ne yaptığını gösteren kısa bir animasyon gelecek.</p>
    <p>Animasyonda gördüklerinize göre cümle doğruysa <b>✓ Doğru</b> düğmesine, yanlışsa <b>✗ Yanlış</b> düğmesine tıklayın.</p>
    <p>Cevap vermeden önce cümleyi ve animasyonu tekrar izlemek isterseniz <b>Tekrar izle</b> düğmesine tıklayın.</p>
    <p>Önce birkaç alıştırma denemesi yapacaksınız. Alıştırmada cevabınızın doğru olup olmadığını göreceksiniz.</p>`);
  T.push(taskInstr);
  T.push(quiz("Kısa kontrol", "Başlamadan önce lütfen aşağıdaki soruları cevaplayın.", [
    {q: "Her denemede ne yapacaksınız?", opts: ["Animasyonu izledikten sonra cümlenin doğru mu yanlış mı olduğuna karar vereceğim.", "İşareti kameraya doğru yapacağım.", "Cümleyi klavyeyle yazacağım."], ok: 0},
    {q: "Cümleyi ve animasyonu tekrar görmek isterseniz ne yaparsınız?", opts: ["“Tekrar izle” düğmesine tıklarım.", "Sayfayı yenilerim.", "Tekrar izleyemem."], ok: 0},
    {q: "Deney sırasında not alabilir misiniz?", opts: ["Evet", "Hayır"], ok: 1}
  ], taskInstr));
  cut(D.practice, 2).forEach(t => T.push(tvjTrial(t, true)));

  MARK.fc = T.length;
  /* 4b. forced choice as a pretest (v1.9: first time the two-sign forms appear, before any explanation; as in Exp 2) */
  T.push(instr(`<h3>İki animasyon</h3>
    <p>Şimdi <b>iki işaretten oluşan</b> mesajlar göreceksiniz. Bir cümle, ardından yan yana iki animasyon gelecek. Cümlenin hangi animasyonu daha iyi anlattığını seçin.</p>
    <p>Önce soldaki animasyon (A), sonra sağdaki animasyon (B) oynatılacak. Sonra her animasyonu kendi düğmesiyle istediğiniz kadar tekrar oynatabilirsiniz. Cümleyi tekrar görmek isterseniz <b>Cümleyi tekrar izle</b> düğmesine tıklayın. Seçiminizi <b>A</b> veya <b>B</b> düğmesine tıklayarak yapın.</p>`));
  cut(D.fc, 2).forEach(t => T.push(fcTrial(t)));

  MARK.forms = T.length;
  /* 4c. v1.9: explanation of the two forms (what the hands do only; nothing about Tobi or timing) */
  { const [P, Q] = D.pairs[0];
    T.push({type: BTN, choices: ["Devam"], button_html: plainBtn, enable_button_after: TEST ? 300 : 6000,
      stimulus: `<div class="instr"><h3>İki işaretli mesajlar</h3>
        <p>Bundan sonraki bölümlerde bazı cümlelerde iki işaret olacak. Bu mesajlar iki şekilde yapılıyor:</p></div>
        <div class="pair"><figure><p>1. İki işaret arka arkaya yapılıyor: önce bir işaret, sonra diğeri.</p>${SLOT_CV("cvL")}</figure>
        <figure><p>2. Bir el bir işareti tutarken diğer el ikinci işareti yapıyor.</p>${SLOT_CV("cvH")}</figure></div>`,
      data: {task: "form_explanation", P, Q},
      on_load: () => { stopAll(); playSign($("cvL"), {type: "lin", P, Q}, LOOP); playSign($("cvH"), {type: "hold", P, Q}, LOOP); }}); }

  /* 4d. v1.8: two-sign negated practice with feedback (LIN only; nothing about timing is shown or taught) */
  D.practice2.forEach(t => T.push(tvjTrial(t, true)));

  MARK.bare = T.length;
  /* 5. bare block */
  T.push(instr(`<h3>Asıl bölüm</h3>
    <p>Şimdi deneyin asıl bölümü başlıyor. Bazı cümlelerde iki işaret olacak. Öğrendiklerinizi kullanarak doğru olduğunu düşündüğünüz cevabı verin.</p>
    <p>Göreviniz aynı. Animasyonda gördüklerinize göre cümle doğruysa <b>✓ Doğru</b>, yanlışsa <b>✗ Yanlış</b> düğmesine tıklayın. Bazen Tobi hiçbir şey yapmayabilir.</p>
    <p>Bu bölümde cevaplarınızın doğru olup olmadığı gösterilmeyecek. Bazı cümleler ve animasyonlar bilerek tekrar ediyor. Bir cümlenin tekrar gelmesi, önceki cevabınızın yanlış olduğu anlamına gelmez.</p>
    <p>Bölümün ortasında kısa bir mola ve kısa bir ara görev var.</p>`, "Başla"));
  { const bare = TEST ? D.bare.slice(0, 4).concat(D.bare.slice(4).filter(t => t.critical).slice(0, 2)) : D.bare, half = Math.ceil(bare.length / 2);
    const attnAt = half + 2 + Math.floor(Math.random() * (bare.length - half - 4 > 0 ? bare.length - half - 4 : 1));
    bare.forEach((t, i) => {
      if (i === half) {
        T.push(instr("<h3>Kısa mola</h3><p>Bölümün yarısını tamamladınız. İsterseniz kısa bir mola verin. Hazır olduğunuzda devam edin.</p>", "Devam"));
        /* v1.2: short task of another kind at the break; it does not mention timing */
        T.push(RECOVERY_INSTR);
        cut(D.recovery, 2).forEach(r => T.push(recoveryTrial(r)));
        T.push(instr("<h3>İşaretleri hatırlayalım</h3><p>Şimdi dört işareti ve anlattıkları eylemleri bir kez daha göreceksiniz. Sonra asıl bölüme devam edeceksiniz.</p>", "Devam"));
        shuffle(EV).forEach(e => T.push(Object.assign(learnScreen(e, 4), {data: {task: "midblock_review", event: e, handshape: MAP[e]}})));
        T.push(instr("<h3>Asıl bölüm devam ediyor</h3><p>Görev aynı. Animasyonda gördüklerinize göre cümle doğruysa <b>✓ Doğru</b>, yanlışsa <b>✗ Yanlış</b> düğmesine tıklayın.</p>", "Devam"));
      }
      if (i === attnAt) T.push(attentionTrial("Y"));
      T.push(tvjTrial(t, false));
    }); }

  MARK.tri = T.length;
  /* 6. three-answer block (v1.7; v1.8: right after the main block) */
  T.push(instr(`<h3>Yeni bölüm</h3>
    <p>Bu bölümde cevap için üç seçenek olacak: <b>✓ Doğru</b>, <b>✗ Yanlış</b> ve <b>? Uymuyor</b>.</p>
    <p>Cümle animasyona göre doğruysa <b>Doğru</b>, yanlışsa <b>Yanlış</b> düğmesine tıklayın. Cümle bu animasyon için ne doğru ne yanlış gibi geliyorsa, yani bu duruma hiç uymuyorsa <b>Uymuyor</b> düğmesine tıklayın.</p>
    <p>Örneğin animasyonda Tobi hiç büyümediyse, “Tobi büyümeyi bırakmadı.” cümlesi bu duruma uymayabilir.</p>
    <p>Hazır olduğunuzda “Devam” düğmesine tıklayın.</p>`, "Devam"));
  cut(D.tri, 4).forEach(t => T.push(triTrial(t)));


  MARK.inference = T.length;
  /* 6b. v1.10: slider block after Tieu et al. (2018): the HOLD message with and without "aynı anda" */
  const infInstr = instr(`<h3>Değerlendirme</h3>
    <p>Şimdi yalnızca cümleleri göreceksiniz; animasyon olmayacak. Her cümleden sonra bir ifade göreceksiniz.</p>
    <p>Cümlenin bu ifadeyi ne kadar güçlü bir şekilde düşündürdüğünü 0 (hiç) ile 100 (çok güçlü) arasında, kaydırıcıyı kullanarak değerlendirin. Doğru ya da yanlış cevap yoktur; ilk izleniminizi belirtin.</p>
    <p>Bazı cümlelerde <i>aynı anda</i> ifadesi geçecek. <i>Aynı anda</i> ifadesi, Tobi’nin (mavi yuvarlak karakter) iki hareketi aynı zamanda yaptığını, yani bir hareket devam ederken diğerini de yaptığını anlatır.</p>`);
  T.push(infInstr);
  T.push(quiz("Kısa kontrol", "Başlamadan önce lütfen aşağıdaki soruyu cevaplayın.", [
    {q: "Kaydırıcıyı 100’e getirmek ne anlama gelir?", opts: ["Cümle bu ifadeyi çok güçlü bir şekilde düşündürüyor.", "Cümle bu ifadeyi hiç düşündürmüyor.", "Animasyon doğruydu."], ok: 0}
  ], infInstr));
  cut(D.inference2, 4).forEach(t => T.push(infTrial(t)));

  /* 7. break (v1.7: the aynı anda block was moved after the inference task) */
  T.push(instr(`<h3>Ara</h3>
    <p>İsterseniz biraz dinlenin.</p>
    <p>Hazır olduğunuzda “Devam” düğmesine tıklayın.</p>`, "Devam"));

  /* v1.8: the inference (slider) task was removed */

  MARK.adverb = T.length;
  /* 9. the overt-adverb block (v1.7: after the inference task; HOLD items and 2 controls only) */
  T.push(instr(`<h3>Yeni bölüm</h3>
    <p>Şimdi yine cümleler ve animasyonlar göreceksiniz. Bazı cümlelerde <b><i>aynı anda</i></b> ifadesi geçecek. Animasyonda gördüklerinize göre cümle doğruysa <b>✓ Doğru</b>, yanlışsa <b>✗ Yanlış</b> düğmesine tıklayın.</p>
    <p><b>Dikkat:</b> Bu bölümdeki cümlelerin hepsinde <i>aynı anda</i> geçmiyor. Her cümleyi sonuna kadar okuyun.</p>
    <p>Cümlenin doğru olup olmadığına, animasyonda Tobi’nin yaptıklarına bakarak karar verin.</p>
    <p><i>Aynı anda</i> ifadesi, Tobi’nin (mavi yuvarlak karakter) iki hareketi aynı zamanda yaptığını, yani bir hareket devam ederken diğerini de yaptığını anlatır.</p>
    <p>Bazı cümleler ve animasyonlar bilerek tekrar ediyor. Bir cümlenin tekrar gelmesi, önceki cevabınızın yanlış olduğu anlamına gelmez.</p>
    <p>Hazır olduğunuzda “Devam” düğmesine tıklayın.</p>`, "Devam"));
  { const adv = cut(D.adverb, 4), attnAt = 3 + Math.floor(Math.random() * Math.max(1, adv.length - 6));
    adv.forEach((t, i) => { if (i === attnAt) T.push(attentionTrial("D")); T.push(tvjTrial(t, false)); }); }

  MARK.post = T.length;
  /* 9. post-tests */
  T.push(instr(`<h3>Ne oldu?</h3>
    <p>Şimdi işaret olmadan yalnızca bir animasyon göreceksiniz. Animasyonda hangi eylemlerin olduğunu ve bunların nasıl olduğunu seçeceksiniz. Animasyonu istediğiniz kadar tekrar oynatabilirsiniz.</p>`));
  cut(D.which, 2).forEach(t => T.push(whichTrial(t)));

  MARK.debrief = T.length;
  /* 10. debriefing and background questions */
  T.push(debriefTrial(0), debriefTrial(1), BACKGROUND);

  /* 11. save and end */
  T.push(saveScreen("complete"), endScreen(false));
  /* test version only: ?test=1&from=<phase> starts at that phase (after full screen) */
  const from = TEST && params.get("from");
  if (from && MARK[from] != null) {
    if (MARK[from] > MARK.id) ID_PASSED = true;
    const fs = T.find(t => t.type === jsPsychFullscreen);
    return [fs].concat(T.slice(MARK[from]));
  }
  return T;
}

/* ---------------- start ---------------- */
async function start() {
  SUBJ = (TEST ? "TEST_" : "") + jsPsych.randomization.randomID(10);
  SEED = Math.floor(Math.random() * 2 ** 31);
  let cond = null, condSource = "random";
  if (params.get("cond") != null && /^[0-7]$/.test(params.get("cond"))) { cond = +params.get("cond"); condSource = "url"; }
  else if (UPLOAD) {
    try {   /* getCondition returns the condition number itself */
      const r = await jsPsychPipe.getCondition(DATAPIPE_ID);
      const c = Number.isInteger(r) ? r : (r && Number.isInteger(r.condition) ? r.condition : null);
      if (c != null) { cond = c % N_CONDITIONS; condSource = "datapipe"; }
    } catch (e) { /* random below */ }
  }
  if (cond == null) cond = Math.floor(Math.random() * N_CONDITIONS);
  DESIGN = buildDesign(cond, SEED);
  MAP = DESIGN.map;
  jsPsych.data.addProperties({exp_version: "1.11", subject: SUBJ, condition: DESIGN.cond, cond_source: condSource, seed: SEED, list: DESIGN.list,
    p_order: DESIGN.reversed ? "reversed" : "standard", handshape_map: DESIGN.mapName,
    map_rise: MAP.rise, map_turn: MAP.turn, map_swell: MAP.swell, map_pulse: MAP.pulse,
    dogru_left: DESIGN.dogruLeft ? 1 : 0, pair_set: DESIGN.pairSet,
    pairs_used: DESIGN.pairs.map(p => p.join("-")).join("|"), test_mode: TEST ? 1 : 0});
  T0 = performance.now();
  jsPsych.run(build());
}
start();
