import assert from 'node:assert/strict';
import test from 'node:test';
import { builtIn, builtInIds } from '../public/catalog.js';
import { blankState, exerciseHistory, exerciseSummaries, lastSets, newSession, parseBackup, personalBest, planFrom, sessionStats } from '../public/domain.js';
import { dateInput, editedWorkout, filteredHistory, historyCsv, historyMatches, reminderCalendar } from '../public/journal.js';
import { historyResults } from '../public/view.js';

const now = new Date(2026,11,10,12).getTime();

test('calendar reminders target upcoming weekdays at the selected local time', () => {
  const state = blankState();
  state.plans[0].name = 'Ł'.repeat(60) + ';\nGóra, dół';
  state.schedule[0] = state.plans[0].id;
  state.schedule[4] = state.plans[1].id;
  const exported = reminderCalendar(state,'17:35',now);
  const unfolded = exported.replaceAll('\r\n ','');
  assert.match(unfolded,/DTSTART:20261214T173500/);
  assert.match(unfolded,/DTSTART:20261211T173500/);
  assert.equal(unfolded.match(/RRULE:FREQ=WEEKLY/g).length,2);
  assert.equal(unfolded.match(/TRIGGER:PT0M\r\nACTION:DISPLAY/g).length,2);
  assert.ok(unfolded.includes('Ł'.repeat(60) + '\\;\\nGóra\\, dół'));
  assert.ok(exported.split('\r\n').every(line => Buffer.byteLength(line) <= 75));
  assert.throws(() => reminderCalendar(state,'24:10',now),/godzinę/);
});
function workoutDraft() {
  const state = blankState();
  const draft = { ...newSession(state,state.plans[0],now), date:'2026-12-01', name:'Góra ciała' };
  draft.exercises = draft.exercises.slice(0,1);
  draft.exercises[0].sets = [{ kg:'72,5',reps:'8' }];
  return draft;
}

test('backdated and edited workouts are valid backups and preserve elapsed time', () => {
  const original = editedWorkout(workoutDraft(),now);
  const updated = editedWorkout({
    ...original,startedAt:original.endedAt-60000,date:'2026-12-05'
  },now);
  assert.equal(updated.id,original.id);
  assert.equal(updated.endedAt-updated.startedAt,60000);
  assert.equal(dateInput(updated.endedAt),'2026-12-05');
  assert.deepEqual(updated.exercises[0].sets,[{kg:72.5,reps:8,done:true}]);
  const backup = { ...blankState(),history:[updated] };
  assert.deepEqual(parseBackup(JSON.stringify(backup),builtInIds),backup);
});

test('rejects invalid and future dates or invalid completed sets', () => {
  const draft = workoutDraft();
  for (const date of ['2026-02-31','2026-12-11','']) {
    assert.throws(() => editedWorkout({...draft,date},now),/datę/);
  }
  draft.exercises[0].sets[0].reps = '0';
  assert.throws(() => editedWorkout(draft,now),/powtórzeń/);
});

test('warmups survive history editing and backups without changing work statistics', () => {
  const draft = workoutDraft();
  draft.exercises[0].sets.unshift({ kg:100,reps:5,warmup:true });
  const session = editedWorkout(draft,now);
  const state = { ...blankState(),history:[session] };
  assert.deepEqual(parseBackup(JSON.stringify(state),builtInIds),state);
  assert.equal(sessionStats(session).count,2);
  assert.equal(sessionStats(session).volume,580);
  assert.equal(exerciseHistory([session],'bench')[0].sets.length,1);
  assert.equal(exerciseSummaries([session]).get('bench').best,72.5);
  assert.equal(personalBest([session],'bench'),72.5);
  assert.equal(lastSets([session],'bench')[0].kg,72.5);
  assert.equal(lastSets([session],'bench',true)[0].kg,100);
  assert.equal(planFrom(session).items[0].count,1);
  assert.match(historyCsv([session],builtIn),/"Rozgrzewkowa"/);
});

test('history search matches exercise and session terms with an inclusive date filter', () => {
  const old = editedWorkout(workoutDraft(),now);
  const recent = editedWorkout({...workoutDraft(),date:'2026-12-04'},now);
  assert.deepEqual(historyMatches([old,recent],builtIn,'gora sztangi',7,now),[recent]);
  assert.deepEqual(historyMatches([old,recent],builtIn,'gora sztangi',0,now),[recent,old]);
  assert.deepEqual(historyMatches([old,recent],builtIn,'przysiad',0,now),[]);
});

test('history combines plan filters with text and dates and keeps deleted plan entries exportable', () => {
  const state = blankState();
  const saved = editedWorkout({ ...workoutDraft(),date:'2026-12-04' },now);
  const older = editedWorkout(workoutDraft(),now);
  state.history = [saved,older,{ ...saved,id:'unplanned',planId:null },
    { ...saved,id:'deleted',planId:'removed-plan',name:'Wcześniejszy plan' }];
  const ui = { historyPlan:'plan:upper',historyQuery:'wyciskanie',historyDays:7 };
  assert.deepEqual(filteredHistory(state,builtIn,ui,now).map(session => session.id),[saved.id]);
  assert.deepEqual(filteredHistory(state,builtIn,{ ...ui,historyPlan:'none' },now).map(session => session.id),['unplanned']);
  const deleted = filteredHistory(state,builtIn,{ ...ui,historyPlan:'deleted' },now);
  assert.deepEqual(deleted.map(session => session.id),['deleted']);
  assert.match(historyCsv(deleted,builtIn),/Wcześniejszy plan/);
});

test('CSV preserves Polish decimals and multiline notes and escapes spreadsheet formulas', () => {
  const workout = editedWorkout({
    ...workoutDraft(),name:'=1+1',notes:'średni ciężar; "OK"\nseria 1'
  },now);
  const csv = historyCsv([workout],builtIn);
  assert.equal(csv[0],'\uFEFF');
  assert.match(csv,/"'=1\+1"/);
  assert.match(csv,/"72,5";"8";"580"/);
  assert.match(csv,/"średni ciężar; ""OK""\nseria 1"/);
});

test('history renders 25 matching workouts per page and CSV includes every match', () => {
  const workout = editedWorkout(workoutDraft(),now);
  const history = Array.from({ length:27 },(_,index) => ({
    ...workout,id:'workout-' + index,name:index === 26 ? 'Trening dowolny' : 'Trening siłowy',
    endedAt:workout.endedAt-index
  }));
  const matches = historyMatches(history,builtIn,'silowy',0,now);
  const first = historyResults(matches,0);
  const last = historyResults(matches,3);
  assert.equal(first.match(/data-action="summary"/g).length,25);
  assert.match(first,/1–25 z 26 treningów/);
  assert.equal(last.match(/data-action="summary"/g).length,1);
  assert.match(last,/26–26 z 26 treningów/);
  assert.equal(historyCsv(matches,builtIn).split('\r\n').filter(Boolean).length,27);
});
