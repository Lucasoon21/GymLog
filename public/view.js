import { ic, esc, technique, muscleMap, diagram, motionArt, backZones } from './catalog.js';
import { currentWeek, dayKey, exerciseHistory, exerciseSummaries, isWorkingSet, lastSets, MAX_REPS, MAX_REST, MAX_SETS, MAX_WEIGHT, normalize, sessionRecords, scheduledWeek, sessionStats, volumePeriods, workoutElapsed } from './domain.js';

import { dateInput, filteredHistory } from './journal.js';

const format = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 2 });
const shortDate = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short' });
const longDate = new Intl.DateTimeFormat('pl-PL', { dateStyle: 'medium' });
export const fmt = value => format.format(value);
export const timer = seconds => [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
export const duration = session => Math.floor(workoutElapsed(session) / 1000);
export const restSeconds = session => session?.restPaused ?? Math.max(0, Math.ceil(((session?.restUntil ?? 0) - Date.now()) / 1000));
export const action = (name, ...args) => 'data-action="' + name + '" data-args="' + esc(JSON.stringify(args)) + '"';
export const button = (label, name, args = [], style = 'secondary', icon = '') =>
  '<button class="btn ' + style + '" type="button" ' + action(name, ...args) + '>' +
    (icon ? ic(icon) : '') + esc(label) + '</button>';
const iconButton = (label, icon, name, args = [], disabled = false) =>
  '<button type="button" class="icon" aria-label="' + esc(label) + '" title="' + esc(label) + '" ' +
  action(name, ...args) + (disabled ? ' disabled' : '') + '>' + ic(icon) + '</button>';
const exerciseCount = value => value + ' ' + (
  value === 1 ? 'ćwiczenie' : value % 10 >= 2 && value % 10 <= 4 && (value % 100 < 12 || value % 100 > 14) ?
    'ćwiczenia' : 'ćwiczeń'
);
const seriesCount = value => value + ' ' + (
  value === 1 ? 'seria' : value % 10 >= 2 && value % 10 <= 4 && (value % 100 < 12 || value % 100 > 14) ?
    'serie' : 'serii'
);
const square = icon => '<span class="square">' + ic(icon) + '</span>';
const heading = (title, subtitle = '', controls = '') => '<header class="page-head"><div><h1>' +
  esc(title) + '</h1>' + (subtitle ? '<p>' + esc(subtitle) + '</p>' : '') + '</div>' + controls + '</header>';
const section = (title, controls = '') => '<header class="section"><h2>' + esc(title) + '</h2>' + controls + '</header>';
const empty = (icon, title, copy, controls = '') => '<div class="empty card">' + square(icon) +
  '<h3>' + esc(title) + '</h3>' + (copy ? '<p>' + esc(copy) + '</p>' : '') + controls + '</div>';
const ordered = history => [...history].sort((a, b) => b.endedAt - a.endedAt);
const countSets = plan => plan.items.reduce((sum, item) => sum + item.count, 0);
const sorted = items => [...items].sort((a, b) => a.name.localeCompare(b.name, 'pl'));
const navItems = [['home','home','Start'], ['plans','plan','Plany'], ['history','history','Historia'],
  ['progress','chart','Progres'], ['settings','user','Profil']];

export function layout(state, ui, body) {
  const initials = state.settings.name.trim().split(/\s+/).slice(0,2).map(word => word[0]).join('').toLocaleUpperCase('pl');
  const labels = { home:'Dzisiaj',plans:'Treningi',progress:'Postępy' };
  const sectionName = ({ editor: 'plans', schedule: 'plans', summary: 'history', 'history-edit': 'history', exercise: 'progress' })[ui.page] ?? ui.page;
  return '<header class="mast"><div class="mast-inner"><button class="brand" type="button" ' + action('go','home') +
    '><span class="mark">' + ic('logo') + '</span>GymLog</button><nav aria-label="Nawigacja główna">' +
    navItems.map(([id, icon, label]) => '<button type="button" ' + action('go',id) +
      (sectionName === id ? ' aria-current="page"' : '') + '>' + ic(icon) + '<span>' +
      (ui.mobile ? labels[id] ?? label : label) + '</span></button>').join('') +
    '</nav><div class="mast-tools">' + (ui.mobile && ui.page === 'home' ?
      '<button class="icon avatar" aria-label="Profil" ' + action('go','settings') + '>' + (esc(initials) || ic('user')) + '</button>' :
      ui.mobile && ui.page === 'plans' ? iconButton('Nowy szablon','plus','edit-plan',[null]) :
      ui.mobile && ui.page === 'settings' ? iconButton('Ustawienia','settings','preferences') :
      iconButton('Biblioteka ćwiczeń','search','browse')) +
    '</div></div></header><main id="main" data-page="' + ui.page + '" tabindex="-1">' + body + '</main>' +
    (state.active && (state.active.pausedAt === undefined || ui.page !== 'workout') ?
      '<aside class="dock" aria-label="Aktywny trening"><div class="dock-inner" id="dock-content">' +
    dock(state, ui) + '</div></aside>' : '');
}

export function dock(state, ui) {
  const active = state.active;
  const seconds = restSeconds(active);
  if (!active) return '';
  if (seconds) return '<button class="dock-detail grow" type="button" aria-label="Otwórz ekran przerwy" ' +
    action('rest-detail') + '>' + square('clock') + '<span><strong>Przerwa</strong><small>' + (active.restPaused ? 'Wstrzymano' : 'Odpoczynek między seriami') + '</small></span></button>' +
    '<button type="button" class="mono rest-time" aria-label="Otwórz minutnik przerwy" ' + action('rest-detail') + ' data-rest-clock>' + timer(seconds) + '</button>' +
    '<button type="button" class="btn secondary" ' + action('rest-add',15) + '>+15 s</button>' +
    iconButton('Zakończ przerwę','close','rest-stop');
  if (ui.page !== 'workout') return square('play') + '<div class="grow"><strong>' + esc(active.name) +
    '</strong><small>' + (active.pausedAt === undefined ? 'Trening w toku' : 'Trening wstrzymany') +
    '</small></div>' + button('Otwórz trening','go',['workout'],'primary');
  return square('clock') + '<div class="grow"><strong>Minutnik przerwy</strong><small>Domyślnie ' + active.rest + ' s</small></div>' +
    (active.rest ? button('Włącz','rest-start') : button('Ustaw','workout-settings'));
}

function metric(label, value, suffix = '') {
  return '<div class="metric card"><small>' + esc(label) + '</small><strong>' + value +
    (suffix ? '<span>' + esc(suffix) + '</span>' : '') + '</strong></div>';
}
const metrics = (...items) => '<div class="metrics">' + items.join('') + '</div>';
function workoutRow(item) {
  const stats = sessionStats(item);
  return '<button class="row" type="button" ' + action('summary',item.id) + '>' + square('history') +
    '<span class="grow"><strong>' + esc(item.name) + '</strong><small>' + longDate.format(item.endedAt) +
    ' · ' + seriesCount(stats.count) + ' · ' + Math.round(duration(item) / 60) + ' min</small></span><span class="row-value">' +
    fmt(stats.volume) + ' kg</span>' + ic('arrow') + '</button>';
}

function home(state,ui) {
  const active = state.active;
  const week = scheduledWeek(state);
  const today = dayKey(Date.now());
  const todayIndex = week.findIndex(day => dayKey(day.date.getTime()) === today);
  const scheduled = week[todayIndex]?.plan;
  const plan = scheduled?.items.length ? scheduled : state.plans.find(item => item.items.length);
  const recent = ordered(state.history).slice(0, 3);
  const thisWeek = week.flatMap(day => day.workouts);
  const volume = thisWeek.reduce((sum, session) => sum + sessionStats(session).volume, 0);
  const hero = '<article class="hero"><div class="hero-content"><small>' +
    (active ? 'Trening w toku' : scheduled && plan === scheduled ? 'Zaplanowane na dziś' : plan ? 'Następny trening' : 'Trening dowolny') + '</small><h2>' +
    esc(active?.name ?? plan?.name ?? 'Zacznij trening') + '</h2><p>' +
    (active ? seriesCount(sessionStats(active).count) + ' odnotowane w sesji' : plan ?
    exerciseCount(plan.items.length) + ' · ' + seriesCount(countSets(plan)) : 'Dodaj ćwiczenia w trakcie sesji.') +
    '</p><div class="actions">' + (active ? button('Wznów trening','go',['workout'],'primary','play') :
      (ui.mobile && !plan ? button('Rozpocznij trening','choose-training',[],'primary','play') :
        button('Rozpocznij trening','start',[plan?.id ?? null],'primary','play')) +
      (plan && !ui.mobile ? button('Trening dowolny','start',[null],'secondary') : '')) + '</div></div></article>';
  if (ui.mobile) {
    const date = new Intl.DateTimeFormat('pl-PL',{ weekday:'long',day:'numeric',month:'long' }).format(Date.now());
    const name = state.settings.name.trim().split(/\s+/)[0];
    return '<div class="mobile-home"><div class="eyebrow">' + date + '</div><h1>' +
      (name ? 'Cześć, ' + esc(name) + '!' : 'Cześć!') + '</h1><p>Gotowy na kolejny trening?</p>' + hero +
      section('Ten tydzień',button('Zmień cel','weekly-goal',[],'quiet','arrow')) +
      '<div class="card week-card"><div class="spread"><b>' + thisWeek.length + ' z ' +
      (state.settings.weeklyGoal ?? 3) + ' treningów</b><small>' + shortDate.format(week[0].date) + ' – ' +
      shortDate.format(week[6].date) + '</small></div>' + weekGrid(week,todayIndex,'open-schedule') + '</div>' +
      section('Ostatni trening',button('Zobacz historię','go',['history'],'quiet','arrow')) +
      (recent.length ? '<div class="card rows">' + workoutRow(recent[0]) + '</div>' :
        '<p class="card empty">Zapisane treningi pojawią się w historii.</p>') +
      (!active && plan ? section('Własny trening',button('Rozpocznij','choose-training',[],'quiet','plus')) : '') + '</div>';
  }
  return heading(state.settings.name ? 'Cześć, ' + state.settings.name : 'Dziennik treningowy',
    new Intl.DateTimeFormat('pl-PL',{ dateStyle:'full' }).format(Date.now())) +
    hero + '<div class="split"><section>' + section('Ten tydzień',
      button('Harmonogram','open-schedule',[todayIndex],'quiet')) + weekGrid(week,todayIndex,'open-schedule') + metrics(metric('Treningi', thisWeek.length), metric('Objętość', fmt(volume), ' kg')) +
    '</section><section>' + section('Ostatnie treningi', button('Cała historia','go',['history'],'quiet')) +
    (recent.length ? '<div class="card rows">' + recent.map(workoutRow).join('') + '</div>' :
      empty('history','Tu pojawią się treningi','Zapisz pierwszą sesję, aby zacząć śledzić postępy.')) + '</section></div>';
}

const phoneTitle = (label,title,copy = '') => '<p class="eyebrow">' + esc(label) + '</p>' + heading(title,copy);
const phoneBack = (title,command = 'back',extra = '') => '<header class="spread phone-top">' +
  iconButton('Wróć','back',command) + '<strong>' + esc(title) + '</strong>' + (extra || '<span class="top-space"></span>') + '</header>';
const shortcut = (icon,title,command,copy = '') => '<button type="button" class="row" ' + action(command) + '>' +
  square(icon) + '<span class="grow"><strong>' + esc(title) + '</strong>' +
  (copy ? '<small>' + esc(copy) + '</small>' : '') + '</span>' + ic('arrow') + '</button>';

function plans(state,ui) {
  const choosing = ui.page === 'choose';
  if (ui.mobile || choosing) return (choosing ?
    phoneBack('Nowy trening','back',iconButton('Dodaj szablon','plus','edit-plan',[null])) +
    phoneTitle('Szablony','Wybierz trening','Wybierz szablon lub zacznij od pustej sesji.') :
    phoneTitle('Szablony','Twoje treningi','Twórz szablony i wykorzystuj je podczas treningu.')) +
    section('Zapisane szablony') + (state.plans.length ? '<div class="card rows">' +
      state.plans.map(plan => '<div class="search-row"><button type="button" class="row" ' +
        action(choosing && plan.items.length ? 'start' : 'edit-plan',plan.id) + '>' + square('plan') + '<span class="grow"><strong>' + esc(plan.name) +
        '</strong><small>' + exerciseCount(plan.items.length) + ' · ' + seriesCount(countSets(plan)) + '</small></span>' +
        (choosing && plan.items.length ? ic('play') : '') + '</button>' +
        (!choosing && plan.items.length ? iconButton('Rozpocznij ' + plan.name,'play','start',[plan.id]) : '') +
        iconButton('Opcje ' + plan.name,'dots','plan-options',[plan.id]) + '</div>').join('') + '</div>' :
      empty('plan','Brak szablonów','',button('Nowy szablon','edit-plan',[null],'secondary','plus'))) +
    '<div class="after">' + button('Pusty trening','start',[null],'primary full','plus') + '</div>' +
    (choosing ? '' : '<div class="card rows after">' + shortcut('plan','Harmonogram','open-schedule') +
    shortcut('search','Biblioteka ćwiczeń','browse') + '</div>');
  return heading('Plany treningowe','Wybierz szablon lub ułóż własny.', '<div class="actions">' +
    button('Harmonogram','open-schedule',[],'secondary','plan') +
    button('Nowy plan','edit-plan',[null],'primary','plus') + '</div>') +
    (state.plans.length ? '<div class="plan-grid">' + state.plans.map(plan => {
      const last = ordered(state.history).find(session => session.planId === plan.id);
      return '<article class="card plan-card"><div class="spread">' + square('plan') +
        '<span class="pill">' + (last ? 'Ostatnio ' + shortDate.format(last.endedAt) : plan.rest + ' s przerwy') + '</span></div><h2>' +
        esc(plan.name) + '</h2><p>' + exerciseCount(plan.items.length) + ' · ' + seriesCount(countSets(plan)) + '</p><div class="actions">' +
        (plan.items.length ? button('Rozpocznij','start',[plan.id],'primary','play') : '') +
        button('Edytuj','edit-plan',[plan.id]) + iconButton('Kopiuj plan','copy','copy-plan',[plan.id]) +
        iconButton('Usuń plan','trash','delete-plan',[plan.id]) + '</div></article>';
    }).join('') + '</div>' : empty('plan','Brak planów','Dodaj szablon z własną listą ćwiczeń.')) +
    '<div class="actions after">' + button('Trening dowolny','start',[null],'secondary','play') +
    button('Biblioteka ćwiczeń','browse',[],'secondary','search') + '</div>';
}

const weekdays = ['Poniedziałek','Wtorek','Środa','Czwartek','Piątek','Sobota','Niedziela'];
const shortDays = ['Pn','Wt','Śr','Cz','Pt','So','Nd'];

function weekGrid(week, selected, command) {
  const today = dayKey(Date.now());
  return '<div class="card week week-buttons">' + week.map(({date,plan,workouts,completed},index) => {
    const current = dayKey(date.getTime()) === today;
    const label = weekdays[index] + ', ' + longDate.format(date) + (plan ? ' · ' + plan.name : '') +
      (completed ? ' · plan wykonany' : workouts.length ? ' · trening zapisany' : '');
    return '<div><small>' + shortDays[index] + '</small><button type="button" class="' +
      (workouts.length ? 'done ' : '') + (current ? 'today ' : '') + (index === selected ? 'day-selected' : '') +
      '" aria-pressed="' + (index === selected) + '" aria-label="' + esc(label) + '" title="' + esc(label) + '" ' +
      action(command,index) + '>' + (command === 'open-schedule' && workouts.length ? ic('check') : date.getDate()) +
      (plan ? '<i class="' + (completed ? 'completed' : '') + '"></i>' : '') +
      '</button></div>';
  }).join('') + '</div>';
}

function scheduleView(state, ui) {
  const week = scheduledWeek(state,ui.weekOffset);
  const index = ui.scheduleDay;
  const { date,plan,workouts,completed } = week[index];
  const assignments = week.filter(day => day.plan).length;
  const finished = week.filter(day => day.completed).length;
  const options = state.plans.filter(item => item.items.length);
  const canLog = dateInput(date.getTime()) <= dateInput(Date.now());
  return heading('Harmonogram treningów','',button('Plany','go',['plans'],'secondary','back')) +
    '<div class="spread wrap schedule-nav"><div class="actions">' +
    iconButton('Poprzedni tydzień','back','move-week',[-1]) + iconButton('Następny tydzień','arrow','move-week',[1]) +
    '<strong>' + shortDate.format(week[0].date) + ' – ' + longDate.format(week[6].date) + '</strong></div>' +
    button('Bieżący tydzień','open-schedule',[],'secondary') + '</div>' + weekGrid(week,index,'schedule-day') +
    (assignments ? '<p class="schedule-tally">Wykonane plany w tygodniu: ' + finished + ' / ' + assignments + '</p>' : '') +
    section(weekdays[index] + ' · ' + longDate.format(date)) +
    '<div class="card note"><label>Plan powtarzany w ten dzień tygodnia<select id="schedule-plan"' +
    (options.length ? '' : ' disabled') + '><option value="">Bez planu</option>' +
    options.map(item => '<option value="' + esc(item.id) + '"' + (item.id === plan?.id ? ' selected' : '') +
      '>' + esc(item.name) + '</option>').join('') + '</select></label>' +
    (plan ? '<div class="actions after">' + button('Rozpocznij teraz','start',[plan.id],'primary','play') + '</div>' :
      options.length ? '' : '<div class="after">' + button('Utwórz plan','edit-plan',[null],'secondary','plus') + '</div>') +
    '</div>' + section('Zapisane tego dnia',canLog ? button('Dodaj trening','log-schedule-day',[],'secondary','plus') : '') +
    (workouts.length ? '<div class="card rows">' + workouts.map(workoutRow).join('') + '</div>' :
      empty('history','Brak zapisanych treningów','')) +
    (assignments ? section('Przypomnienia') + '<form id="reminders-form" class="card note">' +
      '<div class="spread wrap"><label>Godzina przypomnienia<input name="time" type="time" value="18:00" required></label>' +
      '<button class="btn secondary" type="submit">' + ic('bell') + 'Pobierz plik kalendarza</button></div>' +
      '<p class="after">Zaimportuj plik w kalendarzu urządzenia i sprawdź ustawienia alertów.</p></form>' : '');
}

function editor(ui, find) {
  const plan = ui.draft;
  if (!plan) return '';
  return (ui.mobile ? phoneBack('Edytor szablonu','close-editor') + phoneTitle('Szablony',ui.editing ? 'Edytuj szablon' : 'Nowy szablon') : heading(ui.editing ? 'Edytuj plan' : 'Nowy plan','',button('Anuluj','close-editor',[],'secondary','back'))) +
    '<form id="plan-form" class="flow"><div class="card form-grid"><label>Nazwa planu<input required maxlength="120" ' +
    'name="plan-name" value="' + esc(plan.name) + '" placeholder="np. Trening całego ciała"></label>' +
    '<label>Przerwa (s)<input name="plan-rest" required type="number" min="0" max="600" value="' + esc(plan.rest) + '"></label></div>' +
    section('Ćwiczenia',button(ui.mobile ? 'Dodaj' : 'Dodaj ćwiczenie','search',['plan'],'secondary','plus')) +
    (plan.items.length ? '<div class="flow">' + plan.items.map((row,index) => {
      const exercise = find(row.id);
      const key = esc(row.key);
      const label = esc(exercise.name);
      return '<article class="card plan-item"><div class="spread wrap">' + (ui.mobile ? thumbnail(row.id) : '') + '<div class="row-text"><strong>' +
        label + '</strong><small>' + esc(exercise.group) + '</small></div><div class="row-controls">' +
        iconButton('Przesuń w górę','up','move-plan',[index,-1],index === 0) +
        iconButton('Przesuń w dół','down','move-plan',[index,1],index === plan.items.length - 1) +
        iconButton('Usuń z planu','trash','remove-plan',[index]) + '</div></div><div class="plan-fields">' +
        '<label>Serie<input aria-label="Serie: ' + label + '" data-plan-count="' + key +
        '" type="number" required min="1" max="' + MAX_SETS + '" value="' + esc(row.count) + '"></label>' +
        '<label>Cel powt.<input aria-label="Cel powtórzeń: ' + label + '" data-plan-field="targetReps" data-key="' + key +
        '" type="number" min="1" max="' + MAX_REPS + '" value="' + esc(row.targetReps ?? '') + '" placeholder="—"></label>' +
        '<label>Start (kg)<input aria-label="Ciężar startowy: ' + label + '" data-plan-field="startKg" data-key="' + key +
        '" type="text" inputmode="decimal" maxlength="24" value="' + esc(row.startKg ?? '') +
        '" placeholder="—"></label><label>Przerwa (s)<input aria-label="Przerwa: ' + label +
        '" data-plan-field="rest" data-key="' + key + '" type="number" min="0" max="' + MAX_REST +
        '" value="' + esc(row.rest ?? '') + '" placeholder="Domyślna"></label></div></article>';
    }).join('') + '</div>' :
      empty('logo','Nie dodano jeszcze ćwiczeń','Wybierz ćwiczenia i ustaw liczbę serii.')) +
    '<button class="btn primary" type="submit">' + ic('check') + 'Zapisz plan</button></form>';
}

function searchableExercises(ui,catalog) {
  const archived = !ui.searchTarget && ui.filter === 'archived';
  return catalog.filter(item => Boolean(item.archived) === archived);
}

export function searchResults(state, ui, catalog) {
  const query = normalize(ui.query);
  const recent = new Map(state.recent.map((id,index) => [id,index]));
  const items = sorted(searchableExercises(ui,catalog).filter(item =>
    (!query || normalize([item.name,item.group,item.equipment].join(' ')).includes(query)) &&
    (!ui.group || item.group === ui.group) &&
    (ui.filter !== 'favorites' || state.favorites.includes(item.id)) &&
    (ui.filter !== 'recent' || recent.has(item.id))));
  if (ui.filter === 'recent') items.sort((a,b) => recent.get(a.id) - recent.get(b.id));
  if (!items.length) return empty('search','Brak wyników','Zmień zapytanie lub wyczyść filtry.',button('Wyczyść filtry','reset-search'));
  return '<div class="card rows">' + items.map(item => '<div class="search-row"><button type="button" class="row" ' +
    action('exercise',item.id,'technique') + '>' + (ui.mobile ? thumbnail(item.id) : square('logo')) + '<span class="grow"><strong>' + esc(item.name) +
    '</strong><small>' + esc(item.group + ' · ' + item.equipment) + '</small></span>' + ic('arrow') +
    '</button>' + '<div class="row-controls">' + '<button type="button" class="icon favorite" aria-pressed="' +
    state.favorites.includes(item.id) + '" aria-label="Ulubione: ' + esc(item.name) + '" ' + action('favorite',item.id) + '>' +
    ic('heart') + '</button>' + (ui.searchTarget ? iconButton('Dodaj ' + item.name,'plus','pick',[item.id]) : '') +
    '</div></div>').join('') + '</div>';
}

function search(state, ui, catalog) {
  const groups = [...new Set(searchableExercises(ui,catalog).map(item => item.group))].sort((a,b) => a.localeCompare(b,'pl'));
  const filters = [['all','Wszystkie'],['favorites','Ulubione'],['recent','Ostatnie']];
  if (!ui.searchTarget && (ui.filter === 'archived' || state.custom.some(item => item.archived))) {
    filters.push(['archived','Archiwum']);
  }
  return (ui.mobile ? phoneBack(ui.searchTarget ? 'Dodaj ćwiczenie' : 'Biblioteka ćwiczeń') : heading(ui.searchTarget ? 'Dodaj ćwiczenie' : 'Biblioteka ćwiczeń','',button('Wróć','back',[],'secondary','back'))) +
    '<div class="toolbar"><label class="search-field">' + ic('search') +
    '<input id="query" type="search" aria-label="Szukaj ćwiczeń" placeholder="Szukaj ćwiczenia, partii lub sprzętu" value="' +
    esc(ui.query) + '"></label><label class="sr-only" for="group">Partia mięśniowa</label><select id="group">' +
    '<option value="">Wszystkie partie</option>' + groups.map(group => '<option' + (group === ui.group ? ' selected' : '') +
    '>' + esc(group) + '</option>').join('') + '</select></div><div class="spread wrap after"><div class="tabs">' +
    filters.map(([key,label]) =>
      button(label,'filter',[key],ui.filter === key ? 'selected' : 'quiet')).join('') +
    '</div>' + button('Dodaj własne','custom',[],'secondary','plus') + '</div><div class="after" id="search-results">' +
    searchResults(state,ui,catalog) + '</div>';
}

function setType(set,index,actionName,key) {
  const type = set.warmup ? 'Rozgrzewkowa' : 'Robocza';
  return '<button type="button" class="set-type mono" aria-pressed="' + Boolean(set.warmup) +
    '" aria-label="Seria ' + (index+1) + ', przełącz rozgrzewkę" title="' + type + ' · zmień rodzaj serii" ' +
    action(actionName,key,index) + '>' + (index+1) + (set.warmup ? ' R' : ' S') + '</button>';
}

function recordNotice(records,find) {
  if (!records.size) return '';
  return '<div class="record-notice" role="status">' + ic('trophy') + '<div><strong>' +
    (records.size === 1 ? 'Nowy rekord!' : 'Nowe rekordy!') + '</strong>' +
    Array.from(records,([id,record]) => '<div>' + esc(find(id).name) + ' · <b>' +
      fmt(record.kg) + ' kg</b> (+' + fmt(record.kg-record.previous) + ' kg)</div>').join('') + '</div></div>';
}

function setTable(state, row, name, records, mobile = false) {
  const previousWork = lastSets(state.history,row.id);
  const previousWarmup = row.sets.some(set => set.warmup) ? lastSets(state.history,row.id,true) : [];
  let workIndex = 0;
  let warmupIndex = 0;
  const record = records.get(row.id);
  return '<div class="set-table"><div class="set table-head" aria-hidden="true"><span>Seria</span><span>Ostatnio</span>' +
    '<span>kg</span><span>Powt.</span><span></span><span></span></div>' +
    row.sets.map((set,index) => {
      const attrs = ' data-key="' + esc(row.key) + '" data-index="' + index + '"';
      const last = set.warmup ? previousWarmup[warmupIndex++] : previousWork[workIndex++];
      const pr = record && set.done && isWorkingSet(set) && set.kg === record.kg;
      return '<div class="set' + (set.done ? ' checked' : '') + (pr ? ' pr' : '') + '"><span class="mono">' +
        setType(set,index,'workout-set-type',row.key) + (pr ? '<span title="Nowy rekord" class="pr-icon">' + ic('trophy') + '</span>' : '') +
        '</span><span class="previous mono">' + (last ? fmt(last.kg) + ' × ' + last.reps : '—') + '</span>' +
        '<input type="text" inputmode="decimal" maxlength="8" aria-label="' + esc(name) + ', seria ' + (index+1) +
        ', ciężar" data-set="kg"' + attrs + ' value="' + (set.kg ?? '') + '"' + (set.done ? ' disabled' : '') + '>' +
        '<input type="text" inputmode="numeric" maxlength="3" aria-label="' + esc(name) + ', seria ' + (index+1) +
        ', powtórzenia" data-set="reps"' + attrs + ' value="' + (set.reps ?? '') + '"' + (set.done ? ' disabled' : '') + '>' +
        '<button type="button" class="icon check" aria-pressed="' + set.done + '" aria-label="' + (set.done ? 'Cofnij' : 'Zalicz') +
        ' serię ' + (index+1) + '" ' + action('toggle-set',row.key,index) + '>' + ic('check') + '</button>' +
        (mobile ? iconButton('Edytuj serię ' + (index+1),'edit','edit-set',[row.key,index]) :
          iconButton('Usuń serię ' + (index+1),'close','remove-set',[row.key,index],row.sets.length === 1)) + '</div>';
    }).join('') + '</div>';
}

export function setEditor(row,index,name) {
  const existing = row.sets[index];
  const set = existing ?? row.sets.at(-1);
  return '<form id="set-form" class="flow after" data-key="' + esc(row.key) + '" data-index="' + index + '">' +
    '<p>' + esc(name) + '</p><div class="set-fields"><label>Ciężar (kg)<input name="kg" required inputmode="decimal" maxlength="8" value="' +
    (set.kg ?? '') + '"></label><label>Powtórzenia<input name="reps" required inputmode="numeric" maxlength="3" value="' +
    (set.reps ?? '') + '"></label></div>' +
    '<label class="check-label"><input name="warmup" type="checkbox"' + (existing?.warmup ? ' checked' : '') +
    '> Seria rozgrzewkowa</label>' +
    (existing?.done ? '<small>Po zmianie seria pozostanie zaliczona.</small>' : '') +
    '<p role="alert" hidden></p><div class="actions">' +
    (existing && row.sets.length > 1 ? iconButton('Usuń serię','trash','delete-edited-set',[row.key,index]) : '') +
    button('Anuluj','close-dialog') + '<button class="btn primary" type="submit">Zapisz serię</button></div></form>';
}

function thumbnail(id) {
  const info = Object.hasOwn(technique,id) ? technique[id] : null;
  return info ? '<span aria-hidden="true" class="square thumb">' +
    muscleMap(info,info.zones.every(zone => backZones.has(zone))) + '</span>' : square('logo');
}

function reorderWorkout(active,find) {
  return phoneBack('Kolejność ćwiczeń','reorder-mode') + phoneTitle('Trening','Zmień kolejność') +
    '<div class="card rows reorder-list">' + active.exercises.map((row,index) => {
      const exercise = find(row.id);
      return '<article class="compact-row">' + thumbnail(row.id) +
        '<span class="grow"><strong>' + esc(exercise.name) + '</strong><small>' +
        (index+1) + ' z ' + active.exercises.length + ' · ' + seriesCount(row.sets.length) + '</small></span>' +
        iconButton('Przesuń wyżej: ' + exercise.name,'up','move-workout',[index,-1],index === 0) +
        iconButton('Przesuń niżej: ' + exercise.name,'down','move-workout',[index,1],index === active.exercises.length-1) +
        '</article>';
    }).join('') + '</div>' + button('Gotowe','reorder-mode',[],'primary full after','check');
}

function mobileExercise(state,row,exercise,open,records) {
  const label = thumbnail(row.id) + '<span class="grow"><strong>' + esc(exercise.name) + '</strong><small>' +
    esc(exercise.group + ' · ' + exercise.equipment) + '</small></span>';
  const count = row.sets.length;
  if (!open) {
    return '<button type="button" class="card compact-row" ' + action('open-exercise',row.key) + '>' + label +
      '<span class="pill mono">' + row.sets.filter(set => set.done).length + '/' + count + '</span></button>';
  }
  return '<article class="card expanded-exercise"><header class="compact-row">' + label +
    iconButton('Szczegóły ćwiczenia','info','exercise',[row.id,'technique']) +
    '<details><summary aria-label="Opcje ćwiczenia" class="icon">' + ic('dots') + '</summary>' +
    '<div class="card exercise-menu">' +
    button(row.rest == null ? 'Ustaw przerwę' : 'Przerwa: ' + row.rest + ' s','exercise-rest',[row.key],'quiet','clock') +
    button('Usuń ćwiczenie','remove-exercise',[row.key],'danger','trash') + '</div></details></header>' +
    (row.targetReps ? '<small class="training-target">Cel: ' + row.targetReps + ' powt. na serię</small>' : '') +
    '<div class="spread set-tools"><span>Liczba serii</span><div class="stepper">' +
    '<button type="button" aria-label="Zmniejsz liczbę serii" ' + action('remove-set',row.key,count-1) +
    (count === 1 || row.sets.at(-1).done ? ' disabled' : '') + '>−</button><b>' + count + '</b>' +
    '<button type="button" aria-label="Zwiększ liczbę serii" ' + action('add-set',row.key) +
    (count >= MAX_SETS ? ' disabled' : '') + '>+</button></div>' +
    button('Historia','exercise',[row.id,'trend'],'quiet','chart') + '</div>' +
    setTable(state,row,exercise.name,records,true) +
    (count < MAX_SETS ? button('Dodaj serię','edit-set',[row.key,count],'quiet','plus') : '') + '</article>';
}

export function leaveWorkout(session) {
  const count = sessionStats(session).count;
  const status = session.pausedAt === undefined ? 'Czas treningu będzie nadal liczony.' : 'Trening pozostanie wstrzymany.';
  return '<p><strong>' + esc(session.name) + '</strong> · ' + seriesCount(count) + '</p>' +
    '<p>Po wyjściu możesz wrócić do sesji z ekranu Dzisiaj. ' + status + '</p>' +
    '<div class="flow after">' + button('Zostań','close-dialog',[],'secondary full') +
    button('Zapisz i wyjdź','keep-workout',[],'primary full','check') +
    button('Odrzuć trening','discard',[],'danger full','trash') + '</div>';
}

function workout(state, ui, find) {
  const active = state.active;
  if (!active) return heading('Trening') + empty('logo','Brak aktywnego treningu','Wybierz plan lub rozpocznij trening dowolny.',
    button('Rozpocznij','start',[null],'primary','play'));
  if (ui.mobile && ui.reordering) return reorderWorkout(active,find);
  const stats = sessionStats(active);
  const records = sessionRecords(active,state.history);
  const focusIndex = active.exercises.findIndex(row => row.key === ui.focusKey);
  const focus = ui.focusKey !== null && focusIndex !== -1;
  const cards = focus ? [active.exercises[focusIndex]] : active.exercises;
  const paused = active.pausedAt !== undefined;
  const open = cards.find(row => row.key === ui.openExercise) ?? cards[0];
  const focused = ui.mobile && focus;
  const mobileHeader = '<header class="spread phone-top">' + iconButton('Opuść trening','back','leave-workout') +
    '<div class="actions">' + (open ? iconButton(focus ? 'Wyjdź z trybu skupienia' : 'Tryb skupienia','focus','focus',[focus ? null : open.key]) : '') +
    iconButton('Ustawienia treningu','settings','workout-settings') + button('Zakończ','finish',[],'primary') + '</div></header>' +
    '<div class="spread"><div><div class="eyebrow">' + (paused ? 'Trening wstrzymany' : focus ? 'Tryb skupienia' : 'W trakcie treningu') +
    '</div><h1>' + esc(active.name) + '</h1></div><button class="pill live" type="button" aria-label="' +
    (paused ? 'Wznów trening' : 'Wstrzymaj trening') + '" ' + action('toggle-pause') + '>' +
    (paused ? 'Wznów' : 'Na żywo Ⅱ') + '</button></div>';
  return (ui.mobile ? mobileHeader : heading(active.name,paused ? 'Trening wstrzymany' : 'Trening w toku', '<div class="actions">' +
    button(paused ? 'Wznów trening' : 'Wstrzymaj trening','toggle-pause',[],'secondary') +
    button('Ustawienia','workout-settings',[],'secondary','settings') + button('Zakończ','finish',[],'primary','check') + '</div>')) +
    metrics(metric('Czas', '<span class="mono" data-workout-clock>' + timer(duration(active)) + '</span>'),
      metric('Serie',stats.count + ' / ' + stats.target),metric('Objętość',fmt(stats.volume),' kg')) +
    recordNotice(focused ? new Map([...records].filter(([id]) => id === open.id)) : records,find) +
    (focus && !ui.mobile ? '<div class="spread after">' + button('Wszystkie ćwiczenia','focus',[null],'secondary','back') +
      '<div class="actions">' + iconButton('Poprzednie ćwiczenie','up','focus',[active.exercises[focusIndex-1]?.key ?? null],focusIndex === 0) +
      iconButton('Następne ćwiczenie','down','focus',[active.exercises[focusIndex+1]?.key ?? null],focusIndex === active.exercises.length-1) + '</div></div>' : '') +
    (focused ? '<header class="spread focus-nav">' +
      iconButton('Poprzednie ćwiczenie','back','focus',[active.exercises[focusIndex-1]?.key],focusIndex === 0) +
      '<strong>Ćwiczenie ' + (focusIndex+1) + ' z ' + active.exercises.length + '</strong>' +
      (focusIndex+1 < active.exercises.length ? button('Następne','focus',[active.exercises[focusIndex+1].key],'quiet','arrow') :
        button('Wszystkie','focus',[null],'quiet','plan')) + '</header>' :
    section('Ćwiczenia',ui.mobile ? (!focus && cards.length > 1 ?
      button('Zmień kolejność','reorder-mode',[],'quiet') : '') :
      button('Dodaj','search',['workout'],'secondary','plus'))) +
    (cards.length ? '<div class="flow">' + cards.map((row,index) => {
      const exercise = find(row.id);
      if (ui.mobile) return mobileExercise(state,row,exercise,row === open,records);
      return '<article class="card exercise-card"><header class="spread wrap"><div class="exercise-title">' +
        square('logo') + '<div><button type="button" class="title-button" ' + action('exercise',row.id,'technique') + '>' +
        esc(exercise.name) + '</button><small>' + esc(exercise.group + ' · ' + exercise.equipment) +
        '</small>' + (row.targetReps ? '<small class="training-target">Cel: ' + row.targetReps + ' powt. na serię</small>' : '') +
        '</div></div><div class="row-controls">' +
        (!focus ? iconButton('Skup się na ćwiczeniu','focus','focus',[row.key]) +
        iconButton('Przesuń wyżej','up','move-workout',[index,-1],index === 0) +
        iconButton('Przesuń niżej','down','move-workout',[index,1],index === active.exercises.length-1) : '') +
        iconButton('Usuń ćwiczenie','trash','remove-exercise',[row.key]) + '</div></header>' + setTable(state,row,exercise.name,records) +
        '<div class="actions after">' + (row.sets.length < MAX_SETS ? button('Dodaj serię','add-set',[row.key],'quiet','plus') : '') +
        button(row.rest == null ? 'Ustaw przerwę' : 'Przerwa: ' + row.rest + ' s','exercise-rest',[row.key],'quiet','clock') +
        button('Progres ćwiczenia','exercise',[row.id,'trend'],'quiet','chart') + '</div></article>';
    }).join('') + '</div>' : empty('logo','Trening jest pusty','Wybierz pierwsze ćwiczenie z biblioteki.',
    button('Dodaj ćwiczenie','search',['workout'],'primary','plus'))) +
    (focused ? '' : (ui.mobile && cards.length ? button('Dodaj ćwiczenie','search',['workout'],'secondary full after','plus') : '') +
    '<section class="after card form-grid"><label>Notatka z treningu<textarea id="workout-notes" maxlength="1000" rows="3" placeholder="np. Zwiększyć ciężar w kolejnej sesji">' +
    esc(active.notes) + '</textarea></label></section><div class="actions after">' +
    button('Zapisz i wyjdź','go',['home'],'secondary','back') + button('Porzuć trening','discard',[],'danger','trash') + '</div>');
}

const historyPeriods = [[0,'Cała historia'],[7,'Ostatnie 7 dni'],[30,'Ostatnie 30 dni'],[90,'Ostatnie 90 dni']];

function volumeCard(history,days = 7) {
  const periods = volumePeriods(history,days);
  const peak = Math.max(...periods.map(p => p.volume));
  const total = periods.reduce((sum,p) => sum+p.volume,0);
  return '<section class="card volume-card"><div class="spread"><div><small>Objętość treningowa</small><strong>' +
    fmt(total) + ' kg</strong></div><div class="tabs">' + [7,30].map(n =>
      button(n + ' dni','volume-days',[n],days === n ? 'selected' : 'quiet')).join('') +
    '</div></div><div class="volume-bars">' + periods.map(({start,end,volume}) => {
      const label = shortDate.format(start) + (days === 7 ? '' : ' – ' + shortDate.format(end.getTime()-1)) +
        ' · ' + fmt(volume) + ' kg';
      return '<button type="button" class="volume-column" aria-label="' + label + '" title="' + label + '" ' +
        action('volume-info',label) + '><span class="' + (peak && volume === peak ? 'peak' : '') +
        '" style="height:' + (peak ? volume/peak*80 : 0) + 'px"></span>' +
        (days === 7 ? shortDays[(start.getDay()+6)%7] : start.getDate() + '.' + (start.getMonth()+1)) + '</button>';
    }).join('') + '</div></section>';
}

function history(state, ui, catalog) {
  const header = ui.mobile ? phoneTitle('Dziennik','Historia','Twoje zakończone treningi i wyniki.') +
    volumeCard(state.history,ui.volumeDays) + '<div class="tabs journal-tabs">' +
    button('Treningi','journal-tab',[false],ui.records ? 'quiet' : 'selected') +
    button('Rekordy','journal-tab',[true],ui.records ? 'selected' : 'quiet') + '</div>' : '';
  if (ui.mobile && ui.records) return header + records(state,catalog);
  const found = filteredHistory(state,catalog,ui);
  const plans = [['','Wszystkie plany'],['none','Bez planu'],...state.plans.map(plan => ['plan:' + plan.id,plan.name])];
  const planIds = new Set(state.plans.map(plan => plan.id));
  if (ui.historyPlan === 'deleted' || state.history.some(session => session.planId !== null && !planIds.has(session.planId))) {
    plans.push(['deleted','Usunięte plany']);
  }
  const add = button(ui.mobile ? 'Dodaj' : 'Dodaj trening z datą','edit-history',[null],'primary','plus');
  return (ui.mobile ? header + section('Ostatnie treningi',add) : heading('Historia treningów','',add)) +
    (ui.mobile && state.history.length ? '<details class="filter-panel"' +
      (ui.historyQuery || ui.historyDays || ui.historyPlan ? ' open' : '') + '><summary>Szukaj i filtruj</summary>' : '') +
    (state.history.length ? '<div class="toolbar history-toolbar"><label class="search-field">' + ic('search') +
    '<input id="history-query" type="search" placeholder="Szukaj treningu lub ćwiczenia" aria-label="Szukaj treningu lub ćwiczenia" value="' +
    esc(ui.historyQuery) + '"></label><label class="sr-only" for="history-days">Okres</label><select id="history-days">' +
    historyPeriods.map(([days,label]) => '<option value="' + days + '"' +
      (ui.historyDays === days ? ' selected' : '') + '>' + label + '</option>').join('') +
    '</select><label class="sr-only" for="history-plan-filter">Plan treningowy</label><select id="history-plan-filter">' +
    plans.map(([id,label]) => '<option value="' + esc(id) + '"' +
      ((ui.historyPlan ?? '') === id ? ' selected' : '') + '>' + esc(label) + '</option>').join('') +
    '</select></div>' + (ui.mobile ? '</details>' : '') + '<div class="after" id="history-results">' + historyResults(found,ui.historyPage) + '</div>' :
    empty('history','Brak zapisanych treningów','Zapisz bieżący trening albo uzupełnij wcześniejszą sesję.',
    button('Rozpocznij trening','go',['plans'],'secondary','play')));
}
export function historyResults(items, requestedPage = 0) {
  if (!items.length) return empty('search','Nie znaleziono treningu','Zmień zapytanie lub filtry.',
    button('Wyczyść filtry','history-reset'));
  const size = 25;
  const last = Math.ceil(items.length / size) - 1;
  const page = Math.max(0,Math.min(requestedPage,last));
  const start = page * size;
  const end = Math.min(start + size,items.length);
  const count = last ? (start + 1) + '–' + end + ' z ' + items.length + ' treningów' : 'Liczba treningów: ' + items.length;
  return '<div class="spread wrap result-header"><div class="actions">' +
    (last ? iconButton('Nowsze treningi','back','history-page',[page-1],page === 0) : '') +
    '<p id="history-count" tabindex="-1" aria-live="polite">' + count + '</p>' +
    (last ? iconButton('Starsze treningi','arrow','history-page',[page+1],page === last) : '') +
    '</div>' + button('Eksportuj wyniki CSV','history-export',[],'secondary') +
    '</div><div class="card rows">' + items.slice(start,end).map(workoutRow).join('') + '</div>';
}

function historyEditor(state, ui, find) {
  const draft = ui.historyDraft;
  const title = ui.selectedSession ? 'Edytuj trening' : 'Dodaj trening z datą';
  const canUsePlan = state.plans.some(plan => plan.id === draft.planId && plan.items.length);
  const plans = state.plans.map(plan => ({ id:plan.id,name:plan.name }));
  const originalPlanId = state.history.find(session => session.id === ui.selectedSession)?.planId;
  if (originalPlanId && !plans.some(plan => plan.id === originalPlanId)) {
    plans.push({ id:originalPlanId,name:'Usunięty plan' });
  }
  return heading(title,'',button('Anuluj','close-history-edit',[],'secondary','back')) +
    '<form id="history-edit-form" class="flow"><div class="card form-grid"><label>Nazwa treningu' +
    '<input name="name" required maxlength="120" value="' + esc(draft.name) + '" placeholder="np. Góra ciała A"></label>' +
    '<label>Data treningu<input type="date" name="date" required min="1970-01-01" max="' +
    dateInput(Date.now()) + '" value="' + esc(draft.date) + '"></label>' +
    (plans.length ? '<label>Powiązany plan<select id="history-plan" name="planId"><option value="">Bez planu</option>' +
      plans.map(plan => '<option value="' + esc(plan.id) + '"' + (plan.id === draft.planId ? ' selected' : '') +
        '>' + esc(plan.name) + '</option>').join('') + '</select></label>' : '') + '</div>' +
    section('Ćwiczenia',button('Dodaj ćwiczenie','search',['history'],'secondary','plus')) +
    (draft.exercises.length ? draft.exercises.map(row => {
      const exercise = find(row.id);
      return '<article class="card exercise-card"><header class="spread"><h2>' + esc(exercise.name) + '</h2>' +
        iconButton('Usuń ćwiczenie','trash','history-remove-exercise',[row.key]) +
        '</header><div class="history-sets"><div class="history-set table-head" aria-hidden="true">' +
        '<span>Seria</span><span>kg</span><span>Powt.</span><span></span></div>' +
        row.sets.map((set,index) => {
          const attrs = ' data-row="' + esc(row.key) + '" data-index="' + index + '"';
          const fieldLabel = esc(exercise.name) + ', seria ' + (index + 1);
          return '<div class="history-set">' + setType(set,index,'history-set-type',row.key) +
            '<input type="text" inputmode="decimal" maxlength="24" required aria-label="' + fieldLabel +
            ', ciężar" data-history-set="kg"' + attrs + ' value="' + esc(set.kg ?? '') + '">' +
            '<input type="text" inputmode="numeric" maxlength="3" required aria-label="' + fieldLabel +
            ', powtórzenia" data-history-set="reps"' + attrs + ' value="' + esc(set.reps ?? '') + '">' +
            iconButton('Usuń serię ' + (index+1),'close','history-remove-set',[row.key,index],row.sets.length === 1) + '</div>';
        }).join('') + '</div>' + (row.sets.length < MAX_SETS ?
        button('Dodaj serię','history-add-set',[row.key],'quiet','plus') : '') + '</article>';
    }).join('') : empty('logo','Brak ćwiczeń','Dodaj ćwiczenie i uzupełnij wykonane serie.',
      canUsePlan ? button('Wczytaj ćwiczenia z planu','history-use-plan',[],'secondary','plan') : '')) +
    '<div class="card form-grid"><label>Notatka<textarea name="notes" rows="3" maxlength="1000">' +
    esc(draft.notes) + '</textarea></label></div><button class="btn primary" type="submit">' + ic('check') +
    'Zapisz trening</button></form>';
}

function sessionOverview(session,find,history,preview = false) {
  const stats = sessionStats(session);
  const rows = session.exercises.filter(row => row.sets.some(set => set.done));
  const time = timer(duration(session));
  return '<div class="session-overview">' +
    phoneTitle(preview ? 'Zakończenie treningu' : longDate.format(session.endedAt),session.name) +
    metrics(metric('Czas',preview ? '<span class="mono" data-preview-clock>' + time + '</span>' : time),
      metric('Serie',stats.count),metric('Objętość',fmt(stats.volume),' kg')) +
    recordNotice(sessionRecords(session,history),find) +
    (stats.count < stats.target ? '<p class="after">' + (stats.count ?
      'Do historii trafią tylko zaliczone serie. Pominięte serie: ' + (stats.target-stats.count) :
      'Zalicz przynajmniej jedną serię, aby zapisać trening.') + '</p>' : '') +
    (rows.length ? section('Zaliczone ćwiczenia') + '<div class="card rows">' +
      rows.map(row => '<button type="button" class="row" ' +
        (preview ? action('close-dialog') : action('exercise',row.id,'trend')) + '>' +
        thumbnail(row.id) + '<span class="grow"><strong>' + esc(find(row.id).name) + '</strong><small>' +
        row.sets.filter(set => set.done).map(set => (set.warmup ? 'Rozgrzewka ' : '') +
          fmt(set.kg) + ' kg × ' + set.reps).join(' · ') + '</small></span>' + ic('arrow') + '</button>').join('') +
      '</div>' : '') +
    (session.notes ? '<div class="card note after"><h2>Notatka</h2><p>' + esc(session.notes) + '</p></div>' : '') + '</div>';
}

export function finishPreview(session,find,history = []) {
  return sessionOverview(session,find,history,true) + '<div class="flow after">' +
    (session.exercises.some(row => row.sets.some(set => set.done)) ?
      button('Zapisz trening','confirm',[],'primary full','check') : '') +
    button('Wróć do treningu','close-dialog',[],'secondary full','back') + '</div>';
}

function summary(state, ui, find, catalog) {
  const session = state.history.find(item => item.id === ui.selectedSession);
  if (!session) return history(state,ui,catalog);
  if (ui.mobile) return phoneBack('Podsumowanie','summary-back',
    iconButton('Usuń trening','trash','delete-history',[session.id])) +
    sessionOverview(session,find,state.history) + '<div class="flow after">' +
    button('Powtórz trening','repeat',[session.id],'primary full','play') +
    button('Zapisz jako plan','save-template',[session.id],'secondary full','copy') +
    button('Edytuj trening','edit-history',[session.id],'secondary full','settings') + '</div>';
  const stats = sessionStats(session);
  return heading(session.name,longDate.format(session.endedAt),button(ui.stack.at(-1)?.page === 'schedule' ? 'Harmonogram' : 'Historia','summary-back',[],'secondary','back')) +
    metrics(metric('Czas', timer(duration(session))),metric('Serie', stats.count),metric('Objętość',fmt(stats.volume),' kg')) +
    recordNotice(sessionRecords(session,state.history),find) +
    section('Zapisane serie') + '<div class="flow">' + session.exercises.map(row =>
    '<article class="card exercise-card"><div class="spread"><h2>' + esc(find(row.id).name) + '</h2>' +
    button('Progres','exercise',[row.id,'trend'],'quiet','chart') + '</div>' + seriesList(row.sets) + '</article>').join('') +
    '</div>' + (session.notes ? '<div class="card note after"><h2>Notatka</h2><p>' + esc(session.notes) + '</p></div>' : '') +
    '<div class="actions after">' + button('Powtórz trening','repeat',[session.id],'primary','play') +
    button('Zapisz jako plan','save-template',[session.id],'secondary','copy') +
    button('Edytuj trening','edit-history',[session.id],'secondary','settings') +
    button('Usuń','delete-history',[session.id],'danger','trash') + '</div>';
}

function seriesList(sets) {
  return '<div class="series-list">' + sets.map((set,index) => '<div><span>Seria ' + (index+1) +
    (set.warmup ? ' · Rozgrzewkowa' : '') + '</span><strong class="mono">' +
    fmt(set.kg) + ' kg × ' + set.reps + '</strong></div>').join('') + '</div>';
}

function weeklyChart(history) {
  const now = new Date();
  const byDay = new Map();
  const periods = Array.from({length:6}, (_, i) => {
    const day = new Date(now);
    day.setDate(day.getDate() - (5-i)*7);
    const week = currentWeek(day.getTime());
    const period = { label:shortDate.format(week[0]),value:0 };
    for (const date of week) byDay.set(dayKey(date.getTime()),period);
    return period;
  });
  for (const session of history) {
    const period = byDay.get(dayKey(session.endedAt));
    if (period) period.value += sessionStats(session).volume;
  }
  const max = Math.max(1,...periods.map(period => period.value));
  return '<div class="card volume-chart"><div class="bars">' + periods.map(period => '<div class="bar-item"><strong>' +
    fmt(period.value) + '</strong><div><span style="height:' + (period.value / max * 100) + '%"></span></div><small>' +
    period.label + '</small></div>').join('') + '</div></div>';
}

function progress(state, catalog, ui) {
  const weekly = state.history.length ? section('Objętość w tygodniach (kg)') + weeklyChart(state.history) : '';
  return (ui.mobile ? phoneTitle('Statystyki','Postępy','Sprawdź ciężar, rekordy i objętość.') +
    volumeCard(state.history,ui.volumeDays) +
    (weekly ? '<details class="filter-panel after"><summary>Ostatnie 6 tygodni</summary>' + weekly + '</details>' : '') :
    heading('Progres','Sprawdź ciężar, rekordy i objętość.') + weekly) + records(state,catalog);
}

function records(state,catalog) {
  const summaries = exerciseSummaries(state.history);
  const rows = summaries.size ? sorted(catalog.filter(exercise => summaries.has(exercise.id))) : [];
  return section('Ćwiczenia i rekordy',button('Biblioteka','browse',[],'quiet','search')) +
    (!rows.length ? empty('trophy','Jeszcze nie ma wyników','Po pierwszym treningu zobaczysz tu ćwiczenia i ich rekordy.') :
      '<div class="card rows">' + rows.map(exercise => {
        const { count,latest,best } = summaries.get(exercise.id);
        return '<button class="row" type="button" ' + action('exercise',exercise.id,'trend') + '>' +
          square('trophy') + '<span class="grow"><strong>' + esc(exercise.name) +
          '</strong><small>' + count + ' sesji · ostatnio ' + shortDate.format(latest) +
          '</small></span><span class="row-value">' + fmt(best) + ' kg</span>' + ic('arrow') + '</button>';
      }).join('') + '</div>') +
    (state.goals.length ? section('Cele obciążenia') + '<div class="card rows">' + state.goals.map(goal => {
      const item = catalog.find(exercise => exercise.id === goal.id);
      const best = summaries.get(goal.id)?.best ?? 0;
      return '<button type="button" class="row" ' + action('exercise',goal.id,'trend') + '>' + square('chart') +
        '<span class="grow"><strong>' + esc(item.name) + '</strong><small>' + (best >= goal.kg ? 'Cel osiągnięty' : 'Najlepszy wynik ' + fmt(best) + ' kg') +
        '</small></span><span class="row-value">' + fmt(goal.kg) + ' kg</span>' + ic('arrow') + '</button>';
    }).join('') + '</div>' : '');
}

function trendSvg(entries, volume) {
  const key = volume ? 'volume' : 'peak';
  const allValues = entries.flatMap(entry => volume ? [entry.volume] : entry.sets.map(set => set.kg));
  const min = Math.max(0,Math.floor(Math.min(...allValues)*0.9));
  const max = Math.max(min+1, Math.ceil(Math.max(...allValues)*1.1));
  const x = index => entries.length === 1 ? 300 : 55 + index / (entries.length - 1) * 490;
  const y = value => 152 - (value-min)/(max-min)*125;
  const axis = Array.from({length:4},(_,index) => {
    const value = min + index/3*(max-min);
    return '<path class="gridline" d="M47 ' + y(value) + 'H551"/><text x="42" y="' + (y(value)+4) +
      '" text-anchor="end">' + fmt(value) + '</text>';
  }).join('');
  const labels = entries.map((entry,i) => {
    const show = entries.length < 5 || i === 0 || i === entries.length - 1 || i === Math.floor(entries.length / 2);
    return show ? '<text x="' + x(i) + '" y="168" text-anchor="middle">' + shortDate.format(entry.end) + '</text>' : '';
  }).join('');
  const points = '<polyline class="trend-line" points="' + entries.map((entry,i) => x(i) + ',' + y(entry[key])).join(' ') + '"/>' +
    entries.map((entry,i) => {
      const cart = (value, css, radius) => '<circle class="' + css + '" cx="' + x(i) + '" cy="' + y(value) + '" r="' + radius +
        '"><title>' + shortDate.format(entry.end) + ' · ' + fmt(value) + ' kg</title></circle>';
      return (volume ? '' : entry.sets.map(set => cart(set.kg,'point-set',3)).join('')) + cart(entry[key],'point-peak',5);
    }).join('');
  return '<svg class="trend-svg" viewBox="0 0 570 172" role="img" aria-label="' +
    (volume ? 'Wykres objętości sesji' : 'Wykres ciężaru w poszczególnych sesjach') + '">' + axis + points + labels + '</svg>';
}

function trend(state, ui, exercise, allEntries, best) {
  const goal = state.goals.find(item => item.id === exercise.id);
  const goalCard = '<div class="card note after"><div class="spread wrap"><div><h2>Cel obciążenia</h2><p>' +
    (goal ? fmt(goal.kg) + ' kg · ' + (best >= goal.kg ? 'osiągnięty' : 'aktualny rekord ' + fmt(best) + ' kg') :
      'Ustal ciężar, do którego chcesz dojść.') + '</p></div>' +
    button(goal ? 'Edytuj cel' : 'Ustaw cel','goal',[exercise.id],'secondary') + '</div></div>';
  if (!allEntries.length) return empty('chart','Brak własnych serii','Zapisz to ćwiczenie w treningu, aby zobaczyć wykres.') + goalCard;
  const size = 12;
  const pages = Math.ceil(allEntries.length / size);
  const page = Math.min(ui.trendPage,pages-1);
  const end = allEntries.length - page*size;
  const entries = allEntries.slice(Math.max(0,end-size),end);
  const pagination = pages > 1 ? '<div class="spread trend-pagination">' +
    iconButton('Starsze sesje','back','trend-page',[page+1],page+1 >= pages) +
    '<small>' + (Math.max(0,end-size)+1) + '–' + end + ' z ' + allEntries.length + ' sesji</small>' +
    iconButton('Nowsze sesje','arrow','trend-page',[page-1],page === 0) + '</div>' : '';
  const selected = entries.find(entry => entry.id === ui.trendSession) ?? entries.at(-1);
  const volume = ui.metric === 'volume';
  return '<div class="card trend"><div class="spread wrap"><div><h2>' +
    (volume ? 'Objętość w czasie' : 'Ciężar w czasie') + '</h2><small>' + allEntries.length +
    ' sesji w historii</small></div><div class="tabs">' +
    button('Ciężar','metric',['weight'],volume ? 'quiet' : 'selected') +
    button('Objętość','metric',['volume'],volume ? 'selected' : 'quiet') + '</div></div>' + trendSvg(entries,volume) +
    '<div class="trend-key">' + (volume ? '● Objętość w sesji' : '● Największy ciężar w sesji · szare punkty pokazują serie') +
    '</div>' + pagination + '<div class="session-tabs">' + entries.map(entry => button(shortDate.format(entry.end),'trend-session',[entry.id],
    entry.id === selected.id ? 'selected' : 'secondary')).join('') + '</div></div>' +
    '<div class="card note after"><h2>Serie · ' + longDate.format(selected.end) + '</h2>' + seriesList(selected.sets) + '</div>' +
    goalCard;
}

function techniqueView(exercise) {
  const info = Object.hasOwn(technique,exercise.id) ? technique[exercise.id] : null;
  if (!info) return '<div class="card note"><h2>Technika</h2><p>' +
    esc(exercise.description || 'Brak opisu dla tego ćwiczenia.') + '</p></div>';
  return '<div class="split exercise-details"><article class="muscles"><h2>Pracujące mięśnie</h2><div class="card note anatomy"><div class="muscle-maps">' +
    muscleMap(info,false) + muscleMap(info,true) + '</div><div class="legend"><p><i></i><strong>Główne</strong> ' +
    esc(info.main) + '</p><p><i></i><strong>Pomocnicze</strong> ' + esc(info.assist) + '</p></div></div></article>' +
    '<article class="card note"><h2>Jak wykonać</h2><div class="poses">' + [0,1].map(pose => '<div>' +
    diagram(motionArt(info,pose),'0 0 150 126',pose ? 'Pozycja końcowa' : 'Pozycja wyjściowa','motion-figure') +
    '<small>' + (pose ? 'Pozycja końcowa' : 'Pozycja wyjściowa') + '</small></div>').join('') +
    '</div>' + (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? '' :
      '<div class="motion-live">' + diagram(motionArt(info,0),'0 0 150 126','Schemat ruchu','motion-figure') +
      '<button class="btn secondary" type="button" aria-pressed="false" ' + action('motion',exercise.id) + '>' +
      ic('play') + 'Pokaż ruch</button></div>') + '</article><section class="tips"><h2>Wskazówki</h2><ol class="card">' +
    info.steps.map(step => '<li>' + esc(step) + '</li>').join('') + '</ol></section></div>';
}

function exerciseDetails(state, ui, find) {
  const exercise = find(ui.exerciseId);
  const stats = exerciseHistory(state.history, exercise.id);
  const best = stats.reduce((max,entry) => Math.max(max,entry.peak),0);
  const favorite = state.favorites.includes(exercise.id);
  const custom = state.custom.some(item => item.id === exercise.id);
  const details = exercise.group + ' · ' + exercise.equipment + (exercise.archived ? ' · W archiwum' : '');
  const phoneHeader = '<header class="spread phone-top">' + iconButton('Wróć','back','back') +
    '<strong>Szczegóły ćwiczenia</strong><button class="icon favorite" aria-label="Ulubione" aria-pressed="' +
    favorite + '" ' + action('favorite',exercise.id) + '>' + ic('heart') + '</button></header><div class="eyebrow">' +
    esc(details) + '</div><h1>' + esc(exercise.name) + '</h1>';
  return (ui.mobile && !custom ? phoneHeader : button('Wróć','back',[],'quiet','back') + heading(exercise.name,details,'<div class="actions">' +
    button(favorite ? 'Usuń z ulubionych' : 'Do ulubionych','favorite',[exercise.id],'secondary','heart') +
    (custom ? button('Edytuj ćwiczenie','custom',[exercise.id],'secondary','settings') +
      button(exercise.archived ? 'Przywróć ćwiczenie' : 'Przenieś do archiwum','archive-exercise',[exercise.id]) : '') + '</div>')) +
    (stats.length && (!ui.mobile || ui.detailTab === 'trend') ? metrics(metric('Rekord',fmt(best),' kg'),
      metric('Sesje',stats.length),metric('Ostatnia sesja',shortDate.format(stats.at(-1).end))) : '') +
    '<div class="tabs after">' + button('Technika','detail-tab',['technique'],ui.detailTab === 'technique' ? 'selected' : 'quiet') +
    button(ui.mobile ? 'Historia serii' : 'Historia i progres','detail-tab',['trend'],ui.detailTab === 'trend' ? 'selected' : 'quiet') +
    '</div><div class="after">' + (ui.detailTab === 'technique' ? techniqueView(exercise) : trend(state,ui,exercise,stats,best)) + '</div>';
}

export function installationPanel(ui) {
  const status = {
    file:'Samodzielny plik HTML działa bez internetu. Aby zainstalować aplikację, otwórz wersję serwerową przez HTTPS.',
    unavailable:'Tryb offline wymaga HTTPS lub localhost i obsługi service workerów przez przeglądarkę.',
    pending:'Przygotowywanie trybu offline…',
    ready:'Aplikacja jest gotowa do pracy offline.',
    error:'Nie udało się przygotować trybu offline. Sprawdź połączenie i odśwież stronę.'
  };
  return '<h2>GymLog na telefonie</h2><p class="offline-state">' + ic('offline') +
    '<span>' + status[ui.offline ?? 'unavailable'] + '</span></p>' +
    (ui.updateWaiting ? '<p>Nowa wersja czeka. Zamknij wszystkie karty GymLog i otwórz aplikację ponownie.</p>' : '') +
    (ui.installed ? '<p>GymLog działa jako zainstalowana aplikacja.</p>' :
      ui.install ? button('Zainstaluj GymLog','install',[],'primary after') :
      ui.syncAvailable ? '<p>W menu przeglądarki wybierz instalację lub dodanie do ekranu głównego, jeśli opcja jest dostępna.</p>' : '');
}

export function restAlertPanel(ui) {
  const hint = !ui.restPermission ? 'Otwórz GymLog przez HTTPS w przeglądarce obsługującej powiadomienia.' :
    ui.restPermission === 'denied' ? 'Powiadomienia są zablokowane w ustawieniach przeglądarki.' :
    'Gdy GymLog działa w tle, przeglądarka może opóźnić alert. Po zamknięciu aplikacji alert nie zadziała.';
  return '<h2>Powiadomienia o końcu przerwy</h2><p>' + hint + '</p>' +
    (ui.restAlerts ? button('Wyłącz powiadomienia','disable-alerts',[],'secondary after','bell') :
      ui.restPermission && ui.restPermission !== 'denied' ?
        button('Włącz powiadomienia','enable-alerts',[],'secondary after','bell') : '');
}

function settings(state, ui) {
  const prefs = state.settings;
  if (ui.mobile && !ui.preferences) return phoneTitle('Konto','Profil',prefs.name || 'Twoje ustawienia i cele treningowe.') +
    section('Preferencje') + '<div class="card rows">' +
    shortcut('logo','Biblioteka ćwiczeń','browse') +
    shortcut('chart','Cel tygodniowy','weekly-goal','Treningi w tygodniu · ' + (prefs.weeklyGoal ?? 3)) +
    shortcut('settings','Ustawienia','preferences','Profil, minutnik, kopie i synchronizacja') + '</div>';
  return (ui.mobile ? phoneBack('Ustawienia','profile') : heading('Profil i ustawienia','')) +
    '<div class="split"><section class="card note"><h2>Preferencje</h2><form id="settings-form" class="flow after">' +
    '<label>Imię lub pseudonim<input name="name" maxlength="120" value="' + esc(prefs.name) + '" autocomplete="given-name"></label>' +
    '<label>Domyślna przerwa dla nowych sesji (s)<input name="rest" required type="number" min="0" max="600" value="' +
    prefs.rest + '"></label><label class="check-label"><input name="autoRest" type="checkbox"' +
    (prefs.autoRest ? ' checked' : '') + '> Włączaj minutnik po zaliczeniu serii</label>' +
    '<label class="check-label"><input name="sound" type="checkbox"' + (prefs.sound ? ' checked' : '') +
    '> Dźwięk po zakończeniu przerwy</label><button class="btn primary" type="submit">Zapisz ustawienia</button></form>' +
    '<div id="rest-alerts" class="after" aria-live="polite">' + restAlertPanel(ui) + '</div></section>' +
    '<section class="card note"><h2>Dane treningowe</h2><p>Treningi są zapisane lokalnie na tym urządzeniu.</p>' +
    '<div class="actions after">' + button('Pobierz kopię JSON','export',[],'secondary') +
    button('Wczytaj kopię','import',[],'secondary') + '</div><input id="import-file" type="file" accept=".json,application/json" hidden>' +
    '<h2 class="after">Synchronizacja między urządzeniami</h2>' +
    (ui.syncAvailable ? '<form id="sync-form" class="flow after">' +
      '<label>Klucz synchronizacji<input name="key" type="password" minlength="32" autocomplete="current-password" required></label>' +
      '<button class="btn secondary" type="submit">Synchronizuj</button></form>' :
      '<p>Otwórz GymLog przez HTTPS lub localhost, aby użyć synchronizacji.</p>') +
    '<div class="after" id="installation" aria-live="polite">' + installationPanel(ui) + '</div>' +
    '</section></div>';
}

export function renderPage(state, ui, catalog) {
  const find = id => catalog.find(exercise => exercise.id === id);
  const pages = {
    home: () => home(state,ui), plans: () => plans(state,ui), choose: () => plans(state,ui), editor: () => editor(ui,find),
    schedule: () => scheduleView(state,ui),
    workout: () => workout(state,ui,find), search: () => search(state,ui,catalog),
    history: () => history(state,ui,catalog), summary: () => summary(state,ui,find,catalog),
    'history-edit': () => historyEditor(state,ui,find),
    exercise: () => exerciseDetails(state,ui,find), progress: () => progress(state,catalog,ui),
    settings: () => settings(state,ui)
  };
  return layout(state,ui,pages[ui.page]());
}
