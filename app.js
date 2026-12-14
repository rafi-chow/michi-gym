import {
  createStore, applyProgression, countPriorCompleted, keyFor,
  exportState, importState, restRemainingSec, STORAGE_KEY,
  repFloorAction, repFloorBreach, repCap, repFloorValue, lastSetsFor,
} from "./logic.js";

const HOWTO = {
  "Ab crunch machine": "https://www.youtube.com/shorts/mnRhbUB3Fjs",
  "Cable crunch": "https://youtube.com/shorts/ByZJuk85YuE?si=cHi0IlYH-C0vW8BA",
  "Cable curl": "https://www.youtube.com/shorts/xjEoZE8f8uI",
  "Cable face pull": "https://www.youtube.com/shorts/zW-wXxITdYg",
  "Cable hip abduction": "https://www.youtube.com/shorts/_modKxSD9as",
  "Cable kickback": "https://www.youtube.com/shorts/wHlFbrPaa60",
  "Cable lateral raise": "https://www.youtube.com/shorts/9ilIKuy6B0g",
  "Cable pull-through": "https://www.youtube.com/shorts/ihGqYlPlz3o",
  "Cable triceps pushdown": "https://www.youtube.com/shorts/d4dHqujIyX4",
  "Captain's chair knee raise": "https://youtube.com/shorts/0AQ4j5vu2Cw?si=3NhVk5fHjaHTVlCF",
  "Chest press machine": "https://www.instagram.com/reel/DIXQIGEh9Ux/",
  "Dead bug": "https://www.youtube.com/watch?v=qTkyDmkH8yo",
  "Dumbbell Romanian deadlift": "https://www.youtube.com/shorts/hu3jRvTc_po",
  "Dumbbell bench press": "https://www.youtube.com/shorts/uReokn5yCPk",
  "Bicep curl machine": "https://www.youtube.com/shorts/CoL4zFdi_jI",
  "Dumbbell fly": "https://www.youtube.com/shorts/rk8YayRoTRQ",
  "Dumbbell hip thrust": "https://www.youtube.com/shorts/T4WaXJ33ELE",
  "Dumbbell lateral raise": "https://www.youtube.com/shorts/Myim1WH6Qec",
  "Dumbbell overhead extension": "https://www.youtube.com/shorts/b_r_LW4HEcM",
  "Goblet squat": "https://www.youtube.com/shorts/ABM0t-3u_Jk",
  "High step-up": "https://www.youtube.com/results?search_query=high+step+up+glute+form+shorts",
  "Lat pulldown": "https://www.instagram.com/reel/DbbFEmyR_pg/",
  "Leg press": "https://www.instagram.com/reel/DYhrVOXxCql/",
  "Lying leg raise": "https://www.youtube.com/embed/jrSWj0huh5o?feature=oembed&wmode=opaque&showinfo=0",
  "Machine hip abduction": "https://www.youtube.com/shorts/P-HKUG7g-3c",
  "Pallof press": "https://www.youtube.com/shorts/6q2n6pxG7jE",
  "Pec deck": "https://www.youtube.com/shorts/a9vQ_hwIksU",
  "Plank": "https://www.youtube.com/shorts/_zbs-1fjaog",
  "Rear-delt fly": "https://www.youtube.com/shorts/H5UxZFl0lgk",
  "Reverse crunch": "https://www.youtube.com/shorts/eX9vjAsdWvY",
  "Seated cable row": "https://www.youtube.com/shorts/D49-5l63TUE",
  "Seated leg curl": "https://www.youtube.com/shorts/xdbEG3xGLI8",
  "Seated row machine": "https://www.instagram.com/reel/DgYYQMPS9hH/",
  "Smith hip thrust": "https://www.youtube.com/shorts/7BVIyl4z-88",
  "Smith split squat": "https://www.youtube.com/shorts/UxakEBOnfsk",
  "Tricep extension machine": "https://www.youtube.com/shorts/oy_AZhjxcMs",
  "Assisted pull-up machine": "https://www.youtube.com/embed/sXpRryVEPNY",
  "Lateral raise machine": "https://www.youtube.com/embed/0FUpcwj_1z4",
  "Shoulder press machine": "https://www.youtube.com/embed/Wqq43dKW1TU",
  "Seated row": "https://www.instagram.com/reel/DgYYQMPS9hH/",
  "Chest press": "https://www.instagram.com/reel/DIXQIGEh9Ux/",
  "Pec deck fly": "https://www.youtube.com/shorts/a9vQ_hwIksU",
  "Leg curl": "https://www.youtube.com/shorts/xdbEG3xGLI8",
  "Cable pushdown": "https://www.youtube.com/shorts/d4dHqujIyX4",
  "Cable row": "https://www.youtube.com/shorts/D49-5l63TUE",
  "Cable rear-delt fly": "https://www.youtube.com/shorts/H5UxZFl0lgk",
  "Dumbbell shoulder press": "https://www.youtube.com/embed/rO_iEImwHyo"
};

const howToUrl = (ex) =>
  ex.howToUrl || HOWTO[ex.name] ||
  `https://www.youtube.com/results?search_query=${encodeURIComponent(ex.name + " form shorts")}`;

const store = createStore(localStorage);
const app = document.getElementById("app");
// iPhone long-press guards: no image callout/selection/drag anywhere in app
app.addEventListener("contextmenu", (e) => e.preventDefault());
app.addEventListener("selectstart", (e) => {
  if (!e.target.closest("input, textarea")) e.preventDefault();
});
app.addEventListener("dragstart", (e) => e.preventDefault());
// ---- sound effects (synthesized WebAudio, gesture-unlocked) ----
let audioCtx = null;
function ensureAudio() {
  if (!store.state.soundOn) return null;
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  } catch { return null; }
}
function tone(freq, durMs, delayMs = 0, gainVal = 0.08) {
  const ctx = audioCtx; // never create outside a gesture
  if (!ctx || !store.state.soundOn) return;
  try {
    const t0 = ctx.currentTime + delayMs / 1000;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(gainVal, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + durMs / 1000);
    o.connect(g).connect(ctx.destination);
    o.start(t0); o.stop(t0 + durMs / 1000 + 0.02);
  } catch { /* silent */ }
}
function playSound(kind) {
  if (!store.state.soundOn || !audioCtx) return;
  if (kind === "tap") tone(800, 30, 0, 0.04);
  else if (kind === "done") { tone(660, 120); tone(880, 160, 90); }
  else if (kind === "rest") { tone(523, 140); tone(659, 140, 120); tone(784, 220, 240); }
  else if (kind === "celebrate") [523, 659, 784, 1047].forEach((f, i) => tone(f, 180, i * 110, 0.09));
  else if (kind === "popup") tone(330, 220, 0, 0.06);
}
document.addEventListener("click", (e) => {
  const btn = e.target.closest?.("button, a.btn, summary");
  if (!btn || btn.disabled) return;
  ensureAudio();
  playSound(btn.id === "done-set" ? "done" : "tap");
}, true);

let routine = null;
let person = null;
let session = store.state.activeProfile ? store.profile.inProgress : null;
let restTimer = null;
let wakeLock = null;
let celebrateNext = false;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const todayStr = () => new Date().toISOString().slice(0, 10);
const dayById = (id) => person.days.find((d) => d.id === id);
const todayDay = () => person.days.find((d) => d.weekday === new Date().getDay()) || null;

function persistSession() {
  store.profile.inProgress = session;
  store.save();
}
function clearSession() {
  session = null;
  store.profile.inProgress = null;
  store.profile.substitutions = {};
  store.save();
}

function newSession(dayId) {
  store.profile.substitutions = {};
  session = {
    day: dayId, exerciseIdx: 0, setIdx: 0, side: null, restEndTs: null,
    phase: "exercise", entries: {}, currentSets: [], advances: [], repFloorFired: {},
    partial: false, startedDate: todayStr(),
  };
  persistSession();
}
let burstToken = 0;
function burstHtml(chip = true) {
  if (!celebrateNext) return "";
  celebrateNext = false;
  // Defer the 12-fly burst to the next frame: inserting it in the same
  // task as the screen render stacks style/layout/paint into one
  // >50ms long task at 4x CPU throttle.
  const token = ++burstToken;
  // MessageChannel: a separate task after the render task (rAF would
  // stack into the frame's style/layout/paint task).
  const ch = new MessageChannel();
  ch.port1.onmessage = () => {
    if (token !== burstToken) return;
    const slot = document.querySelector(".burst-slot");
    if (!slot) return;
    const flies = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2, d = 40 + (i % 4) * 27;
      return `<span class="burst-fly" style="--dx:${Math.round(Math.cos(a) * d)}px;--dy:${Math.round(Math.sin(a) * d - 40)}px;--rot:${(i % 2 ? 1 : -1) * 40}deg;animation-delay:${i * 30}ms"></span>`;
    }).join("");
    slot.innerHTML = `<div class="burst" aria-hidden="true">${flies}</div>${chip ? '<span class="capable-chip">capable ✓</span>' : ""}`;
  };
  ch.port2.postMessage(null);
  return `<div class="burst-slot"></div>`;
}
function preloadImages(srcs) {
  // Decode off the render path: idle time, never the click/celebration task.
  const run = () => { for (const src of srcs)
    if (src) { const im = new Image(); im.src = src; im.decode?.().catch(() => {}); } };
  // 350ms: after the render/celebration frame, well before the next set.
  setTimeout(run, 350);
}
function tick(el, dir) {
  if (!el) return;
  el.classList.remove("tick-up", "tick-down"); void el.offsetWidth;
  el.classList.add(dir >= 0 ? "tick-up" : "tick-down");
}

// Effective exercise (substitution applied). Returns {ex, isSub, base}
function effective(day, base) {
  const subName = store.profile.substitutions[keyFor(day.id, base.id)];
  if (subName && base.sub && base.sub.name === subName) {
    return { ex: { ...base.sub, id: base.id }, isSub: true, base };
  }
  return { ex: base, isSub: false, base };
}

function goalText(ex, goal) {
  const [low, high] = ex.repRange;
  if (ex.unit === "seconds") return `${ex.sets} × ${low}–${high}s`;
  return `${ex.sets} × ${low}–${high}${ex.perSide ? " / side" : ""}`;
}
function weightText(ex, weight) {
  if (ex.load.kind === "bodyweight" && !(weight > 0)) return "bodyweight";
  if (weight === null || weight === undefined) return ex.load.label;
  const suffix = ex.load.kind === "assist" ? " lb assist"
    : ex.load.kind === "per-hand" || (ex.progression.type === "load-first" && weight > 0)
    ? " lb / hand" : ex.load.kind === "smith-plates" ? " lb plates" : " lb";
  return `${weight}${suffix}`;
}

function weightSuffix(ex, weight) {
  if (ex.load.kind === "bodyweight" && !(weight > 0) && !ex.weightStep) return "bodyweight";
  if (ex.load.kind === "assist") return "lb assist";
  if (ex.load.kind === "per-hand" || (ex.progression.type === "load-first" && weight > 0)) return "lb / hand";
  if (ex.load.kind === "smith-plates") return "lb plates";
  return "lb";
}

// ---------- screens ----------
function renderPicker() {
  stopRest(); stopOnboarding();
  app.innerHTML = `
    <div class="display">🦋</div>
    <div class="profile-picker">
      <button class="profile-card" id="pick-kriti">Michi 🦋</button>
      <button class="profile-card" id="pick-rafi">Rafi</button>
    </div>`;
  document.getElementById("pick-kriti").onclick = () => selectProfile("kriti");
  document.getElementById("pick-rafi").onclick = () => selectProfile("rafi");
}

function selectProfile(id) {
  store.setActiveProfile(id);
  person = routine.people.find((p) => p.id === id);
  session = store.profile.inProgress;
  document.getElementById("repfloor-modal")?.remove();
  if (!store.profile.onboarded) renderOnboarding("welcome");
  else renderWelcome();
  if (store.profile.pendingRepFloor) renderRepFloorModal();
}

function renderWelcome() {
  stopRest(); stopOnboarding();
  const t = todayDay();
  const inProg = session && dayById(session.day);
  app.innerHTML = `
    <button class="display greeting" id="switch-profile" aria-label="Switch profile">hello ${esc(person.displayName)} 🦋</button>
    <div class="press-anim" data-testid="barbell-animation" role="img" aria-label="Michi pumping a barbell overhead">
      <img draggable="false" class="frame-down" src="assets/michi-press-down.webp" alt="">
      <img draggable="false" class="frame-up" src="assets/michi-press-up.webp" alt="">
    </div>
    ${t ? "" : `<p class="center muted">Rest day</p>`}
    ${inProg ? `<button class="primary" id="continue">Continue</button>` : ""}
    ${t ? `<button class="primary" id="start-today">Start ${esc(t.name)}</button>` : ""}
    <button id="view-routine">Routine</button>
    <button id="setup">Setup</button>`;
  document.getElementById("switch-profile").onclick = renderPicker;
  document.getElementById("view-routine").onclick = renderRoutine;
  document.getElementById("setup").onclick = renderSetup;
  const st = document.getElementById("start-today");
  if (st) st.onclick = () => { newSession(t.id); renderExercise(); };
  const c = document.getElementById("continue");
  if (c) c.onclick = resumeSession;
}

function resumeSession() {
  if (!session) return renderWelcome();
  if (session.phase === "warmup") { // D5 migration: old warm-up sessions start at exercise 1
    session.phase = "exercise"; session.exerciseIdx = 0; session.setIdx = 0;
    session.side = null; session.currentSets = []; persistSession();
    return renderExercise();
  }
  if (session.phase === "finisher") return renderFinisher();
  if (session.phase === "rest" && session.restEndTs) return renderRest();
  if (session.phase === "toggle") return renderToggle();
  return renderExercise();
}

function renderRoutine() {
  stopRest();
  const today = todayDay();
  app.innerHTML = `<div class="routine-screen">` + person.days.map((d) => `
    <section class="card day-card ${today && d.id === today.id ? "today" : ""}" data-day="${d.id}">
      <details class="day-details">
        <summary class="day-summary">
          <span class="day-title">${esc(d.name)}${today && d.id === today.id ? '<span class="chip">Today</span>' : ""}</span>
          <span class="day-count">${d.exercises.length} exercises</span>
        </summary>
        <ul class="day-list">${d.exercises.map((e) => `<li><span>${esc(e.name)}</span><span class="day-sets">${e.sets} × ${e.repRange[0]}–${e.repRange[1]}${e.unit === "seconds" ? "s" : ""}</span></li>`).join("")}</ul>
      </details>
      <button class="primary start-day" data-day="${d.id}">Start</button>
    </section>`).join("") + `<button class="quiet" id="back">Back</button></div>`;
  app.querySelectorAll(".start-day").forEach((b) => {
    b.onclick = () => { newSession(b.dataset.day); renderExercise(); };
  });
  document.getElementById("back").onclick = renderWelcome;
}

function currentContext() {
  const day = dayById(session.day);
  const base = day.exercises[session.exerciseIdx];
  const { ex, isSub } = effective(day, base);
  const goal = store.getGoal(day.id, ex, isSub);
  const weight = store.getWeight(day.id, ex, isSub);
  return { day, base, ex, isSub, goal, weight };
}

function renderExercise() {
  stopRest();
  window.scrollTo(0, 0);
  const { day, base, ex, isSub, goal, weight } = currentContext();
  session.phase = "exercise";
  if (ex.perSide && !session.side) session.side = "left";
  persistSession();
  const cap = repCap(ex, goal);
  const floor = repFloorValue(ex, goal);
  const target = Math.min(cap, Math.max(floor,
    ex.unit === "seconds" ? goal.goalSeconds : goal.goalReps));
  const last = lastSetsFor(store.profile.history,
    { dayId: day.id, exerciseId: base.id, substituted: isSub, unit: ex.unit });
  const lastText = !last ? "" : ex.unit === "seconds"
    ? `Last: ${last.sets.map((v) => `${v}s`).join(", ")}`
    : ex.perSide
      ? `Last: ${last.sets.reduce((acc, v, i) =>
          i % 2 === 0 ? [...acc, `${v}`] : [...acc.slice(0, -1), `${acc[acc.length - 1]}/${v}`], []).join(", ")}`
      : `Last: ${last.sets.join(", ")}`;
  const setsDone = session.currentSets.length;
  const totalUnits = ex.sets * (ex.perSide ? 2 : 1);
  const step = ex.weightStep || 2.5;
  const showWeight = !!(ex.weightStep || weight);
  app.innerHTML = `
    ${burstHtml()}
    <div class="ex-screen">
    <div class="progress"><div style="width:100%;transform:scaleX(${session.exerciseIdx / day.exercises.length})"></div></div>
    <img draggable="false" class="machine" src="${esc(ex.image)}" alt="${esc(ex.name)}">
    <h1 class="ex-name">${esc(ex.name)}</h1>
    <div class="goal-line">
      <span class="goal">${goalText(ex, goal)} ·</span>
      ${showWeight ? `<span class="weight-inline">
        <button id="w-minus" class="w-step" aria-label="Decrease weight">−</button>
        <input id="w-input" type="number" inputmode="decimal" step="0.5" value="${weight ?? ""}" placeholder="lb" aria-label="Weight in lb">
        <button id="w-plus" class="w-step" aria-label="Increase weight">+</button>
      </span>` : ""}
      <span class="goal-suffix">${esc(weightSuffix(ex, weight))}${ex.perSide ? ` · <span id="side-label">${session.side === "left" ? "Left" : "Right"}</span>` : ""}</span>
    </div>
    ${lastText ? `<p class="last-line">${esc(lastText)}</p>` : ""}
    <div class="set-rows" id="set-rows">${Array.from({ length: totalUnits }, (_, i) => {
      const label = ex.perSide ? `${Math.floor(i / 2) + 1}${i % 2 === 0 ? "L" : "R"}` : `${i + 1}`;
      const done = i < setsDone, current = i === setsDone;
      return `<div class="set-row ${done ? "done" : current ? "current" : ""}${done && i === setsDone - 1 ? " pop" : ""}"><span>${done ? `✓ ${session.currentSets[i]}${ex.unit === "seconds" ? "s" : ""}` : label}</span></div>`;
    }).join("")}</div>
    <div class="stepper reps-stepper" aria-label="Reps">
      <button id="r-minus" aria-label="Decrease reps">−</button>
      <div class="value" id="r-value">${target}</div>
      <button id="r-plus" aria-label="Increase reps">+</button>
    </div>
    <p class="cap-hint" id="cap-hint" ${target >= cap ? "" : "hidden"}>top!</p>
    <button class="primary" id="done-set">Done set ✓</button>
    <div class="ex-links">
      <a class="howto" id="howto" href="${esc(howToUrl(ex))}" target="_blank" rel="noopener">How to ▶</a>
      <details id="ex-details">
        <summary>Swap</summary>
        <div class="details-body">
          ${isSub ? '<span class="chip">sub</span>' : ""}${base.optional ? '<span class="chip">optional</span>' : ""}
          <p class="cue">${esc(ex.cue)}</p>
          <p>Capable = every set hits the goal.${goal.tempoStep ? ` Tempo step ${goal.tempoStep}.` : ""}</p>
          <p class="muted">${esc(ex.load.label)}</p>
          <button id="sub-btn">${isSub ? "Use original" : `Sub: ${esc(base.sub.name)}`}</button>
          <div class="row">
            <button id="skip-btn">Skip</button>
            <button class="quiet" id="end-early">End early</button>
          </div>
        </div>
      </details>
    </div>
    </div>`;

  const nextEx = day.exercises[session.exerciseIdx + 1];
  preloadImages([nextEx?.image, "assets/michi-rest-butterfly.webp"]);
  let reps = target;
  const rVal = document.getElementById("r-value");
  const rPlus = document.getElementById("r-plus");
  const rMinus = document.getElementById("r-minus");
  const capHint = document.getElementById("cap-hint");
  const syncCap = () => {
    rPlus.disabled = reps >= cap;
    rMinus.disabled = reps <= floor;
    if (capHint) capHint.hidden = reps < cap;
  };
  syncCap();
  rMinus.onclick = () => {
    reps = Math.max(floor, reps - 1); rVal.textContent = reps; tick(rVal, -1); syncCap();
  };
  rPlus.onclick = () => {
    reps = Math.min(cap, reps + 1); rVal.textContent = reps; tick(rVal, 1); syncCap();
  };

  const wInput = document.getElementById("w-input");
  const setW = (v) => {
    if (!wInput) return;
    const num = v === "" || v === null ? null : Number(v);
    store.setWeight(day.id, base.id, num, isSub);
    wInput.value = num ?? "";
    tick(wInput, 1);
  };
  if (wInput) {
    wInput.onchange = () => setW(wInput.value);
    document.getElementById("w-minus").onclick = () => setW(Math.max(0, (Number(wInput.value) || 0) - step));
    document.getElementById("w-plus").onclick = () => setW((Number(wInput.value) || 0) + step);
  }

  document.getElementById("done-set").onclick = () => completeSet(reps);
  document.getElementById("skip-btn").onclick = () => skipExercise();
  document.getElementById("end-early").onclick = () => endEarly();
  document.getElementById("sub-btn").onclick = () => {
    const k = keyFor(day.id, base.id);
    if (isSub) delete store.profile.substitutions[k];
    else store.profile.substitutions[k] = base.sub.name;
    store.save();
    session.currentSets = []; session.setIdx = 0; session.side = null;
    persistSession(); renderExercise();
  };
}

// ---- rep-floor blocking popup (§11.4) ----
// Weight/goal change applies ONLY on acknowledgment; pending state is
// persisted so a reload re-shows the popup instead of bypassing it.
function repFloorPending({ day, base, ex, isSub, goal, weight, variation, continuation }) {
  let message, button;
  if (ex.load.kind === "assist" && typeof weight === "number") {
    message = `Below the minimum — need more help. Assist up to ${weight} lb. You've got this.`;
    button = "Got it — more help";
  } else if (variation) {
    message = `Below the minimum — too heavy for now. Easier: ${variation}. You've got this.`;
    button = "Got it";
  } else if (typeof weight === "number") {
    const suffix = ex.load.kind === "smith-plates" ? " lb plates"
      : ex.load.kind === "per-hand" ? " lb / hand" : " lb";
    message = `Below the minimum — that weight's too heavy. Dropping to ${weight}${suffix}. You've got this.`;
    button = "Got it — lower it";
  } else {
    message = "Below the minimum — that weight's too heavy. Dropping one step. You've got this.";
    button = "Got it — lower it";
  }
  return {
    kind: continuation.type === "finish" ? "finish" : "mid",
    message, button, dayId: day.id, exerciseId: base.id, isSub,
    goal, weight, continuation,
  };
}

function renderRepFloorModal() {
  const pending = store.profile.pendingRepFloor;
  if (!pending || document.getElementById("repfloor-modal")) return;
  stopRest();
  const overlay = document.createElement("div");
  overlay.id = "repfloor-modal";
  overlay.className = "modal-backdrop";
  overlay.innerHTML = `
    <div class="modal" role="alertdialog" aria-modal="true" aria-label="Weight too heavy">
      <p class="modal-text">${esc(pending.message)}</p>
      <button class="primary" id="repfloor-ack">${esc(pending.button)}</button>
    </div>`;
  document.body.appendChild(overlay);
  playSound("popup");
  // No dismiss path: backdrop tap, Escape, and back/popstate never close it.
  overlay.addEventListener("click", (e) => { if (e.target === overlay) e.preventDefault(); });
  overlay.addEventListener("keydown", (e) => { if (e.key === "Escape") e.preventDefault(); });
  document.addEventListener("keydown", repFloorEscape, true);
  window.addEventListener("popstate", repFloorPopstate);
  document.getElementById("repfloor-ack").onclick = acknowledgeRepFloor;
  document.getElementById("repfloor-ack").focus();
}
function repFloorEscape(e) {
  if (store.profile.pendingRepFloor && e.key === "Escape") e.preventDefault();
}
function repFloorPopstate() {
  if (store.profile.pendingRepFloor) renderRepFloorModal();
}

function acknowledgeRepFloor() {
  const pending = store.profile.pendingRepFloor;
  if (!pending) return;
  store.setGoal(pending.dayId, pending.exerciseId, pending.goal, pending.isSub);
  store.setWeight(pending.dayId, pending.exerciseId, pending.weight, pending.isSub);
  store.profile.pendingRepFloor = null;
  store.save();
  document.removeEventListener("keydown", repFloorEscape, true);
  window.removeEventListener("popstate", repFloorPopstate);
  document.getElementById("repfloor-modal")?.remove();
  const c = pending.continuation;
  if (c.type === "rest") {
    session.afterRest = c.afterRest;
    startRest(c.restSec);
  } else if (c.type === "toggle") {
    renderToggle();
  } else if (c.type === "finish") {
    finalizeEntry(c.entry, c.note, c.capable);
  }
}

function completeSet(reps) {
  const { day, base, ex, isSub, goal, weight } = currentContext();
  session.currentSets.push(reps);
  const totalUnits = ex.sets * (ex.perSide ? 2 : 1);
  const isFinalUnit = session.currentSets.length >= totalUnits;

  let continuation;
  if (isFinalUnit) {
    continuation = { type: "toggle" };
  } else {
    let restSec, nextSide = session.side, nextSet = session.setIdx;
    if (ex.perSide && session.side === "left") {
      restSec = ex.restBetweenLegsSec ?? ex.restSec;
      nextSide = "right";
    } else {
      restSec = ex.restSec;
      nextSet = session.setIdx + 1;
      nextSide = ex.perSide ? "left" : null;
    }
    continuation = { type: "rest", restSec, afterRest: { setIdx: nextSet, side: nextSide } };
  }

  // First-set breach fires immediately, before rest/next (§11.4).
  const firstUnits = ex.perSide ? 2 : 1;
  const firedKey = `${day.id}:${base.id}:${isSub ? "sub" : "main"}`;
  if (session.currentSets.length === firstUnits &&
      repFloorBreach({ ex, sets: session.currentSets, goal }).first &&
      !session.repFloorFired?.[firedKey]) {
    session.repFloorFired = { ...(session.repFloorFired || {}), [firedKey]: true };
    const a = repFloorAction({ ex, goal, weight });
    store.profile.pendingRepFloor = repFloorPending({
      day, base, ex, isSub, goal: a.goal, weight: a.weight,
      variation: a.variation, continuation,
    });
    persistSession();
    store.save();
    renderRepFloorModal();
    return;
  }

  if (continuation.type === "toggle") {
    session.phase = "toggle";
    persistSession();
    return renderToggle();
  }
  session.afterRest = continuation.afterRest;
  startRest(continuation.restSec);
}

function startRest(restSec) {
  session.phase = "rest";
  session.restDuration = restSec;
  session.restEndTs = Date.now() + restSec * 1000;
  persistSession();
  renderRest();
}

function stopRest() {
  app.onpointerdown = app.onpointerup = app.onpointercancel = app.onpointerleave = null;
  if (restTimer) { clearInterval(restTimer); restTimer = null; }
  if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
}

function finishRest(earlyExit) {
  const { base } = currentContext();
  if (earlyExit) {
    store.profile.restExitLog.push({ ts: Date.now(), exerciseId: base.id });
    store.save();
  }
  stopRest();
  if (!earlyExit) playSound("rest");
  if (navigator.vibrate) navigator.vibrate(200);
  document.body.classList.add("flash");
  setTimeout(() => document.body.classList.remove("flash"), 1600);
  const next = session.afterRest || { setIdx: session.setIdx, side: session.side };
  session.setIdx = next.setIdx; session.side = next.side;
  session.restEndTs = null; session.phase = "exercise";
  persistSession();
  renderExercise();
}

function renderRest() {
  const { ex } = currentContext();
  const total = session.restDuration || ex.restSec;
  const next = session.afterRest || {};
  const nextLabel = ex.perSide
    ? `Next: set ${(next.setIdx ?? session.setIdx) + 1} · ${next.side === "right" ? "Right" : "Left"}`
    : `Next: set ${(next.setIdx ?? session.setIdx) + 1} of ${ex.sets}`;
  app.innerHTML = `
    <p class="center goal">Rest 🦋</p>
    <div class="ring" id="ring">
      <svg width="210" height="210" viewBox="0 0 210 210" aria-hidden="true">
        <circle cx="105" cy="105" r="96" fill="none" stroke="var(--surface-2)" stroke-width="17"/>
        <circle id="ring-arc" cx="105" cy="105" r="96" fill="none" stroke="var(--accent-2)" stroke-width="17"
          stroke-linecap="round" stroke-dasharray="603" stroke-dashoffset="0" transform="rotate(-90 105 105)"/>
      </svg>
      <div class="ring-inner"><div class="timer-num" id="timer">--</div></div>
    </div>
    <div class="butterfly-anim" data-testid="butterfly-animation">
      <img draggable="false" src="assets/michi-rest-butterfly.webp" alt="Michi resting with butterflies">
      <span class="butterfly b1"></span><span class="butterfly b2"></span><span class="butterfly b3"></span><span class="butterfly b4"></span><span class="butterfly b5"></span>
    </div>
    <p class="center goal">${esc(nextLabel)}</p>
    <button type="button" id="hold-exit" class="hold-exit" aria-label="Hold 3 seconds to exit rest">
      <span class="hold-label">Hold 3s to exit</span>
      <span class="longpress" aria-hidden="true"><span id="lp-bar"></span></span>
    </button>`;
  if (navigator.wakeLock) navigator.wakeLock.request("screen").then((l) => { wakeLock = l; }).catch(() => {});

  const tickRest = () => {
    const remain = restRemainingSec(session.restEndTs, Date.now());
    const el = document.getElementById("timer");
    if (!el) return stopRest();
    if (el.textContent !== String(remain)) {
      el.textContent = remain;
      const frac = total ? remain / total : 0;
      document.getElementById("ring-arc").style.strokeDashoffset = String(603 * (1 - frac));
    }
    if (remain <= 0) finishRest(false);
  };
  tickRest();
  stopRestIntervalOnly();
  restTimer = setInterval(tickRest, 250);

  // Hold-to-exit: dedicated button only (never whole-screen, so a hold
  // cannot fire through other screens), full continuous 3s, iPhone-safe:
  // no selection/callout/drag, pointer capture, multi-touch ignored.
  const holdBtn = document.getElementById("hold-exit");
  const bar = document.getElementById("lp-bar");
  let lpStart = null, lpRaf = null, lpPointerId = null;
  const lpCancel = () => {
    lpStart = null; lpPointerId = null;
    if (lpRaf) cancelAnimationFrame(lpRaf);
    lpRaf = null; bar.style.width = "0";
    holdBtn.classList.remove("holding");
  };
  const lpTick = () => {
    if (!lpStart) return;
    const frac = (Date.now() - lpStart) / 3000;
    bar.style.width = `${Math.min(100, frac * 100)}%`;
    if (frac >= 1) { lpCancel(); finishRest(true); return; }
    lpRaf = requestAnimationFrame(lpTick);
  };
  holdBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (lpPointerId !== null) return; // ignore second finger
    lpPointerId = e.pointerId;
    try { holdBtn.setPointerCapture(e.pointerId); } catch {}
    lpStart = Date.now();
    holdBtn.classList.add("holding");
    lpTick();
  });
  const lpEnd = (e) => {
    if (e.pointerId !== lpPointerId) return;
    e.preventDefault();
    lpCancel();
  };
  holdBtn.addEventListener("pointermove", (e) => {
    if (e.pointerId !== lpPointerId) return;
    const r = holdBtn.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) lpCancel();
  });
  holdBtn.addEventListener("pointerup", lpEnd);
  holdBtn.addEventListener("pointercancel", lpEnd);
  holdBtn.addEventListener("pointerleave", lpEnd);
  holdBtn.addEventListener("contextmenu", (e) => e.preventDefault());
  holdBtn.addEventListener("selectstart", (e) => e.preventDefault());
  holdBtn.addEventListener("dragstart", (e) => e.preventDefault());
  // a plain tap/click must never exit
  holdBtn.addEventListener("click", (e) => e.preventDefault());
}
function stopRestIntervalOnly() { if (restTimer) { clearInterval(restTimer); restTimer = null; } }

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && session?.phase === "rest" && session.restEndTs) {
    if (Date.now() >= session.restEndTs) finishRest(false);
    else renderRest();
  }
});

// Toggle screen after final set: balance / RPE / no-rotation, blocks advance.
function toggleNeeded(ex) {
  if (ex.progression.type === "load-first") return { kind: "balance", q: "Balance solid on both legs?" };
  if (ex.progression.type === "rdl-range") return { kind: "rpe", q: "Felt easy? (RPE ≤ 7)" };
  if (ex.id === "pallof-press") return { kind: "noRotation", q: "Hips stayed square?" };
  return null;
}

function renderToggle() {
  const { ex } = currentContext();
  const t = toggleNeeded(ex);
  if (!t) return finishExercise({});
  session.phase = "toggle"; persistSession();
  app.innerHTML = `
    <h1 class="center">${esc(ex.name)}</h1>
    <p class="display" style="font-size:32px">${esc(t.q)}</p>
    <button class="primary" id="toggle-yes">Yes ✓</button>
    <button id="toggle-skip">Skip</button>`;
  document.getElementById("toggle-yes").onclick = () => finishExercise({ [t.kind]: true });
  document.getElementById("toggle-skip").onclick = () => finishExercise({ [t.kind]: false });
}

function finishExercise(flags) {
  const { day, base, ex, isSub, goal, weight } = currentContext();
  const date = todayStr();
  if (flags.balance !== undefined) store.profile.balanceConfirmed[base.id] = !!flags.balance;
  if (flags.rpe !== undefined) store.profile.rpeFlags[`${date}:${base.id}`] = !!flags.rpe;
  if (flags.noRotation !== undefined) store.profile.noRotationFlags[`${date}:${base.id}`] = !!flags.noRotation;
  if (flags.balance === undefined && store.profile.balanceConfirmed[base.id]) flags.balance = true;

  const prior = countPriorCompleted(store.profile.history, base.id);
  const firedKey = `${day.id}:${base.id}:${isSub ? "sub" : "main"}`;
  const result = applyProgression({
    ex, goal, weight, sets: session.currentSets, flags, priorCompleted: prior,
    repFloorAlreadyFired: !!session.repFloorFired?.[firedKey],
  });
  const entry = {
    exerciseId: base.id, name: ex.name, sets: [...session.currentSets],
    unit: ex.unit, weight, substituted: isSub, skipped: false, note: result.note,
  };

  // Rep-floor at session end (strikes / fallback): blocking popup before
  // next exercise; goal/weight persist only on acknowledgment.
  if (result.repFloor) {
    store.profile.pendingRepFloor = repFloorPending({
      day, base, ex, isSub, goal: result.goal, weight: result.weight,
      variation: result.repFloor.variation,
      continuation: { type: "finish", entry, note: result.note, capable: result.capable },
    });
    persistSession();
    store.save();
    renderRepFloorModal();
    return;
  }

  store.setGoal(day.id, base.id, result.goal, isSub);
  if (result.weight !== weight) store.setWeight(day.id, base.id, result.weight, isSub);
  if (ex.progression.type === "load-first" && result.weight !== weight)
    delete store.profile.balanceConfirmed[base.id];
  store.save();
  finalizeEntry(entry, result.note, result.capable);
}

function finalizeEntry(entry, note, capable) {
  session.entries[entry.exerciseId] = entry;
  session.advances.push(`${entry.name}: ${note}`);
  if (capable) celebrateNext = true;
  advanceExercise();
}

function skipExercise() {
  const { day, base, ex, isSub, weight } = currentContext();
  store.profile.skips.push({ date: todayStr(), exerciseId: base.id });
  store.save();
  session.entries[base.id] = {
    exerciseId: base.id, name: ex.name, sets: [...session.currentSets],
    unit: ex.unit, weight, substituted: isSub, skipped: true, note: "skipped",
  };
  advanceExercise();
}

function advanceExercise() {
  const day = dayById(session.day);
  session.exerciseIdx += 1;
  session.setIdx = 0; session.side = null; session.currentSets = [];
  session.restEndTs = null;
  if (session.exerciseIdx >= day.exercises.length) {
    if (!day.finisher) return completeSession(false);
    session.phase = "finisher"; persistSession(); return renderFinisher();
  }
  session.phase = "exercise"; persistSession(); renderExercise();
}

function renderFinisher() {
  const day = dayById(session.day);
  if (!day.finisher) return completeSession(false);
  session.phase = "finisher"; persistSession();
  app.innerHTML = `
    ${burstHtml()}
    <h1>Finisher</h1>
    <div class="card"><h2>${esc(day.finisher.name)}</h2>
    <p>${day.finisher.durationMin[0]}–${day.finisher.durationMin[1]} min</p></div>
    <details><summary>Details</summary><div class="details-body">
      <p class="cue">${esc(day.finisher.cue)}</p>
    </div></details>
    <button class="primary" id="fin-done">Done ✓</button>
    <button id="fin-skip">Skip</button>`;
  document.getElementById("fin-done").onclick = () => completeSession(false);
  document.getElementById("fin-skip").onclick = () => completeSession(false);
}

function recordHistory() {
  const entries = Object.values(session.entries).map((e) => ({
    exerciseId: e.exerciseId, sets: e.sets, unit: e.unit,
    weight: e.weight, substituted: e.substituted, skipped: e.skipped,
  }));
  store.profile.history.push({ date: todayStr(), day: session.day, entries });
}

function completeSession(partial) {
  const summary = {
    day: session.day, entries: Object.values(session.entries),
    advances: session.advances, partial,
  };
  recordHistory();
  if (partial) {
    store.profile.partials.push({
      date: todayStr(), day: session.day,
      completedExerciseIds: summary.entries.filter((e) => !e.skipped).map((e) => e.exerciseId),
    });
  }
  store.save();
  clearSession();
  renderDone(summary);
}

function endEarly() { completeSession(true); }

function renderDone(summary) {
  stopRest();
  playSound("celebrate");
  celebrateNext = true;
  app.innerHTML = `
    <img draggable="false" class="hero" src="assets/michi-done.webp" alt="Michi celebrating">
    <div class="display">workout done, good job ${esc(person.displayName)} 🦋</div>
    ${burstHtml(false)}
    ${summary.partial ? `<p class="center muted">Partial — logged</p>` : ""}
    <div class="card">
      ${summary.entries.map((e) => `<p>${e.skipped ? "⏭" : "✓"} ${esc(e.name)}</p>`).join("") || "<p>Nothing logged</p>"}
    </div>
    <details><summary>Details</summary><div class="details-body">
      ${summary.entries.map((e) => `<p>${esc(e.name)}${e.substituted ? " (sub)" : ""}${e.skipped ? " — skipped" : ` — ${e.sets.join(", ")}${e.unit === "seconds" ? "s" : ""}`}</p>`).join("")}
      ${summary.advances.map((a) => `<p class="goal">${esc(a)}</p>`).join("")}
    </div></details>
    <button class="primary" id="back-routine">Routine</button>`;
  document.getElementById("back-routine").onclick = renderRoutine;
}

function renderSetup() {
  stopRest();
  app.innerHTML = `
    <h1>Setup</h1>
    <div class="card">
      <p class="goal">Install Michi Gym BEFORE your first workout — Safari and the home-screen app keep separate data on iPhone.</p>
      <ol>
        <li>Open rafi-chow.github.io/michi-gym in Safari.</li>
        <li>Tap ⋯ → Share (older iOS: Share icon).</li>
        <li>Tap Add to Home Screen (missing? Edit Actions → add it).</li>
        <li>Open as Web App on, name: Michi Gym, tap Add.</li>
        <li>Open Michi Gym from your home screen from now on.</li>
      </ol>
      <p class="muted">Progress lives on this phone. Backup below moves it between Safari and the app.</p>
    </div>
    <h2>Backup</h2>
    <textarea id="backup-text" aria-label="Backup JSON" placeholder="Paste backup here to import"></textarea>
    <div class="row">
      <button id="export-btn">Export</button>
      <button id="import-btn">Import</button>
    </div>
    <p class="muted" id="backup-msg"></p>
    <button id="switch-profile-setup">Switch profile (${esc(person.displayName)})</button>
    <button id="sound-toggle">Sound: ${store.state.soundOn ? "On 🔊" : "Off 🔇"}</button>
    <button id="replay-onboarding">How it works ▶</button>
    <button id="update-app">Update app</button>
    <button class="quiet" id="reset-progress">Reset progress</button>
    <button class="quiet" id="back">Back</button>`;
  const text = document.getElementById("backup-text");
  const msg = document.getElementById("backup-msg");
  document.getElementById("export-btn").onclick = () => {
    text.value = exportState(store.state);
    msg.textContent = "Copy it somewhere safe.";
  };
  document.getElementById("switch-profile-setup").onclick = renderPicker;
  document.getElementById("import-btn").onclick = () => {
    try {
      const legacy = JSON.parse(text.value)?.version === 1;
      if (legacy && !confirm("Old backup: Rafi progress will reset. Import?")) return;
      store.replace(importState(text.value));
      person = routine.people.find((p) => p.id === store.state.activeProfile) || person;
      session = store.profile.inProgress;
      msg.textContent = legacy ? "Import complete — Rafi progress reset ✓" : "Import complete ✓";
      if (store.profile.pendingRepFloor) renderRepFloorModal();
    } catch (err) {
      msg.textContent = err.message;
    }
  };
  document.getElementById("sound-toggle").onclick = () => {
    store.state.soundOn = !store.state.soundOn;
    store.save();
    renderSetup();
  };
  document.getElementById("replay-onboarding").onclick = () => renderOnboarding("setup");
  document.getElementById("update-app").onclick = async () => {
    // Force fresh version: drop caches + service workers, keep localStorage progress.
    try {
      if ("caches" in window)
        await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
      if ("serviceWorker" in navigator)
        await Promise.all((await navigator.serviceWorker.getRegistrations())
          .map((r) => r.unregister()));
    } catch { /* reload anyway */ }
    location.reload();
  };
  document.getElementById("reset-progress").onclick = () => {
    if (!confirm(`Reset ${person.displayName} progress?`)) return;
    store.resetActiveProfile();
    session = null;
    location.reload();
  };
  document.getElementById("back").onclick = renderWelcome;
}


// ---- onboarding: ~27s animated sequence + Voice B narration ----
const ONBOARD_BEATS = [
  { at: 0,    caption: "Start at the low number — say 9 reps", goal: 9, reps: 9, sets: [null, null, null], weight: 40, last: "" },
  { at: 4.5,  caption: "Do all your sets", goal: 9, reps: 9, sets: [9, 9, 9], weight: 40, last: "" },
  { at: 8.5,  caption: "Hit it every set? Next time +1", goal: 10, reps: 10, sets: [10, 10, 10], weight: 40, last: "Last: 9, 9, 9" },
  { at: 13,   caption: "Climb to the top of the range", goal: 11, reps: 11, sets: [11, 11, 11], weight: 40, last: "Last: 10, 10, 10" },
  { at: 17.5, caption: "Weight goes up, goal resets", goal: 9, reps: 9, sets: [null, null, null], weight: 45, last: "Last: 11, 11, 11" },
  { at: 22,   caption: "Too heavy? The app tells you and drops the weight", goal: 9, reps: 7, sets: [7, null, null], weight: 40, last: "" },
];
const ONBOARD_END = 26.8;
let onboardTimer = null, onboardAudio = null;
function stopOnboarding() {
  if (onboardTimer) { clearInterval(onboardTimer); onboardTimer = null; }
  if (onboardAudio) { try { onboardAudio.pause(); } catch {} onboardAudio = null; }
}
function renderOnboarding(returnTo = "welcome") {
  stopRest(); stopOnboarding();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let beat = -1, playing = false, startTs = 0, pausedAt = 0;
  app.innerHTML = `
    <div class="onboard">
      <div class="display" style="font-size:30px">how it works 🦋</div>
      <div class="mock" aria-hidden="true">
        <p class="mock-goal">3 × <span class="hl" id="ob-low">9</span>–11</p>
        <p class="mock-last" id="ob-last"></p>
        <div class="set-rows" id="ob-sets">${[1, 2, 3].map((n) =>
          `<div class="set-row" id="ob-set-${n}"><span>${n}</span></div>`).join("")}</div>
        <div class="mock-reps" id="ob-reps">9</div>
        <p class="mock-weight" id="ob-weight">40 lb</p>
      </div>
      <p class="caption" id="ob-caption" aria-live="polite"></p>
      <div class="dots" id="ob-dots">${ONBOARD_BEATS.map(() => "<span></span>").join("")}</div>
      <button class="primary" id="ob-play">▶ Play</button>
      <div class="row">
        <button id="ob-mute" aria-label="Mute narration">🔊 Voice</button>
        <button class="quiet" id="ob-skip">Skip</button>
      </div>
      <audio id="ob-audio" src="assets/onboarding-narration.mp3" preload="auto"></audio>
    </div>`;
  const audio = document.getElementById("ob-audio");
  onboardAudio = audio;
  const el = (id) => document.getElementById(id);
  function showBeat(i) {
    if (i === beat) return;
    beat = i;
    const b = ONBOARD_BEATS[i];
    el("ob-caption").textContent = b.caption;
    el("ob-low").textContent = b.goal;
    el("ob-last").textContent = b.last;
    const repsEl = el("ob-reps");
    repsEl.textContent = b.reps;
    repsEl.classList.remove("pop"); void repsEl.offsetWidth; repsEl.classList.add("pop");
    const wEl = el("ob-weight");
    if (wEl.textContent !== `${b.weight} lb`) {
      wEl.textContent = `${b.weight} lb`;
      wEl.classList.remove("pop"); void wEl.offsetWidth; wEl.classList.add("pop");
    }
    b.sets.forEach((v, j) => {
      const row = el(`ob-set-${j + 1}`);
      // stagger set check-offs within the beat
      setTimeout(() => {
        if (!document.body.contains(row)) return;
        row.className = `set-row ${v === null ? "" : "done pop"}`;
        row.innerHTML = `<span>${v === null ? j + 1 : `✓ ${v}`}</span>`;
      }, reduced ? 0 : j * 450);
    });
    [...el("ob-dots").children].forEach((d, j) => d.classList.toggle("on", j <= i));
  }
  function finish() {
    stopOnboarding();
    store.profile.onboarded = true;
    store.save();
    if (returnTo === "setup") renderSetup(); else renderWelcome();
  }
  function endCard() {
    stopOnboarding();
    el("ob-caption").textContent = "Just follow the numbers. You've got this, Michi 🦋";
    const play = el("ob-play");
    play.textContent = "Start ✓";
    play.onclick = finish;
    el("ob-skip").textContent = "Done";
  }
  function tickOnboard() {
    const t = Math.max(audio.currentTime || 0, (Date.now() - startTs) / 1000);
    let i = 0;
    ONBOARD_BEATS.forEach((b, j) => { if (t >= b.at) i = j; });
    showBeat(i);
    if (t >= ONBOARD_END) endCard();
  }
  el("ob-play").onclick = () => {
    if (reduced) { // stepped captions, tap Next
      const next = Math.min(ONBOARD_BEATS.length - 1, beat + 1);
      showBeat(next);
      el("ob-play").textContent = next >= ONBOARD_BEATS.length - 1 ? "Start ✓" : "Next";
      if (next >= ONBOARD_BEATS.length - 1) el("ob-play").onclick = finish;
      return;
    }
    if (playing) return;
    playing = true;
    el("ob-play").textContent = "Playing…";
    el("ob-play").disabled = true;
    startTs = Date.now() - pausedAt * 1000;
    audio.currentTime = pausedAt;
    audio.play().catch(() => { /* captions carry it muted/blocked */ });
    showBeat(0);
    onboardTimer = setInterval(tickOnboard, 200);
  };
  el("ob-mute").onclick = () => {
    audio.muted = !audio.muted;
    el("ob-mute").textContent = audio.muted ? "🔇 Voice" : "🔊 Voice";
  };
  el("ob-skip").onclick = finish;
  document.addEventListener("visibilitychange", function onVis() {
    if (!document.body.contains(audio)) {
      document.removeEventListener("visibilitychange", onVis);
      return;
    }
    if (document.hidden && playing) {
      pausedAt = (!audio.paused && audio.currentTime > 0)
        ? audio.currentTime : (Date.now() - startTs) / 1000;
      try { audio.pause(); } catch {}
      if (onboardTimer) { clearInterval(onboardTimer); onboardTimer = null; }
      playing = false;
      const play = el("ob-play");
      if (play) { play.disabled = false; play.textContent = "▶ Play"; }
    }
  });
  showBeat(0);
  if (reduced) el("ob-play").textContent = "Next";
}

async function boot() {
  const res = await fetch("routine-kriti.json");
  routine = await res.json();
  person = routine.people.find((p) => p.id === store.state.activeProfile) || routine.people[0];
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  window.__michi = { store, get session() { return session; }, get person() { return person; }, routine,
    get audioCreated() { return !!audioCtx; } };
  new MutationObserver(() => {
    // Restart screen-in in a separate task: the old remove/offsetWidth/add
    // forced a synchronous layout inside the click task (>50ms long tasks
    // at 4x throttle). Removing now and re-adding via MessageChannel
    // restarts the CSS animation without the reflow.
    app.classList.remove("screen-in");
    const ch = new MessageChannel();
    ch.port1.onmessage = () => app.classList.add("screen-in");
    ch.port2.postMessage(null);
  }).observe(app, { childList: true });
  if (!store.state.activeProfile) renderPicker();
  else if (!store.profile.onboarded) renderOnboarding("welcome");
  else renderWelcome();
  if (store.state.activeProfile && store.profile.pendingRepFloor) renderRepFloorModal();
  preloadImages(["assets/michi-rest-butterfly.webp", "assets/michi-done.webp"]);
}
boot();
