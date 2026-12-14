import { builtIn, builtInIds, esc, ic, motionArt, technique } from './catalog.js';
import {
  blankState, exerciseRest, isWorkingSet, loadState, MAX_REST, MAX_SETS, MAX_WEIGHT, newExercise, newSession,
  normalize, parseBackup, personalBest, planFrom, scheduledWeek, sessionStats, snapshot, STORAGE_KEY, toggleWorkoutPause, uid
} from './domain.js';
import {
  action, button, dock, duration, finishPreview, fmt, historyResults, installationPanel, leaveWorkout, renderPage, restAlertPanel, restSeconds, searchResults, setEditor, timer
} from './view.js';

import { dateInput, editedWorkout, filteredHistory, historyCsv, historyExercise, parseSetValue, reminderCalendar } from './journal.js';
import { SYNC_BASELINE_KEY, syncDirection, syncFingerprint, syncRequest } from './sync.js';

const root = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
let raw = null;
let state;
let readError = false;
try {
  raw = localStorage.getItem(STORAGE_KEY);
  state = loadState(localStorage,builtInIds);
} catch {
  state = blankState();
  readError = true;
}

const phone = globalThis.matchMedia?.('(max-width: 700px)');
const ui = {
  mobile: Boolean(phone?.matches), openExercise:null, reordering:false,
  page: state.active ? 'workout' : 'home', stack: [], draft: null, baseline: null,
  editing: false, query: '', group: '', filter: 'all', searchTarget: null,
  historyQuery: '', historyDays: 0, historyPlan: '', historyPage: 0, weekOffset: 0, scheduleDay: 0,
  historyDraft: null, historyBaseline: null, focusKey: null, exerciseId: null, detailTab: 'technique',
  metric: 'weight', trendPage: 0, trendSession: null, selectedSession: null, install: null,
  installed: window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  offline: location.protocol === 'file:' ? 'file' : 'unavailable',
  syncAvailable: window.isSecureContext && location.protocol !== 'file:'
};
const alertKey = 'gymlog.restAlerts';
function refreshAlerts() {
  ui.restPermission = ui.syncAvailable && 'Notification' in window &&
    typeof Notification.requestPermission === 'function' &&
    typeof window.ServiceWorkerRegistration?.prototype.showNotification === 'function' ?
    Notification.permission : null;
  try {
    ui.restAlerts = ui.restPermission === 'granted' && localStorage.getItem(alertKey) === 'on';
  } catch {
    ui.restAlerts = false;
  }
  const panel = root.querySelector('#rest-alerts');
  if (panel) panel.innerHTML = restAlertPanel(ui);
}

async function changeAlerts(enable) {
  try {
    if (enable && Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') {
      notify('Powiadomienia pozostają wyłączone.');
      return;
    }
    if (enable) localStorage.setItem(alertKey,'on');
    else localStorage.removeItem(alertKey);
  } catch {
    notify('Nie udało się zmienić ustawienia powiadomień.');
  } finally {
    refreshAlerts();
  }
}

async function alertRestEnd(deadline) {
  if (!ui.restAlerts || !document.hidden) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration?.active || !document.hidden || Date.now()-deadline > 60000 ||
        state.active?.restUntil !== deadline || Notification.permission !== 'granted' ||
        localStorage.getItem(alertKey) !== 'on' || localStorage.getItem(STORAGE_KEY) !== raw) return;
    await registration.showNotification('GymLog · Koniec przerwy',{
      body:'Czas na kolejną serię.',tag:'gymlog-rest',icon:'./icon-192.png'
    });
  } catch {
    notify('Nie udało się wyświetlić powiadomienia o końcu przerwy.');
  }
}

refreshAlerts();
window.addEventListener('focus',refreshAlerts);
let toastTimeout;
let audio;
let restSeen = restSeconds(state.active) ? state.active.restUntil : null;
let confirmed;
let syncBusy = false;
let syncConflict;
const catalog = () => [...builtIn,...state.custom];
const findExercise = id => catalog().find(exercise => exercise.id === id);
const findRow = key => state.active?.exercises.find(row => row.key === key);

function notify(message) {
  clearTimeout(toastTimeout);
  toast.textContent = message;
  toast.hidden = false;
  toastTimeout = setTimeout(() => { toast.hidden = true; },4000);
}

function commit(update, restore = false) {
  if (readError && !restore) {
    notify('Otwórz Profil i wczytaj poprawną kopię danych.');
    return false;
  }
  try {
    const current = localStorage.getItem(STORAGE_KEY);
    if (current !== raw) {
      notify('Dane zmieniły się w innej karcie. Odśwież tę kartę.');
      return false;
    }
    const next = structuredClone(state);
    const replacement = update(next) ?? next;
    const serialized = JSON.stringify(replacement);
    localStorage.setItem(STORAGE_KEY,serialized);
    state = replacement;
    raw = serialized;
    readError = false;
    return true;
  } catch {
    notify('Zapis się nie udał. Sprawdź dostęp do pamięci przeglądarki.');
    return false;
  }
}

function render() {
  const previous = root.querySelector('#main')?.dataset.page;
  root.innerHTML = renderPage(state,ui,catalog());
  if (previous && previous !== ui.page) root.querySelector('#main').classList.add('page-enter');
  if (readError) {
    root.querySelector('#main').insertAdjacentHTML('afterbegin',
      '<p class="storage-warning" role="alert">Nie można odczytać danych. Kopię możesz wczytać w Profilu.</p>');
  }
}

function show(page, push = false, details = {}) {
  if (push) ui.stack.push({
    page: ui.page, exerciseId: ui.exerciseId, detailTab: ui.detailTab,
    trendSession: ui.trendSession, trendPage: ui.trendPage, metric: ui.metric, selectedSession: ui.selectedSession,
    scroll: window.scrollY, trigger: document.activeElement?.dataset.action,
    args: document.activeElement?.dataset.args
  });
  else ui.stack = [];
  Object.assign(ui,{ page },details);
  render();
  window.scrollTo(0,0);
  (page === 'search' ? root.querySelector('#query') : root.querySelector('#main'))?.focus({ preventScroll:true });
}

function back() {
  const prior = ui.stack.pop();
  if (!prior) {
    show('home');
    return;
  }
  const { scroll, trigger, args, ...route } = prior;
  Object.assign(ui,route);
  render();
  window.scrollTo(0,scroll);
  const control = [...root.querySelectorAll('[data-action]')].find(el =>
    el.dataset.action === trigger && el.dataset.args === args);
  (control ?? root.querySelector('#main'))?.focus({ preventScroll:true });
}

function modal(title, content) {
  dialog.innerHTML = '<header class="spread"><h2 id="dialog-title">' + esc(title) + '</h2><button class="icon" type="button" aria-label="Zamknij" ' +
    action('close-dialog') + '>' + ic('close') + '</button></header>' + content;
  if (!dialog.open) dialog.showModal();
  (dialog.querySelector('input:not([type=hidden])') ?? dialog.querySelector('button'))?.focus();
}

function confirm(title, message, label, callback, danger = true) {
  confirmed = callback;
  modal(title,'<p>' + esc(message) + '</p><div class="actions after">' +
    button('Anuluj','close-dialog') + button(label,'confirm',[],danger ? 'danger' : 'primary') + '</div>');
}

function navigate(page) {
  if (page === 'settings') ui.preferences = false;
  if (ui.historyDraft && page !== 'history-edit') {
    leaveHistoryEditor(page);
    return;
  }
  if (ui.draft && ui.page !== page && JSON.stringify(ui.draft) !== ui.baseline) {
    confirm('Opuścić edytor?','Zmiany w planie przepadną.','Odrzuć zmiany',() => {
      ui.draft = null;
      show(page);
    });
    return;
  }
  if (page !== 'editor') ui.draft = null;
  show(page);
}

function openSchedule(day = (new Date().getDay()+6)%7) {
  ui.weekOffset = 0;
  ui.scheduleDay = day;
  navigate('schedule');
}

function draftPlan(planId) {
  const plan = state.plans.find(item => item.id === planId);
  ui.draft = plan ? structuredClone(plan) : { name:'', rest:state.settings.rest, id:uid(), items:[] };
  ui.baseline = JSON.stringify(ui.draft);
  ui.editing = Boolean(plan);
  show('editor');
}

function openSearch(target) {
  ui.searchTarget = target ?? null;
  ui.query = '';
  ui.filter = 'all';
  ui.group = '';
  show('search',true);
}

function start(plan, template = null) {
  if (state.active) {
    confirm('Masz aktywny trening','Otwórz bieżącą sesję. Nową rozpoczniesz po jej zakończeniu.','Wznów trening',
      () => show('workout'),false);
    return;
  }
  if (plan && !plan.items.length) {
    notify('Dodaj ćwiczenia do planu.');
    return;
  }
  const session = newSession(state,plan);
  if (template) {
    session.name = template.name;
    session.planId = template.planId;
    session.rest = template.rest;
    session.exercises = template.exercises.map(row => ({
      ...row,key:uid(),sets:row.sets.map(set => ({ ...set,done:false }))
    }));
  }
  if (commit(data => { data.active = session; })) {
    ui.focusKey = null;
    ui.openExercise = null;
    ui.reordering = false;
    show('workout');
  }
}

function reorder(items,index,offset) {
  const target = index + offset;
  if (target >= 0 && target < items.length) [items[index],items[target]] = [items[target],items[index]];
}

function pick(exerciseId,count) {
  const exercise = findExercise(exerciseId);
  if (!exercise || exercise.archived) return;
  if (ui.searchTarget === 'plan' && ui.draft) {
    ui.draft.items.push({ id:exerciseId, count, key:uid() });
  } else if (ui.searchTarget === 'history' && ui.historyDraft) {
    ui.historyDraft.exercises.push(historyExercise(exerciseId,count));
  } else if (ui.searchTarget === 'workout' && state.active) {
    const exercise = newExercise(state.history,exerciseId,count);
    if (!commit(data => {
      data.active.exercises.push(exercise);
      data.recent = [exerciseId,...data.recent.filter(id => id !== exerciseId)].slice(0,24);
    })) return;
    ui.openExercise = exercise.key;
    ui.focusKey = null;
    ui.reordering = false;
  } else return;
  dialog.close();
  back();
}

function readSet(key,index) {
  const row = findRow(key);
  const set = row?.sets[index];
  if (!set) return null;
  const fields = [...root.querySelectorAll('[data-set]')].filter(el =>
    el.dataset.key === key && Number(el.dataset.index) === index);
  if (fields.length !== 2 || set.done) return { ...set };
  return { ...set,...Object.fromEntries(fields.map(el => [el.dataset.set,parseSetValue(el.value,el.dataset.set)])) };
}

function focusSetType(name,key,index) {
  const args = JSON.stringify([key,index]);
  [...root.querySelectorAll('[data-action="' + name + '"]')].find(el => el.dataset.args === args)?.focus();
}

function unlockSound() {
  if (!state.settings.sound || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
  } catch {
    audio = undefined;
  }
}

function toggleSet(key,index) {
  const current = readSet(key,index);
  if (!current) return;
  const done = !current.done;
  if (done && (current.kg === null || current.reps === null)) {
    notify('Podaj ciężar (0–2000 kg) i liczbę powtórzeń (1–999).');
    const inputs = [...root.querySelectorAll('[data-set]')].filter(el => el.dataset.key === key && Number(el.dataset.index) === index);
    inputs.find(el => current[el.dataset.set] === null)?.focus();
    return;
  }
  const row = findRow(key);
  const exerciseId = row.id;
  const best = personalBest(state.history,exerciseId);
  const liveBest = Math.max(0,...state.active.exercises.filter(row => row.id === exerciseId)
    .flatMap(row => row.sets.filter(set => set.done && isWorkingSet(set)).map(set => set.kg)));
  const rest = exerciseRest(state.active,row);
  const startRest = done && state.settings.autoRest && rest > 0 && state.active.pausedAt === undefined;
  if (commit(data => {
    const active = data.active;
    active.exercises.find(row => row.key === key).sets[index] = { ...current,done };
    if (startRest) {
      delete active.restPaused;
      active.restUntil = Date.now() + rest*1000;
    }
    if (done) {
      data.recent = [exerciseId,...data.recent.filter(id => id !== exerciseId)].slice(0,24);
    }
  })) {
    if (startRest) restSeen = state.active.restUntil;
    unlockSound();
    render();
    if (done && isWorkingSet(current) && best > 0 && current.kg > Math.max(best,liveBest)) {
      notify('Nowy rekord · ' + fmt(current.kg) + ' kg');
    }
  }
}

function finish() {
  if (ui.mobile) {
    confirmed = saveWorkout;
    modal('Podsumowanie',finishPreview(state.active,findExercise));
    dialog.scrollTop = 0;
    return;
  }
  const stats = sessionStats(state.active);
  if (!stats.count) {
    notify('Zalicz przynajmniej jedną serię, aby zapisać trening.');
    return;
  }
  const unfinished = stats.target - stats.count;
  confirm('Zapisać trening?', 'Zapiszesz ' + stats.count + ' serii.' +
    (unfinished ? ' Pominięte serie (' + unfinished + ') nie zostaną zapisane.' : ''),
  'Zapisz trening',saveWorkout,false);
}

function saveWorkout() {
  const session = snapshot(state.active);
  if (session && commit(data => { data.history.unshift(session); data.active = null; })) {
    ui.selectedSession = session.id;
    ui.focusKey = null;
    ui.records = false;
    show('summary');
    notify('Trening zapisany');
  }
}

function setRest(seconds, paused = false) {
  if (state.active?.pausedAt !== undefined) return;
  if (commit(data => {
    data.active.restUntil = seconds > 0 && !paused ? Date.now() + seconds*1000 : null;
    if (paused && seconds > 0) data.active.restPaused = seconds;
    else delete data.active.restPaused;
  })) {
    restSeen = state.active.restUntil;
    unlockSound();
    updateDock();
    if (dialog.open && dialog.querySelector('[data-rest-expanded]')) {
      dialog.querySelector('[data-action="rest-toggle"]').textContent = paused ? 'Wznów' : 'Wstrzymaj';
      dialog.querySelector('.rest-status').textContent = paused ? 'Wstrzymano' : 'Do następnej serii';
      tick();
    }
  }
}

function updateDock() {
  const target = root.querySelector('#dock-content');
  if (target) target.innerHTML = dock(state,ui);
}

function tick() {
  if (!state.active) {
    restSeen = null;
    return;
  }
  const clock = root.querySelector('[data-workout-clock]');
  if (clock) clock.textContent = timer(duration(state.active));
  const preview = dialog.open && dialog.querySelector('[data-preview-clock]');
  if (preview) preview.textContent = timer(duration(state.active));
  const seconds = restSeconds(state.active);
  const rest = root.querySelector('[data-rest-clock]');
  if (rest && seconds) rest.textContent = timer(seconds);
  if (rest && !seconds) updateDock();
  const expandedClock = dialog.querySelector('[data-rest-expanded]');
  if (dialog.open && expandedClock) {
    expandedClock.textContent = timer(seconds);
    if (!seconds) dialog.close();
  }
  if (!seconds && restSeen) {
    void alertRestEnd(restSeen);
    restSeen = null;
    if (audio && state.settings.sound && audio.state === 'running') {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.frequency.value = 650;
      gain.gain.setValueAtTime(0.12,audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001,audio.currentTime+0.38);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime+0.4);
    }
    notify('Przerwa zakończona');
  }
}

function downloadFile(contents, mime, filename) {
  const blob = new Blob([contents],{ type:mime });
  const url = URL.createObjectURL(blob);
  const download = document.createElement('a');
  download.href = url;
  download.download = filename;
  download.click();
  setTimeout(() => URL.revokeObjectURL(url),2000);
}

function exportData() {
  downloadFile(readError && raw ? raw : JSON.stringify(state,null,2),'application/json',
    'GymLog-kopia-' + dateInput(Date.now()) + '.json');
}

function matchedHistory() {
  return filteredHistory(state,catalog(),ui);
}

function redrawHistory() {
  root.querySelector('#history-results').innerHTML = historyResults(matchedHistory(),ui.historyPage);
}

function editHistory(id, date = dateInput(Date.now()), plan = null) {
  const existing = state.history.find(session => session.id === id);
  if (id && !existing) return;
  const draft = existing ? structuredClone(existing) : {
    ...newSession(state,null),planId:plan?.id ?? null,name:plan?.name ?? '',rest:plan?.rest ?? state.settings.rest
  };
  draft.date = existing ? dateInput(existing.endedAt) : date;
  ui.historyDraft = draft;
  ui.historyBaseline = JSON.stringify(draft);
  show('history-edit',ui.page === 'schedule' || ui.page === 'summary',{ selectedSession:id });
}

function leaveHistoryEditor(page = ui.stack.length ? null : 'history') {
  const leave = () => {
    ui.historyDraft = null;
    ui.historyBaseline = null;
    if (page) show(page);
    else back();
  };
  if (JSON.stringify(ui.historyDraft) === ui.historyBaseline) leave();
  else confirm('Odrzucić zmiany?','Edycja treningu nie została zapisana.','Odrzuć zmiany',leave);
}

function changeHistoryRow(key, change) {
  const row = ui.historyDraft?.exercises.find(item => item.key === key);
  if (!row) return;
  change(row);
  render();
}

function saveHistoryDraft() {
  let session;
  try {
    session = editedWorkout(ui.historyDraft);
  } catch (error) {
    notify(error.message);
    return;
  }
  if (!session) return;
  if (commit(data => {
    const index = data.history.findIndex(item => item.id === session.id);
    if (index >= 0) data.history[index] = session;
    else data.history.unshift(session);
  })) {
    ui.historyDraft = null;
    ui.historyBaseline = null;
    if (ui.stack.length) back();
    else show('summary',false,{ selectedSession:session.id });
    notify('Trening zapisany');
  }
}

function leaveSummary() {
  if (ui.stack.at(-1)?.page === 'schedule') back();
  else show('history');
}

function restoreData(data) {
  if (!commit(() => data,true)) return false;
  ui.draft = null;
  ui.historyDraft = null;
  ui.historyBaseline = null;
  ui.historyPlan = '';
  ui.focusKey = null;
  restSeen = restSeconds(data.active) ? data.active.restUntil : null;
  show(data.active ? 'workout' : 'settings');
  return true;
}

async function applySync(direction, context) {
  const { key,revision,expectedRaw,local,body,remote,remoteHash } = context;
  if (localStorage.getItem(STORAGE_KEY) !== expectedRaw || raw !== expectedRaw) {
    throw new Error('Dane na tym urządzeniu zmieniły się podczas synchronizacji. Spróbuj ponownie.');
  }
  let baseline = { revision,local };
  if (direction === 'upload') {
    const result = await syncRequest(key,{ revision,body });
    baseline = { revision:result.revision,local };
  } else if (direction === 'download') {
    if (ui.page !== 'settings') throw new Error('Otwórz Profil i uruchom synchronizację ponownie.');
    if (!restoreData(remote)) return;
    baseline = { revision,local:remoteHash };
  }
  localStorage.setItem(SYNC_BASELINE_KEY,JSON.stringify(baseline));
  notify(direction === 'current' ? 'Dane na tym urządzeniu i serwerze są zgodne.' : 'Synchronizacja zakończona.');
}

async function synchronize(key, choice) {
  if (syncBusy || !ui.syncAvailable) return;
  syncBusy = true;
  try {
    if (choice && syncConflict) {
      const context = syncConflict;
      syncConflict = undefined;
      dialog.close();
      await applySync(choice,context);
      return;
    }
    if (!key) return;
    const body = JSON.stringify(state);
    const expectedRaw = raw;
    const canUpload = !readError;
    const local = await syncFingerprint(body);
    const { revision,state:remoteState } = await syncRequest(key);
    const remoteText = remoteState === null ? null : JSON.stringify(remoteState);
    const remote = remoteText === null ? null : parseBackup(remoteText,builtInIds);
    const remoteHash = remoteText === null ? null : await syncFingerprint(remoteText);
    const baseline = JSON.parse(localStorage.getItem(SYNC_BASELINE_KEY) || 'null');
    const direction = syncDirection({ local,remote:remoteHash,revision,baseline,hasLocal:expectedRaw !== null || !canUpload,canUpload });
    const context = { key,revision,expectedRaw,local,body,remote,remoteHash };
    if (direction === 'unreadable') {
      notify('Odtwórz lokalne dane z kopii JSON przed pierwszą synchronizacją.');
    } else if (direction === 'conflict') {
      if (ui.page !== 'settings') throw new Error('Otwórz Profil i uruchom synchronizację ponownie.');
      syncConflict = context;
      modal('Wybierz kopię do zachowania','<p>Na serwerze są inne dane. Wybór zastąpi całą drugą kopię.</p>' +
        '<div class="actions after">' + button('Pobierz lokalną kopię JSON','export') +
        (canUpload ? button('Zachowaj dane z tego urządzenia','sync-keep',['upload']) : '') +
        button('Pobierz i zachowaj dane z serwera','sync-keep',['download'],'primary') +
        button('Anuluj','close-dialog') + '</div>');
    } else {
      await applySync(direction,context);
    }
  } catch (error) {
    notify(error instanceof TypeError || error.name === 'TimeoutError' ?
      'Nie udało się połączyć z serwerem synchronizacji.' : error.message);
  } finally {
    syncBusy = false;
  }
}

async function importData(file) {
  if (!file) return;
  try {
    if (file.size > 10 * 1024 * 1024) throw new Error('Wybierz kopię o rozmiarze do 10 MB.');
    const data = parseBackup(await file.text(),builtInIds);
    confirm('Wczytać kopię GymLog?', 'Kopia zastąpi lokalną historię, plany, ustawienia i bieżący trening. ' +
      'Znajduje się w niej ' + data.history.length + ' zapisanych treningów.',
    'Wczytaj i zastąp',() => {
      if (restoreData(data)) notify('Kopia wczytana');
    });
  } catch (error) {
    notify(error instanceof SyntaxError ? 'Plik nie jest poprawnym JSON-em.' : error.message);
  }
}

function settingsDialog() {
  modal('Ustawienia treningu','<form id="workout-form" class="flow after"><label>Przerwa (s)' +
    '<input name="rest" required type="number" min="0" max="' + MAX_REST + '" value="' +
    state.active.rest + '"></label><label>Nazwa sesji<input name="name" required maxlength="120" value="' +
    esc(state.active.name) + '"></label>' +
    (ui.mobile && state.active.exercises.length ? '<label class="check-label"><input type="checkbox" name="focus"' +
      (ui.focusKey ? ' checked' : '') + '> Tryb skupienia</label>' : '') +
    '<button class="btn primary" type="submit">Zapisz zmiany</button></form>');
}

function exerciseRestDialog(key) {
  const row = findRow(key);
  if (!row) return;
  modal('Przerwa dla ćwiczenia','<form id="exercise-rest-form" data-key="' + esc(key) +
    '" class="flow after"><label>Przerwa (s)<input name="rest" type="number" min="0" max="' + MAX_REST +
    '" value="' + (row.rest ?? '') + '" placeholder="' + state.active.rest + '"></label>' +
    '<p>Puste pole używa przerwy sesji. Wpisz 0, aby wyłączyć automatyczny minutnik dla tego ćwiczenia.</p>' +
    '<button class="btn primary" type="submit">Zapisz przerwę</button></form>');
}

function goalDialog(id) {
  const goal = state.goals.find(item => item.id === id);
  modal('Cel obciążenia','<form id="goal-form" data-id="' + esc(id) + '" class="flow after"><label>Ciężar docelowy (kg)' +
    '<input name="kg" type="number" min="0.1" max="' + MAX_WEIGHT + '" step="0.01" required value="' +
    (goal?.kg ?? '') + '"></label><div class="actions"><button class="btn primary" type="submit">Zapisz cel</button>' +
    (goal ? button('Usuń cel','remove-goal',[id],'danger') : '') + '</div></form>');
}

function customDialog(id) {
  const exercise = id ? state.custom.find(item => item.id === id) : null;
  if (id && !exercise) return;
  modal(exercise ? 'Edytuj ćwiczenie' : 'Własne ćwiczenie',
    '<form id="custom-form" class="flow after" data-id="' + esc(exercise?.id ?? '') + '">' +
    '<label>Nazwa<input name="name" required maxlength="120" value="' + esc(exercise?.name ?? '') + '"></label>' +
    '<label>Partia mięśniowa<input name="group" list="muscle-groups" required maxlength="120" value="' +
    esc(exercise?.group ?? '') + '"></label><datalist id="muscle-groups">' +
    [...new Set(catalog().map(item => item.group))].map(group => '<option value="' + esc(group) + '">').join('') +
    '</datalist><label>Sprzęt<input name="equipment" required maxlength="120" placeholder="np. Hantle" value="' +
    esc(exercise?.equipment ?? '') + '"></label>' +
    '<label>Opis techniki<textarea name="description" rows="3" maxlength="1000">' + esc(exercise?.description ?? '') +
    '</textarea></label><button class="btn primary" type="submit">' +
    (exercise ? 'Zapisz ćwiczenie' : 'Dodaj do biblioteki') + '</button></form>');
}

const actions = {
  'weekly-goal': () => modal('Cel tygodniowy','<form id="weekly-goal-form" class="flow after">' +
    '<label>Treningi w tygodniu<input name="count" type="number" min="1" max="99" required value="' +
    (state.settings.weeklyGoal ?? 3) + '"></label><button class="btn primary">Zapisz cel</button></form>'),
  go: navigate,
  'choose-training': () => show('choose',true),
  preferences: () => { ui.preferences = true; render(); window.scrollTo(0,0); },
  profile: () => navigate('settings'),
  'plan-options': id => modal(state.plans.find(plan => plan.id === id).name,
    '<div class="flow after">' + button('Edytuj szablon','plan-choice',['edit-plan',id],'secondary','settings') +
    button('Kopiuj szablon','plan-choice',['copy-plan',id],'secondary','copy') +
    button('Usuń szablon','plan-choice',['delete-plan',id],'danger','trash') + '</div>'),
  'plan-choice': (command,id) => { dialog.close(); actions[command](id); },
  'open-schedule': openSchedule,
  'schedule-day': day => { ui.scheduleDay = day; render(); },
  'move-week': direction => { ui.weekOffset += direction; render(); },
  back,
  browse: () => openSearch(null),
  search: openSearch,
  filter: filter => {
    if (filter === 'archived' || ui.filter === 'archived') ui.group = '';
    ui.filter = filter;
    render();
  },
  'reset-search': () => { ui.query = ''; ui.filter = 'all'; ui.group = ''; render(); root.querySelector('#query')?.focus(); },
  'edit-plan': draftPlan,
  'close-editor': () => navigate('plans'),
  'move-plan': (index,offset) => { reorder(ui.draft.items,index,offset); render(); },
  'remove-plan': index => { ui.draft.items.splice(index,1); render(); },
  'copy-plan': id => {
    const original = state.plans.find(plan => plan.id === id);
    if (!original) return;
    if (commit(data => {
      data.plans.push({ ...structuredClone(original),id:uid(),name:original.name.slice(0,112)+' – kopia' });
    })) { render(); notify('Plan skopiowany'); }
  },
  'delete-plan': id => confirm('Usunąć plan?','Zapisana historia treningów pozostanie dostępna.','Usuń plan',() => {
    if (commit(data => {
      data.plans = data.plans.filter(item => item.id !== id);
      if (data.schedule) data.schedule = data.schedule.map(planId => planId === id ? null : planId);
    })) {
      if (ui.historyPlan === 'plan:' + id) {
        ui.historyPlan = state.history.some(session => session.planId === id) ? 'deleted' : '';
        ui.historyPage = 0;
      }
      render();
    }
  }),
  favorite: id => {
    if (commit(data => {
      data.favorites = data.favorites.includes(id) ? data.favorites.filter(item => item !== id) : [...data.favorites,id];
    })) render();
  },
  custom: customDialog,
  'archive-exercise': id => {
    const exercise = state.custom.find(item => item.id === id);
    if (!exercise) return;
    const archived = !exercise.archived;
    if (commit(data => { data.custom.find(item => item.id === id).archived = archived; })) {
      render();
      root.querySelector('[data-action="archive-exercise"]')?.focus();
      notify(archived ? 'Ćwiczenie przeniesione do archiwum' : 'Ćwiczenie przywrócone');
    }
  },
  pick: id => {
    const exercise = findExercise(id);
    if (!exercise || exercise.archived) return;
    modal('Dodaj ćwiczenie','<p>' + esc(exercise.name) +
      '</p><form id="pick-form" data-id="' + esc(id) + '" class="flow after"><label>Liczba serii' +
      '<input name="count" type="number" min="1" max="' + MAX_SETS + '" value="3" required></label>' +
      '<button class="btn primary" type="submit">Dodaj ćwiczenie</button></form>');
  },
  start: id => start(state.plans.find(plan => plan.id === id)),
  repeat: id => {
    const session = state.history.find(item => item.id === id);
    if (session) start(null,session);
  },
  'save-template': id => {
    const session = state.history.find(item => item.id === id);
    if (!session) return;
    const plan = planFrom(session,' – plan');
    if (!plan.items.length) { notify('Do utworzenia planu potrzebna jest seria robocza.'); return; }
    if (commit(data => { data.plans.push(plan); })) {
      notify('Plan zapisany');
      show('plans');
    }
  },
  'move-workout': (index,offset) => {
    if (!commit(data => { reorder(data.active.exercises,index,offset); })) return;
    render();
    if (ui.reordering) {
      const moved = root.querySelectorAll('.reorder-list article')[index+offset];
      const buttons = moved.querySelectorAll('button');
      const control = buttons[offset === 1 ? 1 : 0];
      (control.disabled ? moved.querySelector('button:enabled') : control)?.focus({ preventScroll:true });
      moved.scrollIntoView({ block:'nearest' });
    }
  },
  'open-exercise': key => {
    ui.openExercise = key;
    render();
    root.querySelector('.expanded-exercise')?.scrollIntoView({ block:'nearest' });
  },
  'reorder-mode': () => {
    ui.reordering = !ui.reordering;
    if (ui.reordering && !findRow(ui.openExercise)) ui.openExercise = state.active.exercises[0].key;
    render();
    window.scrollTo(0,0);
    root.querySelector('#main')?.focus({ preventScroll:true });
    if (!ui.reordering) root.querySelector('.expanded-exercise')?.scrollIntoView({ block:'nearest' });
  },
  focus: key => {
    ui.openExercise = key ?? ui.focusKey;
    ui.focusKey = key;
    ui.reordering = false;
    render();
    root.querySelector('.expanded-exercise')?.classList.add('page-enter');
    window.scrollTo(0,0);
  },
  'edit-set': (key,index) => {
    const row = findRow(key);
    if (!row || index > row.sets.length || index >= MAX_SETS) return;
    modal(row.sets[index] ? 'Edytuj serię ' + (index+1) : 'Dodaj serię',
      setEditor(row,index,findExercise(row.id).name));
  },
  'delete-edited-set': (key,index) => {
    dialog.close();
    actions['remove-set'](key,index);
  },
  'add-set': key => {
    const row = findRow(key);
    if (!row || row.sets.length >= MAX_SETS) return;
    const last = row.sets.at(-1);
    if (commit(data => {
      data.active.exercises.find(item => item.key === key).sets.push({ kg:last.kg,reps:last.reps,done:false });
    })) render();
  },
  'remove-set': (key,index) => {
    const row = findRow(key);
    if (!row || row.sets.length <= 1) return;
    const remove = () => {
      if (commit(data => { data.active.exercises.find(item => item.key === key).sets.splice(index,1); })) render();
    };
    if (row.sets[index]?.done) confirm('Usunąć serię?','Ta seria zostanie usunięta z treningu.','Usuń serię',remove);
    else remove();
  },
  'remove-exercise': key => confirm('Usunąć ćwiczenie?','Usuniesz również wszystkie jego serie w tej sesji.',
    'Usuń ćwiczenie',() => {
      if (commit(data => { data.active.exercises = data.active.exercises.filter(row => row.key !== key); })) {
        if (ui.focusKey === key) ui.focusKey = null;
        render();
      }
    }),
  'toggle-set': toggleSet,
  'toggle-pause': () => {
    if (state.active && commit(data => { toggleWorkoutPause(data.active); })) {
      restSeen = null;
      render();
      root.querySelector('[data-action="toggle-pause"]')?.focus();
    }
  },
  'workout-set-type': (key,index) => {
    const set = readSet(key,index);
    if (set && commit(data => {
      data.active.exercises.find(row => row.key === key).sets[index] = { ...set,warmup:!set.warmup };
    })) {
      render();
      focusSetType('workout-set-type',key,index);
    }
  },
  'workout-settings': settingsDialog,
  'exercise-rest': exerciseRestDialog,
  'rest-detail': () => modal('Odpoczynek','<div class="rest-panel"><p class="eyebrow">Minutnik</p>' +
    '<h2>Czas na przerwę</h2><p class="expanded-clock mono" data-rest-expanded>' +
    timer(restSeconds(state.active)) + '</p><p class="rest-status">' +
    (state.active.restPaused ? 'Wstrzymano' : 'Do następnej serii') + '</p><div class="rest-controls">' +
    button('−15 s','rest-add',[-15]) + button(state.active.restPaused ? 'Wznów' : 'Wstrzymaj','rest-toggle',[],'primary') +
    button('+15 s','rest-add',[15]) + '</div>' + button('Wróć do serii','close-dialog',[],'secondary full') +
    button('Zakończ przerwę','rest-stop',[],'quiet') + '</div>'),
  'rest-toggle': () => setRest(restSeconds(state.active),!state.active.restPaused),
  'rest-start': () => setRest(state.active.rest),
  'rest-stop': () => {
    setRest(0);
    if (dialog.open && dialog.querySelector('[data-rest-expanded]')) dialog.close();
  },
  'rest-add': seconds => setRest(Math.min(MAX_REST,restSeconds(state.active)+seconds),Boolean(state.active.restPaused)),
  finish,
  'leave-workout': () => modal('Opuścić trening?',leaveWorkout(state.active)),
  'keep-workout': () => {
    dialog.close();
    navigate('home');
  },
  discard: () => confirm('Porzucić trening?','Utracisz wszystkie serie i notatki z bieżącej sesji.',
    'Porzuć trening',() => {
      if (commit(data => { data.active = null; })) { ui.focusKey = null; show('home'); }
    }),
  'edit-history': editHistory,
  'log-schedule-day': () => {
    const { date,plan } = scheduledWeek(state,ui.weekOffset)[ui.scheduleDay];
    const selectedDate = dateInput(date.getTime());
    if (selectedDate <= dateInput(Date.now())) editHistory(null,selectedDate,plan);
  },
  'close-history-edit': leaveHistoryEditor,
  'history-use-plan': () => {
    const draft = ui.historyDraft;
    if (!draft || draft.exercises.length) return;
    const plan = state.plans.find(item => item.id === draft.planId);
    if (!plan?.items.length) return;
    draft.exercises = plan.items.map(item => ({
      ...historyExercise(item.id,item.count),...(item.rest == null ? {} : { rest:item.rest })
    }));
    if (!draft.name.trim()) draft.name = plan.name;
    render();
    root.querySelector('[data-history-set="kg"]')?.focus();
  },
  'history-add-set': key => changeHistoryRow(key,row => {
    if (row.sets.length < MAX_SETS) row.sets.push({ ...row.sets.at(-1) });
  }),
  'history-set-type': (key,index) => {
    changeHistoryRow(key,row => { row.sets[index].warmup = !row.sets[index].warmup; });
    focusSetType('history-set-type',key,index);
  },
  'history-remove-set': (key,index) => changeHistoryRow(key,row => {
    if (row.sets.length > 1) row.sets.splice(index,1);
  }),
  'history-remove-exercise': key => {
    ui.historyDraft.exercises = ui.historyDraft.exercises.filter(row => row.key !== key);
    render();
  },
  'volume-days': days => { ui.volumeDays = days; render(); },
  'journal-tab': records => { ui.records = records; render(); },
  'volume-info': label => modal('Objętość treningowa','<p>' + esc(label) + '</p>'),
  'history-reset': () => {
    ui.historyQuery = '';
    ui.historyDays = 0;
    ui.historyPlan = '';
    ui.historyPage = 0;
    render();
  },
  'history-page': page => {
    ui.historyPage = page;
    redrawHistory();
    root.querySelector('#history-count')?.focus();
  },
  'history-export': () => {
    const matches = matchedHistory();
    if (matches.length) downloadFile(historyCsv(matches,catalog()),'text/csv;charset=utf-8',
      'GymLog-treningi-' + dateInput(Date.now()) + '.csv');
  },
  summary: id => show('summary',ui.page === 'schedule',{ selectedSession:id }),
  'summary-back': leaveSummary,
  'delete-history': id => confirm('Usunąć trening z historii?','Rekordy i wykresy zostaną przeliczone.','Usuń trening',() => {
    if (commit(data => { data.history = data.history.filter(item => item.id !== id); })) leaveSummary();
  }),
  exercise: (id,tab) => show('exercise',true,{
    exerciseId:id,detailTab:tab,metric:'weight',trendSession:null,trendPage:0
  }),
  motion: (id) => {
    const svg = root.querySelector('.motion-live svg');
    const control = root.querySelector('[data-action="motion"]');
    if (!svg || !control) return;
    const running = control.getAttribute('aria-pressed') === 'true';
    control.setAttribute('aria-pressed',String(!running));
    control.lastChild.textContent = running ? 'Pokaż ruch' : 'Zatrzymaj ruch';
    if (running) return;
    const start = performance.now();
    const frame = timestamp => {
      if (!svg.isConnected || control.getAttribute('aria-pressed') !== 'true') return;
      const progress = (1 - Math.cos((timestamp-start) / 1600 * Math.PI)) / 2;
      svg.innerHTML = motionArt(technique[id],progress);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  },
  'detail-tab': tab => { ui.detailTab = tab; render(); },
  metric: metric => { ui.metric = metric; render(); },
  'trend-page': page => { ui.trendPage = page; ui.trendSession = null; render(); },
  'trend-session': id => { ui.trendSession = id; render(); },
  goal: goalDialog,
  'remove-goal': id => {
    if (commit(data => { data.goals = data.goals.filter(item => item.id !== id); })) { dialog.close(); render(); }
  },
  export: exportData,
  'sync-keep': direction => { void synchronize(null,direction); },
  import: () => root.querySelector('#import-file')?.click(),
  'enable-alerts': () => changeAlerts(true),
  'disable-alerts': () => changeAlerts(false),
  install: async () => {
    const prompt = ui.install;
    ui.install = null;
    refreshInstallation();
    try {
      if (prompt) await prompt.prompt();
    } catch {
      notify('Spróbuj zainstalować GymLog z menu przeglądarki.');
    }
  },
  'close-dialog': () => { confirmed = undefined; syncConflict = undefined; dialog.close(); },
  confirm: () => {
    const callback = confirmed;
    confirmed = undefined;
    dialog.close();
    callback?.();
  }
};

document.addEventListener('click',event => {
  const control = event.target.closest('[data-action]');
  if (!control || !Object.hasOwn(actions,control.dataset.action)) return;
  const run = actions[control.dataset.action];
  if (run) run(...JSON.parse(control.dataset.args));
});

document.addEventListener('input',event => {
  const el = event.target;
  if (el.id === 'query') {
    ui.query = el.value;
    root.querySelector('#search-results').innerHTML = searchResults(state,ui,catalog());
  } else if (el.id === 'history-query') {
    ui.historyQuery = el.value;
    ui.historyPage = 0;
    redrawHistory();
  } else if (ui.historyDraft && el.form?.id === 'history-edit-form') {
    if (el.dataset.historySet) {
      const row = ui.historyDraft.exercises.find(item => item.key === el.dataset.row);
      const field = el.dataset.historySet;
      row.sets[Number(el.dataset.index)][field] = el.value;
      el.setAttribute('aria-invalid',String(parseSetValue(el.value,field) === null));
    } else if (['name','date','notes'].includes(el.name)) {
      ui.historyDraft[el.name] = el.value;
    }
  } else if (el.dataset.set && findRow(el.dataset.key)) {
    const field = el.dataset.set;
    const value = parseSetValue(el.value,field);
    const index = Number(el.dataset.index);
    const set = findRow(el.dataset.key).sets[index];
    el.setAttribute('aria-invalid',String(value === null && Boolean(el.value.trim())));
    if (!set.done && set[field] !== value) commit(data => {
      data.active.exercises.find(row => row.key === el.dataset.key).sets[index][field] = value;
    });
  } else if (el.id === 'workout-notes') {
    commit(data => { data.active.notes = el.value; });
  } else if (ui.draft && el.form?.id === 'plan-form') {
    if (el.name === 'plan-name') ui.draft.name = el.value;
    if (el.name === 'plan-rest') ui.draft.rest = el.value;
    if (el.dataset.planCount) ui.draft.items.find(item => item.key === el.dataset.planCount).count = el.value;
    if (el.dataset.planField) {
      const row = ui.draft.items.find(item => item.key === el.dataset.key);
      row[el.dataset.planField] = el.value;
    }
  }
});

document.addEventListener('change',event => {
  const el = event.target;
  if (el.id === 'group') {
    ui.group = el.value;
    root.querySelector('#search-results').innerHTML = searchResults(state,ui,catalog());
  } else if (el.id === 'schedule-plan') {
    const planId = el.value || null;
    const saved = commit(data => {
      data.schedule ??= Array(7).fill(null);
      data.schedule[ui.scheduleDay] = planId;
    });
    render();
    root.querySelector('#schedule-plan')?.focus();
    if (saved) notify('Harmonogram zapisany');
  } else if (el.id === 'history-days') {
    ui.historyDays = Number(el.value);
    ui.historyPage = 0;
    redrawHistory();
  } else if (el.id === 'history-plan-filter') {
    ui.historyPlan = el.value;
    ui.historyPage = 0;
    redrawHistory();
  } else if (el.id === 'history-plan' && ui.historyDraft) {
    ui.historyDraft.planId = el.value || null;
    if (!ui.historyDraft.exercises.length) {
      render();
      root.querySelector('#history-plan')?.focus();
    }
  } else if (el.id === 'import-file') {
    void importData(el.files[0]);
    el.value = '';
  }
});

document.addEventListener('submit',event => {
  const form = event.target;
  event.preventDefault();
  const values = new FormData(form);
  const get = name => String(values.get(name) ?? '').trim();
  if (form.id === 'set-form') {
    const key = form.dataset.key;
    const index = Number(form.dataset.index);
    const kg = parseSetValue(get('kg'),'kg');
    const reps = parseSetValue(get('reps'),'reps');
    const error = form.querySelector('[role="alert"]');
    if (kg === null || reps === null) {
      error.hidden = false;
      error.textContent = kg === null ? 'Podaj od 0 do 2000 kg, do dwóch miejsc po przecinku.' :
        'Podaj liczbę całkowitą od 1 do 999.';
      form.elements[kg === null ? 'kg' : 'reps'].focus();
      return;
    }
    if (commit(data => {
      const sets = data.active.exercises.find(row => row.key === key).sets;
      sets[index] = { kg,reps,done:sets[index]?.done ?? false,warmup:values.has('warmup') };
    })) {
      dialog.close();
      render();
      focusSetType('edit-set',key,index);
    } else {
      error.hidden = false;
      error.textContent = toast.textContent;
    }
  } else if (form.id === 'weekly-goal-form') {
    const goal = Number(get('count'));
    if (Number.isInteger(goal) && goal >= 1 && goal <= 99 && commit(data => { data.settings.weeklyGoal = goal; })) {
      dialog.close();
      render();
    }
  } else if (form.id === 'sync-form') {
    const key = get('key');
    form.reset();
    void synchronize(key);
  } else if (form.id === 'reminders-form') {
    try {
      downloadFile(reminderCalendar(state,get('time')),'text/calendar;charset=utf-8','GymLog-przypomnienia.ics');
      notify('Dodaj pobrany plik do kalendarza na urządzeniu.');
    } catch (error) {
      notify(error.message);
    }
  } else if (form.id === 'plan-form') {
    const name = get('plan-name');
    if (!name || !ui.draft.items.length) {
      notify('Podaj nazwę planu i dodaj przynajmniej jedno ćwiczenie.');
      return;
    }
    const items = ui.draft.items.map(item => ({
      ...item,count:Number(item.count),
      targetReps:parseSetValue(item.targetReps,'reps'),startKg:parseSetValue(item.startKg,'kg'),
      rest:String(item.rest ?? '').trim() ? Number(item.rest) : null
    }));
    if (ui.draft.items.some((item,index) =>
      (String(item.startKg ?? '').trim() && items[index].startKg === null) ||
      (String(item.targetReps ?? '').trim() && items[index].targetReps === null))) {
      notify('Podaj ciężar od 0 do 2000 kg i od 1 do 999 powtórzeń lub zostaw pola puste.');
      return;
    }
    if (items.some(({ rest }) => rest !== null && (!Number.isInteger(rest) || rest < 0 || rest > MAX_REST))) {
      notify('Podaj przerwę od 0 do ' + MAX_REST + ' sekund lub zostaw pole puste.');
      return;
    }
    const plan = { ...ui.draft,name,rest:Number(get('plan-rest')),items };
    if (commit(data => {
      const index = data.plans.findIndex(item => item.id === plan.id);
      if (index >= 0) data.plans[index] = plan;
      else data.plans.push(plan);
    })) { ui.draft = null; show('plans'); notify('Plan zapisany'); }
  } else if (form.id === 'history-edit-form') {
    ui.historyDraft.planId = values.get('planId') || null;
    saveHistoryDraft();
  } else if (form.id === 'pick-form') {
    pick(form.dataset.id,Number(get('count')));
  } else if (form.id === 'settings-form') {
    if (commit(data => {
      data.settings = { ...data.settings,name:get('name'),rest:Number(get('rest')),
        autoRest:values.has('autoRest'),sound:values.has('sound'),onboarded:true };
    })) { unlockSound(); render(); notify('Ustawienia zapisane'); }
  } else if (form.id === 'exercise-rest-form') {
    const key = form.dataset.key;
    const value = get('rest');
    const rest = value ? Number(value) : null;
    if (!findRow(key) || (rest !== null && (!Number.isInteger(rest) || rest < 0 || rest > MAX_REST))) return;
    if (commit(data => { data.active.exercises.find(row => row.key === key).rest = rest; })) {
      dialog.close();
      render();
      notify('Przerwa zapisana');
    }
  } else if (form.id === 'workout-form') {
    if (!get('name')) { notify('Podaj nazwę sesji.'); return; }
    if (commit(data => {
      data.active.rest = Number(get('rest'));
      data.active.name = get('name');
    })) {
      dialog.close();
      if (form.elements.focus && form.elements.focus.checked !== Boolean(ui.focusKey)) {
        actions.focus(ui.focusKey ? null : (findRow(ui.openExercise) ?? state.active.exercises[0]).key);
      } else render();
    }
  } else if (form.id === 'goal-form') {
    const goal = { id:form.dataset.id,kg:Number(get('kg')) };
    if (commit(data => { data.goals = [...data.goals.filter(item => item.id !== goal.id),goal]; })) {
      dialog.close();
      render();
    }
  } else if (form.id === 'custom-form') {
    const id = form.dataset.id;
    const existing = id ? state.custom.find(exercise => exercise.id === id) : null;
    if (id && !existing) return;
    const item = { ...existing,id:id || uid(),name:get('name'),group:get('group'),
      equipment:get('equipment'),description:get('description') };
    if (!item.name || !item.group || !item.equipment) { notify('Uzupełnij nazwę, partię i sprzęt.'); return; }
    if (catalog().some(exercise => exercise.id !== item.id && normalize(exercise.name) === normalize(item.name))) {
      notify('Ćwiczenie o tej nazwie jest już w bibliotece.');
      return;
    }
    if (commit(data => {
      const index = data.custom.findIndex(exercise => exercise.id === item.id);
      if (index >= 0) data.custom[index] = item;
      else data.custom.push(item);
    })) {
      dialog.close();
      if (!existing) {
        ui.query = item.name;
        ui.group = '';
        ui.filter = 'all';
      }
      render();
      notify(existing ? 'Ćwiczenie zapisane' : 'Ćwiczenie dodane');
    }
  }
});

dialog.addEventListener('cancel',() => { confirmed = undefined; syncConflict = undefined; });

function refreshInstallation() {
  const panel = root.querySelector('#installation');
  if (panel) panel.innerHTML = installationPanel(ui);
}

window.addEventListener('appinstalled',() => {
  ui.installed = true;
  ui.install = null;
  refreshInstallation();
});

window.addEventListener('beforeinstallprompt',event => {
  event.preventDefault();
  ui.install = event;
  refreshInstallation();
});

window.addEventListener('storage',event => {
  if (event.key === alertKey) refreshAlerts();
  if (event.key === STORAGE_KEY && event.newValue !== raw) {
    notify('Dane zmieniły się w innej karcie. Odśwież tę kartę przed dalszą edycją.');
  }
});

if ('serviceWorker' in navigator && window.isSecureContext && location.protocol !== 'file:') {
  ui.offline = 'pending';
  navigator.serviceWorker.register('./sw.js').then(registration => {
    function updateStatus() {
      ui.updateWaiting = Boolean(registration.waiting && registration.active);
      ui.offline = registration.active?.state === 'activated' ? 'ready' :
        registration.installing || registration.waiting || registration.active ? 'pending' : 'error';
      refreshInstallation();
    }
    function watchInstall() {
      registration.installing?.addEventListener('statechange',updateStatus);
      updateStatus();
    }
    registration.addEventListener('updatefound',watchInstall);
    navigator.serviceWorker.addEventListener('controllerchange',updateStatus);
    registration.active?.addEventListener('statechange',updateStatus);
    watchInstall();
  }).catch(() => {
    ui.offline = 'error';
    refreshInstallation();
  });
}

phone?.addEventListener('change',event => {
  ui.mobile = event.matches;
  if (!ui.mobile) ui.reordering = false;
  if (['home','workout','exercise','plans','choose','settings','editor','search','progress','history','summary'].includes(ui.page)) render();
});
render();
setInterval(tick,250);
