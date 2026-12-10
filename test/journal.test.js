import assert from 'node:assert/strict';
import test from 'node:test';
import { builtIn, builtInIds } from '../public/catalog.js';
import { blankState, newSession, parseBackup } from '../public/domain.js';
import { dateInput, editedWorkout, historyCsv, historyMatches } from '../public/journal.js';

const now = new Date(2026,11,10,12).getTime();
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

test('history search matches exercise and session terms with an inclusive date filter', () => {
  const old = editedWorkout(workoutDraft(),now);
  const recent = editedWorkout({...workoutDraft(),date:'2026-12-04'},now);
  assert.deepEqual(historyMatches([old,recent],builtIn,'gora sztangi',7,now),[recent]);
  assert.deepEqual(historyMatches([old,recent],builtIn,'gora sztangi',0,now),[recent,old]);
  assert.deepEqual(historyMatches([old,recent],builtIn,'przysiad',0,now),[]);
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
