import assert from 'node:assert/strict';
import test from 'node:test';
import { builtIn, builtInIds } from '../public/catalog.js';
import { finishPreview, installationPanel, leaveWorkout, renderPage, restAlertPanel, searchResults, setEditor } from '../public/view.js';
import {
  blankState, currentWeek, exerciseHistory, exerciseSummaries, lastSets, newSession, normalize, parseBackup,
  personalBest, planFrom, sessionRecords, sessionStats, snapshot, toggleWorkoutPause, volumePeriods, workoutElapsed
} from '../public/domain.js';

function recordedWorkout(start = 1000) {
  const state = blankState();
  const session = newSession(state, state.plans[0], start);
  session.exercises[0].sets[0] = { kg: 72.5, reps: 8, done: true };
  session.exercises[0].sets[1] = { kg: 70, reps: 9, done: false };
  return { state, session, saved: snapshot(session, start + 50000) };
}

test('saving keeps only checked sets and the snapshot is independent of the draft', () => {
  const { session, saved } = recordedWorkout();
  assert.equal(sessionStats(session).target, 15);
  assert.deepEqual(sessionStats(saved), { count: 1, target: 1, reps: 8, volume: 580 });
  assert.equal(saved.exercises.length, 1);
  session.exercises[0].sets[0].kg = 200;
  assert.equal(saved.exercises[0].sets[0].kg, 72.5);
});

test('a session restores past values as suggestions and honours the planned set count', () => {
  const { state, saved } = recordedWorkout();
  state.history.push(saved);
  const next = newSession(state, state.plans[0]);
  assert.equal(next.exercises[0].sets.length, 3);
  assert.deepEqual(next.exercises[0].sets[0], { kg: 72.5, reps: 8, done: false });
  assert.equal(snapshot(next), null);
  const copy = planFrom(saved);
  assert.equal(copy.items[0].count, 1);
  assert.equal(copy.items[0].id, 'bench');
});

test('workout pauses survive reloading and do not count towards saved duration', () => {
  const { state,session } = recordedWorkout();
  session.restUntil = 5000;
  toggleWorkoutPause(session,3000);
  assert.equal(session.restUntil,null);
  const { active } = parseBackup(JSON.stringify({ ...state,active:session }),builtInIds);
  assert.equal(workoutElapsed(active,13000),2000);
  toggleWorkoutPause(active,13000);
  assert.equal(workoutElapsed(active,15000),4000);
  toggleWorkoutPause(active,15000);
  const finished = snapshot(active,23000);
  assert.equal(finished.pausedAt,undefined);
  assert.equal(workoutElapsed(finished),4000);
  assert.deepEqual(parseBackup(JSON.stringify({ ...state,history:[finished] }),builtInIds).history,[finished]);
});

test('progress combines multiple blocks of the same exercise inside one session', () => {
  const { session } = recordedWorkout();
  session.exercises.push({
    key: 'bench-extra',
    id: 'bench',
    sets: [{ kg: 75, reps: 6, done: true }]
  });
  const saved = snapshot(session, 100000);
  const entries = exerciseHistory([saved],'bench');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].sets.length, 2);
  assert.equal(entries[0].volume, 1030);
  assert.equal(personalBest([saved], 'bench'), 75);
});

test('exercise summaries and previous sets work with unsorted, backdated history', () => {
  const { session } = recordedWorkout();
  session.exercises.push({
    key: 'bench-extra', id: 'bench', sets: [{ kg: 90, reps: 6, done: true }]
  });
  const older = snapshot(session,100000);
  const later = recordedWorkout(200000).saved;
  const history = [older,later];
  const summary = exerciseSummaries(history);
  assert.deepEqual(summary.get('bench'),{ count:2,latest:later.endedAt,best:90 });
  assert.equal(summary.has('row'),false);
  assert.deepEqual(lastSets(history,'bench'),later.exercises[0].sets);
});

test('backup validation accepts a round trip and rejects orphan references and invalid numbers', () => {
  const { state, saved, session } = recordedWorkout();
  state.history.push(saved);
  state.active = newSession(state, null);
  assert.deepEqual(parseBackup(JSON.stringify(state),builtInIds),state);
  state.active = session;
  assert.throws(() => parseBackup(JSON.stringify(state),builtInIds), /powtórzone/);
  state.active = null;
  state.history[0].exercises[0].sets[0].reps = 0;
  assert.throws(() => parseBackup(JSON.stringify(state),builtInIds), /prawidłową/);
  state.history[0].exercises[0].sets[0].reps = 10;
  state.plans[0].items[0].id = 'missing';
  assert.throws(() => parseBackup(JSON.stringify(state),builtInIds), /brakuje ćwiczenia/);
});

test('archived custom exercises stay in backups and existing plans but leave exercise pickers', () => {
  const state = blankState();
  const exercise = { id:'custom-curl',name:'Moje uginanie',group:'Ramiona',equipment:'Hantle',description:'',archived:true };
  state.custom.push(exercise);
  state.plans[0].items.push({ id:exercise.id,key:'curl-row',count:2 });
  const backup = parseBackup(JSON.stringify(state),builtInIds);
  assert.equal(backup.custom[0].archived,true);
  assert.equal(newSession(backup,backup.plans[0]).exercises.at(-1).id,exercise.id);
  const catalog = [...builtIn,exercise];
  const ui = { query:'',group:'',filter:'all',searchTarget:'plan' };
  assert.doesNotMatch(searchResults(state,ui,catalog),/Moje uginanie/);
  assert.match(searchResults(state,{ ...ui,filter:'archived',searchTarget:null },catalog),/Moje uginanie/);
  exercise.archived = false;
  assert.match(searchResults(state,ui,catalog),/Moje uginanie/);
});

test('Polish exercise search ignores accents and weeks start on Monday', () => {
  assert.equal(normalize('  Ściąganie DRĄŻKA i wiosłowanie  '),'sciaganie drazka i wioslowanie');
  const week = currentWeek(new Date(2026,11,13,16).getTime());
  assert.equal(week[0].getDay(),1);
  assert.equal(week[0].getDate(),7);
  assert.equal(week[6].getDate(),13);
});

test('paused rest survives backup but ends when pausing or saving a workout', () => {
  const { state,session } = recordedWorkout();
  state.active = session;
  session.restPaused = 42;
  assert.equal(parseBackup(JSON.stringify(state),builtInIds).active.restPaused,42);
  assert.equal(snapshot(session).restPaused,undefined);
  session.restPaused = 601;
  assert.throws(() => parseBackup(JSON.stringify(state),builtInIds));
  toggleWorkoutPause(session,3000);
  assert.equal(session.restPaused,undefined);
});

test('rolling volume includes boundary days once and skips future sets and warmups', () => {
  const { saved } = recordedWorkout();
  saved.exercises[0].sets.push({ done:true,kg:20,reps:10,warmup:true });
  const date = offset => new Date(2026,3,1+offset).getTime();
  const history = [-30,-29,-7,-6,-6,0,1].map(offset => ({ ...saved,endedAt:date(offset) }));
  assert.deepEqual(volumePeriods(history,7,date(0)).map(p => p.volume),[1160,0,0,0,0,0,580]);
  const month = volumePeriods(history,30,date(0));
  assert.equal(month[0].start.getTime(),date(-29));
  assert.equal(month[6].end.getTime(),date(1));
  assert.equal(month.reduce((sum,p) => sum+p.volume,0),2900);
});

test('mobile finish preview excludes unchecked sets and offers save only with completed sets', () => {
  const { session } = recordedWorkout();
  const find = id => builtIn.find(item => item.id === id);
  const preview = finishPreview(session,find);
  assert.match(preview,/72,5 kg × 8/);
  assert.doesNotMatch(preview,/70 kg × 9/);
  assert.match(preview,/Zapisz trening/);
  session.exercises[0].sets[0].done = false;
  assert.doesNotMatch(finishPreview(session,find),/Zapisz trening/);
});

test('mobile focus shows one exercise and keeps session totals', () => {
  const { state,session } = recordedWorkout();
  state.active = session;
  const ui = { mobile:true,page:'workout',focusKey:session.exercises[1].key };
  const page = renderPage(state,ui,builtIn);
  assert.match(page,/Ćwiczenie 2 z 5/);
  assert.match(page,/1 \/ 15/);
  assert.match(page,/Następne/);
  assert.doesNotMatch(page,/workout-notes|data-action="open-exercise"/);
  assert.match(renderPage(state,{ ...ui,focusKey:null },builtIn),/workout-notes/);
});

test('mobile editor defaults to the last result and keeps editing separate from adding', () => {
  const { session } = recordedWorkout();
  const row = session.exercises[0];
  row.sets = [{ kg:42.5,reps:9,warmup:true,done:true }];
  const edit = setEditor(row,0,'A < B');
  assert.match(edit,/A &lt; B/);
  assert.match(edit,/name="warmup" type="checkbox" checked/);
  assert.doesNotMatch(edit,/delete-edited-set/);
  const add = setEditor(row,1,'A');
  assert.match(add,/value="42.5"/);
  assert.match(add,/value="9"/);
  assert.doesNotMatch(add,/checked|pozostanie zaliczona/);
});

test('installation panel distinguishes offline readiness, updates and installation', () => {
  assert.match(installationPanel({offline:'file'}),/Samodzielny plik/);
  const ready = installationPanel({offline:'ready',install:true,updateWaiting:true});
  assert.match(ready,/gotowa do pracy offline/);
  assert.match(ready,/Nowa wersja/);
  assert.match(ready,/Zainstaluj GymLog/);
  assert.doesNotMatch(installationPanel({offline:'error',installed:true,install:true}),/Zainstaluj|gotowa do pracy/);
});

test('mobile training picker starts a template or blank session and supports empty plans', () => {
  const state = blankState();
  const ui = {mobile:true,page:'choose'};
  const picker = () => renderPage(state,ui,builtIn);
  assert.match(picker(),/Wybierz trening/);
  assert.equal(picker().match(/data-action="start"/g).length,state.plans.length + 1);
  state.plans = [];
  assert.match(picker(),/Pusty trening/);
  assert.match(renderPage(state,{ ...ui,page:'home' },builtIn),/choose-training/);
});

test('timer alerts require explicit opt-in and explain blocked permission', () => {
  assert.doesNotMatch(restAlertPanel({}),/enable-alerts/);
  assert.match(restAlertPanel({restPermission:'denied'}),/zablokowane/);
  assert.match(restAlertPanel({restPermission:'granted',restAlerts:false}),/enable-alerts/);
  assert.match(restAlertPanel({restPermission:'granted',restAlerts:true}),/disable-alerts/);
});

test('mobile exit offers a resume path and explains running and paused time', () => {
  const { session } = recordedWorkout();
  session.name = '<Góra>';
  const sheet = leaveWorkout(session);
  assert.match(sheet,/&lt;Góra&gt;<\/strong> · 1 seria/);
  assert.match(sheet,/nadal liczony/);
  for (const action of ['close-dialog','keep-workout','discard']) assert.ok(sheet.includes(action));
  toggleWorkoutPause(session,2000);
  assert.match(leaveWorkout(session),/pozostanie wstrzymany/);
});

test('mobile reorder screen lists all exercises with bounded moves and no set inputs', () => {
  const { state,session } = recordedWorkout();
  state.active = session;
  const page = renderPage(state,{mobile:true,page:'workout',reordering:true},builtIn);
  assert.match(page,/Kolejność ćwiczeń/);
  assert.equal(page.match(/data-action="move-workout"/g).length,10);
  assert.equal(page.match(/data-action="move-workout"[^>]+ disabled/g).length,2);
  assert.doesNotMatch(page,/data-set=|workout-notes/);
  assert.match(page,/Gotowe/);
});

test('records compare all blocks, ignore warmups and later sessions, and reflect corrections', () => {
  const { state,session,saved } = recordedWorkout();
  const row = session.exercises[0];
  row.sets[0].kg = 75;
  session.exercises.push({ ...row,key:'second',sets:[
    { kg:80,reps:5,done:true },{ kg:100,reps:3,done:true,warmup:true },{ kg:110,reps:1,done:false }
  ] });
  assert.equal(sessionRecords(session,[]).size,0);
  assert.deepEqual(sessionRecords(session,[saved]).get(row.id),{kg:80,previous:72.5});
  state.active = session;
  state.history = [saved];
  const html = renderPage(state,{page:'workout',mobile:false},builtIn);
  assert.equal(html.match(/class="pr-icon"/g).length,1);
  assert.match(html,/80 kg<\/b> \(\+7,5 kg\)/);
  session.exercises.at(-1).sets[0].done = false;
  assert.equal(sessionRecords(session,[saved]).get(row.id).kg,75);
  const result = snapshot(session,60000);
  const later = snapshot(session,70000);
  later.exercises[0].sets[0].kg = 120;
  assert.equal(sessionRecords(result,[later,result,saved]).get(row.id).kg,75);
  row.sets[0].kg = 72.5;
  assert.equal(sessionRecords(session,[saved]).size,0);
});
