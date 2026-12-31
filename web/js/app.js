"use strict";
/*
 * Your Planner v1.1.0 — free and open source under GPL-3.0.
 * Copyright (C) 2026 Sohaib Khaliq
 * Guest mode stores data locally in the browser (localStorage).
 * Optional accounts sync the planner document to the server (PostgreSQL).
 * No tracking, no analytics.
 */

/* UI strings in one place (i18n-ready). */
var STRINGS = {
  views: ["today", "year", "goals", "balance", "review", "settings"],
  viewLabels: { today: "Today", year: "Year", goals: "Goals", balance: "Balance", review: "Review", settings: "Settings" },
  greetings: { morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening", night: "Good night" }
};

var STORAGE_KEY = "planner2027.v1";
var YEAR = 2027;
var MOODS = ["Rough", "Low", "Okay", "Good", "Great"];
var HABIT_CATEGORIES = ["Health", "Work", "Learning", "Faith", "Family", "Custom"];
var KEY_CATEGORIES = ["Personal", "Work", "Family", "Health", "Travel", "Money", "Custom"];
var KEY_COLORS = ["#b45309", "#166534", "#2563eb", "#db2777", "#7c3aed", "#0891b2"];

var DEFAULT_AREAS = [
  { key: "sleep", label: "Sleep", color: "#334155", def: 56, fixed: true },
  { key: "work", label: "Work", color: "#166534", def: 40, fixed: true },
  { key: "chores", label: "Chores / commute", color: "#78716c", def: 7, fixed: true },
  { key: "health", label: "Health", color: "#16a34a", def: 7 },
  { key: "family", label: "Family", color: "#d97706", def: 14 },
  { key: "growth", label: "Growth", color: "#2563eb", def: 7 },
  { key: "fun", label: "Fun and travel", color: "#db2777", def: 7 },
  { key: "money", label: "Money", color: "#ca8a04", def: 3 },
  { key: "calm", label: "Calm mind", color: "#0891b2", def: 7 }
];

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function pad(n) { return (n < 10 ? "0" : "") + n; }
function dateKey(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function parseKey(key) { return new Date(key + "T12:00:00"); }
function todayKey() { return dateKey(new Date()); }
function addDays(key, n) { var d = parseKey(key); d.setDate(d.getDate() + n); return dateKey(d); }
function $(id) { return document.getElementById(id); }
function h(tag, className, text) {
  var node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function esc(s) { return String(s === undefined || s === null ? "" : s); }

function defaultState() {
  var balance = {}, ideal = {};
  DEFAULT_AREAS.forEach(function (a) { balance[a.key] = a.def; ideal[a.key] = a.def; });
  return {
    name: "My 2027",
    intention: "One day at a time, all year.",
    settings: {
      theme: "system", accent: "green", weekStart: "monday", timeFormat: "24",
      waterUnit: "glasses", weightUnit: "kg", distanceUnit: "km",
      waterTarget: 8, reviewDay: "sunday", notifications: false,
      hidden: {}, skinId: "forest", customSkins: [], font: "system",
      fontScale: 1, radius: 16, density: "comfortable", cardStyle: "shadow",
      bgStyle: "solid", autoSkin: { enabled: false, daySkin: "light", nightSkin: "midnight", dayStart: "07:00", nightStart: "19:00" },
      perViewAccents: {}
    },
    focus: {}, plan: {}, habits: [
      { id: uid(), text: "Morning stretch", category: "Health", freq: "daily", freqCount: 7 },
      { id: uid(), text: "Read 10 pages", category: "Learning", freq: "daily", freqCount: 7 },
      { id: uid(), text: "No screens after 22:30", category: "Health", freq: "weekdays", freqCount: 5 }
    ],
    habitLog: {}, water: {}, movement: {}, movementType: {}, distance: {},
    sleep: {}, bedtime: {}, wakeTime: {}, sleepQuality: {},
    mood: {}, moodNote: {}, energy: {}, weight: {},
    notes: {}, gratitude: {}, wins: {}, lessons: {},
    routines: {
      morning: [
        { id: uid(), text: "Make the bed", done: false },
        { id: uid(), text: "Drink a glass of water", done: false },
        { id: uid(), text: "Check today's plan", done: false }
      ],
      evening: [
        { id: uid(), text: "Tick today's habits", done: false },
        { id: uid(), text: "Write one win", done: false },
        { id: uid(), text: "Plan tomorrow's top priority", done: false }
      ],
      doneOn: {}
    },
    keyDates: [],
    goals: [
      { id: uid(), area: "Health", title: "", why: "", targetDate: "", progress: 0, catchUp: "", nextActions: "", status: "active", achievedOn: "", milestones: [], history: [] },
      { id: uid(), area: "Money", title: "", why: "", targetDate: "", progress: 0, catchUp: "", nextActions: "", status: "active", achievedOn: "", milestones: [], history: [] },
      { id: uid(), area: "Growth", title: "", why: "", targetDate: "", progress: 0, catchUp: "", nextActions: "", status: "active", achievedOn: "", milestones: [], history: [] }
    ],
    areas: DEFAULT_AREAS.map(function (a) { return { key: a.key, label: a.label, color: a.color, fixed: !!a.fixed }; }),
    balance: balance, idealBalance: ideal,
    weeklyReviews: {}, monthlyReviews: {}
  };
}

function mergeState(parsed) {
  var base = defaultState();
  Object.keys(base).forEach(function (k) { if (parsed[k] !== undefined) base[k] = parsed[k]; });
  if (parsed.settings) {
    var s = defaultState().settings;
    Object.keys(s).forEach(function (k) { if (parsed.settings[k] !== undefined) s[k] = parsed.settings[k]; });
    base.settings = s;
  }
  return base;
}
function loadState() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return mergeState(JSON.parse(raw));
  } catch (e) { return defaultState(); }
}

var state = loadState();
var viewDate = todayKey();       // date shown in Today view (day-click edits any day)
var balanceMode = "actual";      // actual | ideal
var journalDate = todayKey();

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* keep running */ }
  if (typeof scheduleSync === "function") scheduleSync();
}

function applySettings() {
  var root = document.documentElement;
  var theme = state.settings.theme;
  if (theme === "system") {
    theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  root.setAttribute("data-theme", theme);
  root.setAttribute("data-accent", state.settings.accent);
  if (typeof applySkin === "function") applySkin();
}
if (window.matchMedia) {
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applySettings);
}

function fmtDate(key, opts) {
  return parseKey(key).toLocaleDateString(undefined, opts || { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}
function fmtTime(t) {
  if (!t) return "";
  if (state.settings.timeFormat === "24") return t;
  var parts = t.split(":");
  var hr = parseInt(parts[0], 10);
  var suffix = hr >= 12 ? "PM" : "AM";
  hr = hr % 12 || 12;
  return hr + ":" + parts[1] + " " + suffix;
}
function weekStartKey(key) {
  var d = parseKey(key);
  var dow = d.getDay(); // 0 Sun
  var offset = state.settings.weekStart === "monday" ? (dow + 6) % 7 : dow;
  d.setDate(d.getDate() - offset);
  return dateKey(d);
}
function shownUpDates() {
  var set = {};
  [state.plan, state.habitLog, state.water, state.movement, state.sleep, state.mood,
   state.notes, state.gratitude, state.wins, state.energy, state.weight].forEach(function (map) {
    Object.keys(map || {}).forEach(function (key) {
      var v = map[key];
      var has = Array.isArray(v) ? v.length > 0
        : (v && typeof v === "object") ? Object.keys(v).length > 0
        : (v !== "" && v !== 0 && v !== undefined && v !== null);
      if (has && key.indexOf(YEAR + "-") === 0) set[key] = true;
    });
  });
  return set;
}
function dayIntensity(key) {
  var score = 0;
  var plan = state.plan[key] || [];
  score += plan.filter(function (i) { return i.done; }).length;
  score += Object.keys(state.habitLog[key] || {}).length;
  if (state.mood[key]) score += 1;
  if (state.notes[key]) score += 1;
  if (state.water[key]) score += 1;
  if (score === 0) return shownUpDates()[key] ? 1 : 0;
  if (score <= 2) return 1;
  if (score <= 5) return 2;
  return 3;
}
function download(filename, content, type) {
  var blob = new Blob([content], { type: type });
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}
function field(labelText, input) {
  var wrap = h("div", "field");
  var label = h("label", "", labelText);
  if (input.id) label.htmlFor = input.id;
  wrap.appendChild(label);
  wrap.appendChild(input);
  return wrap;
}
function textInput(id, value, placeholder) {
  var input = document.createElement("input");
  input.type = "text"; input.id = id; input.value = esc(value);
  if (placeholder) input.placeholder = placeholder;
  return input;
}
function selectInput(id, options, value) {
  var sel = document.createElement("select");
  sel.id = id;
  options.forEach(function (o) {
    var opt = document.createElement("option");
    opt.value = o.value; opt.textContent = o.label;
    if (o.value === value) opt.selected = true;
    sel.appendChild(opt);
  });
  return sel;
}
function sectionVisible(key) { return !state.settings.hidden[key]; }

/* ---------- Tabs ---------- */
var tabsNav = $("tabs");
STRINGS.views.forEach(function (view) {
  var tab = h("button", "", STRINGS.viewLabels[view]);
  tab.type = "button";
  tab.id = "tab-" + view;
  tab.setAttribute("role", "tab");
  tab.setAttribute("aria-controls", "view-" + view);
  tab.setAttribute("data-view", view);
  tabsNav.appendChild(tab);
});
var tabs = Array.prototype.slice.call(tabsNav.querySelectorAll('[role="tab"]'));
function selectTab(tab, focus) {
  tabs.forEach(function (t) {
    var active = t === tab;
    t.setAttribute("aria-selected", active ? "true" : "false");
    t.tabIndex = active ? 0 : -1;
    $("view-" + t.getAttribute("data-view")).hidden = !active;
  });
  if (focus) tab.focus();
  if (typeof applySkin === "function") applySkin(tab.getAttribute("data-view"));
  renderView(tab.getAttribute("data-view"));
}
tabs.forEach(function (tab, i) {
  tab.addEventListener("click", function () { selectTab(tab, false); });
  tab.addEventListener("keydown", function (e) {
    var next = null;
    if (e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
    if (e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
    if (next) { e.preventDefault(); selectTab(next, true); }
  });
});
function goTo(view) {
  var tab = $("tab-" + view);
  if (tab) selectTab(tab, false);
}
function renderView(view) {
  if (view === "today") renderToday();
  else if (view === "year") renderYear();
  else if (view === "goals") renderGoals();
  else if (view === "balance") renderBalance();
  else if (view === "review") renderReview();
  else if (view === "settings") renderSettings();
  renderBanners();
}
function renderAll() {
  applySettings();
  var nameInput = $("planner-name");
  nameInput.value = state.name;
  document.title = (state.name || "My 2027") + " — Your Planner";
  var active = tabsNav.querySelector('[aria-selected="true"]') || tabs[0];
  tabs.forEach(function (t) {
    var isActive = t === active;
    t.setAttribute("aria-selected", isActive ? "true" : "false");
    t.tabIndex = isActive ? 0 : -1;
    $("view-" + t.getAttribute("data-view")).hidden = !isActive;
  });
  renderView(active.getAttribute("data-view"));
}
$("planner-name").addEventListener("input", function () {
  state.name = $("planner-name").value;
  document.title = (state.name || "My 2027") + " — Your Planner";
  save();
});

/* ---------- Reminder banners + notifications ---------- */
function checkedInToday() {
  var key = todayKey();
  return !!((state.plan[key] || []).length || Object.keys(state.habitLog[key] || {}).length ||
    state.mood[key] || state.notes[key] || state.water[key]);
}
function renderBanners() {
  var area = $("banner-area");
  area.innerHTML = "";
  var now = new Date();
  if (!checkedInToday() && now.getHours() >= 18) {
    var b = h("div", "banner");
    b.appendChild(h("strong", "", "Evening check-in"));
    b.appendChild(h("span", "", "You have not checked in today yet. Two minutes now keeps the chain alive."));
    b.appendChild(h("span", "spacer"));
    var go = h("button", "btn btn-primary btn-small", "Check in");
    go.type = "button";
    go.addEventListener("click", function () { viewDate = todayKey(); goTo("today"); });
    b.appendChild(go);
    area.appendChild(b);
  }
  var dayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  if (dayNames[now.getDay()] === state.settings.reviewDay) {
    var wk = weekStartKey(todayKey());
    if (!state.weeklyReviews[wk] || !state.weeklyReviews[wk].wins) {
      var b2 = h("div", "banner");
      b2.appendChild(h("strong", "", "Weekly review day"));
      b2.appendChild(h("span", "", "Today is your weekly review day. Wins, misses, next week focus — five minutes."));
      b2.appendChild(h("span", "spacer"));
      var go2 = h("button", "btn btn-primary btn-small", "Open review");
      go2.type = "button";
      go2.addEventListener("click", function () { goTo("review"); });
      b2.appendChild(go2);
      area.appendChild(b2);
    }
  }
}
function maybeNotify() {
  if (!state.settings.notifications) return;
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  var now = new Date();
  if (now.getHours() >= 20 && !checkedInToday()) {
    new Notification("Your Planner", { body: "Evening check-in: tick today's habits and write one win." });
  }
}
setInterval(function () { renderBanners(); maybeNotify(); }, 15 * 60 * 1000);

/* ---------- TODAY ---------- */
function greeting() {
  var hr = new Date().getHours();
  if (hr < 5) return STRINGS.greetings.night;
  if (hr < 12) return STRINGS.greetings.morning;
  if (hr < 17) return STRINGS.greetings.afternoon;
  if (hr < 22) return STRINGS.greetings.evening;
  return STRINGS.greetings.night;
}
function ringSVG(done, total) {
  var pct = total ? done / total : 0;
  var c = 2 * Math.PI * 34;
  var NS = "http://www.w3.org/2000/svg";
  var svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 84 84");
  svg.setAttribute("width", "84"); svg.setAttribute("height", "84");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Plan completion: " + done + " of " + total + " done");
  var bg = document.createElementNS(NS, "circle");
  bg.setAttribute("cx", "42"); bg.setAttribute("cy", "42"); bg.setAttribute("r", "34");
  bg.setAttribute("fill", "none"); bg.setAttribute("stroke", "var(--accent-soft)");
  bg.setAttribute("stroke-width", "9");
  var fg = document.createElementNS(NS, "circle");
  fg.setAttribute("cx", "42"); fg.setAttribute("cy", "42"); fg.setAttribute("r", "34");
  fg.setAttribute("fill", "none"); fg.setAttribute("stroke", "var(--accent)");
  fg.setAttribute("stroke-width", "9"); fg.setAttribute("stroke-linecap", "round");
  fg.setAttribute("stroke-dasharray", (pct * c).toFixed(1) + " " + c.toFixed(1));
  fg.setAttribute("transform", "rotate(-90 42 42)");
  var text = document.createElementNS(NS, "text");
  text.setAttribute("x", "42"); text.setAttribute("y", "47");
  text.setAttribute("text-anchor", "middle");
  text.setAttribute("fill", "var(--ink)");
  text.setAttribute("font-size", "16"); text.setAttribute("font-weight", "700");
  text.textContent = done + "/" + total;
  svg.appendChild(bg); svg.appendChild(fg); svg.appendChild(text);
  return svg;
}
function moveItem(arr, index, delta) {
  var target = index + delta;
  if (target < 0 || target >= arr.length) return;
  var tmp = arr[index]; arr[index] = arr[target]; arr[target] = tmp;
}
function itemActions(onUp, onDown, onEdit, onDelete, label) {
  var wrap = h("span", "item-actions");
  [["↑", "Move up", onUp], ["↓", "Move down", onDown], ["Edit", "Edit", onEdit], ["×", "Delete", onDelete]]
    .forEach(function (spec) {
      if (!spec[2]) return;
      var btn = h("button", "icon-btn", spec[0]);
      btn.type = "button";
      btn.setAttribute("aria-label", spec[1] + ": " + label);
      btn.addEventListener("click", spec[2]);
      wrap.appendChild(btn);
    });
  return wrap;
}

function habitStreaks(habit) {
  var log = state.habitLog;
  function ticked(key) { return !!(log[key] && log[key][habit.id]); }
  var current = 0;
  var cursor = todayKey();
  if (!ticked(cursor)) cursor = addDays(cursor, -1);
  while (ticked(cursor)) { current++; cursor = addDays(cursor, -1); }
  var best = 0, run = 0;
  var d = new Date(YEAR, 0, 1);
  var end = new Date();
  while (d <= end) {
    if (ticked(dateKey(d))) { run++; if (run > best) best = run; } else run = 0;
    d.setDate(d.getDate() + 1);
  }
  return { current: current, best: Math.max(best, current) };
}
function habitCompletion(habit, fromKey, toKey) {
  var days = 0, ticks = 0;
  var d = parseKey(fromKey), end = parseKey(toKey);
  while (d <= end) {
    var key = dateKey(d);
    var dow = d.getDay();
    var expected = habit.freq === "daily" || (habit.freq === "weekdays" && dow >= 1 && dow <= 5) || habit.freq === "weekly";
    if (expected) days++;
    if (state.habitLog[key] && state.habitLog[key][habit.id]) ticks++;
    d.setDate(d.getDate() + 1);
  }
  if (habit.freq === "weekly") {
    var weeks = Math.max(1, Math.round(days / 7));
    var target = weeks * (habit.freqCount || 3);
    return Math.min(100, Math.round((ticks / target) * 100));
  }
  return days ? Math.round((ticks / days) * 100) : 0;
}

function renderToday() {
  var root = $("view-today");
  root.innerHTML = "";
  var key = viewDate;
  var isToday = key === todayKey();
  var now = new Date();

  if (!isToday) {
    var banner = h("div", "banner");
    banner.appendChild(h("strong", "", "Viewing " + fmtDate(key, { day: "numeric", month: "long", year: "numeric" })));
    banner.appendChild(h("span", "", "You are editing this day's log."));
    banner.appendChild(h("span", "spacer"));
    var back = h("button", "btn btn-primary btn-small", "Back to today");
    back.type = "button";
    back.addEventListener("click", function () { viewDate = todayKey(); renderToday(); });
    banner.appendChild(back);
    root.appendChild(banner);
  }

  /* Hero */
  var hero = h("div", "card hero");
  var top = h("div", "hero-top");
  var main = h("div", "hero-main");
  main.appendChild(h("p", "hero-date", fmtDate(key)));
  if (isToday) {
    var seconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    var pct = Math.round((seconds / 86400) * 100);
    var hoursLeft = ((86400 - seconds) / 3600).toFixed(1);
    var lived = h("p", "hero-lived");
    var pctSpan = h("span", "", pct + "%");
    lived.appendChild(pctSpan);
    lived.appendChild(document.createTextNode(" of the day lived — " + hoursLeft + " hours remaining"));
    main.appendChild(lived);
    var progress = h("div", "progress");
    progress.setAttribute("role", "progressbar");
    progress.setAttribute("aria-label", "Percent of day lived");
    progress.setAttribute("aria-valuemin", "0");
    progress.setAttribute("aria-valuemax", "100");
    progress.setAttribute("aria-valuenow", String(pct));
    var fill = h("div", "progress-fill");
    fill.style.width = pct + "%";
    progress.appendChild(fill);
    main.appendChild(progress);
  }
  var greet = h("p", "hero-year", greeting() + (state.name && state.name !== "My 2027" ? "" : "") + ".");
  main.appendChild(greet);
  var yearStart = new Date(YEAR, 0, 1), yearEnd = new Date(YEAR + 1, 0, 1);
  var yearLine;
  if (now < yearStart) {
    var daysTo = Math.ceil((yearStart - now) / 86400000);
    yearLine = daysTo + (daysTo === 1 ? " day" : " days") + " until 2027 begins. Plan it well.";
  } else if (now >= yearEnd) {
    yearLine = "2027 is complete. See the Review view for your year in review.";
  } else {
    var dayOfYear = Math.floor((now - yearStart) / 86400000) + 1;
    var yearPct = Math.round(((now - yearStart) / (yearEnd - yearStart)) * 100);
    yearLine = "Day " + dayOfYear + " of 365 in 2027 — " + yearPct + "% of the year lived.";
  }
  main.appendChild(h("p", "hero-year", yearLine));
  var intention = h("p", "intention");
  var intentionInput = document.createElement("input");
  intentionInput.type = "text";
  intentionInput.value = state.intention;
  intentionInput.setAttribute("aria-label", "Daily intention");
  intentionInput.maxLength = 140;
  intentionInput.addEventListener("input", function () { state.intention = intentionInput.value; save(); });
  intention.appendChild(intentionInput);
  main.appendChild(intention);
  top.appendChild(main);

  var planItems = state.plan[key] || [];
  var doneCount = planItems.filter(function (i) { return i.done; }).length;
  var figure = h("figure", "ring-wrap");
  figure.appendChild(ringSVG(doneCount, planItems.length));
  figure.appendChild(h("figcaption", "", "plan done"));
  top.appendChild(figure);
  hero.appendChild(top);
  root.appendChild(hero);

  /* Focus */
  if (sectionVisible("focus")) {
    var focusBox = h("div", "focus-box");
    var focusLabel = h("label", "", "Top priority of the day");
    focusLabel.htmlFor = "focus-input";
    var focusInput = document.createElement("input");
    focusInput.id = "focus-input";
    focusInput.type = "text";
    focusInput.placeholder = "The one thing that matters most today…";
    focusInput.value = state.focus[key] || "";
    focusInput.maxLength = 140;
    focusInput.addEventListener("input", function () { state.focus[key] = focusInput.value; save(); });
    focusBox.appendChild(focusLabel);
    focusBox.appendChild(focusInput);
    root.appendChild(focusBox);
  }

  var grid = h("div", "grid");

  /* Plan */
  if (sectionVisible("plan")) {
    var planCard = h("div", "card");
    planCard.appendChild(h("h2", "", isToday ? "Today's plan" : "Plan"));
    var list = h("ul", "checklist");
    if (!planItems.length) list.appendChild(h("li", "empty-note", "Nothing planned yet. Add the first thing below."));
    planItems.slice().sort(function (a, b) {
      if (a.time && b.time) return a.time < b.time ? -1 : 1;
      if (a.time) return -1;
      if (b.time) return 1;
      return 0;
    }).forEach(function (item) {
      var index = planItems.indexOf(item);
      var li = h("li");
      var label = h("label", item.done ? "done" : "");
      var box = document.createElement("input");
      box.type = "checkbox"; box.checked = !!item.done;
      box.addEventListener("change", function () { item.done = box.checked; save(); renderToday(); });
      label.appendChild(box);
      if (item.time) label.appendChild(h("span", "item-time", fmtTime(item.time)));
      label.appendChild(h("span", "", item.text));
      li.appendChild(label);
      li.appendChild(itemActions(
        function () { moveItem(planItems, index, -1); save(); renderToday(); },
        function () { moveItem(planItems, index, 1); save(); renderToday(); },
        function () {
          var next = window.prompt("Edit plan item", item.text);
          if (next !== null && next.trim()) { item.text = next.trim(); save(); renderToday(); }
        },
        function () {
          state.plan[key] = planItems.filter(function (i) { return i.id !== item.id; });
          save(); renderToday();
        }, item.text));
      list.appendChild(li);
    });
    planCard.appendChild(list);
    var form = h("form", "add-form");
    var timeInput = document.createElement("input");
    timeInput.type = "time";
    timeInput.setAttribute("aria-label", "Optional start time");
    timeInput.style.flex = "0 1 128px";
    var planInput = textInput("", "", "Add something… (Enter)");
    planInput.maxLength = 120;
    planInput.setAttribute("aria-label", "Add a plan item");
    var addBtn = h("button", "", "Add");
    addBtn.type = "submit";
    form.appendChild(timeInput); form.appendChild(planInput); form.appendChild(addBtn);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = planInput.value.trim();
      if (!text) return;
      if (!state.plan[key]) state.plan[key] = [];
      state.plan[key].push({ id: uid(), text: text, done: false, time: timeInput.value || "" });
      save(); renderToday();
      var again = document.querySelector("#view-today .add-form input[type='text']");
      if (again) again.focus();
    });
    planCard.appendChild(form);
    var unfinished = planItems.filter(function (i) { return !i.done; });
    if (unfinished.length) {
      var carry = h("button", "btn btn-small", "Carry " + unfinished.length + " unfinished to tomorrow");
      carry.type = "button";
      carry.style.marginTop = "12px";
      carry.addEventListener("click", function () {
        var tomorrow = addDays(key, 1);
        if (!state.plan[tomorrow]) state.plan[tomorrow] = [];
        unfinished.forEach(function (i) {
          state.plan[tomorrow].push({ id: uid(), text: i.text, done: false, time: i.time || "" });
        });
        state.plan[key] = planItems.filter(function (i) { return i.done; });
        save(); renderToday();
      });
      planCard.appendChild(carry);
    }
    grid.appendChild(planCard);
  }

  /* Habits */
  if (sectionVisible("habits")) {
    var habitCard = h("div", "card");
    habitCard.appendChild(h("h2", "", "Habits"));
    var hlist = h("ul", "checklist");
    var log = state.habitLog[key] || {};
    if (!state.habits.length) hlist.appendChild(h("li", "empty-note", "No habits yet. Add one small thing below."));
    state.habits.forEach(function (habit, index) {
      var li = h("li");
      li.style.flexWrap = "wrap";
      var label = h("label", log[habit.id] ? "done" : "");
      var box = document.createElement("input");
      box.type = "checkbox"; box.checked = !!log[habit.id];
      box.addEventListener("change", function () {
        if (!state.habitLog[key]) state.habitLog[key] = {};
        if (box.checked) state.habitLog[key][habit.id] = true;
        else delete state.habitLog[key][habit.id];
        save(); renderToday();
      });
      label.appendChild(box);
      label.appendChild(h("span", "", habit.text));
      li.appendChild(label);
      li.appendChild(h("span", "tag", habit.category || "Custom"));
      li.appendChild(itemActions(
        function () { moveItem(state.habits, index, -1); save(); renderToday(); },
        function () { moveItem(state.habits, index, 1); save(); renderToday(); },
        function () {
          var next = window.prompt("Rename habit", habit.text);
          if (next !== null && next.trim()) { habit.text = next.trim(); save(); renderToday(); }
        },
        function () {
          state.habits = state.habits.filter(function (x) { return x.id !== habit.id; });
          save(); renderToday();
        }, habit.text));
      var streaks = habitStreaks(habit);
      var weekPct = habitCompletion(habit, weekStartKey(todayKey()), todayKey());
      var monthStart = todayKey().slice(0, 8) + "01";
      var monthPct = habitCompletion(habit, monthStart, todayKey());
      var yearPctH = habitCompletion(habit, YEAR + "-01-01", todayKey() < YEAR + "-01-01" ? YEAR + "-01-01" : todayKey());
      var details = h("details", "habit-details");
      var summary = h("summary", "", "Streak " + streaks.current + " · best " + streaks.best +
        " · week " + weekPct + "% · month " + monthPct + "% · year " + yearPctH + "%");
      details.appendChild(summary);
      var heat = h("div", "heatmap");
      heat.setAttribute("aria-label", "Last 70 days for " + habit.text + ": " + streaks.current + " day current streak");
      for (var i = 69; i >= 0; i--) {
        var dkey = addDays(todayKey(), -i);
        var cell = h("span", "cell" +
          (state.habitLog[dkey] && state.habitLog[dkey][habit.id] ? " on" : "") +
          (i === 0 ? " today-cell" : ""));
        cell.title = fmtDate(dkey, { day: "numeric", month: "short" });
        heat.appendChild(cell);
      }
      details.appendChild(heat);
      details.appendChild(h("p", "habit-meta", "Don't break the chain — last 70 days."));
      li.appendChild(details);
      hlist.appendChild(li);
    });
    habitCard.appendChild(hlist);
    var hform = h("form", "add-form");
    hform.style.flexWrap = "wrap";
    var habitInput = textInput("", "", "Add a habit…");
    habitInput.maxLength = 80;
    habitInput.setAttribute("aria-label", "Add a habit");
    var catSelect = selectInput("", HABIT_CATEGORIES.map(function (c) { return { value: c, label: c }; }), "Health");
    catSelect.setAttribute("aria-label", "Habit category");
    catSelect.style.flex = "0 1 120px";
    var freqSelect = selectInput("", [
      { value: "daily", label: "Daily" },
      { value: "weekdays", label: "Weekdays" },
      { value: "weekly", label: "X / week" }
    ], "daily");
    freqSelect.setAttribute("aria-label", "Habit frequency");
    freqSelect.style.flex = "0 1 118px";
    var freqCount = document.createElement("input");
    freqCount.type = "number"; freqCount.min = "1"; freqCount.max = "7"; freqCount.value = "3";
    freqCount.setAttribute("aria-label", "Times per week");
    freqCount.style.flex = "0 1 64px";
    var hAdd = h("button", "", "Add");
    hAdd.type = "submit";
    [habitInput, catSelect, freqSelect, freqCount, hAdd].forEach(function (n) { hform.appendChild(n); });
    hform.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = habitInput.value.trim();
      if (!text) return;
      state.habits.push({
        id: uid(), text: text, category: catSelect.value,
        freq: freqSelect.value, freqCount: parseInt(freqCount.value, 10) || 3
      });
      save(); renderToday();
    });
    habitCard.appendChild(hform);
    grid.appendChild(habitCard);
  }

  /* Health */
  if (sectionVisible("health")) {
    var health = h("div", "card");
    health.appendChild(h("h2", "", "Health & body"));
    var unit = state.settings.waterUnit;
    var waterVal = state.water[key] || 0;
    var step = unit === "ml" ? 250 : 1;
    var target = unit === "ml" ? state.settings.waterTarget * 250 : state.settings.waterTarget;
    var waterRow = h("div", "counter-row");
    waterRow.appendChild(h("span", "", "Water (" + unit + ") — target " + target));
    var counter = h("div", "counter");
    var minus = h("button", "", "−"); minus.type = "button";
    minus.setAttribute("aria-label", "Less water");
    var output = h("output", "", String(waterVal));
    output.setAttribute("aria-live", "polite");
    var plus = h("button", "", "+"); plus.type = "button";
    plus.setAttribute("aria-label", "More water");
    minus.addEventListener("click", function () { state.water[key] = Math.max(0, waterVal - step); save(); renderToday(); });
    plus.addEventListener("click", function () { state.water[key] = waterVal + step; save(); renderToday(); });
    counter.appendChild(minus); counter.appendChild(output); counter.appendChild(plus);
    waterRow.appendChild(counter);
    health.appendChild(waterRow);

    var moveGrid = h("div", "form-grid");
    moveGrid.style.marginTop = "12px";
    var moveMin = document.createElement("input");
    moveMin.type = "number"; moveMin.min = "0"; moveMin.id = "movement-min";
    moveMin.value = state.movement[key] === undefined ? "" : state.movement[key];
    moveMin.addEventListener("input", function () {
      var v = parseFloat(moveMin.value);
      if (isNaN(v)) delete state.movement[key]; else state.movement[key] = v;
      save();
    });
    var moveType = selectInput("movement-type", ["Walk", "Run", "Workout", "Cycle", "Swim", "Custom"]
      .map(function (t) { return { value: t, label: t }; }), state.movementType[key] || "Walk");
    moveType.addEventListener("change", function () { state.movementType[key] = moveType.value; save(); });
    var dist = document.createElement("input");
    dist.type = "number"; dist.min = "0"; dist.step = "0.1"; dist.id = "distance-input";
    dist.value = state.distance[key] === undefined ? "" : state.distance[key];
    dist.addEventListener("input", function () {
      var v = parseFloat(dist.value);
      if (isNaN(v)) delete state.distance[key]; else state.distance[key] = v;
      save();
    });
    moveGrid.appendChild(field("Movement (minutes)", moveMin));
    moveGrid.appendChild(field("Type", moveType));
    moveGrid.appendChild(field("Distance (" + state.settings.distanceUnit + ")", dist));
    health.appendChild(moveGrid);

    var sleepGrid = h("div", "form-grid");
    sleepGrid.style.marginTop = "12px";
    var sleepH = document.createElement("input");
    sleepH.type = "number"; sleepH.min = "0"; sleepH.max = "24"; sleepH.step = "0.5"; sleepH.id = "sleep-hours";
    sleepH.value = state.sleep[key] === undefined ? "" : state.sleep[key];
    sleepH.addEventListener("input", function () {
      var v = parseFloat(sleepH.value);
      if (isNaN(v)) delete state.sleep[key]; else state.sleep[key] = Math.min(24, Math.max(0, v));
      save();
    });
    var bed = document.createElement("input");
    bed.type = "time"; bed.id = "bedtime"; bed.value = state.bedtime[key] || "";
    bed.addEventListener("input", function () { state.bedtime[key] = bed.value; save(); });
    var wake = document.createElement("input");
    wake.type = "time"; wake.id = "wake-time"; wake.value = state.wakeTime[key] || "";
    wake.addEventListener("input", function () { state.wakeTime[key] = wake.value; save(); });
    sleepGrid.appendChild(field("Sleep (hours)", sleepH));
    sleepGrid.appendChild(field("Bedtime", bed));
    sleepGrid.appendChild(field("Wake time", wake));
    health.appendChild(sleepGrid);

    health.appendChild(h("p", "habit-meta", "Sleep quality"));
    health.appendChild(scaleRow(["1", "2", "3", "4", "5"], state.sleepQuality[key], function (v) {
      state.sleepQuality[key] = v; save(); renderToday();
    }, "Sleep quality from 1 to 5"));
    health.appendChild(h("p", "habit-meta", "Energy level"));
    health.appendChild(scaleRow(["1", "2", "3", "4", "5"], state.energy[key], function (v) {
      state.energy[key] = v; save(); renderToday();
    }, "Energy level from 1 to 5"));

    var weightGrid = h("div", "form-grid");
    weightGrid.style.marginTop = "12px";
    var weight = document.createElement("input");
    weight.type = "number"; weight.min = "0"; weight.step = "0.1"; weight.id = "weight-input";
    weight.value = state.weight[key] === undefined ? "" : state.weight[key];
    weight.addEventListener("input", function () {
      var v = parseFloat(weight.value);
      if (isNaN(v)) delete state.weight[key]; else state.weight[key] = v;
      save();
    });
    weightGrid.appendChild(field("Weight (" + state.settings.weightUnit + ", optional)", weight));
    health.appendChild(weightGrid);
    var trend = weightTrendSVG();
    if (trend) health.appendChild(trend);
    health.appendChild(weeklyHealthSummary());
    grid.appendChild(health);
  }

  /* Mood + journal */
  if (sectionVisible("journal")) {
    var journal = h("div", "card");
    journal.appendChild(h("h2", "", "Mood & journal"));
    journal.appendChild(scaleRow(MOODS, state.mood[key], function (v) {
      state.mood[key] = v; save(); renderToday();
    }, "How is today feeling?"));
    var moodNote = textInput("mood-note", state.moodNote[key] || "", "Why? (optional mood note)");
    moodNote.style.marginTop = "10px";
    moodNote.addEventListener("input", function () { state.moodNote[key] = moodNote.value; save(); });
    journal.appendChild(field("Mood note", moodNote));

    var notes = document.createElement("textarea");
    notes.id = "notes-input"; notes.rows = 4;
    notes.placeholder = "Anything worth remembering about today…";
    notes.value = state.notes[key] || "";
    notes.addEventListener("input", function () { state.notes[key] = notes.value; save(); });
    journal.appendChild(field("Daily notes", notes));

    var gratitude = textInput("gratitude-input", state.gratitude[key] || "", "One thing you are grateful for today");
    gratitude.addEventListener("input", function () { state.gratitude[key] = gratitude.value; save(); });
    journal.appendChild(field("Gratitude line", gratitude));

    journal.appendChild(h("h2", "notes-heading", "Wins of the day"));
    var wins = state.wins[key] || [];
    var winList = h("ul", "checklist");
    if (!wins.length) winList.appendChild(h("li", "empty-note", "No wins logged yet — small counts."));
    wins.forEach(function (win, i) {
      var li = h("li");
      li.appendChild(h("span", "", win));
      li.style.justifyContent = "space-between";
      var del = h("button", "icon-btn", "×");
      del.type = "button";
      del.setAttribute("aria-label", "Delete win: " + win);
      del.addEventListener("click", function () {
        state.wins[key] = wins.filter(function (_, j) { return j !== i; });
        save(); renderToday();
      });
      li.appendChild(del);
      winList.appendChild(li);
    });
    journal.appendChild(winList);
    var winForm = h("form", "add-form");
    var winInput = textInput("", "", "Add a win…");
    winInput.setAttribute("aria-label", "Add a win");
    var winBtn = h("button", "", "Add"); winBtn.type = "submit";
    winForm.appendChild(winInput); winForm.appendChild(winBtn);
    winForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = winInput.value.trim();
      if (!text) return;
      if (!state.wins[key]) state.wins[key] = [];
      state.wins[key].push(text);
      save(); renderToday();
    });
    journal.appendChild(winForm);

    var lessons = document.createElement("textarea");
    lessons.id = "lessons-input"; lessons.rows = 2;
    lessons.placeholder = "What did today teach you?";
    lessons.value = state.lessons[key] || "";
    lessons.addEventListener("input", function () { state.lessons[key] = lessons.value; save(); });
    journal.appendChild(field("Lessons / reflection", lessons));
    grid.appendChild(journal);
  }

  /* Routines */
  if (sectionVisible("routines")) {
    grid.appendChild(routineCard("morning", "Morning routine"));
    grid.appendChild(routineCard("evening", "Evening shutdown"));
  }

  root.appendChild(grid);

  /* Journal search + history */
  if (sectionVisible("journal")) {
    var searchCard = h("div", "card");
    searchCard.appendChild(h("h2", "", "Journal history & search"));
    var searchRow = h("div", "add-form");
    var searchInput = textInput("", "", "Search notes, gratitude, wins, lessons…");
    searchInput.setAttribute("aria-label", "Search past journal entries");
    var searchBtn = h("button", "", "Search"); searchBtn.type = "button";
    var results = h("ul", "search-results");
    function runSearch() {
      var q = searchInput.value.trim().toLowerCase();
      results.innerHTML = "";
      if (!q) return;
      var hits = [];
      [state.notes, state.gratitude, state.lessons, state.moodNote].forEach(function (map) {
        Object.keys(map).forEach(function (k) {
          if (String(map[k]).toLowerCase().indexOf(q) !== -1) hits.push({ date: k, text: map[k] });
        });
      });
      Object.keys(state.wins).forEach(function (k) {
        (state.wins[k] || []).forEach(function (w) {
          if (w.toLowerCase().indexOf(q) !== -1) hits.push({ date: k, text: w });
        });
      });
      hits.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      if (!hits.length) results.appendChild(h("li", "empty-note", "No matches."));
      hits.slice(0, 30).forEach(function (hit) {
        var li = h("li");
        li.appendChild(h("time", "", fmtDate(hit.date, { day: "numeric", month: "short", year: "numeric" })));
        li.appendChild(h("span", "", hit.text));
        results.appendChild(li);
      });
    }
    searchBtn.addEventListener("click", runSearch);
    searchInput.addEventListener("keydown", function (e) { if (e.key === "Enter") runSearch(); });
    searchRow.appendChild(searchInput); searchRow.appendChild(searchBtn);
    searchCard.appendChild(searchRow);
    searchCard.appendChild(results);

    var browseRow = h("div", "add-form");
    browseRow.style.marginTop = "16px";
    var browse = document.createElement("input");
    browse.type = "date"; browse.value = journalDate;
    browse.setAttribute("aria-label", "Browse journal by date");
    var browseBtn = h("button", "", "Open that day"); browseBtn.type = "button";
    browseBtn.addEventListener("click", function () {
      if (!browse.value) return;
      journalDate = browse.value;
      viewDate = browse.value;
      renderToday();
      window.scrollTo(0, 0);
    });
    browseRow.appendChild(browse); browseRow.appendChild(browseBtn);
    searchCard.appendChild(browseRow);
    root.appendChild(searchCard);
  }
}

function scaleRow(values, current, onPick, label) {
  var row = h("div", "scale-row");
  row.setAttribute("role", "radiogroup");
  row.setAttribute("aria-label", label);
  values.forEach(function (v) {
    var btn = h("button", "", v);
    btn.type = "button";
    btn.setAttribute("role", "radio");
    btn.setAttribute("aria-checked", String(current) === v ? "true" : "false");
    btn.addEventListener("click", function () { onPick(v); });
    row.appendChild(btn);
  });
  return row;
}
function weightTrendSVG() {
  var keys = Object.keys(state.weight).sort();
  if (keys.length < 2) return null;
  var values = keys.map(function (k) { return state.weight[k]; });
  var min = Math.min.apply(null, values), max = Math.max.apply(null, values);
  var range = (max - min) || 1;
  var points = values.map(function (v, i) {
    var x = 8 + (i / (values.length - 1)) * 284;
    var y = 52 - ((v - min) / range) * 44;
    return x.toFixed(1) + "," + y.toFixed(1);
  }).join(" ");
  var NS = "http://www.w3.org/2000/svg";
  var svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 300 60");
  svg.setAttribute("class", "chart-svg");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Weight trend from " + values[0] + " to " + values[values.length - 1] + " " + state.settings.weightUnit);
  var line = document.createElementNS(NS, "polyline");
  line.setAttribute("points", points);
  line.setAttribute("fill", "none");
  line.setAttribute("stroke", "var(--accent)");
  line.setAttribute("stroke-width", "2.5");
  svg.appendChild(line);
  var wrap = h("div");
  wrap.appendChild(h("p", "habit-meta", "Weight trend (" + state.settings.weightUnit + ")"));
  wrap.appendChild(svg);
  return wrap;
}
function weeklyHealthSummary() {
  var wrap = h("div");
  wrap.style.marginTop = "14px";
  wrap.appendChild(h("h2", "", "This week"));
  var start = weekStartKey(todayKey());
  var sums = { sleep: [], water: [], movement: [], mood: [] };
  for (var i = 0; i < 7; i++) {
    var k = addDays(start, i);
    if (state.sleep[k] !== undefined) sums.sleep.push(state.sleep[k]);
    if (state.water[k]) sums.water.push(state.water[k]);
    if (state.movement[k]) sums.movement.push(state.movement[k]);
    if (state.mood[k]) sums.mood.push(MOODS.indexOf(state.mood[k]) + 1);
  }
  function avg(arr) { return arr.length ? (arr.reduce(function (a, b) { return a + b; }, 0) / arr.length) : null; }
  var parts = [];
  if (avg(sums.sleep) !== null) parts.push("avg sleep " + avg(sums.sleep).toFixed(1) + "h");
  if (avg(sums.water) !== null) parts.push("avg water " + avg(sums.water).toFixed(1) + " " + state.settings.waterUnit);
  if (sums.movement.length) parts.push("movement " + sums.movement.reduce(function (a, b) { return a + b; }, 0) + " min total");
  if (avg(sums.mood) !== null) parts.push("avg mood " + MOODS[Math.round(avg(sums.mood)) - 1]);
  wrap.appendChild(h("p", "habit-meta", parts.length ? parts.join(" · ") : "Log a few days and your weekly averages appear here."));
  return wrap;
}
function routineCard(kind, title) {
  var card = h("div", "card");
  card.appendChild(h("h2", "", title));
  var items = state.routines[kind];
  var doneOn = state.routines.doneOn[todayKey()] || {};
  var list = h("ul", "checklist");
  if (!items.length) list.appendChild(h("li", "empty-note", "No steps yet. Add your first below."));
  items.forEach(function (item, index) {
    var li = h("li");
    var doneKey = kind + ":" + item.id;
    var label = h("label", doneOn[doneKey] ? "done" : "");
    var box = document.createElement("input");
    box.type = "checkbox"; box.checked = !!doneOn[doneKey];
    box.addEventListener("change", function () {
      if (!state.routines.doneOn[todayKey()]) state.routines.doneOn[todayKey()] = {};
      if (box.checked) state.routines.doneOn[todayKey()][doneKey] = true;
      else delete state.routines.doneOn[todayKey()][doneKey];
      save(); renderToday();
    });
    label.appendChild(box);
    label.appendChild(h("span", "", item.text));
    li.appendChild(label);
    li.appendChild(itemActions(
      function () { moveItem(items, index, -1); save(); renderToday(); },
      function () { moveItem(items, index, 1); save(); renderToday(); },
      function () {
        var next = window.prompt("Edit step", item.text);
        if (next !== null && next.trim()) { item.text = next.trim(); save(); renderToday(); }
      },
      function () {
        state.routines[kind] = items.filter(function (x) { return x.id !== item.id; });
        save(); renderToday();
      }, item.text));
    list.appendChild(li);
  });
  card.appendChild(list);
  var form = h("form", "add-form");
  var input = textInput("", "", "Add a step…");
  input.setAttribute("aria-label", "Add a " + title + " step");
  var btn = h("button", "", "Add"); btn.type = "submit";
  form.appendChild(input); form.appendChild(btn);
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    items.push({ id: uid(), text: text, done: false });
    save(); renderToday();
  });
  card.appendChild(form);
  return card;
}

/* ---------- YEAR ---------- */
function renderYear() {
  var root = $("view-year");
  root.innerHTML = "";
  var shown = shownUpDates();
  var today = todayKey();
  var now = new Date();
  var yearStart = new Date(YEAR, 0, 1), yearEnd = new Date(YEAR + 1, 0, 1);
  var elapsedPct = now < yearStart ? 0 : now >= yearEnd ? 100
    : Math.round(((now - yearStart) / (yearEnd - yearStart)) * 100);
  var daysPassed = now < yearStart ? 0 : Math.min(365, Math.floor((now - yearStart) / 86400000) + 1);
  var daysLeft = Math.max(0, 365 - daysPassed);

  var hero = h("div", "card hero");
  hero.appendChild(h("p", "hero-date", "All of 2027, at once"));
  var stats = h("div", "stats");
  var habitTicks = 0;
  Object.keys(state.habitLog).forEach(function (k) { habitTicks += Object.keys(state.habitLog[k]).length; });
  var planDone = 0;
  Object.keys(state.plan).forEach(function (k) {
    planDone += (state.plan[k] || []).filter(function (i) { return i.done; }).length;
  });
  [
    [String(Object.keys(shown).length), "days shown up"],
    [String(habitTicks), "habit ticks"],
    [String(planDone), "plan items completed"],
    [String(state.keyDates.length), "key dates"],
    [elapsedPct + "%", "of 2027 elapsed"],
    [String(daysPassed), "days passed"],
    [String(daysLeft), "days remaining"]
  ].forEach(function (pair) {
    var stat = h("div", "stat");
    stat.appendChild(h("span", "stat-value", pair[0]));
    stat.appendChild(h("span", "stat-label", pair[1]));
    stats.appendChild(stat);
  });
  hero.appendChild(stats);

  var upcoming = state.keyDates.filter(function (k) { return k.date >= today; })
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0];
  if (upcoming) {
    var inDays = Math.round((parseKey(upcoming.date) - parseKey(today)) / 86400000);
    hero.appendChild(h("p", "hero-year",
      "Next key date: " + upcoming.label + " — " +
      (inDays === 0 ? "today" : "in " + inDays + (inDays === 1 ? " day" : " days")) +
      " (" + fmtDate(upcoming.date, { day: "numeric", month: "long" }) + ")"));
  }
  root.appendChild(hero);

  /* Quarters */
  var quarters = h("div", "card");
  quarters.appendChild(h("h2", "", "Quarters"));
  [["Q1", 0, 2], ["Q2", 3, 5], ["Q3", 6, 8], ["Q4", 9, 11]].forEach(function (q) {
    var start = new Date(YEAR, q[1], 1), end = new Date(YEAR, q[2] + 1, 1);
    var totalDays = Math.round((end - start) / 86400000);
    var shownInQ = 0;
    var d = new Date(start);
    while (d < end) { if (shown[dateKey(d)]) shownInQ++; d.setDate(d.getDate() + 1); }
    var pct = now < start ? 0 : now >= end ? 100 : Math.round(((now - start) / (end - start)) * 100);
    var row = h("div", "quarter-row");
    row.appendChild(h("strong", "", q[0]));
    var bar = h("div", "progress");
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-label", q[0] + " elapsed " + pct + " percent, showed up " + shownInQ + " of " + totalDays + " days");
    bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", "100");
    bar.setAttribute("aria-valuenow", String(pct));
    var fill = h("div", "progress-fill");
    fill.style.width = pct + "%";
    bar.appendChild(fill);
    row.appendChild(bar);
    row.appendChild(h("span", "", pct + "% · " + shownInQ + "d"));
    quarters.appendChild(row);
  });
  root.appendChild(quarters);

  /* Month jump + grid */
  var gridCard = h("div", "card");
  gridCard.appendChild(h("h2", "", "2027 — click any day to view or edit its log"));
  var jumpRow = h("div", "add-form");
  jumpRow.style.marginBottom = "16px";
  var monthSelect = selectInput("month-jump",
    ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
      .map(function (m, i) { return { value: String(i), label: m }; }), String(Math.min(11, Math.max(0, now.getMonth()))));
  monthSelect.setAttribute("aria-label", "Jump to month");
  var jumpBtn = h("button", "", "Jump"); jumpBtn.type = "button";
  jumpBtn.addEventListener("click", function () {
    var target = $("month-" + monthSelect.value);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  jumpRow.appendChild(monthSelect); jumpRow.appendChild(jumpBtn);
  gridCard.appendChild(jumpRow);

  var keyMap = {};
  state.keyDates.forEach(function (k) { keyMap[k.date] = k; });
  for (var m = 0; m < 12; m++) {
    var block = h("div", "month-block");
    block.id = "month-" + m;
    block.appendChild(h("h3", "", new Date(YEAR, m, 1).toLocaleDateString(undefined, { month: "long" })));
    var grid = h("div", "month-grid");
    var d = new Date(YEAR, m, 1);
    while (d.getMonth() === m) {
      (function (day) {
        var key = dateKey(day);
        var level = dayIntensity(key);
        var cell = h("button", "day-cell" + (level ? " level-" + level : ""));
        cell.type = "button";
        if (key < today) cell.classList.add("past");
        if (key === today) cell.classList.add("today");
        if (keyMap[key]) cell.style.boxShadow = "inset 0 0 0 2px " + (keyMap[key].color || "#b45309");
        var label = fmtDate(key);
        if (keyMap[key]) label += " — " + keyMap[key].label;
        if (shown[key]) label += " (showed up)";
        cell.title = label;
        cell.setAttribute("aria-label", label + ". Open this day.");
        cell.addEventListener("click", function () {
          viewDate = key;
          goTo("today");
          window.scrollTo(0, 0);
        });
        grid.appendChild(cell);
      })(new Date(d));
      d.setDate(d.getDate() + 1);
    }
    block.appendChild(grid);
    gridCard.appendChild(block);
  }
  var legend = h("ul", "legend");
  [["swatch-today", "Today"], ["swatch-shown", "Showed up (deeper = more done)"], ["swatch-key", "Key date"]]
    .forEach(function (pair) {
      var li = h("li");
      li.appendChild(h("span", "swatch " + pair[0]));
      li.appendChild(document.createTextNode(pair[1]));
      legend.appendChild(li);
    });
  gridCard.appendChild(legend);
  root.appendChild(gridCard);

  /* Key dates CRUD */
  var keyCard = h("div", "card");
  keyCard.appendChild(h("h2", "", "Key dates"));
  var list = h("ul", "key-dates");
  if (!state.keyDates.length) list.appendChild(h("li", "empty-note", "No key dates yet. Add the days that matter below."));
  state.keyDates.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (item) {
    var li = h("li");
    var time = h("time", "", fmtDate(item.date, { day: "numeric", month: "short" }));
    time.dateTime = item.date;
    time.style.color = item.color || "";
    li.appendChild(time);
    li.appendChild(h("span", "", item.label));
    li.appendChild(h("span", "tag", item.category || "Personal"));
    li.appendChild(itemActions(null, null,
      function () {
        var next = window.prompt("Edit key date label", item.label);
        if (next !== null && next.trim()) { item.label = next.trim(); save(); renderYear(); }
      },
      function () {
        state.keyDates = state.keyDates.filter(function (k) { return k.id !== item.id; });
        save(); renderYear();
      }, item.label));
    list.appendChild(li);
  });
  keyCard.appendChild(list);
  var form = h("form", "add-form add-form-wide");
  var dateInput = document.createElement("input");
  dateInput.type = "date"; dateInput.min = YEAR + "-01-01"; dateInput.max = YEAR + "-12-31"; dateInput.required = true;
  dateInput.setAttribute("aria-label", "Key date");
  var labelInput = textInput("", "", "What happens on this day?");
  labelInput.maxLength = 100; labelInput.required = true;
  labelInput.setAttribute("aria-label", "Key date label");
  var catSelect = selectInput("", KEY_CATEGORIES.map(function (c) { return { value: c, label: c }; }), "Personal");
  catSelect.setAttribute("aria-label", "Key date category");
  catSelect.style.flex = "0 1 130px";
  var colorSelect = selectInput("", KEY_COLORS.map(function (c, i) {
    return { value: c, label: ["Amber", "Green", "Blue", "Pink", "Purple", "Teal"][i] };
  }), KEY_COLORS[0]);
  colorSelect.setAttribute("aria-label", "Key date color");
  colorSelect.style.flex = "0 1 110px";
  var addBtn = h("button", "", "Add"); addBtn.type = "submit";
  [dateInput, labelInput, catSelect, colorSelect, addBtn].forEach(function (n) { form.appendChild(n); });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!dateInput.value || !labelInput.value.trim()) return;
    state.keyDates.push({
      id: uid(), date: dateInput.value, label: labelInput.value.trim(),
      category: catSelect.value, color: colorSelect.value
    });
    save(); renderYear();
  });
  keyCard.appendChild(form);
  root.appendChild(keyCard);
}

/* ---------- GOALS ---------- */
function goalPace(goal) {
  if (!goal.targetDate) return null;
  var start = new Date(YEAR, 0, 1);
  var target = parseKey(goal.targetDate);
  var now = new Date();
  if (now < start) return { label: "Not started yet", cls: "pace-on" };
  var timePct = Math.min(100, Math.max(0, ((now - start) / (target - start)) * 100));
  var diff = goal.progress - timePct;
  if (diff >= 10) return { label: "Ahead of pace", cls: "pace-ahead" };
  if (diff <= -10) return { label: "Behind pace", cls: "pace-behind" };
  return { label: "On pace", cls: "pace-on" };
}
function renderGoals() {
  var root = $("view-goals");
  root.innerHTML = "";
  var hero = h("div", "card hero");
  hero.appendChild(h("p", "hero-date", "Three goals. That's enough."));
  hero.appendChild(h("p", "hero-sub", "One for health, one for money, one for growth — or your own. Add or remove goals freely; everything saves as you type."));
  var addGoal = h("button", "btn btn-primary btn-small", "Add a goal");
  addGoal.type = "button";
  addGoal.style.marginTop = "12px";
  addGoal.addEventListener("click", function () {
    state.goals.push({ id: uid(), area: "Custom", title: "", why: "", targetDate: "", progress: 0, catchUp: "", nextActions: "", status: "active", achievedOn: "", milestones: [], history: [] });
    save(); renderGoals();
  });
  hero.appendChild(addGoal);
  root.appendChild(hero);

  var grid = h("div", "grid grid-goals");
  state.goals.forEach(function (goal, index) {
    var card = h("div", "card goal-card");
    var head = h("div");
    head.style.display = "flex";
    head.style.justifyContent = "space-between";
    head.style.alignItems = "center";
    head.appendChild(h("span", "goal-area", goal.area));
    var remove = h("button", "icon-btn", "Remove goal");
    remove.type = "button";
    remove.addEventListener("click", function () {
      if (!window.confirm("Remove this goal?")) return;
      state.goals = state.goals.filter(function (g) { return g.id !== goal.id; });
      save(); renderGoals();
    });
    head.appendChild(remove);
    card.appendChild(head);

    if (goal.status === "achieved") {
      card.appendChild(h("div", "celebrate",
        "Achieved" + (goal.achievedOn ? " on " + fmtDate(goal.achievedOn, { day: "numeric", month: "long", year: "numeric" }) : "") + ". Well done — this one is in the books."));
    }

    var areaInput = textInput("goal-area-" + index, goal.area, "Category");
    areaInput.addEventListener("input", function () { goal.area = areaInput.value; save(); });
    card.appendChild(field("Category", areaInput));

    var title = textInput("goal-title-" + index, goal.title,
      index === 0 ? "e.g. Run a half marathon" : index === 1 ? "e.g. Save for an emergency fund" : "e.g. Read 24 books");
    title.className = "goal-title";
    title.addEventListener("input", function () { goal.title = title.value; save(); });
    card.appendChild(field("Goal", title));

    var why = document.createElement("textarea");
    why.id = "goal-why-" + index; why.rows = 2;
    why.placeholder = "Why does this matter to you?";
    why.value = goal.why || "";
    why.addEventListener("input", function () { goal.why = why.value; save(); });
    card.appendChild(field("Why it matters", why));

    var date = document.createElement("input");
    date.type = "date"; date.id = "goal-date-" + index;
    date.min = YEAR + "-01-01"; date.max = YEAR + "-12-31";
    date.value = goal.targetDate || "";
    date.addEventListener("input", function () { goal.targetDate = date.value; save(); renderGoals(); });
    card.appendChild(field("Target date", date));
    if (goal.targetDate) {
      var daysLeft = Math.round((parseKey(goal.targetDate) - parseKey(todayKey())) / 86400000);
      var pace = goalPace(goal);
      var line = h("p", "habit-meta");
      line.appendChild(document.createTextNode(
        daysLeft > 0 ? daysLeft + (daysLeft === 1 ? " day" : " days") + " remaining"
        : daysLeft === 0 ? "Target date is today" : Math.abs(daysLeft) + " days past target"));
      if (pace && goal.status === "active") {
        line.appendChild(document.createTextNode(" · "));
        line.appendChild(h("span", "pace " + pace.cls, pace.label));
      }
      card.appendChild(line);
    }

    var progLabel = h("label", "", "Progress");
    progLabel.htmlFor = "goal-progress-" + index;
    card.appendChild(progLabel);
    var row = h("div", "goal-progress-row");
    var range = document.createElement("input");
    range.type = "range"; range.id = "goal-progress-" + index;
    range.min = "0"; range.max = "100"; range.step = "1";
    range.value = goal.progress;
    var num = document.createElement("input");
    num.type = "number"; num.min = "0"; num.max = "100";
    num.value = goal.progress;
    num.setAttribute("aria-label", "Progress percent");
    num.style.width = "76px";
    function setProgress(v, record) {
      goal.progress = Math.min(100, Math.max(0, Math.round(v) || 0));
      range.value = goal.progress;
      num.value = goal.progress;
      if (record) {
        goal.history = goal.history || [];
        var last = goal.history[goal.history.length - 1];
        if (!last || last.progress !== goal.progress) {
          goal.history.push({ date: todayKey(), progress: goal.progress });
        }
      }
      save();
    }
    range.addEventListener("input", function () { setProgress(parseInt(range.value, 10), false); });
    range.addEventListener("change", function () { setProgress(parseInt(range.value, 10), true); });
    num.addEventListener("input", function () { setProgress(parseInt(num.value, 10), false); });
    num.addEventListener("change", function () { setProgress(parseInt(num.value, 10), true); });
    row.appendChild(range);
    row.appendChild(num);
    row.appendChild(h("span", "goal-progress-value", "%"));
    card.appendChild(row);
    var bar = h("div", "progress");
    bar.style.marginTop = "8px";
    var barFill = h("div", "progress-fill");
    barFill.style.width = goal.progress + "%";
    bar.appendChild(barFill);
    card.appendChild(bar);

    var status = selectInput("goal-status-" + index, [
      { value: "active", label: "Active" }, { value: "paused", label: "Paused" },
      { value: "achieved", label: "Achieved" }, { value: "dropped", label: "Dropped" }
    ], goal.status || "active");
    status.addEventListener("change", function () {
      goal.status = status.value;
      if (status.value === "achieved" && !goal.achievedOn) goal.achievedOn = todayKey();
      if (status.value !== "achieved") goal.achievedOn = "";
      save(); renderGoals();
    });
    card.appendChild(field("Status", status));

    card.appendChild(h("label", "", "Milestones"));
    var msList = h("ul", "milestone-list");
    goal.milestones = goal.milestones || [];
    if (!goal.milestones.length) msList.appendChild(h("li", "empty-note", "No milestones yet."));
    goal.milestones.forEach(function (ms) {
      var li = h("li");
      var label = h("label", ms.done ? "done" : "");
      label.style.display = "flex"; label.style.gap = "10px"; label.style.alignItems = "center"; label.style.flex = "1";
      var box = document.createElement("input");
      box.type = "checkbox"; box.checked = !!ms.done;
      box.addEventListener("change", function () { ms.done = box.checked; save(); renderGoals(); });
      label.appendChild(box);
      label.appendChild(h("span", "", ms.text + (ms.date ? " — " + fmtDate(ms.date, { day: "numeric", month: "short" }) : "")));
      li.appendChild(label);
      var del = h("button", "icon-btn", "×");
      del.type = "button";
      del.setAttribute("aria-label", "Delete milestone: " + ms.text);
      del.addEventListener("click", function () {
        goal.milestones = goal.milestones.filter(function (x) { return x.id !== ms.id; });
        save(); renderGoals();
      });
      li.appendChild(del);
      msList.appendChild(li);
    });
    card.appendChild(msList);
    var msForm = h("form", "add-form add-form-wide");
    var msText = textInput("", "", "Milestone…");
    msText.setAttribute("aria-label", "Milestone text");
    var msDate = document.createElement("input");
    msDate.type = "date"; msDate.min = YEAR + "-01-01"; msDate.max = YEAR + "-12-31";
    msDate.setAttribute("aria-label", "Milestone date");
    msDate.style.flex = "0 1 160px";
    var msBtn = h("button", "", "Add"); msBtn.type = "submit";
    msForm.appendChild(msText); msForm.appendChild(msDate); msForm.appendChild(msBtn);
    msForm.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!msText.value.trim()) return;
      goal.milestones.push({ id: uid(), text: msText.value.trim(), date: msDate.value || "", done: false });
      save(); renderGoals();
    });
    card.appendChild(msForm);

    var catchUp = document.createElement("textarea");
    catchUp.id = "goal-catchup-" + index; catchUp.rows = 2;
    catchUp.placeholder = "If you fall behind, how will you catch up?";
    catchUp.value = goal.catchUp || "";
    catchUp.addEventListener("input", function () { goal.catchUp = catchUp.value; save(); });
    card.appendChild(field("Catch-up plan", catchUp));

    var next = document.createElement("textarea");
    next.id = "goal-next-" + index; next.rows = 3;
    next.placeholder = "The next small steps, one per line.";
    next.value = goal.nextActions || "";
    next.addEventListener("input", function () { goal.nextActions = next.value; save(); });
    card.appendChild(field("Recommended next actions", next));

    if (goal.history && goal.history.length) {
      var hist = h("details", "habit-details");
      hist.style.marginLeft = "0";
      hist.appendChild(h("summary", "", "Progress history (" + goal.history.length + " changes)"));
      var histList = h("ul", "milestone-list");
      goal.history.slice().reverse().forEach(function (entry) {
        histList.appendChild(h("li", "", fmtDate(entry.date, { day: "numeric", month: "short", year: "numeric" }) + " — " + entry.progress + "%"));
      });
      hist.appendChild(histList);
      card.appendChild(hist);
    }
    grid.appendChild(card);
  });
  root.appendChild(grid);
}

/* ---------- BALANCE ---------- */
var PRESETS = {
  balanced: { sleep: 56, work: 40, chores: 7, health: 7, family: 14, growth: 7, fun: 7, money: 3, calm: 7 },
  career: { sleep: 49, work: 55, chores: 5, health: 5, family: 8, growth: 12, fun: 4, money: 4, calm: 4 },
  recovery: { sleep: 63, work: 25, chores: 5, health: 10, family: 14, growth: 4, fun: 10, money: 2, calm: 14 },
  family: { sleep: 56, work: 35, chores: 10, health: 6, family: 25, growth: 4, fun: 10, money: 3, calm: 7 }
};
function pieSlice(cx, cy, r, startAngle, endAngle) {
  var x1 = cx + r * Math.cos(startAngle), y1 = cy + r * Math.sin(startAngle);
  var x2 = cx + r * Math.cos(endAngle), y2 = cy + r * Math.sin(endAngle);
  var large = (endAngle - startAngle) > Math.PI ? 1 : 0;
  return "M " + cx + " " + cy + " L " + x1.toFixed(2) + " " + y1.toFixed(2) +
    " A " + r + " " + r + " 0 " + large + " 1 " + x2.toFixed(2) + " " + y2.toFixed(2) + " Z";
}
function renderBalance() {
  var root = $("view-balance");
  root.innerHTML = "";
  var source = balanceMode === "ideal" ? state.idealBalance : state.balance;
  var total = 0;
  state.areas.forEach(function (a) { total += source[a.key] || 0; });
  var spare = 168 - total;

  var hero = h("div", "card hero");
  hero.appendChild(h("p", "hero-date",
    spare >= 0 ? "This life fits, with " + spare + (spare === 1 ? " hour" : " hours") + " to spare."
               : "This life is " + Math.abs(spare) + (Math.abs(spare) === 1 ? " hour" : " hours") + " over a week. Something has to give."));
  hero.appendChild(h("p", "hero-sub",
    "A week has 168 hours. " +
    (spare > 30 ? "That is a lot of unclaimed time — give some of it a job." :
     spare >= 0 ? "Sleep, work, and chores are fixed hours; the rest is yours to design." :
     "Over-allocation warning: trim something before the week trims you.")));
  var modeRow = h("div", "scale-row");
  modeRow.style.marginTop = "14px";
  modeRow.setAttribute("role", "radiogroup");
  modeRow.setAttribute("aria-label", "Editing actual or ideal balance");
  [["actual", "Actual week"], ["ideal", "Ideal week"]].forEach(function (pair) {
    var btn = h("button", "", pair[1]);
    btn.type = "button";
    btn.setAttribute("role", "radio");
    btn.setAttribute("aria-checked", balanceMode === pair[0] ? "true" : "false");
    btn.addEventListener("click", function () { balanceMode = pair[0]; renderBalance(); });
    modeRow.appendChild(btn);
  });
  hero.appendChild(modeRow);
  var presetRow = h("div", "scale-row");
  presetRow.style.marginTop = "10px";
  presetRow.setAttribute("aria-label", "Balance presets");
  [["balanced", "Balanced"], ["career", "Career push"], ["recovery", "Recovery"], ["family", "Family first"]]
    .forEach(function (pair) {
      var btn = h("button", "", pair[1]);
      btn.type = "button";
      btn.addEventListener("click", function () {
        var preset = PRESETS[pair[0]];
        Object.keys(preset).forEach(function (k) { source[k] = preset[k]; });
        save(); renderBalance();
      });
      presetRow.appendChild(btn);
    });
  hero.appendChild(h("p", "habit-meta", "Presets (apply to the " + balanceMode + " week):"));
  hero.appendChild(presetRow);
  root.appendChild(hero);

  var grid = h("div", "grid grid-balance");
  var chartCard = h("div", "card chart-card");
  chartCard.appendChild(h("h2", "", "Where the " + balanceMode + " week goes"));
  var NS = "http://www.w3.org/2000/svg";
  var svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 200 200");
  svg.id = "balance-chart";
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Donut chart of weekly hours: " + state.areas.map(function (a) {
    return a.label + " " + (source[a.key] || 0) + " hours";
  }).join(", ") + ". " + Math.abs(spare) + " hours " + (spare >= 0 ? "spare" : "over") + ".");
  var angle = -Math.PI / 2;
  if (total > 0) {
    state.areas.forEach(function (area) {
      var hours = source[area.key] || 0;
      if (!hours) return;
      var sweep = (hours / total) * Math.PI * 2;
      if (sweep >= Math.PI * 2 - 0.0001) {
        var circle = document.createElementNS(NS, "circle");
        circle.setAttribute("cx", "100"); circle.setAttribute("cy", "100");
        circle.setAttribute("r", "92"); circle.setAttribute("fill", area.color);
        svg.appendChild(circle);
      } else {
        var path = document.createElementNS(NS, "path");
        path.setAttribute("d", pieSlice(100, 100, 92, angle, angle + sweep));
        path.setAttribute("fill", area.color);
        svg.appendChild(path);
      }
      angle += sweep;
    });
    var hole = document.createElementNS(NS, "circle");
    hole.setAttribute("cx", "100"); hole.setAttribute("cy", "100"); hole.setAttribute("r", "52");
    hole.setAttribute("fill", "var(--surface)");
    svg.appendChild(hole);
    var center = document.createElementNS(NS, "text");
    center.setAttribute("x", "100"); center.setAttribute("y", "97");
    center.setAttribute("text-anchor", "middle");
    center.setAttribute("fill", "var(--ink)");
    center.setAttribute("font-size", "19"); center.setAttribute("font-weight", "700");
    center.textContent = total + "h";
    svg.appendChild(center);
    var centerSub = document.createElementNS(NS, "text");
    centerSub.setAttribute("x", "100"); centerSub.setAttribute("y", "116");
    centerSub.setAttribute("text-anchor", "middle");
    centerSub.setAttribute("fill", "var(--muted)");
    centerSub.setAttribute("font-size", "11");
    centerSub.textContent = "of 168h";
    svg.appendChild(centerSub);
  }
  chartCard.appendChild(svg);
  var legend = h("ul", "chart-legend");
  state.areas.forEach(function (area) {
    var li = h("li");
    var dot = h("span", "dot");
    dot.style.background = area.color;
    li.appendChild(dot);
    li.appendChild(h("span", "", area.label + (area.fixed ? " (fixed)" : "")));
    li.appendChild(h("span", "hours", (source[area.key] || 0) + " h"));
    legend.appendChild(li);
  });
  var spareLi = h("li");
  var spareDot = h("span", "dot");
  spareDot.style.background = "transparent";
  spareDot.style.border = "2px dashed currentColor";
  spareLi.appendChild(spareDot);
  spareLi.appendChild(h("span", "", spare >= 0 ? "Spare" : "Over"));
  spareLi.appendChild(h("span", "hours", Math.abs(spare) + " h"));
  legend.appendChild(spareLi);
  chartCard.appendChild(legend);
  grid.appendChild(chartCard);

  var inputsCard = h("div", "card");
  inputsCard.appendChild(h("h2", "", "Weekly hours — " + balanceMode));
  state.areas.forEach(function (area) {
    var row = h("div", "balance-row");
    var head = h("div", "balance-row-head");
    var label = h("label", "", area.label + (area.fixed ? " (fixed)" : ""));
    label.htmlFor = "balance-" + area.key;
    var numWrap = h("span");
    var num = document.createElement("input");
    num.type = "number"; num.min = "0"; num.max = "120";
    num.value = source[area.key] || 0;
    num.style.width = "70px";
    num.setAttribute("aria-label", area.label + " hours per week");
    numWrap.appendChild(num);
    numWrap.appendChild(document.createTextNode(" h"));
    head.appendChild(label);
    head.appendChild(numWrap);
    var range = document.createElement("input");
    range.type = "range"; range.id = "balance-" + area.key;
    range.min = "0"; range.max = "80"; range.step = "1";
    range.value = source[area.key] || 0;
    range.addEventListener("input", function () {
      source[area.key] = parseInt(range.value, 10);
      num.value = source[area.key];
      save(); renderBalanceSoft();
    });
    range.addEventListener("change", renderBalance);
    num.addEventListener("input", function () {
      source[area.key] = Math.min(120, Math.max(0, parseInt(num.value, 10) || 0));
      range.value = Math.min(80, source[area.key]);
      save(); renderBalanceSoft();
    });
    num.addEventListener("change", renderBalance);
    row.appendChild(head);
    row.appendChild(range);
    if (!area.fixed && DEFAULT_AREAS.every(function (a) { return a.key !== area.key; })) {
      var del = h("button", "icon-btn", "Remove area");
      del.type = "button";
      del.addEventListener("click", function () {
        state.areas = state.areas.filter(function (a) { return a.key !== area.key; });
        delete state.balance[area.key];
        delete state.idealBalance[area.key];
        save(); renderBalance();
      });
      row.appendChild(del);
    }
    inputsCard.appendChild(row);
  });
  var addForm = h("form", "add-form");
  addForm.style.marginTop = "14px";
  var areaInput = textInput("", "", "Add a custom life area…");
  areaInput.setAttribute("aria-label", "Custom life area name");
  var addBtn = h("button", "", "Add"); addBtn.type = "submit";
  addForm.appendChild(areaInput); addForm.appendChild(addBtn);
  addForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var labelText = areaInput.value.trim();
    if (!labelText) return;
    var key = "custom-" + uid();
    var palette = ["#0f766e", "#9333ea", "#ea580c", "#4d7c0f", "#be185d"];
    state.areas.push({ key: key, label: labelText, color: palette[state.areas.length % palette.length], fixed: false });
    state.balance[key] = 2;
    state.idealBalance[key] = 2;
    save(); renderBalance();
  });
  inputsCard.appendChild(addForm);
  grid.appendChild(inputsCard);
  root.appendChild(grid);

  /* Ideal vs actual */
  var compare = h("div", "card");
  compare.appendChild(h("h2", "", "Ideal vs actual"));
  compare.appendChild(h("p", "habit-meta", "Solid bar = actual week. Outlined bar = ideal week. Switch to the Ideal tab above to design the week you want."));
  var maxHours = 1;
  state.areas.forEach(function (a) {
    maxHours = Math.max(maxHours, state.balance[a.key] || 0, state.idealBalance[a.key] || 0);
  });
  state.areas.forEach(function (area) {
    var row = h("div", "compare-row");
    row.appendChild(h("span", "", area.label));
    var bars = h("div", "compare-bars");
    var actual = h("div", "compare-bar");
    actual.style.width = ((state.balance[area.key] || 0) / maxHours * 100) + "%";
    actual.style.background = area.color;
    var ideal = h("div", "compare-bar ideal");
    ideal.style.width = ((state.idealBalance[area.key] || 0) / maxHours * 100) + "%";
    bars.appendChild(actual);
    bars.appendChild(ideal);
    row.appendChild(bars);
    row.appendChild(h("span", "", (state.balance[area.key] || 0) + "h / " + (state.idealBalance[area.key] || 0) + "h"));
    compare.appendChild(row);
  });
  root.appendChild(compare);
}
function renderBalanceSoft() {
  /* Live headline update while sliding, without rebuilding inputs. */
  var source = balanceMode === "ideal" ? state.idealBalance : state.balance;
  var total = 0;
  state.areas.forEach(function (a) { total += source[a.key] || 0; });
  var spare = 168 - total;
  var hero = document.querySelector("#view-balance .hero-date");
  if (hero) {
    hero.textContent = spare >= 0
      ? "This life fits, with " + spare + (spare === 1 ? " hour" : " hours") + " to spare."
      : "This life is " + Math.abs(spare) + (Math.abs(spare) === 1 ? " hour" : " hours") + " over a week. Something has to give.";
  }
}

/* ---------- REVIEW, INSIGHTS, COACH ---------- */
function avgOf(values) {
  return values.length ? values.reduce(function (a, b) { return a + b; }, 0) / values.length : null;
}
function lineChartSVG(points, label, color) {
  var NS = "http://www.w3.org/2000/svg";
  var svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 300 90");
  svg.setAttribute("class", "chart-svg");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", label);
  if (points.length < 2) {
    var t = document.createElementNS(NS, "text");
    t.setAttribute("x", "150"); t.setAttribute("y", "48");
    t.setAttribute("text-anchor", "middle");
    t.setAttribute("fill", "var(--muted)"); t.setAttribute("font-size", "12");
    t.textContent = "Log a few days to see this trend.";
    svg.appendChild(t);
    return svg;
  }
  var min = Math.min.apply(null, points), max = Math.max.apply(null, points);
  var range = (max - min) || 1;
  var coords = points.map(function (v, i) {
    var x = 10 + (i / (points.length - 1)) * 280;
    var y = 78 - ((v - min) / range) * 62;
    return x.toFixed(1) + "," + y.toFixed(1);
  }).join(" ");
  var line = document.createElementNS(NS, "polyline");
  line.setAttribute("points", coords);
  line.setAttribute("fill", "none");
  line.setAttribute("stroke", color || "var(--accent)");
  line.setAttribute("stroke-width", "2.5");
  svg.appendChild(line);
  return svg;
}
function barChartSVG(values, labels, label) {
  var NS = "http://www.w3.org/2000/svg";
  var svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 300 110");
  svg.setAttribute("class", "chart-svg");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", label);
  var max = Math.max.apply(null, values.concat([1]));
  var slot = 300 / Math.max(1, values.length);
  values.forEach(function (v, i) {
    var height = (v / max) * 78;
    var rect = document.createElementNS(NS, "rect");
    rect.setAttribute("x", (i * slot + 4).toFixed(1));
    rect.setAttribute("y", (88 - height).toFixed(1));
    rect.setAttribute("width", Math.max(4, slot - 8).toFixed(1));
    rect.setAttribute("height", height.toFixed(1));
    rect.setAttribute("rx", "3");
    rect.setAttribute("fill", "var(--accent)");
    svg.appendChild(rect);
    var t = document.createElementNS(NS, "text");
    t.setAttribute("x", (i * slot + slot / 2).toFixed(1));
    t.setAttribute("y", "103");
    t.setAttribute("text-anchor", "middle");
    t.setAttribute("fill", "var(--muted)"); t.setAttribute("font-size", "9");
    t.textContent = labels[i] || "";
    svg.appendChild(t);
  });
  return svg;
}
function coachSummary() {
  /* Rule-based weekly coach: reads only real logged data, says so honestly. */
  var lines = [];
  var start = weekStartKey(todayKey());
  var habitTicks = 0, possible = 0;
  state.habits.forEach(function (habit) {
    for (var i = 0; i < 7; i++) {
      var k = addDays(start, i);
      if (k > todayKey()) continue;
      var dow = parseKey(k).getDay();
      if (habit.freq === "daily" || (habit.freq === "weekdays" && dow >= 1 && dow <= 5)) possible++;
      if (state.habitLog[k] && state.habitLog[k][habit.id]) habitTicks++;
    }
  });
  if (possible) lines.push("Habits this week: " + habitTicks + " of " + possible + " expected ticks (" + Math.round(habitTicks / possible * 100) + "%).");
  var planDone = 0, planTotal = 0;
  for (var i = 0; i < 7; i++) {
    var items = state.plan[addDays(start, i)] || [];
    planTotal += items.length;
    planDone += items.filter(function (x) { return x.done; }).length;
  }
  if (planTotal) lines.push("Plan items completed: " + planDone + " of " + planTotal + ".");
  var sleeps = [], moods = [], waters = [], moves = [];
  for (var j = 0; j < 7; j++) {
    var k2 = addDays(start, j);
    if (state.sleep[k2] !== undefined) sleeps.push(state.sleep[k2]);
    if (state.mood[k2]) moods.push(MOODS.indexOf(state.mood[k2]) + 1);
    if (state.water[k2]) waters.push(state.water[k2]);
    if (state.movement[k2]) moves.push(state.movement[k2]);
  }
  if (sleeps.length) lines.push("Average sleep " + avgOf(sleeps).toFixed(1) + "h over " + sleeps.length + " logged nights" + (avgOf(sleeps) < 7 ? " — below 7h; protect bedtime this week." : "."));
  if (moods.length) lines.push("Average mood: " + MOODS[Math.round(avgOf(moods)) - 1] + ".");
  if (waters.length) lines.push("Average water " + avgOf(waters).toFixed(1) + " " + state.settings.waterUnit + " (target " + (state.settings.waterUnit === "ml" ? state.settings.waterTarget * 250 : state.settings.waterTarget) + ").");
  if (moves.length) lines.push("Movement total " + moves.reduce(function (a, b) { return a + b; }, 0) + " minutes.");
  state.goals.forEach(function (goal) {
    if (!goal.title) return;
    var pace = goalPace(goal);
    lines.push("Goal \"" + goal.title + "\": " + goal.progress + "%" + (pace ? ", " + pace.label.toLowerCase() : "") + (goal.status !== "active" ? " (" + goal.status + ")" : "") + ".");
  });
  var shown = Object.keys(shownUpDates()).length;
  lines.push("Days shown up in 2027 so far: " + shown + ".");
  if (lines.length <= 1) lines.push("Not much logged yet this week — check in today and this summary gets specific.");
  var focus = state.focus[todayKey()];
  lines.push(focus ? "Today's top priority: " + focus + "." : "Set today's top priority in the Today view — one thing, chosen on purpose.");
  return lines;
}
function renderReview() {
  var root = $("view-review");
  root.innerHTML = "";
  var hero = h("div", "card hero");
  hero.appendChild(h("p", "hero-date", "Review & insights"));
  hero.appendChild(h("p", "hero-sub", "Weekly and monthly reviews, honest insights from your own logs, and a rule-based coach summary."));
  root.appendChild(hero);

  /* Insights */
  var insights = h("div", "insight-grid");
  var bestHabit = null, bestPct = -1;
  state.habits.forEach(function (habit) {
    var pct = habitCompletion(habit, YEAR + "-01-01", todayKey() < YEAR + "-01-01" ? YEAR + "-01-01" : todayKey());
    if (pct > bestPct) { bestPct = pct; bestHabit = habit; }
  });
  var dowCounts = [0, 0, 0, 0, 0, 0, 0];
  Object.keys(shownUpDates()).forEach(function (k) { dowCounts[parseKey(k).getDay()]++; });
  var bestDow = dowCounts.indexOf(Math.max.apply(null, dowCounts));
  var dayNamesFull = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var sleepMoodPairs = [];
  Object.keys(state.sleep).forEach(function (k) {
    if (state.mood[k]) sleepMoodPairs.push({ sleep: state.sleep[k], mood: MOODS.indexOf(state.mood[k]) + 1 });
  });
  var correlationText = "Log sleep and mood together for a week to see the pattern.";
  if (sleepMoodPairs.length >= 5) {
    var goodSleep = sleepMoodPairs.filter(function (p) { return p.sleep >= 7; });
    var shortSleep = sleepMoodPairs.filter(function (p) { return p.sleep < 7; });
    if (goodSleep.length && shortSleep.length) {
      correlationText = "After 7h+ sleep your mood averages " + avgOf(goodSleep.map(function (p) { return p.mood; })).toFixed(1) +
        "/5, after shorter nights " + avgOf(shortSleep.map(function (p) { return p.mood; })).toFixed(1) + "/5.";
    }
  }
  [
    ["Best habit", bestHabit ? bestHabit.text : "—", bestHabit ? bestPct + "% completion in 2027" : "Add a habit to start"],
    ["Most consistent day", dowCounts[bestDow] ? dayNamesFull[bestDow] : "—", dowCounts[bestDow] ? dowCounts[bestDow] + " check-ins on that weekday" : "Check in to build the pattern"],
    ["Mood vs sleep", sleepMoodPairs.length + " paired days", correlationText]
  ].forEach(function (card) {
    var c = h("div", "card");
    c.appendChild(h("h2", "", card[0]));
    c.appendChild(h("p", "insight-value", card[1]));
    c.appendChild(h("p", "habit-meta", card[2]));
    insights.appendChild(c);
  });
  root.appendChild(insights);

  /* Charts */
  var chartGrid = h("div", "grid");
  var weekLabels = [], weekValues = [];
  for (var w = 7; w >= 0; w--) {
    var wStart = addDays(weekStartKey(todayKey()), -7 * w);
    var ticks = 0;
    for (var i = 0; i < 7; i++) ticks += Object.keys(state.habitLog[addDays(wStart, i)] || {}).length;
    weekValues.push(ticks);
    weekLabels.push(fmtDate(wStart, { day: "numeric", month: "short" }));
  }
  var c1 = h("div", "card");
  c1.appendChild(h("h2", "", "Habit ticks by week"));
  c1.appendChild(barChartSVG(weekValues, weekLabels, "Habit ticks per week, last 8 weeks: " + weekValues.join(", ")));
  chartGrid.appendChild(c1);

  var moodKeys = Object.keys(state.mood).sort().slice(-30);
  var c2 = h("div", "card");
  c2.appendChild(h("h2", "", "Mood trend (last 30 check-ins)"));
  c2.appendChild(lineChartSVG(moodKeys.map(function (k) { return MOODS.indexOf(state.mood[k]) + 1; }),
    "Mood trend over the last " + moodKeys.length + " check-ins", "#db2777"));
  chartGrid.appendChild(c2);

  var sleepKeys = Object.keys(state.sleep).sort().slice(-30);
  var c3 = h("div", "card");
  c3.appendChild(h("h2", "", "Sleep trend (hours)"));
  c3.appendChild(lineChartSVG(sleepKeys.map(function (k) { return state.sleep[k]; }),
    "Sleep hours trend over the last " + sleepKeys.length + " logged nights", "#2563eb"));
  chartGrid.appendChild(c3);

  var c4 = h("div", "card");
  c4.appendChild(h("h2", "", "Goal progress trend"));
  var anyHistory = state.goals.some(function (g) { return g.history && g.history.length > 1; });
  if (anyHistory) {
    state.goals.forEach(function (goal) {
      if (!goal.history || goal.history.length < 2) return;
      c4.appendChild(h("p", "habit-meta", goal.title || goal.area));
      c4.appendChild(lineChartSVG(goal.history.map(function (e) { return e.progress; }),
        "Progress trend for " + (goal.title || goal.area) + ", now " + goal.progress + " percent"));
    });
  } else {
    c4.appendChild(h("p", "habit-meta", "Move a goal's progress slider on different days and its trend appears here."));
  }
  chartGrid.appendChild(c4);
  root.appendChild(chartGrid);

  /* Coach */
  var coach = h("div", "card");
  coach.appendChild(h("h2", "", "Weekly coach summary"));
  coach.appendChild(h("p", "habit-meta", "Rule-based summary generated locally from your real logged data — no AI service, nothing leaves this browser. An optional bring-your-own API key field lives in Settings for your own experiments; the built-in coach never sends data anywhere."));
  var coachList = h("ul");
  coachSummary().forEach(function (line) { coachList.appendChild(h("li", "", line)); });
  coach.appendChild(coachList);
  var copyBtn = h("button", "btn btn-small", "Copy summary");
  copyBtn.type = "button";
  copyBtn.addEventListener("click", function () {
    var text = "Your Planner — weekly summary (" + fmtDate(todayKey(), { day: "numeric", month: "long", year: "numeric" }) + ")\n" +
      coachSummary().map(function (l) { return "- " + l; }).join("\n");
    if (navigator.clipboard) navigator.clipboard.writeText(text);
    copyBtn.textContent = "Copied";
    setTimeout(function () { copyBtn.textContent = "Copy summary"; }, 1600);
  });
  coach.appendChild(copyBtn);
  root.appendChild(coach);

  /* Weekly review */
  var wk = weekStartKey(todayKey());
  if (!state.weeklyReviews[wk]) state.weeklyReviews[wk] = { wins: "", misses: "", focus: "" };
  var weekly = state.weeklyReviews[wk];
  var weeklyCard = h("div", "card");
  weeklyCard.appendChild(h("h2", "", "Weekly review — week of " + fmtDate(wk, { day: "numeric", month: "long" })));
  [["wins", "Wins this week"], ["misses", "Misses / lessons"], ["focus", "Next week focus"]].forEach(function (pair) {
    var ta = document.createElement("textarea");
    ta.id = "weekly-" + pair[0]; ta.rows = 3;
    ta.value = weekly[pair[0]] || "";
    ta.addEventListener("input", function () { weekly[pair[0]] = ta.value; save(); });
    weeklyCard.appendChild(field(pair[1], ta));
  });
  root.appendChild(weeklyCard);

  /* Monthly review */
  var monthKey = todayKey().slice(0, 7);
  if (!state.monthlyReviews[monthKey]) state.monthlyReviews[monthKey] = { notes: "", focus: "" };
  var monthly = state.monthlyReviews[monthKey];
  var monthStart = monthKey + "-01";
  var monthHabitPct = state.habits.length
    ? Math.round(avgOf(state.habits.map(function (habit) { return habitCompletion(habit, monthStart, todayKey()); })))
    : 0;
  var monthlyCard = h("div", "card");
  monthlyCard.appendChild(h("h2", "", "Monthly review — " + fmtDate(monthStart, { month: "long", year: "numeric" })));
  monthlyCard.appendChild(h("p", "habit-meta",
    "Habit completion this month: " + monthHabitPct + "% · Goals: " +
    state.goals.map(function (g) { return (g.title || g.area) + " " + g.progress + "%"; }).join(" · ")));
  [["notes", "Month in review"], ["focus", "Next month focus"]].forEach(function (pair) {
    var ta = document.createElement("textarea");
    ta.id = "monthly-" + pair[0]; ta.rows = 3;
    ta.value = monthly[pair[0]] || "";
    ta.addEventListener("input", function () { monthly[pair[0]] = ta.value; save(); });
    monthlyCard.appendChild(field(pair[1], ta));
  });
  root.appendChild(monthlyCard);

  /* Year in review + shareable summary */
  var yearCard = h("div", "card");
  yearCard.appendChild(h("h2", "", "Year in review & shareable summary"));
  var summaryText = buildShareSummary();
  var pre = h("pre", "", summaryText);
  pre.style.whiteSpace = "pre-wrap";
  pre.style.fontFamily = "inherit";
  yearCard.appendChild(pre);
  var row = h("div", "scale-row");
  var copyShare = h("button", "btn btn-primary btn-small", "Copy read-only summary");
  copyShare.type = "button";
  copyShare.addEventListener("click", function () {
    if (navigator.clipboard) navigator.clipboard.writeText(summaryText);
    copyShare.textContent = "Copied";
    setTimeout(function () { copyShare.textContent = "Copy read-only summary"; }, 1600);
  });
  var downloadShare = h("button", "btn btn-small", "Download summary (.txt)");
  downloadShare.type = "button";
  downloadShare.addEventListener("click", function () {
    download("your-planner-summary.txt", summaryText, "text/plain");
  });
  row.appendChild(copyShare);
  row.appendChild(downloadShare);
  yearCard.appendChild(row);
  yearCard.appendChild(h("p", "habit-meta", "Share this text anywhere for accountability — it contains only the summary above, never your raw journal."));
  root.appendChild(yearCard);
}
function buildShareSummary() {
  var shown = Object.keys(shownUpDates()).length;
  var habitTicks = 0;
  Object.keys(state.habitLog).forEach(function (k) { habitTicks += Object.keys(state.habitLog[k]).length; });
  var lines = [
    (state.name || "My 2027") + " — 2027 progress summary",
    "Generated " + fmtDate(todayKey(), { day: "numeric", month: "long", year: "numeric" }),
    "",
    "Days shown up: " + shown + " / 365",
    "Habit ticks: " + habitTicks,
    "Key dates planned: " + state.keyDates.length,
    "",
    "Goals:"
  ];
  state.goals.forEach(function (g) {
    lines.push("- " + (g.title || g.area) + ": " + g.progress + "% (" + g.status + ")" +
      (g.targetDate ? ", target " + fmtDate(g.targetDate, { day: "numeric", month: "long" }) : ""));
  });
  lines.push("", "Balance: " + (function () {
    var total = 0;
    state.areas.forEach(function (a) { total += state.balance[a.key] || 0; });
    var spare = 168 - total;
    return spare >= 0 ? "this life fits, with " + spare + " hours to spare." : Math.abs(spare) + " hours over a week.";
  })());
  lines.push("", "Made with Your Planner (open source, GPL-3.0): https://planner.sohaibkhaliq.com");
  return lines.join("\n");
}

/* ---------- SETTINGS, DATA, SYNC, IMPORT/EXPORT ---------- */
var deferredInstallPrompt = null;
window.addEventListener("beforeinstallprompt", function (e) {
  e.preventDefault();
  deferredInstallPrompt = e;
});

function csvEscape(v) {
  var s = String(v === undefined || v === null ? "" : v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function toCSV(rows) {
  return rows.map(function (r) { return r.map(csvEscape).join(","); }).join("\n");
}
function exportCSV(kind) {
  var rows;
  if (kind === "habits") {
    rows = [["date", "habit", "category", "done"]];
    Object.keys(state.habitLog).sort().forEach(function (k) {
      state.habits.forEach(function (habit) {
        rows.push([k, habit.text, habit.category || "", state.habitLog[k][habit.id] ? "yes" : "no"]);
      });
    });
  } else if (kind === "days") {
    rows = [["date", "focus", "plan_done", "plan_total", "water", "movement_min", "sleep_h", "mood", "energy", "weight", "gratitude", "notes"]];
    var dates = {};
    [state.plan, state.water, state.movement, state.sleep, state.mood, state.notes].forEach(function (m) {
      Object.keys(m).forEach(function (k) { dates[k] = true; });
    });
    Object.keys(dates).sort().forEach(function (k) {
      var items = state.plan[k] || [];
      rows.push([k, state.focus[k] || "", items.filter(function (i) { return i.done; }).length, items.length,
        state.water[k] || "", state.movement[k] || "", state.sleep[k] || "", state.mood[k] || "",
        state.energy[k] || "", state.weight[k] || "", state.gratitude[k] || "", state.notes[k] || ""]);
    });
  } else {
    rows = [["goal", "category", "status", "progress_pct", "target_date", "milestones_done", "milestones_total"]];
    state.goals.forEach(function (g) {
      rows.push([g.title, g.area, g.status, g.progress, g.targetDate,
        (g.milestones || []).filter(function (m) { return m.done; }).length,
        (g.milestones || []).length]);
    });
  }
  download("your-planner-" + kind + ".csv", toCSV(rows), "text/csv");
}
function exportICS() {
  var lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Your Planner//EN"];
  state.keyDates.forEach(function (k) {
    lines.push("BEGIN:VEVENT");
    lines.push("UID:" + k.id + "@your-planner");
    lines.push("DTSTAMP:" + todayKey().replace(/-/g, "") + "T000000Z");
    lines.push("DTSTART;VALUE=DATE:" + k.date.replace(/-/g, ""));
    lines.push("SUMMARY:" + String(k.label).replace(/[,;\\]/g, " "));
    if (k.category) lines.push("CATEGORIES:" + k.category);
    lines.push("END:VEVENT");
  });
  state.goals.forEach(function (g) {
    if (!g.targetDate) return;
    lines.push("BEGIN:VEVENT");
    lines.push("UID:goal-" + g.id + "@your-planner");
    lines.push("DTSTAMP:" + todayKey().replace(/-/g, "") + "T000000Z");
    lines.push("DTSTART;VALUE=DATE:" + g.targetDate.replace(/-/g, ""));
    lines.push("SUMMARY:Goal target: " + String(g.title || g.area).replace(/[,;\\]/g, " "));
    lines.push("END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  download("your-planner-key-dates.ics", lines.join("\r\n"), "text/calendar");
}
function importICS(text) {
  var events = text.split("BEGIN:VEVENT").slice(1);
  var added = 0;
  events.forEach(function (block) {
    var dateMatch = block.match(/DTSTART[^:\n]*:(\d{4})(\d{2})(\d{2})/);
    var summaryMatch = block.match(/SUMMARY[^:\n]*:([^\r\n]+)/);
    if (!dateMatch || !summaryMatch) return;
    var date = dateMatch[1] + "-" + dateMatch[2] + "-" + dateMatch[3];
    if (date.indexOf(YEAR + "-") !== 0) return;
    var label = summaryMatch[1].trim();
    var exists = state.keyDates.some(function (k) { return k.date === date && k.label === label; });
    if (exists) return;
    state.keyDates.push({ id: uid(), date: date, label: label, category: "Personal", color: KEY_COLORS[2] });
    added++;
  });
  return added;
}
function importFitnessCSV(text) {
  /* Accepts CSV with a header row; recognises date + steps/minutes/distance/weight/sleep columns
     from common fitness exports. Unknown columns are ignored, never guessed. */
  var lines = text.split(/\r?\n/).filter(function (l) { return l.trim(); });
  if (lines.length < 2) return 0;
  var headers = lines[0].split(",").map(function (s) { return s.trim().toLowerCase().replace(/["']/g, ""); });
  function col(names) {
    for (var i = 0; i < headers.length; i++) {
      for (var j = 0; j < names.length; j++) {
        if (headers[i].indexOf(names[j]) !== -1) return i;
      }
    }
    return -1;
  }
  var dateCol = col(["date", "day"]);
  var minutesCol = col(["active minutes", "exercise", "workout", "minutes", "duration"]);
  var distanceCol = col(["distance"]);
  var weightCol = col(["weight"]);
  var sleepCol = col(["sleep"]);
  if (dateCol === -1) return 0;
  var imported = 0;
  lines.slice(1).forEach(function (line) {
    var cells = line.split(",").map(function (s) { return s.trim().replace(/^"|"$/g, ""); });
    var rawDate = cells[dateCol] || "";
    var match = rawDate.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return;
    var key = match[1] + "-" + match[2] + "-" + match[3];
    var touched = false;
    if (minutesCol !== -1 && cells[minutesCol] && !isNaN(parseFloat(cells[minutesCol]))) {
      state.movement[key] = parseFloat(cells[minutesCol]); touched = true;
    }
    if (distanceCol !== -1 && cells[distanceCol] && !isNaN(parseFloat(cells[distanceCol]))) {
      state.distance[key] = parseFloat(cells[distanceCol]); touched = true;
    }
    if (weightCol !== -1 && cells[weightCol] && !isNaN(parseFloat(cells[weightCol]))) {
      state.weight[key] = parseFloat(cells[weightCol]); touched = true;
    }
    if (sleepCol !== -1 && cells[sleepCol] && !isNaN(parseFloat(cells[sleepCol]))) {
      var sv = parseFloat(cells[sleepCol]);
      state.sleep[key] = sv > 24 ? Math.round((sv / 60) * 10) / 10 : sv; // minutes -> hours
      touched = true;
    }
    if (touched) imported++;
  });
  return imported;
}
function validateImportedState(obj) {
  if (!obj || typeof obj !== "object") return "File is not a planner backup object.";
  var known = ["name", "plan", "habits", "habitLog", "goals", "keyDates", "balance", "settings"];
  var found = known.filter(function (k) { return obj[k] !== undefined; });
  if (found.length < 3) return "This does not look like a Your Planner backup (missing planner fields).";
  return null;
}

function renderSettings() {
  var root = $("view-settings");
  root.innerHTML = "";
  var hero = h("div", "card hero");
  hero.appendChild(h("p", "hero-date", "Settings & data"));
  hero.appendChild(h("p", "hero-sub", "Appearance, units, sections, reminders, backup, sync, and imports. Everything stays on this device unless you export it."));
  root.appendChild(hero);

  var grid = h("div", "settings-grid");

  /* Appearance */
  var appearance = h("div", "card");
  appearance.appendChild(h("h2", "", "Appearance"));
  var themeSel = selectInput("set-theme", [
    { value: "system", label: "System" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }
  ], state.settings.theme);
  themeSel.addEventListener("change", function () { state.settings.theme = themeSel.value; save(); applySettings(); });
  appearance.appendChild(field("Theme", themeSel));
  var accentSel = selectInput("set-accent", [
    { value: "green", label: "Green" }, { value: "blue", label: "Blue" },
    { value: "purple", label: "Purple" }, { value: "rose", label: "Rose" }
  ], state.settings.accent);
  accentSel.addEventListener("change", function () { state.settings.accent = accentSel.value; save(); applySettings(); });
  appearance.appendChild(field("Accent color", accentSel));
  var installBtn = h("button", "btn btn-primary btn-small", "Install app (PWA)");
  installBtn.type = "button";
  installBtn.style.marginTop = "12px";
  installBtn.addEventListener("click", function () {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then(function () { deferredInstallPrompt = null; });
    } else {
      window.alert("Install is available from your browser menu (Add to Home Screen / Install app) once the planner is served over HTTPS. It also works offline after first load.");
    }
  });
  appearance.appendChild(installBtn);
  appearance.appendChild(h("p", "habit-meta", "Offline use: after first load over HTTPS, the service worker caches the planner so it opens without a connection."));
  grid.appendChild(appearance);

  /* Preferences */
  var prefs = h("div", "card");
  prefs.appendChild(h("h2", "", "Preferences"));
  var weekSel = selectInput("set-week-start", [
    { value: "monday", label: "Monday" }, { value: "sunday", label: "Sunday" }
  ], state.settings.weekStart);
  weekSel.addEventListener("change", function () { state.settings.weekStart = weekSel.value; save(); });
  prefs.appendChild(field("Week starts on", weekSel));
  var timeSel = selectInput("set-time-format", [
    { value: "24", label: "24-hour" }, { value: "12", label: "12-hour (AM/PM)" }
  ], state.settings.timeFormat);
  timeSel.addEventListener("change", function () { state.settings.timeFormat = timeSel.value; save(); });
  prefs.appendChild(field("Time format", timeSel));
  var waterSel = selectInput("set-water-unit", [
    { value: "glasses", label: "Glasses" }, { value: "ml", label: "Millilitres (ml)" }
  ], state.settings.waterUnit);
  waterSel.addEventListener("change", function () { state.settings.waterUnit = waterSel.value; save(); });
  prefs.appendChild(field("Water unit", waterSel));
  var waterTarget = document.createElement("input");
  waterTarget.type = "number"; waterTarget.min = "1"; waterTarget.max = "30";
  waterTarget.id = "set-water-target";
  waterTarget.value = state.settings.waterTarget;
  waterTarget.addEventListener("input", function () {
    state.settings.waterTarget = Math.max(1, parseInt(waterTarget.value, 10) || 8);
    save();
  });
  prefs.appendChild(field("Daily water target (glasses)", waterTarget));
  var weightSel = selectInput("set-weight-unit", [
    { value: "kg", label: "Kilograms (kg)" }, { value: "lb", label: "Pounds (lb)" }
  ], state.settings.weightUnit);
  weightSel.addEventListener("change", function () { state.settings.weightUnit = weightSel.value; save(); });
  prefs.appendChild(field("Weight unit", weightSel));
  var distSel = selectInput("set-distance-unit", [
    { value: "km", label: "Kilometres (km)" }, { value: "mi", label: "Miles" }
  ], state.settings.distanceUnit);
  distSel.addEventListener("change", function () { state.settings.distanceUnit = distSel.value; save(); });
  prefs.appendChild(field("Distance unit", distSel));
  var reviewSel = selectInput("set-review-day",
    ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
      .map(function (d) { return { value: d, label: d.charAt(0).toUpperCase() + d.slice(1) }; }),
    state.settings.reviewDay);
  reviewSel.addEventListener("change", function () { state.settings.reviewDay = reviewSel.value; save(); renderBanners(); });
  prefs.appendChild(field("Weekly review day", reviewSel));
  grid.appendChild(prefs);

  /* Sections */
  var sections = h("div", "card");
  sections.appendChild(h("h2", "", "Show / hide sections"));
  [["focus", "Top priority"], ["plan", "Today's plan"], ["habits", "Habits"],
   ["health", "Health & body"], ["journal", "Mood & journal"], ["routines", "Routines"]]
    .forEach(function (pair) {
      var row = h("label", "check-row");
      var box = document.createElement("input");
      box.type = "checkbox";
      box.checked = sectionVisible(pair[0]);
      box.addEventListener("change", function () {
        state.settings.hidden[pair[0]] = !box.checked;
        save();
      });
      row.appendChild(box);
      row.appendChild(h("span", "", pair[1]));
      sections.appendChild(row);
    });
  grid.appendChild(sections);

  /* Reminders */
  var reminders = h("div", "card");
  reminders.appendChild(h("h2", "", "Reminders"));
  reminders.appendChild(h("p", "habit-meta", "In-page banners appear for the evening check-in (after 18:00) and on your weekly review day. Browser notifications are opt-in and only fire while the planner is open in a tab."));
  var notifRow = h("label", "check-row");
  var notifBox = document.createElement("input");
  notifBox.type = "checkbox";
  notifBox.checked = !!state.settings.notifications;
  notifBox.addEventListener("change", function () {
    if (notifBox.checked && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().then(function (perm) {
        state.settings.notifications = perm === "granted";
        notifBox.checked = state.settings.notifications;
        save();
      });
    } else {
      state.settings.notifications = notifBox.checked;
      save();
    }
  });
  notifRow.appendChild(notifBox);
  notifRow.appendChild(h("span", "", "Browser notifications (evening check-in)"));
  reminders.appendChild(notifRow);
  grid.appendChild(reminders);
  root.appendChild(grid);

  root.appendChild(renderAccountCard());
  root.appendChild(renderSkinsCard());

  /* Data */
  var data = h("div", "card");
  data.appendChild(h("h2", "", "Your data — backup, restore, export"));
  data.appendChild(h("p", "habit-meta", "Auto-saved to this browser on every change. Sign in above to also sync across devices. No tracking, no analytics."));
  var dataRow = h("div", "scale-row");
  var exportBtn = h("button", "btn btn-primary btn-small", "Export JSON backup");
  exportBtn.type = "button";
  exportBtn.addEventListener("click", function () {
    download("your-planner-backup.json", JSON.stringify(state, null, 2), "application/json");
  });
  dataRow.appendChild(exportBtn);
  ["habits", "days", "goals"].forEach(function (kind) {
    var btn = h("button", "btn btn-small", "Export " + kind + " CSV");
    btn.type = "button";
    btn.addEventListener("click", function () { exportCSV(kind); });
    dataRow.appendChild(btn);
  });
  var icsBtn = h("button", "btn btn-small", "Export key dates (.ics)");
  icsBtn.type = "button";
  icsBtn.addEventListener("click", exportICS);
  dataRow.appendChild(icsBtn);
  var printBtn = h("button", "btn btn-small", "Print / save as PDF");
  printBtn.type = "button";
  printBtn.addEventListener("click", function () { window.print(); });
  dataRow.appendChild(printBtn);
  data.appendChild(dataRow);

  var importStatus = h("p", "habit-meta", "");
  importStatus.setAttribute("aria-live", "polite");
  function filePicker(label, accept, handler) {
    var wrap = h("div", "field");
    wrap.style.marginTop = "14px";
    var input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.id = "import-" + label.replace(/\W+/g, "-").toLowerCase();
    input.addEventListener("change", function () {
      var file = input.files && input.files[0];
      if (!file) return;
      file.text().then(function (text) { handler(text); input.value = ""; });
    });
    wrap.appendChild(h("label", "", label));
    wrap.lastChild.htmlFor = input.id;
    wrap.appendChild(input);
    return wrap;
  }
  data.appendChild(filePicker("Import JSON backup (restore / move device)", ".json,application/json", function (text) {
    try {
      var obj = JSON.parse(text);
      var error = validateImportedState(obj);
      if (error) { importStatus.textContent = "Import failed: " + error; return; }
      if (!window.confirm("Replace current planner data with this backup?")) return;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
      state = loadState();
      viewDate = todayKey();
      renderAll();
      importStatus.textContent = "Backup imported successfully.";
    } catch (e) {
      importStatus.textContent = "Import failed: file is not valid JSON.";
    }
  }));
  data.appendChild(filePicker("Import calendar (.ics) into key dates", ".ics,text/calendar", function (text) {
    var added = importICS(text);
    save();
    importStatus.textContent = added ? ("Imported " + added + " key date(s) from calendar.") : "No new 2027 events found in that calendar file.";
  }));
  data.appendChild(filePicker("Import fitness CSV (date + minutes/distance/weight/sleep columns)", ".csv,text/csv", function (text) {
    var imported = importFitnessCSV(text);
    save();
    importStatus.textContent = imported ? ("Imported fitness data for " + imported + " day(s).") : "No recognisable fitness rows found. Expected a header row with a date column.";
  }));
  data.appendChild(importStatus);
  root.appendChild(data);

  /* Sync (bring your own endpoint) */
  var sync = h("div", "card");
  sync.appendChild(h("h2", "", "Sync (bring your own endpoint)"));
  sync.appendChild(h("p", "habit-meta",
    "There is no built-in cloud and no fake sync. Cross-device sync today = export JSON here, import it on the other device. " +
    "If you run your own endpoint that accepts a JSON PUT/GET of the backup, paste its URL below and use Push/Pull. " +
    "Your data goes only to the URL you enter."));
  var endpoint = textInput("sync-endpoint", state.settings.syncEndpoint || "", "https://your-server.example/planner-backup.json");
  endpoint.addEventListener("input", function () { state.settings.syncEndpoint = endpoint.value.trim(); save(); });
  sync.appendChild(field("Sync endpoint URL (optional, yours)", endpoint));
  var syncStatus = h("p", "habit-meta", "");
  syncStatus.setAttribute("aria-live", "polite");
  var syncRow = h("div", "scale-row");
  syncRow.style.marginTop = "10px";
  var pushBtn = h("button", "btn btn-small", "Push backup to endpoint");
  pushBtn.type = "button";
  pushBtn.addEventListener("click", function () {
    var url = (state.settings.syncEndpoint || "").trim();
    if (!url) { syncStatus.textContent = "Enter your endpoint URL first."; return; }
    syncStatus.textContent = "Pushing…";
    fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(state) })
      .then(function (r) { syncStatus.textContent = r.ok ? "Pushed successfully." : "Push failed: HTTP " + r.status; })
      .catch(function (e) { syncStatus.textContent = "Push failed: " + e.message; });
  });
  var pullBtn = h("button", "btn btn-small", "Pull backup from endpoint");
  pullBtn.type = "button";
  pullBtn.addEventListener("click", function () {
    var url = (state.settings.syncEndpoint || "").trim();
    if (!url) { syncStatus.textContent = "Enter your endpoint URL first."; return; }
    if (!window.confirm("Replace current planner data with the backup from your endpoint?")) return;
    syncStatus.textContent = "Pulling…";
    fetch(url).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (obj) {
      var error = validateImportedState(obj);
      if (error) { syncStatus.textContent = "Pull failed: " + error; return; }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
      state = loadState();
      renderAll();
      syncStatus.textContent = "Pulled and applied successfully.";
    }).catch(function (e) { syncStatus.textContent = "Pull failed: " + e.message; });
  });
  syncRow.appendChild(pushBtn);
  syncRow.appendChild(pullBtn);
  sync.appendChild(syncRow);
  sync.appendChild(syncStatus);

  var apiKey = textInput("byo-api-key", state.settings.byoApiKey || "", "Optional — stored only in this browser, never sent by the built-in coach");
  apiKey.type = "password";
  apiKey.addEventListener("input", function () { state.settings.byoApiKey = apiKey.value; save(); });
  sync.appendChild(field("Bring-your-own AI API key (optional, for your own experiments)", apiKey));
  root.appendChild(sync);

  /* Reset */
  var reset = h("div", "card");
  reset.appendChild(h("h2", "", "Reset"));
  var resetRow = h("div", "scale-row");
  var resetToday = h("button", "btn btn-small", "Reset today");
  resetToday.type = "button";
  resetToday.addEventListener("click", function () {
    if (!window.confirm("Delete today's log (plan, habits ticks, health, journal)?")) return;
    var k = todayKey();
    [state.plan, state.habitLog, state.water, state.movement, state.sleep, state.mood,
     state.notes, state.gratitude, state.wins, state.lessons, state.focus, state.energy, state.weight]
      .forEach(function (m) { delete m[k]; });
    save(); renderAll();
  });
  var resetYear = h("button", "btn btn-small", "Reset 2027 logs");
  resetYear.type = "button";
  resetYear.addEventListener("click", function () {
    if (!window.confirm("Delete all 2027 day logs? Goals, habits, key dates and settings stay.")) return;
    [state.plan, state.habitLog, state.water, state.movement, state.sleep, state.mood,
     state.notes, state.gratitude, state.wins, state.lessons, state.focus, state.energy, state.weight]
      .forEach(function (m) {
        Object.keys(m).forEach(function (k) { if (k.indexOf(YEAR + "-") === 0) delete m[k]; });
      });
    save(); renderAll();
  });
  var factory = h("button", "btn btn-small btn-danger", "Factory reset");
  factory.type = "button";
  factory.addEventListener("click", function () {
    if (!window.confirm("Factory reset? ALL planner data in this browser will be deleted.")) return;
    state = defaultState();
    save();
    viewDate = todayKey();
    renderAll();
  });
  resetRow.appendChild(resetToday);
  resetRow.appendChild(resetYear);
  resetRow.appendChild(factory);
  reset.appendChild(resetRow);
  root.appendChild(reset);
}

/* ---------- Footer + init ---------- */
$("export-btn").addEventListener("click", function () {
  download("your-planner-backup.json", JSON.stringify(state, null, 2), "application/json");
});
$("print-btn").addEventListener("click", function () { window.print(); });

if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js").catch(function () { /* offline support is progressive */ });
  });
}
setInterval(function () {
  var active = tabsNav.querySelector('[aria-selected="true"]');
  if (active && active.getAttribute("data-view") === "today" && viewDate === todayKey()) renderToday();
}, 60000);

/* ---------- Account + sync (optional; guest mode unchanged) ---------- */
var account = { user: null, enabled: null, version: 0, status: "Checking account…", pendingServer: null };
var syncTimer = null;

function api(path, options) {
  options = options || {};
  options.credentials = "same-origin";
  options.headers = { "x-your-planner": "1", "content-type": "application/json" };
  return fetch(path, options).then(function (res) {
    return res.json().catch(function () { return {}; }).then(function (body) {
      return { status: res.status, body: body };
    });
  });
}
function setSyncStatus(text) {
  account.status = text;
  var el = document.getElementById("sync-status");
  if (el) el.textContent = text;
}
function hasLocalData() {
  return Object.keys(state.plan || {}).length > 0 ||
    Object.keys(state.habitLog || {}).length > 0 ||
    Object.keys(state.notes || {}).length > 0 ||
    Object.keys(state.weeklyReviews || {}).length > 0 ||
    (state.keyDates || []).length > 0 ||
    (state.goals || []).some(function (g) { return g.title; });
}
function applyServerState(serverState, version) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(serverState));
  state = loadState();
  account.version = version;
  account.pendingServer = null;
  setSyncStatus("Synced (version " + version + ").");
  renderAll();
}
function pushState() {
  if (!account.user) return Promise.resolve();
  setSyncStatus("Syncing…");
  return api("/api/state", { method: "PUT", body: JSON.stringify({ version: account.version, state: state }) })
    .then(function (r) {
      if (r.status === 200) {
        account.version = r.body.version;
        setSyncStatus("Synced (version " + account.version + ").");
      } else if (r.status === 409) {
        setSyncStatus("Changed on another device — choose which copy to keep in Settings > Account.");
        return pullState(true);
      } else if (r.status === 401) {
        account.user = null;
        setSyncStatus("Session expired. Sign in again to sync.");
      } else {
        setSyncStatus("Sync failed (" + r.status + "). Your data is safe on this device.");
      }
    })
    .catch(function () { setSyncStatus("Offline — changes stay on this device until sync works."); });
}
function scheduleSync() {
  if (!account.user || account.pendingServer) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(pushState, 800);
}
function canonicalJson(value) {
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map(function (k) {
      return JSON.stringify(k) + ":" + canonicalJson(value[k]);
    }).join(",") + "}";
  }
  return JSON.stringify(value);
}
function pullState(isConflict) {
  return api("/api/state").then(function (r) {
    if (r.status !== 200) { setSyncStatus("Could not load server copy (" + r.status + ")."); return; }
    var serverState = mergeState(r.body.state || {});
    var version = r.body.version || 0;
    if (version === 0) { account.version = 0; return pushState(); }
    if (canonicalJson(serverState) === canonicalJson(state)) {
      account.version = version;
      setSyncStatus("Synced (version " + version + ").");
      return;
    }
    if (!hasLocalData() && !isConflict) { applyServerState(serverState, version); return; }
    account.pendingServer = { state: serverState, version: version };
    setSyncStatus("This device and your account both have planner data. Choose which to keep — nothing is overwritten until you decide.");
    if (document.getElementById("view-settings") && !document.getElementById("view-settings").hidden) renderSettings();
  }).catch(function () { setSyncStatus("Offline — using this device's copy."); });
}
function afterAuth(user) {
  account.user = user;
  account.enabled = true;
  setSyncStatus("Signed in as " + user.email + ". Checking sync…");
  return pullState(false);
}
function initAccount() {
  api("/api/auth/me").then(function (r) {
    if (r.status === 503) {
      account.enabled = false;
      setSyncStatus("Accounts are not enabled on this server. Guest mode: data stays in this browser.");
    } else if (r.status === 200 && r.body.user) {
      afterAuth(r.body.user);
    } else {
      account.enabled = true;
      setSyncStatus("Guest mode: data stays in this browser. Sign in to sync across devices.");
    }
    var el = document.getElementById("account-card");
    if (el) renderSettings();
  }).catch(function () {
    account.enabled = false;
    setSyncStatus("Guest mode: data stays in this browser.");
  });
}
function renderAccountCard() {
  var card = h("div", "card");
  card.id = "account-card";
  card.appendChild(h("h2", "", "Account and sync"));
  var status = h("p", "habit-meta", account.status);
  status.id = "sync-status";
  status.setAttribute("aria-live", "polite");
  card.appendChild(status);
  if (account.enabled === false) return card;
  if (account.pendingServer) {
    var row = h("div", "scale-row");
    var keepServer = h("button", "btn btn-primary btn-small", "Keep account copy");
    keepServer.type = "button";
    keepServer.addEventListener("click", function () {
      applyServerState(account.pendingServer.state, account.pendingServer.version);
    });
    var keepDevice = h("button", "btn btn-small", "Keep this device copy");
    keepDevice.type = "button";
    keepDevice.addEventListener("click", function () {
      account.version = account.pendingServer.version;
      account.pendingServer = null;
      pushState().then(function () { renderSettings(); });
    });
    row.appendChild(keepServer);
    row.appendChild(keepDevice);
    card.appendChild(row);
    return card;
  }
  if (account.user) {
    var out = h("button", "btn btn-small", "Sign out");
    out.type = "button";
    out.addEventListener("click", function () {
      api("/api/auth/logout", { method: "POST", body: "{}" }).then(function () {
        account.user = null;
        account.version = 0;
        setSyncStatus("Signed out. Your planner stays on this device.");
        renderSettings();
      });
    });
    card.appendChild(out);
    return card;
  }
  var form = document.createElement("form");
  function field(label, type, autocomplete) {
    var wrap = h("div", "field");
    var lab = h("label", "", label);
    var input = document.createElement("input");
    input.type = type;
    input.autocomplete = autocomplete;
    input.required = type !== "text";
    lab.appendChild(input);
    wrap.appendChild(lab);
    form.appendChild(wrap);
    return input;
  }
  var nameInput = field("Display name (only for new accounts)", "text", "name");
  var emailInput = field("Email", "email", "email");
  var passwordInput = field("Password (10+ characters)", "password", "current-password");
  var note = h("p", "habit-meta", "");
  note.setAttribute("aria-live", "polite");
  var btnRow = h("div", "scale-row");
  var loginBtn = h("button", "btn btn-primary btn-small", "Sign in");
  loginBtn.type = "submit";
  var registerBtn = h("button", "btn btn-small", "Create account");
  registerBtn.type = "button";
  btnRow.appendChild(loginBtn);
  btnRow.appendChild(registerBtn);
  form.appendChild(btnRow);
  form.appendChild(note);
  function submit(path) {
    note.textContent = "Working…";
    api(path, { method: "POST", body: JSON.stringify({
      email: emailInput.value, password: passwordInput.value, display_name: nameInput.value
    }) }).then(function (r) {
      if ((r.status === 200 || r.status === 201) && r.body.user) {
        afterAuth(r.body.user).then(function () { renderSettings(); });
      } else {
        note.textContent = (r.body && r.body.message) || ("Failed (" + r.status + ").");
      }
    }).catch(function () { note.textContent = "Network error. Try again."; });
  }
  form.addEventListener("submit", function (e) { e.preventDefault(); submit("/api/auth/login"); });
  registerBtn.addEventListener("click", function () { submit("/api/auth/register"); });
  card.appendChild(form);
  return card;
}

/* ---------- SKINS & CUSTOMIZATION (section O) ---------- */
var SKINS = [
  { id: "light",    bg: "#f6f7f9", surface: "#ffffff", ink: "#17202a", muted: "#4b5a6a", accent: "#2563eb", accentInk: "#ffffff", soft: "#dbeafe", border: "#d8dee6" },
  { id: "dark",     bg: "#12151a", surface: "#1c2129", ink: "#e8edf3", muted: "#a5b2c2", accent: "#60a5fa", accentInk: "#0a1628", soft: "#24344d", border: "#2e3745" },
  { id: "midnight", bg: "#070b1a", surface: "#101736", ink: "#e6eaff", muted: "#a3aede", accent: "#818cf8", accentInk: "#111133", soft: "#232a5c", border: "#2b3468" },
  { id: "forest",   bg: "#f4f6f3", surface: "#ffffff", ink: "#1c2620", muted: "#4c5a51", accent: "#166534", accentInk: "#ffffff", soft: "#e3efe6", border: "#d7ded8" },
  { id: "ocean",    bg: "#eef6f9", surface: "#ffffff", ink: "#0d2b3a", muted: "#41657a", accent: "#0369a1", accentInk: "#ffffff", soft: "#d7ecf5", border: "#c3dde9" },
  { id: "sunset",   bg: "#fdf3ec", surface: "#ffffff", ink: "#3a2115", muted: "#7a5540", accent: "#c2410c", accentInk: "#ffffff", soft: "#fde3d3", border: "#f2d5c2" },
  { id: "rose",     bg: "#fdf2f5", surface: "#ffffff", ink: "#3d1522", muted: "#7c4a5c", accent: "#be123c", accentInk: "#ffffff", soft: "#ffe0e8", border: "#f3ccd7" },
  { id: "lavender", bg: "#f4f1fb", surface: "#ffffff", ink: "#2b2145", muted: "#5d5183", accent: "#6d28d9", accentInk: "#ffffff", soft: "#e6def9", border: "#d9cfee" },
  { id: "sand",     bg: "#f7f1e5", surface: "#fffdf7", ink: "#38301f", muted: "#6f6350", accent: "#92400e", accentInk: "#ffffff", soft: "#f0e3c8", border: "#e4d7ba" },
  { id: "mono",     bg: "#f4f4f4", surface: "#ffffff", ink: "#111111", muted: "#4d4d4d", accent: "#111111", accentInk: "#ffffff", soft: "#e2e2e2", border: "#d4d4d4" },
  { id: "neon",     bg: "#050807", surface: "#0d1712", ink: "#d9ffe6", muted: "#8fd9ab", accent: "#22ff88", accentInk: "#04150b", soft: "#123524", border: "#1d4a32" },
  { id: "pastel",   bg: "#fbf7f2", surface: "#ffffff", ink: "#3f3a4d", muted: "#6f6a80", accent: "#7c6aae", accentInk: "#ffffff", soft: "#ece5f7", border: "#e3dcec" },
  { id: "emerald",  bg: "#ecf8f2", surface: "#ffffff", ink: "#0c2e22", muted: "#3f6b59", accent: "#047857", accentInk: "#ffffff", soft: "#cfeeE0".toLowerCase(), border: "#bfe6d4" },
  { id: "crimson",  bg: "#fbf0f0", surface: "#ffffff", ink: "#3a1214", muted: "#7a4448", accent: "#b91c1c", accentInk: "#ffffff", soft: "#fbdede", border: "#efc9c9" },
  { id: "amber",    bg: "#fdf8ec", surface: "#ffffff", ink: "#3a2c10", muted: "#75613a", accent: "#b45309", accentInk: "#ffffff", soft: "#f7e8c3", border: "#ecdcb4" },
  { id: "slate",    bg: "#eef1f5", surface: "#ffffff", ink: "#1e293b", muted: "#4e6178", accent: "#334155", accentInk: "#ffffff", soft: "#dde5ee", border: "#ccd6e2" },
  { id: "mint",     bg: "#eefaf4", surface: "#ffffff", ink: "#123329", muted: "#47705f", accent: "#0f766e", accentInk: "#ffffff", soft: "#d2f0e2", border: "#bde5d3" },
  { id: "peach",    bg: "#fdf3ee", surface: "#ffffff", ink: "#40231a", muted: "#7f5748", accent: "#c2410c", accentInk: "#ffffff", soft: "#fde2d4", border: "#f4d2c0" },
  { id: "violet",   bg: "#170f2e", surface: "#241847", ink: "#efeaff", muted: "#b7a8e0", accent: "#a78bfa", accentInk: "#1c1033", soft: "#372663", border: "#453273" },
  { id: "coffee",   bg: "#f6efe8", surface: "#fffaf3", ink: "#33241a", muted: "#6e5747", accent: "#7c4a21", accentInk: "#ffffff", soft: "#ecdcC9".toLowerCase(), border: "#e0cdb2" },
  { id: "arctic",   bg: "#eef7fb", surface: "#ffffff", ink: "#12303f", muted: "#4a6b7d", accent: "#0284c7", accentInk: "#ffffff", soft: "#d9eef9", border: "#c2e0f0" },
  { id: "desert",   bg: "#f8f0e0", surface: "#fffaf0", ink: "#3d2f1a", muted: "#75654a", accent: "#a16207", accentInk: "#ffffff", soft: "#f1e2bc", border: "#e6d3a3" },
  { id: "royal",    bg: "#0d1230", surface: "#18205c", ink: "#eceeff", muted: "#a8b0e0", accent: "#facc15", accentInk: "#2a2103", soft: "#27307a", border: "#333e8f" },
  { id: "candy",    bg: "#fff0f7", surface: "#ffffff", ink: "#451631", muted: "#7d4a67", accent: "#db2777", accentInk: "#ffffff", soft: "#ffd9ec", border: "#f6c3dd" }
];
var FONT_STACKS = {
  system: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  rounded: "'Trebuchet MS', 'Segoe UI Rounded', system-ui, sans-serif",
  mono: "ui-monospace, 'Cascadia Mono', Consolas, monospace",
  condensed: "'Arial Narrow', 'Helvetica Neue Condensed', system-ui, sans-serif"
};
function allSkins() {
  return SKINS.concat((state.settings.customSkins || []).map(function (s) {
    return Object.assign({ custom: true }, s);
  }));
}
function findSkin(id) {
  var found = allSkins().filter(function (s) { return s.id === id; })[0];
  return found || SKINS[3];
}
function hexToRgb(hex) {
  var m = String(hex || "").replace("#", "");
  if (m.length === 3) m = m.split("").map(function (c) { return c + c; }).join("");
  var n = parseInt(m, 16);
  if (isNaN(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function luminance(hex) {
  var rgb = hexToRgb(hex).map(function (v) {
    v = v / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrastRatio(a, b) {
  var l1 = luminance(a), l2 = luminance(b);
  var hi = Math.max(l1, l2), lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}
function bestInkOn(bg) {
  return contrastRatio("#ffffff", bg) >= contrastRatio("#111111", bg) ? "#ffffff" : "#111111";
}
function currentSkinId() {
  var auto = state.settings.autoSkin;
  if (auto && auto.enabled) {
    var now = new Date();
    var mins = now.getHours() * 60 + now.getMinutes();
    function toMins(t) { var p = String(t || "07:00").split(":"); return (+p[0]) * 60 + (+p[1] || 0); }
    var dayStart = toMins(auto.dayStart), nightStart = toMins(auto.nightStart);
    var isDay = dayStart <= nightStart ? (mins >= dayStart && mins < nightStart) : (mins >= dayStart || mins < nightStart);
    return isDay ? auto.daySkin : auto.nightSkin;
  }
  return state.settings.skinId || "forest";
}
function applySkin(view) {
  if (typeof SKINS === 'undefined' || !SKINS) return;
  var skin = findSkin(currentSkinId());
  var root = document.documentElement;
  var vars = {
    "--bg": skin.bg, "--surface": skin.surface, "--ink": skin.ink,
    "--muted": skin.muted, "--accent": skin.accent,
    "--accent-ink": skin.accentInk || bestInkOn(skin.accent),
    "--accent-soft": skin.soft, "--border": skin.border,
    "--radius": (state.settings.radius === undefined ? 16 : state.settings.radius) + "px",
    "--font-family": FONT_STACKS[state.settings.font || "system"],
    "--font-scale": String(state.settings.fontScale || 1),
    "--density-pad": state.settings.density === "compact" ? "14px" : state.settings.density === "spacious" ? "30px" : "22px"
  };
  var activeView = view;
  if (!activeView) {
    var active = document.querySelector('#tabs [aria-selected="true"]');
    activeView = active ? active.getAttribute("data-view") : "today";
  }
  var override = (state.settings.perViewAccents || {})[activeView];
  if (override) {
    vars["--accent"] = override;
    vars["--accent-ink"] = bestInkOn(override);
  }
  Object.keys(vars).forEach(function (k) { root.style.setProperty(k, vars[k]); });
  document.body.setAttribute("data-cardstyle", state.settings.cardStyle || "shadow");
  document.body.setAttribute("data-bgstyle", state.settings.bgStyle || "solid");
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", skin.accent);
}
setInterval(function () {
  if (state.settings.autoSkin && state.settings.autoSkin.enabled) applySkin();
}, 60000);

function skinCode(skin) {
  return btoa(unescape(encodeURIComponent(JSON.stringify(skin))));
}
function parseSkinCode(code) {
  var obj = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
  if (!obj || !obj.bg || !obj.accent || !obj.ink) throw new Error("Not a skin code");
  return obj;
}
/* Shareable skin via ?skin=<code> */
(function () {
  try {
    var params = new URLSearchParams(location.search);
    var code = params.get("skin");
    if (code) {
      var skin = parseSkinCode(code);
      skin.id = "shared-" + uid();
      skin.name = skin.name || "Shared skin";
      state.settings.customSkins = state.settings.customSkins || [];
      state.settings.customSkins.push(skin);
      state.settings.skinId = skin.id;
      save();
    }
  } catch (e) { /* invalid share code: ignore */ }
})();

function renderSkinsCard() {
  var card = h("div", "card");
  card.appendChild(h("h2", "", "Skins & customization"));
  card.appendChild(h("p", "habit-meta", SKINS.length + " built-in skins. One tap to switch; build your own below. Settings persist and travel with your data export."));

  var gallery = h("div", "skin-gallery");
  allSkins().forEach(function (skin) {
    var btn = h("button", "skin-thumb");
    btn.type = "button";
    btn.setAttribute("aria-pressed", currentSkinId() === skin.id ? "true" : "false");
    btn.setAttribute("aria-label", "Use " + (skin.name || skin.id) + " skin");
    var preview = h("span", "skin-preview");
    preview.style.background = skin.bg;
    var bar1 = h("span", "bar"); bar1.style.background = skin.accent;
    var bar2 = h("span", "bar short"); bar2.style.background = skin.surface;
    bar2.style.border = "1px solid " + skin.border;
    var bar3 = h("span", "bar"); bar3.style.background = skin.soft;
    preview.appendChild(bar1); preview.appendChild(bar2); preview.appendChild(bar3);
    btn.appendChild(preview);
    btn.appendChild(h("span", "skin-name", (skin.name || skin.id) + (skin.custom ? " (custom)" : "")));
    btn.addEventListener("click", function () {
      state.settings.skinId = skin.id;
      if (state.settings.autoSkin) state.settings.autoSkin.enabled = false;
      save(); applySkin(); renderSettings();
    });
    gallery.appendChild(btn);
  });
  card.appendChild(gallery);

  var shuffleRow = h("div", "scale-row");
  var shuffle = h("button", "btn btn-small", "Shuffle random skin");
  shuffle.type = "button";
  shuffle.addEventListener("click", function () {
    var pool = allSkins();
    var pick = pool[Math.floor(Math.random() * pool.length)];
    state.settings.skinId = pick.id;
    save(); applySkin(); renderSettings();
  });
  shuffleRow.appendChild(shuffle);
  card.appendChild(shuffleRow);

  /* Auto by time of day */
  card.appendChild(h("h2", "notes-heading", "Auto skin by time of day"));
  var auto = state.settings.autoSkin || (state.settings.autoSkin = { enabled: false, daySkin: "light", nightSkin: "midnight", dayStart: "07:00", nightStart: "19:00" });
  var autoRow = h("label", "check-row");
  var autoBox = document.createElement("input");
  autoBox.type = "checkbox"; autoBox.checked = !!auto.enabled;
  autoBox.addEventListener("change", function () { auto.enabled = autoBox.checked; save(); applySkin(); });
  autoRow.appendChild(autoBox);
  autoRow.appendChild(h("span", "", "Switch skins automatically"));
  card.appendChild(autoRow);
  var autoGrid = h("div", "form-grid");
  var skinOptions = allSkins().map(function (s) { return { value: s.id, label: s.name || s.id }; });
  var daySel = selectInput("auto-day-skin", skinOptions, auto.daySkin);
  daySel.addEventListener("change", function () { auto.daySkin = daySel.value; save(); applySkin(); });
  var nightSel = selectInput("auto-night-skin", skinOptions, auto.nightSkin);
  nightSel.addEventListener("change", function () { auto.nightSkin = nightSel.value; save(); applySkin(); });
  var dayStart = document.createElement("input");
  dayStart.type = "time"; dayStart.id = "auto-day-start"; dayStart.value = auto.dayStart;
  dayStart.addEventListener("input", function () { auto.dayStart = dayStart.value; save(); applySkin(); });
  var nightStart = document.createElement("input");
  nightStart.type = "time"; nightStart.id = "auto-night-start"; nightStart.value = auto.nightStart;
  nightStart.addEventListener("input", function () { auto.nightStart = nightStart.value; save(); applySkin(); });
  autoGrid.appendChild(field("Day skin", daySel));
  autoGrid.appendChild(field("Day starts", dayStart));
  autoGrid.appendChild(field("Night skin", nightSel));
  autoGrid.appendChild(field("Night starts", nightStart));
  card.appendChild(autoGrid);

  /* Typography & shape */
  card.appendChild(h("h2", "notes-heading", "Typography & shape"));
  var typeGrid = h("div", "form-grid");
  var fontSel = selectInput("set-font", [
    { value: "system", label: "System" }, { value: "serif", label: "Serif" },
    { value: "rounded", label: "Rounded" }, { value: "mono", label: "Mono" },
    { value: "condensed", label: "Condensed" }
  ], state.settings.font || "system");
  fontSel.addEventListener("change", function () { state.settings.font = fontSel.value; save(); applySkin(); });
  typeGrid.appendChild(field("Font", fontSel));
  var scale = document.createElement("input");
  scale.type = "range"; scale.id = "set-font-scale";
  scale.min = "0.85"; scale.max = "1.25"; scale.step = "0.05";
  scale.value = state.settings.fontScale || 1;
  scale.addEventListener("input", function () { state.settings.fontScale = parseFloat(scale.value); save(); applySkin(); });
  typeGrid.appendChild(field("Font size scale", scale));
  var radius = document.createElement("input");
  radius.type = "range"; radius.id = "set-radius";
  radius.min = "0"; radius.max = "32"; radius.step = "2";
  radius.value = state.settings.radius === undefined ? 16 : state.settings.radius;
  radius.addEventListener("input", function () { state.settings.radius = parseInt(radius.value, 10); save(); applySkin(); });
  typeGrid.appendChild(field("Corner radius (sharp to rounded)", radius));
  var densitySel = selectInput("set-density", [
    { value: "compact", label: "Compact" }, { value: "comfortable", label: "Comfortable" }, { value: "spacious", label: "Spacious" }
  ], state.settings.density || "comfortable");
  densitySel.addEventListener("change", function () { state.settings.density = densitySel.value; save(); applySkin(); });
  typeGrid.appendChild(field("Density", densitySel));
  var cardSel = selectInput("set-card-style", [
    { value: "flat", label: "Flat" }, { value: "bordered", label: "Bordered" },
    { value: "shadow", label: "Shadow" }, { value: "glass", label: "Glass" }
  ], state.settings.cardStyle || "shadow");
  cardSel.addEventListener("change", function () { state.settings.cardStyle = cardSel.value; save(); applySkin(); });
  typeGrid.appendChild(field("Card style", cardSel));
  var bgSel = selectInput("set-bg-style", [
    { value: "solid", label: "Solid" }, { value: "gradient", label: "Gradient" }, { value: "pattern", label: "Subtle pattern" }
  ], state.settings.bgStyle || "solid");
  bgSel.addEventListener("change", function () { state.settings.bgStyle = bgSel.value; save(); applySkin(); });
  typeGrid.appendChild(field("Background style", bgSel));
  card.appendChild(typeGrid);

  /* Per-view accents */
  card.appendChild(h("h2", "notes-heading", "Per-view accent colors"));
  var viewGrid = h("div", "form-grid");
  state.settings.perViewAccents = state.settings.perViewAccents || {};
  STRINGS.views.forEach(function (view) {
    var color = document.createElement("input");
    color.type = "color";
    color.id = "accent-" + view;
    color.value = state.settings.perViewAccents[view] || findSkin(currentSkinId()).accent;
    color.addEventListener("input", function () {
      state.settings.perViewAccents[view] = color.value;
      save(); applySkin();
    });
    var wrap = field(STRINGS.viewLabels[view], color);
    var clear = h("button", "btn btn-small", "Clear");
    clear.type = "button";
    clear.style.marginTop = "6px";
    clear.addEventListener("click", function () {
      delete state.settings.perViewAccents[view];
      save(); applySkin(); renderSettings();
    });
    wrap.appendChild(clear);
    viewGrid.appendChild(wrap);
  });
  card.appendChild(viewGrid);

  /* Custom skin builder */
  card.appendChild(h("h2", "notes-heading", "Custom skin builder"));
  var base = findSkin(currentSkinId());
  var draft = {
    bg: base.bg, surface: base.surface, ink: base.ink,
    muted: base.muted, accent: base.accent, soft: base.soft, border: base.border
  };
  var builderGrid = h("div", "form-grid");
  var contrastNote = h("p", "");
  contrastNote.setAttribute("aria-live", "polite");
  function checkContrast() {
    var ratio = contrastRatio(draft.ink, draft.bg);
    var surfaceRatio = contrastRatio(draft.ink, draft.surface);
    var ok = ratio >= 4.5 && surfaceRatio >= 4.5;
    contrastNote.className = ok ? "contrast-ok" : "contrast-warn";
    contrastNote.textContent = ok
      ? "Contrast guard: text passes WCAG AA (" + ratio.toFixed(2) + ":1 on background, " + surfaceRatio.toFixed(2) + ":1 on cards)."
      : "Contrast guard warning: text contrast is " + ratio.toFixed(2) + ":1 on background and " + surfaceRatio.toFixed(2) + ":1 on cards — WCAG AA needs 4.5:1. Use Auto-fix or pick darker/lighter text.";
    return ok;
  }
  [["bg", "Background"], ["surface", "Card surface"], ["accent", "Accent"],
   ["ink", "Text"], ["muted", "Muted text"], ["soft", "Soft accent"], ["border", "Border"]]
    .forEach(function (pair) {
      var color = document.createElement("input");
      color.type = "color";
      color.id = "builder-" + pair[0];
      color.value = draft[pair[0]];
      color.addEventListener("input", function () {
        draft[pair[0]] = color.value;
        checkContrast();
      });
      builderGrid.appendChild(field(pair[1], color));
    });
  card.appendChild(builderGrid);
  card.appendChild(contrastNote);
  checkContrast();
  var builderRow = h("div", "add-form");
  builderRow.style.marginTop = "10px";
  var skinName = textInput("", "", "Name your skin…");
  skinName.setAttribute("aria-label", "Custom skin name");
  var saveSkin = h("button", "", "Save skin");
  saveSkin.type = "button";
  saveSkin.addEventListener("click", function () {
    var name = skinName.value.trim() || "My skin";
    var skin = Object.assign({}, draft, {
      id: "custom-" + uid(), name: name, accentInk: bestInkOn(draft.accent)
    });
    state.settings.customSkins = state.settings.customSkins || [];
    state.settings.customSkins.push(skin);
    state.settings.skinId = skin.id;
    save(); applySkin(); renderSettings();
  });
  var fixBtn = h("button", "btn btn-small", "Auto-fix contrast");
  fixBtn.type = "button";
  fixBtn.addEventListener("click", function () {
    draft.ink = bestInkOn(draft.bg);
    if (contrastRatio(draft.ink, draft.surface) < 4.5) draft.surface = draft.bg;
    draft.muted = draft.ink;
    renderSettings();
    /* Re-apply draft by selecting it as a temporary custom skin */
    var skin = Object.assign({}, draft, { id: "custom-" + uid(), name: "Contrast-fixed skin", accentInk: bestInkOn(draft.accent) });
    state.settings.customSkins = state.settings.customSkins || [];
    state.settings.customSkins.push(skin);
    state.settings.skinId = skin.id;
    save(); applySkin(); renderSettings();
  });
  builderRow.appendChild(skinName);
  builderRow.appendChild(saveSkin);
  card.appendChild(builderRow);
  card.appendChild(fixBtn);

  /* Custom skins management */
  var customs = state.settings.customSkins || [];
  if (customs.length) {
    card.appendChild(h("h2", "notes-heading", "Your custom skins"));
    var list = h("ul", "key-dates");
    customs.forEach(function (skin) {
      var li = h("li");
      var dot = h("span", "dot");
      dot.style.background = skin.accent;
      dot.style.width = "16px"; dot.style.height = "16px"; dot.style.borderRadius = "5px";
      li.appendChild(dot);
      li.appendChild(h("span", "", skin.name || skin.id));
      var actions = h("span", "item-actions");
      [["Apply", function () { state.settings.skinId = skin.id; save(); applySkin(); renderSettings(); }],
       ["Rename", function () {
         var next = window.prompt("Rename skin", skin.name || "");
         if (next !== null && next.trim()) { skin.name = next.trim(); save(); renderSettings(); }
       }],
       ["Duplicate", function () {
         var copy = JSON.parse(JSON.stringify(skin));
         copy.id = "custom-" + uid();
         copy.name = (skin.name || "Skin") + " copy";
         state.settings.customSkins.push(copy);
         save(); renderSettings();
       }],
       ["Export", function () {
         download((skin.name || "skin").replace(/\W+/g, "-").toLowerCase() + "-skin.json",
           JSON.stringify(skin, null, 2), "application/json");
       }],
       ["Copy code", function () {
         var code = skinCode(skin);
         if (navigator.clipboard) navigator.clipboard.writeText(code);
         window.prompt("Shareable skin code (also works as ?skin=CODE in the URL):", code);
       }],
       ["Delete", function () {
         if (!window.confirm("Delete skin \"" + (skin.name || skin.id) + "\"?")) return;
         state.settings.customSkins = customs.filter(function (s) { return s.id !== skin.id; });
         if (state.settings.skinId === skin.id) state.settings.skinId = "forest";
         save(); applySkin(); renderSettings();
       }]].forEach(function (spec) {
        var btn = h("button", "btn btn-small", spec[0]);
        btn.type = "button";
        btn.addEventListener("click", spec[1]);
        actions.appendChild(btn);
      });
      li.appendChild(actions);
      list.appendChild(li);
    });
    card.appendChild(list);
  }

  /* Import skin */
  var importRow = h("div", "add-form");
  importRow.style.marginTop = "14px";
  var codeInput = textInput("", "", "Paste a skin code or skin JSON…");
  codeInput.setAttribute("aria-label", "Import skin code or JSON");
  var importBtn = h("button", "", "Import skin");
  importBtn.type = "button";
  var importNote = h("p", "habit-meta", "");
  importNote.setAttribute("aria-live", "polite");
  importBtn.addEventListener("click", function () {
    var raw = codeInput.value.trim();
    if (!raw) return;
    try {
      var skin = raw.charAt(0) === "{" ? JSON.parse(raw) : parseSkinCode(raw);
      if (!skin.bg || !skin.accent || !skin.ink) throw new Error("missing colors");
      skin.id = "custom-" + uid();
      skin.name = skin.name || "Imported skin";
      skin.accentInk = skin.accentInk || bestInkOn(skin.accent);
      state.settings.customSkins = state.settings.customSkins || [];
      state.settings.customSkins.push(skin);
      state.settings.skinId = skin.id;
      save(); applySkin(); renderSettings();
    } catch (e) {
      importNote.textContent = "Import failed: that is not a valid skin code or skin JSON.";
    }
  });
  importRow.appendChild(codeInput);
  importRow.appendChild(importBtn);
  card.appendChild(importRow);
  card.appendChild(importNote);
  return card;
}

renderAll();
initAccount();
