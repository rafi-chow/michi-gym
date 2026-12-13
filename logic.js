// Pure progression + storage logic. Imported by app.js (browser) and node tests.
export const STORAGE_KEY = "michi-gym-state-v1";

export function defaultState() {
  return {
    version: 1,
    weights: {},
    goals: {},
    history: [],
    restExitLog: [],
    inProgress: null,
    skips: [],
    partials: [],
    substitutions: {},
    balanceConfirmed: {},
    rpeFlags: {},
    noRotationFlags: {},
  };
}

export const keyFor = (dayId, exerciseId, sub = false) =>
  `${dayId}:${exerciseId}${sub ? ":sub" : ""}`;

export function initGoal(ex) {
  return {
    goalReps: ex.repRange[0],
    goalSeconds: ex.unit === "seconds" ? ex.repRange[0] : null,
    tempoStep: 0,
    capable: false,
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

/**
 * Apply one session's progression.
 * ex: exercise or sub object (needs repRange, unit, weightStep, progression.type, id?)
 * goal: current goal state; weight: current load value (number|null)
 * sets: flat array of actual reps/seconds (perSide: both sides included)
 * flags: {balance, rpe, noRotation} booleans confirmed this session
 * priorCompleted: prior completed non-substituted non-skipped sessions (load-first)
 * Returns {goal, weight, capable, note}
 */
export function applyProgression({ ex, goal, weight, sets, flags = {}, priorCompleted = 0 }) {
  const g = { ...goal };
  let w = weight;
  const [low, high] = ex.repRange;
  const capable = isCapable(sets, g, ex.unit);
  g.capable = capable;
  if (!capable) return { goal: g, weight: w, capable, note: "not capable yet — same goal next time" };

  const type = ex.progression.type;

  // Seconds progression (plank subs): +5s to top, then tempo/hold step.
  if (ex.unit === "seconds") {
    if (g.goalSeconds < high) {
      g.goalSeconds = Math.min(high, g.goalSeconds + 5);
      return { goal: g, weight: w, capable, note: `capable — goal now ${g.goalSeconds}s` };
    }
    g.tempoStep += 1;
    return { goal: g, weight: w, capable, note: `capable — hold step ${g.tempoStep}` };
  }

  // Pallof: double + no-rotation condition; unconfirmed holds goal/weight.
  if (ex.id === "pallof-press" && !flags.noRotation) {
    return { goal: g, weight: w, capable: false, note: "reps hit but no-rotation not confirmed — goal holds" };
  }

  switch (type) {
    case "double":
    case "leg-press-10": {
      if (g.goalReps < high) {
        g.goalReps += 1;
        return { goal: g, weight: w, capable, note: `capable — goal now ${g.goalReps} reps` };
      }
      if (typeof w === "number") w += ex.weightStep;
      g.goalReps = low;
      return { goal: g, weight: w, capable, note: `capable at top — weight up to ${w}, goal back to ${low}` };
    }
    case "rdl-range": {
      if (g.goalReps < high) {
        g.goalReps += 1;
        return { goal: g, weight: w, capable, note: `capable — goal now ${g.goalReps} reps` };
      }
      const step = flags.rpe ? 5 : 2.5;
      if (typeof w === "number") w += step;
      g.goalReps = low;
      return { goal: g, weight: w, capable, note: `capable at top — +${step} lb/hand to ${w}, goal back to ${low}` };
    }
    case "load-first": {
      const loaded = typeof w === "number" && w > 0;
      if (!loaded) {
        if (flags.balance && priorCompleted >= 1) {
          w = 10;
          g.goalReps = low;
          return { goal: g, weight: w, capable, note: "balance solid — add 10 lb/hand, goal resets to 8" };
        }
        g.goalReps = low;
        return { goal: g, weight: w, capable, note: "capable — goal holds at 8 until balance confirmed (week 2+)" };
      }
      if (g.goalReps < high) {
        g.goalReps += 1;
        return { goal: g, weight: w, capable, note: `capable — goal now ${g.goalReps} reps` };
      }
      w += 5;
      g.goalReps = low;
      return { goal: g, weight: w, capable, note: `capable at top — weight up to ${w} lb/hand, goal back to ${low}` };
    }
    case "bodyweight-tempo": {
      const maxSteps = tempoMaxSteps(ex);
      if (g.tempoStep >= maxSteps) {
        g.goalReps += 2;
        return { goal: g, weight: w, capable, note: `capable — terminal phase, goal now ${g.goalReps} reps` };
      }
      if (g.goalReps < high) {
        g.goalReps += 1;
        return { goal: g, weight: w, capable, note: `capable — goal now ${g.goalReps} reps` };
      }
      g.tempoStep += 1;
      g.goalReps = low;
      return { goal: g, weight: w, capable, note: `capable at top — tempo step ${g.tempoStep}, goal back to ${low}` };
    }
    default:
      return { goal: g, weight: w, capable, note: "unknown progression type" };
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

// ---- storage ----
export function createStore(storage) {
  let state;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    state = raw ? validateState(JSON.parse(raw)) : defaultState();
  } catch {
    state = defaultState();
  }
  const save = () => storage.setItem(STORAGE_KEY, JSON.stringify(state));
  return {
    get state() { return state; },
    save,
    replace(next) { state = validateState(next); save(); },
    getWeight(dayId, ex, sub = false) {
      const k = keyFor(dayId, ex.id, sub);
      return k in state.weights ? state.weights[k] : ex.load.value;
    },
    setWeight(dayId, exerciseId, value, sub = false) {
      state.weights[keyFor(dayId, exerciseId, sub)] = value;
      save();
    },
    getGoal(dayId, ex, sub = false) {
      const k = keyFor(dayId, ex.id, sub);
      if (!state.goals[k]) { state.goals[k] = initGoal(ex); save(); }
      return state.goals[k];
    },
    setGoal(dayId, exerciseId, goal, sub = false) {
      state.goals[keyFor(dayId, exerciseId, sub)] = goal;
      save();
    },
  };
}

export function validateState(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj))
    throw new Error("Import failed: not a state object");
  if (!Number.isInteger(obj.version) || obj.version !== 1)
    throw new Error("Import failed: unsupported version (need version 1)");
  const base = defaultState();
  for (const k of ["weights", "goals", "substitutions", "balanceConfirmed", "rpeFlags", "noRotationFlags"]) {
    if (obj[k] !== undefined && (typeof obj[k] !== "object" || obj[k] === null || Array.isArray(obj[k])))
      throw new Error(`Import failed: ${k} must be an object`);
  }
  for (const k of ["history", "restExitLog", "skips", "partials"]) {
    if (obj[k] !== undefined && !Array.isArray(obj[k]))
      throw new Error(`Import failed: ${k} must be an array`);
  }
  if (obj.inProgress !== undefined && obj.inProgress !== null && typeof obj.inProgress !== "object")
    throw new Error("Import failed: inProgress must be an object or null");
  return { ...base, ...structuredClone(obj), version: 1 };
}

export const exportState = (state) => JSON.stringify(validateState(state), null, 2);

export function importState(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { throw new Error("Import failed: not valid JSON"); }
  return validateState(obj);
}
