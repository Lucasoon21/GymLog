import assert from 'node:assert/strict';
import test from 'node:test';
import { builtInIds } from '../public/catalog.js';
import {
  blankState, exerciseRest, newSession, parseBackup, planFrom, scheduledWeek, snapshot
} from '../public/domain.js';

const monday = new Date(2026,11,7,9).getTime();

test('weekly plans recur and a matching session completes only its calendar day', () => {
  const state = blankState();
  const [upper,lower] = state.plans;
  state.schedule[0] = upper.id;
  state.schedule[2] = lower.id;
  const session = newSession(state,upper,monday);
  session.exercises[0].sets[0] = { kg: 55, reps: 8, done: true };
  state.history.push(snapshot(session,monday+3600000));
  const thisWeek = scheduledWeek(state,0,monday);
  const nextWeek = scheduledWeek(state,1,monday);
  assert.equal(thisWeek[0].plan.id,upper.id);
  assert.equal(thisWeek[0].completed,true);
  assert.equal(thisWeek[2].plan.id,lower.id);
  assert.equal(thisWeek[2].completed,false);
  assert.equal(nextWeek[0].plan.id,upper.id);
  assert.equal(nextWeek[0].completed,false);
});

test('calendar includes both edges of the local week and orders workouts within each day', () => {
  const state = blankState();
  const start = new Date(2026,9,19).getTime();
  const end = new Date(2026,9,26).getTime();
  const workout = newSession(state,state.plans[0],start - 1000);
  workout.exercises[0].sets[0] = { kg: 55, reps: 8, done: true };
  const times = [start,start-1,start+1000,end-1,end];
  state.history = times.map((endedAt,index) => ({ ...snapshot(workout,endedAt),id:String(index) }));

  const week = scheduledWeek(state,0,start);
  assert.deepEqual(week.map(day => day.workouts.map(session => session.id)),[['2','0'],[],[],[],[],[],['3']]);
  assert.deepEqual(scheduledWeek(state,1,start)[0].workouts.map(session => session.id),['4']);
});

test('plan targets fill gaps in history and survive saving a session as a plan', () => {
  const state = blankState();
  const plan = state.plans[0];
  Object.assign(plan.items[0],{ targetReps: 8, startKg: 0 });
  const first = newSession(state,plan,monday);
  assert.deepEqual(first.exercises[0].sets[0],{ kg: 0, reps: 8, done: false });
  first.exercises[0].sets[0] = { kg: 55, reps: 6, done: true };
  const saved = snapshot(first,monday+1);
  state.history.push(saved);
  const second = newSession(state,plan,monday+2);
  assert.deepEqual(second.exercises[0].sets[0],{ kg: 55, reps: 6, done: false });
  assert.deepEqual(second.exercises[0].sets[1],{ kg: 0, reps: 8, done: false });
  assert.equal(planFrom(saved).items[0].targetReps,8);
});

test('data from 0.2.0 still loads and invalid weekly references are rejected', () => {
  const state = blankState();
  delete state.schedule;
  assert.deepEqual(parseBackup(JSON.stringify(state),builtInIds),state);
  state.schedule = ['upper',null,null,null,null,null,null];
  assert.deepEqual(parseBackup(JSON.stringify(state),builtInIds),state);
  state.schedule[1] = 'deleted';
  assert.throws(() => parseBackup(JSON.stringify(state),builtInIds),/Harmonogram/);
});

test('per-exercise rest overrides, including zero, survive copies and backups', () => {
  const state = blankState();
  const plan = state.plans[0];
  plan.items[0].rest = 0;
  plan.items[1].rest = 45;
  const active = newSession(state,plan,monday);
  assert.deepEqual(active.exercises.slice(0,3).map(row => exerciseRest(active,row)),[0,45,plan.rest]);
  active.exercises[0].sets[0] = { kg:55,reps:8,done:true };
  const saved = snapshot(active,monday+1000);
  assert.equal(planFrom(saved).items[0].rest,0);
  assert.deepEqual(parseBackup(JSON.stringify({ ...state,active }),builtInIds).active,active);
  plan.items[0].rest = 601;
  assert.throws(() => parseBackup(JSON.stringify(state),builtInIds),/kopią/);
});
