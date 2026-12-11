import { dayKey, MAX_REPS, MAX_WEIGHT, normalize, number, snapshot, uid } from './domain.js';

export function historyExercise(id, count) {
  return { id,key:uid(),sets:Array.from({ length:count },() => ({ kg:null,reps:null,done:true })) };
}

export function dateInput(timestamp) {
  const [year, month, day] = dayKey(timestamp).split('-');
  return [year.padStart(4,'0'), month.padStart(2,'0'), day.padStart(2,'0')].join('-');
}

export function historyMatches(history, exercises, query, days, now = Date.now()) {
  const names = new Map(exercises.map(item => [item.id, normalize(item.name)]));
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const from = new Date(now);
  from.setHours(0,0,0,0);
  from.setDate(from.getDate() - days + 1);
  const until = new Date(now);
  until.setHours(24,0,0,0);
  return history.filter(session => {
    if (days && (session.endedAt < from.getTime() || session.endedAt >= until.getTime())) return false;
    const searchable = [normalize(session.name), ...session.exercises.map(row => names.get(row.id))].join(' ');
    return terms.every(term => searchable.includes(term));
  }).sort((a,b) => b.endedAt - a.endedAt);
}

export function parseSetValue(rawValue, field) {
  if (typeof rawValue === 'number') {
    const isWeight = field === 'kg';
    return number(rawValue,isWeight ? 0 : 1,isWeight ? MAX_WEIGHT : MAX_REPS) &&
      (isWeight || Number.isInteger(rawValue)) ? rawValue : null;
  }
  if (typeof rawValue !== 'string') return null;
  const text = rawValue.trim().replace(',','.');
  const format = field === 'kg' ? /^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/ : /^\d{1,3}$/;
  return format.test(text) ? parseSetValue(Number(text),field) : null;
}

export function editedWorkout(draft, now = Date.now()) {
  const { date, ...session } = draft;
  const name = session.name.trim();
  if (!name || name.length > 120 || !session.exercises.length) {
    throw new Error('Podaj nazwę treningu i dodaj przynajmniej jedno ćwiczenie.');
  }
  const end = new Date(session.endedAt ?? now);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new Error('Podaj poprawną datę treningu.');
  const [,year,month,day] = match.map(Number);
  end.setFullYear(year,month-1,day);
  if (!Number.isFinite(end.getTime()) || dateInput(end.getTime()) !== date ||
      date > dateInput(now) || end.getTime() < 0) {
    throw new Error('Podaj poprawną datę treningu, najwyżej dzisiejszą.');
  }
  const elapsed = session.endedAt === undefined ? 0 : session.endedAt - session.startedAt;
  const exercises = session.exercises.map(row => ({
    ...row,
    sets: row.sets.map(set => {
      const kg = parseSetValue(set.kg,'kg');
      const reps = parseSetValue(set.reps,'reps');
      if (kg === null || reps === null) {
        throw new Error('Każda seria wymaga ciężaru (0–2000 kg) i powtórzeń (1–999).');
      }
      return { kg,reps,done:true,...(set.warmup ? { warmup:true } : {}) };
    })
  }));
  return snapshot({ ...session,name,exercises,startedAt:Math.max(0,end.getTime()-elapsed) },end.getTime());
}

function csvCell(value) {
  const text = String(value ?? '');
  const safe = typeof value === 'string' && /^(?:[\t\r\n]|\s*[=+\-@])/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"','""') + '"';
}

export function historyCsv(history, exercises) {
  const names = new Map(exercises.map(item => [item.id,item.name]));
  const rows = [['Data','Trening','Ćwiczenie','Seria','Ciężar (kg)','Powtórzenia','Objętość (kg)','Notatka','Rodzaj serii']];
  for (const session of history) {
    for (const row of session.exercises) {
      for (const [index,set] of row.sets.entries()) {
        rows.push([dateInput(session.endedAt),session.name,names.get(row.id),index+1,
          String(set.kg).replace('.',','),set.reps,String(Math.round(set.kg*set.reps*100)/100).replace('.',','),session.notes,
          set.warmup ? 'Rozgrzewkowa' : 'Robocza']);
      }
    }
  }
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(';')).join('\r\n') + '\r\n';
}
