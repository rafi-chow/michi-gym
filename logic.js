// Pure progression + storage logic. Imported by app.js (browser) and node tests.
export const STORAGE_KEY = "michi-gym-state-v1";

export const PROFILE_FIELDS = [
  "weights", "goals", "history", "restExitLog", "inProgress", "skips",
  "partials", "substitutions", "balanceConfirmed", "rpeFlags",
  "noRotationFlags", "migrations", "pendingRepFloor", "onboarded",
];
const OBJECT_FIELDS = ["weights", "goals", "substitutions", "balanceConfirmed",
  "rpeFlags", "noRotationFlags", "migrations"];
const ARRAY_FIELDS = ["history", "restExitLog", "skips", "partials"];

export function defaultProfile(onboarded = false) {
  return {
    weights: {}, goals: {}, history: [], restExitLog: [], inProgress: null,
    skips: [], partials: [], substitutions: {}, balanceConfirmed: {},
    rpeFlags: {}, noRotationFlags: {}, migrations: {}, pendingRepFloor: null,
    onboarded,
  };
}

// v2: one state object, per-profile namespaces, global soundOn (spec §2).
// Kriti fields are mirrored top-level on every save so v7 code (rollback)
// still reads her progress; v2 code ignores the mirrors (spec §3).
export function defaultState() {
  const state = {
    version: 2, activeProfile: null, soundOn: true,
    profiles: { kriti: defaultProfile(false), rafi: defaultProfile(true) },
  };
  syncMirrors(state);
  return state;
}

export function syncMirrors(state) {
  for (const f of PROFILE_FIELDS) state[f] = state.profiles.kriti[f];
  return state;
}

export const keyFor = (dayId, exerciseId, sub = false) =>
  `${dayId}:${exerciseId}${sub ? ":sub" : ""}`;

export function initGoal(ex) {
  return {
    goalReps: ex.repRange[0],
    goalSeconds: ex.unit === "seconds" ? ex.repRange[0] : null,
    tempoStep: 0,
    capable: false,
    strikes: 0,
    graceNext: false,
    dwellRequired: false,
    dwellCapableCount: 0,
    holdSessionsLeft: 0,
    downFromWeight: null,
    easierVariation: null,
  };
}

// Tempo steps before terminal +2 phase, by exercise id (plan §6 / schema.md).
const TEMPO_MAX_STEPS = {
  "reverse-crunch": 2,
  "captains-chair-knee-raise": 2,
  "dead-bug": 1,
};
export const tempoMaxSteps = (ex) => TEMPO_MAX_STEPS[ex.id] ?? 2;

export function isCapable(sets, goal, unit) {
  if (!sets.length) return false;
  const target = unit === "seconds" ? goal.goalSeconds : goal.goalReps;
  return sets.every((v) => v >= target);
}

export function repCap(ex, goal) {
  const high = ex.repRange[1];
  if (ex.unit === "seconds") return Math.max(high, goal?.goalSeconds ?? high);
  return Math.max(high, goal?.goalReps ?? high);
}

// Stepper floor: range bottom (per-side and seconds alike; tempo-terminal
// goals rise above the range, floor stays at the bottom). A legacy goal
// below the bottom keeps its own value as floor so it stays loggable.
export function repFloorValue(ex, goal) {
  const low = ex.repRange[0];
  const target = ex.unit === "seconds" ? goal?.goalSeconds : goal?.goalReps;
  return Math.min(low, target ?? low);
}

export function lastSetsFor(history, { dayId, exerciseId, substituted, unit } = {}) {
  for (let i = (history?.length ?? 0) - 1; i >= 0; i--) {
    const s = history[i];
    if (!s || s.day !== dayId) continue;
    const e = (s.entries || []).find((x) =>
      x && x.exerciseId === exerciseId &&
      !!x.substituted === !!substituted &&
      !x.skipped &&
      Array.isArray(x.sets) && x.sets.length > 0 &&
      (unit === undefined || x.unit === unit));
    if (e) return { date: s.date, sets: [...e.sets], unit: e.unit, weight: e.weight };
  }
  return null;
}

const normalizeGoal = (ex, goal) => ({ ...initGoal(ex), ...goal });

// Easier variation named in the rep-floor popup (bodyweight / seconds /
// already-lightest load). Keyed by exercise id, generic fallback.
const EASIER_VARIATION = {
  "reverse-crunch": "bend knees, smaller curl",
  "captains-chair-knee-raise": "bent knees, shorter range",
  "dead-bug": "one limb at a time",
  "smith-split-squat": "hand support",
};
export const easierVariation = (ex) =>
  ex.unit === "seconds" ? "knees-down plank"
  : ex.name === "High step-up" ? "lower step"
  : EASIER_VARIATION[ex.id] || "easier variation";

const isBodyweight = (ex) =>
  ex.load?.kind !== "assist" && (
  ex.progression.type === "bodyweight-tempo" ||
  ex.load?.kind === "bodyweight" ||
  !ex.weightStep);

/**
 * Rep-floor down action (D5): one step down + goal reset to range bottom,
 * or tempo step-back / easier variation for bodyweight & seconds.
 * Pure: returns {goal, weight, variation} — caller (popup ack) persists.
 */
export function repFloorAction({ ex, goal, weight }) {
  const g = normalizeGoal(ex, goal);
  const [low] = ex.repRange;
  const fromWeight = typeof weight === "number" ? weight : null;
  let w = weight;
  let variation = null;
  if (ex.unit === "seconds") {
    variation = easierVariation(ex);
    g.goalSeconds = low;
    g.tempoStep = Math.max(0, g.tempoStep - 1);
  } else if (isBodyweight(ex)) {
    variation = easierVariation(ex);
    g.tempoStep = Math.max(0, g.tempoStep - 1);
    g.goalReps = low;
  } else if (ex.load?.kind === "assist") {
    // Inverse: below minimum means MORE assistance (spec §4).
    w = typeof weight === "number" ? weight + ex.weightStep : null;
    g.goalReps = low;
  } else {
    w = typeof weight === "number" ? Math.max(0, weight - ex.weightStep) : null;
    g.goalReps = low;
    if (w === weight) variation = easierVariation(ex); // already lightest
  }
  // Oscillation: second down from the same load -> 4-session hold at lower load.
  if (fromWeight !== null && g.downFromWeight === fromWeight) g.holdSessionsLeft = 4;
  if (fromWeight !== null) g.downFromWeight = fromWeight;
  g.dwellRequired = true;
  g.dwellCapableCount = 0;
  g.strikes = 0;
  g.graceNext = false;
  g.capable = false;
  g.easierVariation = variation;
  return { goal: g, weight: w, variation };
}

// First-set breach (perSide: either side of set 1) vs later-set breach.
// Reconciliation with the stepper floor: the UI cannot log below the range
// bottom, so the popup fires when a set is logged below the CURRENT GOAL
// while goal > bottom (e.g. goal 11, logged floor 10 = too heavy, weight
// drops). At goal == bottom, logging the floor is capable and no popup
// fires; a too-heavy load surfaces next session, when goal has risen +1
// and logging the floor again breaches. Below-bottom values (legacy /
// imported sets) still breach, threshold never below the bottom.
export function repFloorBreach({ ex, sets, goal }) {
  const [low] = ex.repRange;
  const target = ex.unit === "seconds" ? goal?.goalSeconds : goal?.goalReps;
  const minimum = Math.max(low, target ?? low);
  const firstUnits = ex.perSide ? 2 : 1;
  return {
    first: sets.slice(0, firstUnits).some((v) => v < minimum),
    later: sets.slice(firstUnits).some((v) => v < minimum),
    minimum,
  };
}

/**
 * Apply one session's progression.
 * ex: exercise or sub object (needs repRange, unit, weightStep, progression.type, id?)
 * goal: current goal state; weight: current load value (number|null)
 * sets: flat array of actual reps/seconds (perSide: both sides included)
 * flags: {balance, rpe, noRotation} booleans confirmed this session
 * priorCompleted: prior completed non-substituted non-skipped sessions (load-first)
 * repFloorAlreadyFired: first-set popup already applied mid-session
 * Returns {goal, weight, capable, note, repFloor}
 * repFloor non-null => caller must show blocking popup and persist
 * goal/weight ONLY on acknowledgment.
 */
export function applyProgression({ ex, goal, weight, sets, flags = {}, priorCompleted = 0, repFloorAlreadyFired = false }) {
  const g = normalizeGoal(ex, goal);
  let w = weight;
  const [low, high] = ex.repRange;
  const capable = isCapable(sets, g, ex.unit);
  g.capable = capable;
  const ret = (note, repFloor = null, cap = capable) =>
    ({ goal: g, weight: w, capable: cap, note, repFloor });

  // ---- rep-floor (D5) ----
  const breach = repFloorBreach({ ex, sets, goal: g });
  const grace = g.graceNext;
  g.graceNext = false; // grace session consumed either way
  if (breach.first && !repFloorAlreadyFired) {
    const a = repFloorAction({ ex, goal: g, weight: w });
    Object.assign(g, a.goal); w = a.weight;
    return ret(ex.load?.kind === "assist" ? `below minimum ${breach.minimum} — assist up to ${w}, goal back to ${low}` : `below minimum ${breach.minimum} — weight down to ${w}, goal back to ${low}`,
      { trigger: "first-set", newWeight: w, variation: a.variation, minimum: breach.minimum }, false);
  }
  if (breach.later && !grace) {
    g.strikes += 1;
    if (g.strikes >= 2) {
      const a = repFloorAction({ ex, goal: g, weight: w });
      Object.assign(g, a.goal); w = a.weight;
      return ret(ex.load?.kind === "assist" ? `below minimum ${breach.minimum} twice — assist up to ${w}, goal back to ${low}` : `below minimum ${breach.minimum} twice — weight down to ${w}, goal back to ${low}`,
        { trigger: "strikes", newWeight: w, variation: a.variation, minimum: breach.minimum }, false);
    }
    return ret(`below minimum ${breach.minimum} — strike 1, same goal next time`, null, false);
  }
  if (!breach.first && !breach.later) g.strikes = 0;
  if (!capable) return ret("not capable yet — same goal next time");

  const type = ex.progression.type;

  // Dwell / hold gating for weight increases after a rep-floor down.
  // Returns a hold result, or null when the increase may proceed.
  const increaseGate = (atTop) => {
    if (g.holdSessionsLeft > 0) {
      g.holdSessionsLeft -= 1;
      return ret(`capable — holding this weight (${g.holdSessionsLeft} hold sessions left)`);
    }
    if (g.dwellRequired) {
      if (!atTop) { g.dwellCapableCount = 0; return null; }
      g.dwellCapableCount += 1;
      if (g.dwellCapableCount < 2)
        return ret("capable at top — one more capable session before weight up");
      g.dwellRequired = false; g.dwellCapableCount = 0;
    }
    return null;
  };
  const weightUp = (newWeight, note) => {
    w = newWeight;
    g.goalReps = low;
    g.graceNext = true; // post-increase grace session
    g.strikes = 0;
    g.easierVariation = null;
    return ret(note);
  };

  // Seconds progression (plank subs): +5s to top, then tempo/hold step.
  if (ex.unit === "seconds") {
    if (g.goalSeconds < high) {
      g.goalSeconds = Math.min(high, g.goalSeconds + 5);
      return ret(`capable — goal now ${g.goalSeconds}s`);
    }
    g.tempoStep += 1;
    g.easierVariation = null;
    return ret(`capable — hold step ${g.tempoStep}`);
  }

  // Pallof: double + no-rotation condition; unconfirmed holds goal/weight.
  if (ex.id === "pallof-press" && !flags.noRotation) {
    return ret("reps hit but no-rotation not confirmed — goal holds", null, false);
  }

  switch (type) {
    case "double":
    case "leg-press-10": {
      if (g.goalReps < high) {
        increaseGate(false);
        g.goalReps += 1;
        return ret(`capable — goal now ${g.goalReps} reps`);
      }
      const held = increaseGate(true);
      if (held) return held;
      if (ex.load?.kind === "assist") {
        if (typeof w === "number" && w > 0) {
          const nw = Math.max(0, w - ex.weightStep);
          return weightUp(nw, `capable at top — assist down to ${nw}, goal back to ${low}`);
        }
        g.goalReps = Math.max(high, g.goalReps) + 1;
        g.easierVariation = null;
        return ret(`unassisted — goal now ${g.goalReps} reps`);
      }
      const nw = typeof w === "number" ? w + ex.weightStep : w;
      return weightUp(nw, `capable at top — weight up to ${nw}, goal back to ${low}`);
    }
    case "rdl-range": {
      if (g.goalReps < high) {
        increaseGate(false);
        g.goalReps += 1;
        return ret(`capable — goal now ${g.goalReps} reps`);
      }
      const held = increaseGate(true);
      if (held) return held;
      const step = flags.rpe ? 5 : 2.5;
      const nw = typeof w === "number" ? w + step : w;
      return weightUp(nw, `capable at top — +${step} lb/hand to ${nw}, goal back to ${low}`);
    }
    case "load-first": {
      const loaded = typeof w === "number" && w > 0;
      if (!loaded) {
        if (flags.balance && priorCompleted >= 1) {
          return weightUp(10, "balance solid — add 10 lb/hand, goal resets to 8");
        }
        g.goalReps = low;
        return ret("capable — goal holds at 8 until balance confirmed (week 2+)");
      }
      if (g.goalReps < high) {
        increaseGate(false);
        g.goalReps += 1;
        return ret(`capable — goal now ${g.goalReps} reps`);
      }
      const held = increaseGate(true);
      if (held) return held;
      return weightUp(w + 5, `capable at top — weight up to ${w + 5} lb/hand, goal back to ${low}`);
    }
    case "bodyweight-tempo": {
      const maxSteps = tempoMaxSteps(ex);
      if (g.tempoStep >= maxSteps) {
        g.goalReps += 2;
        g.easierVariation = null;
        return ret(`capable — terminal phase, goal now ${g.goalReps} reps`);
      }
      if (g.goalReps < high) {
        g.goalReps += 1;
        return ret(`capable — goal now ${g.goalReps} reps`);
      }
      g.tempoStep += 1;
      g.goalReps = low;
      g.easierVariation = null;
      return ret(`capable at top — tempo step ${g.tempoStep}, goal back to ${low}`);
    }
    default:
      return ret("unknown progression type");
  }
}

export function countPriorCompleted(history, exerciseId) {
  let n = 0;
  for (const session of history || []) {
    for (const e of session.entries || []) {
      if (e.exerciseId === exerciseId && !e.skipped && !e.substituted && e.sets?.length) n += 1;
    }
  }
  return n;
}

export const restRemainingSec = (restEndTs, now) =>
  Math.max(0, Math.ceil((restEndTs - now) / 1000));

// ---- v2 machine-switch migration (§11.5, idempotent) ----
// [oldKey, newKey, startLoad, rangeBottom, newSubName]
const V2_REMAP = [
  ["monday:dumbbell-curl", "monday:bicep-curl-machine", 25, 10, "Cable curl"],
  ["monday:cable-crunch", "monday:ab-crunch-machine", 30, 10, "Cable crunch"],
  ["friday:cable-crunch", "friday:ab-crunch-machine", 30, 10, "Cable crunch"],
  ["wednesday:dumbbell-hip-thrust", "wednesday:smith-hip-thrust", 25, 12, "Dumbbell hip thrust"],
  ["wednesday:split-squat", "wednesday:smith-split-squat", 0, 8, "High step-up"],
  ["wednesday:triceps-pushdown", "wednesday:tricep-extension-machine", 25, 10, "Cable triceps pushdown"],
];

export function migrateState(input) {
  const state = validateState(input, { tolerant: true });
  const kriti = state.profiles.kriti;
  if (kriti.migrations?.v2Machine !== true) {
    for (const [oldKey, newKey, startLoad, low, newSubName] of V2_REMAP) {
      for (const suffix of ["", ":sub"]) {
        const o = oldKey + suffix, n = newKey + suffix;
        if (o in kriti.weights || o in kriti.goals) {
          kriti.weights[n] = startLoad;
          kriti.goals[n] = {
            goalReps: low, goalSeconds: null, tempoStep: 0, capable: false,
            strikes: 0, graceNext: false, dwellRequired: false,
            dwellCapableCount: 0, holdSessionsLeft: 0, downFromWeight: null,
            easierVariation: null,
          };
        }
        delete kriti.weights[o];
        delete kriti.goals[o];
      }
      if (oldKey in kriti.substitutions) {
        if (kriti.substitutions[oldKey] === newSubName)
          kriti.substitutions[newKey] = newSubName;
        delete kriti.substitutions[oldKey];
      }
    }
    delete kriti.balanceConfirmed["split-squat"];
    kriti.migrations = { ...(kriti.migrations || {}), v2Machine: true };
  }
  return syncMirrors(state);
}

// ---- storage ----
export function createStore(storage) {
  let state;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    state = raw ? migrateState(JSON.parse(raw)) : defaultState();
  } catch {
    state = defaultState();
  }
  const save = () => {
    syncMirrors(state);
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  };
  save(); // persist migration / defaults / mirrors
  const profile = () => state.profiles[state.activeProfile] || state.profiles.kriti;
  return {
    get state() { return state; },
    get profile() { return profile(); },
    save,
    setActiveProfile(id) {
      if (id !== "kriti" && id !== "rafi") throw new Error(`unknown profile ${id}`);
      state.activeProfile = id;
      save();
    },
    resetActiveProfile() {
      const id = state.activeProfile || "kriti";
      const keep = { onboarded: state.profiles[id].onboarded,
                     migrations: state.profiles[id].migrations };
      state.profiles[id] = { ...defaultProfile(keep.onboarded), migrations: keep.migrations };
      save();
    },
    replace(next) {
      const validated = migrateState(validateState(next)); // throws before touching state
      state = validated;
      save();
    },
    getWeight(dayId, ex, sub = false) {
      const k = keyFor(dayId, ex.id, sub);
      return k in profile().weights ? profile().weights[k] : ex.load.value;
    },
    setWeight(dayId, exerciseId, value, sub = false) {
      profile().weights[keyFor(dayId, exerciseId, sub)] = value;
      save();
    },
    getGoal(dayId, ex, sub = false) {
      const k = keyFor(dayId, ex.id, sub);
      if (!profile().goals[k]) { profile().goals[k] = initGoal(ex); save(); }
      return profile().goals[k];
    },
    setGoal(dayId, exerciseId, goal, sub = false) {
      profile().goals[keyFor(dayId, exerciseId, sub)] = goal;
      save();
    },
  };
}

function validateProfile(obj, onboardedDefault, tolerant, label) {
  const out = defaultProfile(onboardedDefault);
  if (obj === undefined) return out;
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    if (tolerant) return out;
    throw new Error(`Import failed: ${label} must be an object`);
  }
  for (const k of OBJECT_FIELDS) {
    if (obj[k] === undefined) continue;
    if (typeof obj[k] !== "object" || obj[k] === null || Array.isArray(obj[k])) {
      if (!tolerant) throw new Error(`Import failed: ${k} must be an object`);
      continue;
    }
    out[k] = structuredClone(obj[k]);
  }
  for (const k of ARRAY_FIELDS) {
    if (obj[k] === undefined) continue;
    if (!Array.isArray(obj[k])) {
      if (!tolerant) throw new Error(`Import failed: ${k} must be an array`);
      continue;
    }
    out[k] = structuredClone(obj[k]);
  }
  for (const k of ["inProgress", "pendingRepFloor"]) {
    if (obj[k] === undefined) continue;
    if (obj[k] !== null && typeof obj[k] !== "object") {
      if (!tolerant) throw new Error(`Import failed: ${k} must be an object or null`);
      continue;
    }
    out[k] = structuredClone(obj[k]);
  }
  if (obj.onboarded !== undefined) {
    if (typeof obj.onboarded !== "boolean") {
      if (!tolerant) throw new Error("Import failed: onboarded must be a boolean");
    } else out.onboarded = obj.onboarded;
  }
  return out;
}

// Accepts v1 (legacy single-profile) and v2 (profiles). Always returns v2.
// tolerant: salvage parseable namespaces field-by-field (load path);
// strict: any bad shape throws (import path), state untouched by caller.
export function validateState(obj, { tolerant = false, legacyImport = false } = {}) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj))
    throw new Error("Import failed: not a state object");
  if (!Number.isInteger(obj.version) || (obj.version !== 1 && obj.version !== 2))
    throw new Error("Import failed: unsupported version (need version 1 or 2)");
  if (obj.soundOn !== undefined && typeof obj.soundOn !== "boolean" && !tolerant)
    throw new Error("Import failed: soundOn must be a boolean");
  const soundOn = typeof obj.soundOn === "boolean" ? obj.soundOn : true;
  let kriti, rafi, activeProfile;
  if (obj.version === 2) {
    const profiles = obj.profiles;
    if ((!profiles || typeof profiles !== "object" || Array.isArray(profiles)) && !tolerant)
      throw new Error("Import failed: profiles must be an object");
    kriti = validateProfile(profiles?.kriti, false, tolerant, "profiles.kriti");
    rafi = validateProfile(profiles?.rafi, true, tolerant, "profiles.rafi");
    rafi.onboarded = true; // Rafi never sees onboarding (by construction)
    if (obj.activeProfile === null || obj.activeProfile === "kriti" || obj.activeProfile === "rafi")
      activeProfile = obj.activeProfile;
    else if (tolerant) activeProfile = null;
    else throw new Error("Import failed: activeProfile must be kriti, rafi or null");
  } else {
    // v1: top-level fields are Kriti's, verbatim. A profiles.rafi left by a
    // v7 rollback round-trip is preserved on load; a legacy IMPORT resets
    // Rafi per spec §6 (caller warns).
    kriti = validateProfile(obj, false, tolerant, "state");
    rafi = legacyImport ? defaultProfile(true)
      : validateProfile(obj.profiles?.rafi, true, tolerant, "profiles.rafi");
    rafi.onboarded = true;
    activeProfile = "kriti";
  }
  return syncMirrors({ version: 2, activeProfile, soundOn, profiles: { kriti, rafi } });
}

export const exportState = (state) => JSON.stringify(validateState(state), null, 2);

export function importState(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { throw new Error("Import failed: not valid JSON"); }
  return validateState(obj, { legacyImport: obj?.version === 1 });
}
