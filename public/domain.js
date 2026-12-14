export const STORAGE_KEY = 'gymlog.data.v1';
export const MAX_SETS = 20;
export const MAX_WEIGHT = 2000;
export const MAX_REPS = 999;
export const MAX_REST = 600;

export const uid = () => globalThis.crypto?.randomUUID?.() ??
  Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
export const number = (value, min, max) => typeof value === 'number' &&
  Number.isFinite(value) && value >= min && value <= max;
const integer = (value, min, max) => Number.isInteger(value) && number(value, min, max);
const string = (value, max = 120) => typeof value === 'string' && value.length <= max;
const id = value => string(value) && value.length > 0;
const date = value => integer(value, 0, 8.64e15);
const list = (value, validates) => Array.isArray(value) && value.every(validates);
const unique = (values, key) => new Set(values.map(value => value[key])).size === values.length;
const setValid = set => set && typeof set.done === 'boolean' &&
  (set.warmup === undefined || typeof set.warmup === 'boolean') &&
  (set.kg === null ? !set.done : number(set.kg, 0, MAX_WEIGHT)) &&
  (set.reps === null ? !set.done : integer(set.reps, 1, MAX_REPS));
const exerciseOptionsValid = row => (row.targetReps == null || integer(row.targetReps, 1, MAX_REPS)) &&
  (row.startKg == null || number(row.startKg, 0, MAX_WEIGHT)) &&
  (row.rest == null || integer(row.rest, 0, MAX_REST));
export const exerciseRest = (session,row) => row.rest ?? session.rest;
const exerciseValid = row => row && id(row.key) && id(row.id) && exerciseOptionsValid(row) &&
  list(row.sets, setValid) && row.sets.length > 0 && row.sets.length <= MAX_SETS;
const itemValid = row => row && id(row.key) && id(row.id) && integer(row.count, 1, MAX_SETS) && exerciseOptionsValid(row);
const planValid = plan => plan && id(plan.id) && id(plan.name) &&
  integer(plan.rest, 0, MAX_REST) && list(plan.items, itemValid) && unique(plan.items, 'key');
const customValid = exercise => exercise && id(exercise.id) && id(exercise.name) &&
  id(exercise.group) && id(exercise.equipment) && string(exercise.description, 1000) &&
  (exercise.archived === undefined || typeof exercise.archived === 'boolean');
const goalValid = goal => goal && id(goal.id) && number(goal.kg, 0.1, MAX_WEIGHT);
const sessionValid = session => session && id(session.id) && id(session.name) &&
  (session.planId === null || id(session.planId)) && date(session.startedAt) &&
  string(session.notes, 1000) && integer(session.rest, 0, MAX_REST) &&
  (session.restUntil === null || date(session.restUntil)) &&
  (session.restPaused === undefined || (integer(session.restPaused,1,MAX_REST) &&
    session.restUntil === null && session.pausedAt === undefined && session.endedAt === undefined)) &&
  (session.pausedAt === undefined || (date(session.pausedAt) && session.pausedAt >= session.startedAt)) &&
  (session.pausedMs === undefined || date(session.pausedMs)) &&
  list(session.exercises, exerciseValid) && unique(session.exercises, 'key');
const historyValid = session => sessionValid(session) && date(session.endedAt) &&
  session.endedAt >= session.startedAt && session.exercises.length > 0 &&
  session.pausedAt === undefined && (session.pausedMs ?? 0) <= session.endedAt - session.startedAt &&
  session.exercises.every(exercise => exercise.sets.every(set => set.done));

export function blankState() {
  return {
    version: 1,
    plans: [
      { id: 'upper', name: 'Góra ciała A', rest: 90, items: ['bench','row','shoulder','pull','dip'].map(id => ({ id, key: uid(), count: 3 })) },
      { id: 'lower', name: 'Dół ciała B', rest: 120, items: ['squat','rdl','leg'].map(id => ({ id, key: uid(), count: 3 })) }
    ],
    history: [],
    schedule: Array(7).fill(null),
    active: null,
    favorites: [],
    recent: [],
    custom: [],
    goals: [],
    settings: { name: '', rest: 90, autoRest: true, sound: false, onboarded: false }
  };
}

export function parseBackup(text, builtInIds) {
  const state = JSON.parse(text);
  if (!state || state.version !== 1 || !list(state.plans, planValid) ||
      !list(state.history, historyValid) || (state.active !== null && !sessionValid(state.active)) ||
      !list(state.favorites, id) || !list(state.recent, id) ||
      !list(state.custom, customValid) || !list(state.goals, goalValid) ||
      !state.settings || !string(state.settings.name) || !integer(state.settings.rest, 0, MAX_REST) ||
      (state.settings.weeklyGoal !== undefined && !integer(state.settings.weeklyGoal,1,99)) ||
      typeof state.settings.autoRest !== 'boolean' || typeof state.settings.sound !== 'boolean' ||
      typeof state.settings.onboarded !== 'boolean' ||
      !unique(state.plans, 'id') || !unique(state.history, 'id') ||
      !unique(state.custom, 'id') || !unique(state.goals, 'id')) {
    throw new Error('Plik nie jest prawidłową kopią GymLog.');
  }
  const planIds = new Set(state.plans.map(plan => plan.id));
  if (state.schedule !== undefined &&
      (!list(state.schedule, value => value === null || planIds.has(value)) || state.schedule.length !== 7)) {
    throw new Error('Harmonogram w kopii zawiera nieznany plan lub nieprawidłowe dni.');
  }
  const known = new Set([...builtInIds, ...state.custom.map(exercise => exercise.id)]);
  if (known.size !== builtInIds.length + state.custom.length ||
      state.history.some(session => session.id === state.active?.id)) {
    throw new Error('Kopia zawiera powtórzone identyfikatory.');
  }
  const references = [
    ...state.favorites, ...state.recent, ...state.goals.map(goal => goal.id),
    ...state.plans.flatMap(plan => plan.items.map(item => item.id)),
    ...state.history.flatMap(session => session.exercises.map(exercise => exercise.id)),
    ...(state.active?.exercises.map(exercise => exercise.id) || [])
  ];
  if (references.some(exerciseId => !known.has(exerciseId))) {
    throw new Error('W kopii brakuje ćwiczenia użytego w treningu.');
  }
  return state;
}

export function loadState(storage, builtInIds) {
  const raw = storage.getItem(STORAGE_KEY);
  return raw ? parseBackup(raw, builtInIds) : blankState();
}

export const isWorkingSet = set => !set.warmup;
export const setVolume = set => (set.kg ?? 0) * (set.reps ?? 0);
// Seven columns spanning local calendar days, including today.
export function volumePeriods(history, days, now = Date.now()) {
  const today = new Date(now);
  const boundary = offset => new Date(today.getFullYear(),today.getMonth(),today.getDate() + 1 - days + offset);
  const periods = Array.from({ length:7 },(_,i) => ({
    start:boundary(Math.floor(i*days/7)), end:boundary(Math.floor((i+1)*days/7)), volume:0
  }));
  for (const session of history) {
    if (session.endedAt < periods[0].start || session.endedAt > now) continue;
    const period = periods.find(item => session.endedAt < item.end);
    if (period) period.volume += sessionStats(session).volume;
  }
  return periods;
}

export function sessionStats(session) {
  const sets = session.exercises.flatMap(exercise => exercise.sets).filter(set => set.done);
  return {
    count: sets.length,
    target: session.exercises.reduce((total, exercise) => total + exercise.sets.length, 0),
    reps: sets.reduce((total, set) => total + set.reps, 0),
    volume: sets.filter(isWorkingSet).reduce((total, set) => total + setVolume(set), 0)
  };
}

export function lastSets(history, exerciseId, warmup = false) {
  let latest = -Infinity;
  let sets = [];
  for (const session of history) {
    if (session.endedAt <= latest) continue;
    const row = session.exercises.find(item => item.id === exerciseId &&
      item.sets.some(set => Boolean(set.warmup) === warmup));
    if (row) {
      latest = session.endedAt;
      sets = row.sets.filter(set => Boolean(set.warmup) === warmup);
    }
  }
  return sets;
}

export function newExercise(history, exerciseId, count, { targetReps = null, startKg = null, rest = null } = {}) {
  const previous = lastSets(history, exerciseId);
  return {
    id: exerciseId,
    key: uid(),
    ...(targetReps === null ? {} : { targetReps }),
    ...(startKg === null ? {} : { startKg }),
    ...(rest === null ? {} : { rest }),
    sets: Array.from({ length: count }, (_, index) => {
      const set = previous[index];
      return { kg: set?.kg ?? startKg, reps: set?.reps ?? targetReps, done: false };
    })
  };
}

export function newSession(state, plan, now = Date.now()) {
  return {
    id: uid(), planId: plan?.id ?? null, name: plan?.name ?? 'Trening dowolny',
    startedAt: now, restUntil: null, rest: plan?.rest ?? state.settings.rest, notes: '',
    exercises: plan?.items.map(item => newExercise(state.history, item.id, item.count, item)) ?? []
  };
}

export function workoutElapsed(session, now = Date.now()) {
  const end = session.endedAt ?? session.pausedAt ?? now;
  return Math.max(0,end - session.startedAt - (session.pausedMs ?? 0));
}

export function toggleWorkoutPause(session, now = Date.now()) {
  if (session.pausedAt !== undefined) {
    session.pausedMs = (session.pausedMs ?? 0) + Math.max(0,now - session.pausedAt);
    delete session.pausedAt;
  } else {
    session.pausedAt = Math.max(session.startedAt,now);
    session.restUntil = null;
    delete session.restPaused;
  }
}

export function snapshot(session, endedAt = Date.now()) {
  const exercises = session.exercises.map(exercise => ({
    ...exercise, sets: exercise.sets.filter(set => set.done).map(set => ({ ...set }))
  })).filter(exercise => exercise.sets.length);
  if (!exercises.length) return null;
  const { pausedAt,restPaused,...saved } = session;
  const end = Math.max(endedAt,saved.startedAt);
  const pausedMs = Math.min(end-saved.startedAt,
    (saved.pausedMs ?? 0) + Math.max(0,end - (pausedAt ?? end)));
  return { ...saved,...(pausedMs || saved.pausedMs !== undefined ? { pausedMs } : {}),
    endedAt:end,restUntil:null,exercises };
}

export function planFrom(session, suffix = ' – kopia') {
  return {
    id: uid(), name: session.name.slice(0, 120 - suffix.length) + suffix, rest: session.rest,
    items: session.exercises.map(({ id, sets, targetReps, startKg, rest }) => ({
      id, count: sets.filter(isWorkingSet).length, key: uid(),
      ...(targetReps == null ? {} : { targetReps }),
      ...(startKg == null ? {} : { startKg }),
      ...(rest == null ? {} : { rest })
    })).filter(item => item.count)
  };
}

export function exerciseHistory(history, exerciseId) {
  return history.flatMap(session => {
    const sets = session.exercises.filter(row => row.id === exerciseId).flatMap(row => row.sets.filter(isWorkingSet));
    return sets.length ? [{ id: session.id, end: session.endedAt, sets,
      peak: Math.max(...sets.map(set => set.kg)), volume: sets.reduce((sum, set) => sum + setVolume(set), 0) }] : [];
  }).sort((a, b) => a.end - b.end);
}

// Compare the heaviest completed work set across all blocks of each exercise.
export function sessionRecords(session,history) {
  const records = new Map();
  for (const row of session.exercises) {
    for (const set of row.sets) {
      if (!set.done || !isWorkingSet(set) || set.kg <= (records.get(row.id)?.kg ?? 0)) continue;
      records.set(row.id,{ kg:set.kg,previous:0 });
    }
  }
  if (!records.size) return records;
  for (const prior of history) {
    if (session.endedAt != null && prior.endedAt >= session.endedAt) continue;
    for (const row of prior.exercises) {
      const record = records.get(row.id);
      if (!record) continue;
      for (const set of row.sets) {
        if (set.done && isWorkingSet(set)) record.previous = Math.max(record.previous,set.kg);
      }
    }
  }
  for (const [id,{ kg,previous }] of records) {
    if (!previous || kg <= previous) records.delete(id);
  }
  return records;
}

export function personalBest(history, exerciseId) {
  let best = 0;
  for (const session of history) {
    for (const row of session.exercises) {
      if (row.id === exerciseId) best = Math.max(best, ...row.sets.filter(isWorkingSet).map(set => set.kg));
    }
  }
  return best;
}

export function exerciseSummaries(history) {
  const summaries = new Map();
  for (const session of history) {
    const counted = new Set();
    for (const row of session.exercises) {
      const sets = row.sets.filter(isWorkingSet);
      if (!sets.length) continue;
      let summary = summaries.get(row.id);
      if (!summary) {
        summary = { count: 0, latest: session.endedAt, best: 0 };
        summaries.set(row.id, summary);
      }
      if (!counted.has(row.id)) {
        summary.count += 1;
        counted.add(row.id);
      }
      summary.latest = Math.max(summary.latest, session.endedAt);
      summary.best = Math.max(summary.best, ...sets.map(set => set.kg));
    }
  }
  return summaries;
}

export function dayKey(timestamp) {
  const day = new Date(timestamp);
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()].join('-');
}

export function currentWeek(now = Date.now()) {
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday);
    day.setDate(day.getDate() + index);
    return day;
  });
}

export function scheduledWeek(state, offset = 0, now = Date.now()) {
  const reference = new Date(now);
  reference.setDate(reference.getDate() + offset * 7);
  const dates = currentWeek(reference.getTime());
  const start = new Date(dates[0]).setHours(0,0,0,0);
  const nextMonday = new Date(dates.at(-1));
  nextMonday.setDate(nextMonday.getDate() + 1);
  const end = nextMonday.setHours(0,0,0,0);
  const plans = new Map(state.plans.map(plan => [plan.id,plan]));
  const sessions = new Map();
  for (const session of state.history) {
    if (session.endedAt < start || session.endedAt >= end) continue;
    const key = dayKey(session.endedAt);
    if (!sessions.has(key)) sessions.set(key,[]);
    sessions.get(key).push(session);
  }
  return dates.map((date,index) => {
    const plan = plans.get(state.schedule?.[index]) ?? null;
    const workouts = (sessions.get(dayKey(date.getTime())) ?? []).sort((a,b) => b.endedAt-a.endedAt);
    return { date,plan,workouts,completed:Boolean(plan && workouts.some(session => session.planId === plan.id)) };
  });
}

export function normalize(value) {
  return value.toLocaleLowerCase('pl').replaceAll('ł', 'l')
    .normalize('NFD').replace(/\p{Diacritic}/gu, '').trim();
}
