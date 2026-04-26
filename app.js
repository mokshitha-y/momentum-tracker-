const STORAGE_KEY_PREFIX = "momentum_user_state";
const THEME_KEY = "questflow_v2_theme";
const CURRENT_USER_KEY = "momentum_current_user";
const ACCOUNTS_KEY = "momentum_accounts_v1";
const DAILY_KEY = () => new Date().toISOString().slice(0, 10);

let currentUserEmail = localStorage.getItem(CURRENT_USER_KEY) || "";
const state = freshState();
const timer = { total: 30 * 60, left: 30 * 60, id: null, running: false };
let missionView = "active";

const els = {
  landingPage: document.getElementById("landing-page"),
  appShell: document.getElementById("app-shell"),
  authForm: document.getElementById("auth-form"),
  authEmail: document.getElementById("auth-email"),
  authPassword: document.getElementById("auth-password"),
  authError: document.getElementById("auth-error"),
  userChip: document.getElementById("user-chip"),
  signoutBtn: document.getElementById("signout-btn"),
  questForm: document.getElementById("quest-form"),
  questTitle: document.getElementById("quest-title"),
  questImpact: document.getElementById("quest-impact"),
  questUrgency: document.getElementById("quest-urgency"),
  questMinutes: document.getElementById("quest-minutes"),
  questDue: document.getElementById("quest-due"),
  search: document.getElementById("search"),
  sortMode: document.getElementById("sort-mode"),
  viewActive: document.getElementById("view-active"),
  viewCompleted: document.getElementById("view-completed"),
  viewAll: document.getElementById("view-all"),
  questList: document.getElementById("quest-list"),
  habitInput: document.getElementById("habit-input"),
  addHabit: document.getElementById("add-habit"),
  habitList: document.getElementById("habit-list"),
  achievementForm: document.getElementById("achievement-form"),
  achievementName: document.getElementById("achievement-name"),
  achievementMetric: document.getElementById("achievement-metric"),
  achievementTarget: document.getElementById("achievement-target"),
  badges: document.getElementById("badges"),
  achievementsStatus: document.getElementById("achievements-status"),
  level: document.getElementById("level"),
  xp: document.getElementById("xp"),
  streak: document.getElementById("streak"),
  focus: document.getElementById("focus"),
  xpFill: document.getElementById("xp-fill"),
  smartPick: document.getElementById("smart-pick"),
  timer: document.getElementById("timer"),
  timerPlus15: document.getElementById("timer-plus-15"),
  timerPlus30: document.getElementById("timer-plus-30"),
  timerPlus60: document.getElementById("timer-plus-60"),
  startTimer: document.getElementById("start-timer"),
  resetTimer: document.getElementById("reset-timer"),
  demoBtn: document.getElementById("demo-btn"),
  themeBtn: document.getElementById("theme-btn"),
  questTemplate: document.getElementById("quest-template"),
  habitTemplate: document.getElementById("habit-template"),
  toast: document.getElementById("toast")
};

const badgeDefs = [];

boot();

function boot() {
  applyTheme();
  registerEvents();
  syncAuthUI();
  if (currentUserEmail) {
    applyState(loadState());
    registerServiceWorker();
    syncUnlockedBadges();
    saveState();
    render();
  }
}

function registerEvents() {
  els.authForm.addEventListener("submit", signInWithEmail);
  els.signoutBtn.addEventListener("click", signOut);
  els.questForm.addEventListener("submit", createMission);
  els.search.addEventListener("input", renderMissions);
  els.sortMode.addEventListener("change", renderMissions);
  els.viewActive.addEventListener("click", () => setMissionView("active"));
  els.viewCompleted.addEventListener("click", () => setMissionView("completed"));
  els.viewAll.addEventListener("click", () => setMissionView("all"));
  els.addHabit.addEventListener("click", addHabit);
  els.demoBtn.addEventListener("click", toggleDemoMode);
  els.themeBtn.addEventListener("click", toggleTheme);
  els.achievementForm.addEventListener("submit", createCustomAchievement);
  els.timerPlus15.addEventListener("click", () => adjustTimerMinutes(15));
  els.timerPlus30.addEventListener("click", () => adjustTimerMinutes(30));
  els.timerPlus60.addEventListener("click", () => adjustTimerMinutes(60));
  els.startTimer.addEventListener("click", toggleSprint);
  els.resetTimer.addEventListener("click", resetSprint);
}

function signInWithEmail(e) {
  e.preventDefault();
  const email = els.authEmail.value.trim().toLowerCase();
  const password = els.authPassword.value;
  if (!isValidEmail(email)) {
    els.authError.textContent = "Enter a valid email address";
    return;
  }
  if (password.length < 6) {
    els.authError.textContent = "Password must be at least 6 characters";
    return;
  }

  const accounts = loadAccounts();
  const existing = accounts[email];
  if (existing && existing.password !== password) {
    els.authError.textContent = "Incorrect password";
    return;
  }
  if (!existing) {
    accounts[email] = { password, createdAt: Date.now() };
    saveAccounts(accounts);
  }

  els.authError.textContent = "";
  currentUserEmail = email;
  localStorage.setItem(CURRENT_USER_KEY, email);
  applyState(loadState());
  missionView = "active";
  syncAuthUI();
  registerServiceWorker();
  tickStreakOnNewDay();
  syncUnlockedBadges();
  saveState();
  render();
  notify("Signed in");
}

function signOut() {
  if (!currentUserEmail) return;
  saveState();
  currentUserEmail = "";
  localStorage.removeItem(CURRENT_USER_KEY);
  applyState(freshState());
  missionView = "active";
  syncAuthUI();
}

function syncAuthUI() {
  const signedIn = Boolean(currentUserEmail);
  els.landingPage.classList.toggle("hidden", signedIn);
  els.appShell.classList.toggle("hidden", !signedIn);
  els.userChip.textContent = signedIn ? currentUserEmail : "";
}

function createCustomAchievement(e) {
  e.preventDefault();
  const name = els.achievementName.value.trim();
  const metric = els.achievementMetric.value;
  const target = Number(els.achievementTarget.value);
  if (!name || !Number.isFinite(target) || target < 1) return;

  state.customAchievements.unshift({
    id: crypto.randomUUID(),
    name,
    metric,
    target,
    unlocked: false
  });
  els.achievementForm.reset();
  els.achievementTarget.value = "5";
  persist("Custom achievement created");
}

function createMission(e) {
  e.preventDefault();
  const title = els.questTitle.value.trim();
  if (!title) return;
  state.missions.unshift({
    id: crypto.randomUUID(),
    title,
    impact: Number(els.questImpact.value),
    urgency: Number(els.questUrgency.value),
    minutes: Number(els.questMinutes.value) || 30,
    due: els.questDue.value || null,
    done: false,
    createdAt: Date.now()
  });
  state.totalCreated += 1;
  els.questForm.reset();
  persist("Mission added");
}

function addHabit() {
  const name = els.habitInput.value.trim();
  if (!name) return;
  state.habits.push({
    id: crypto.randomUUID(),
    name,
    doneDates: []
  });
  els.habitInput.value = "";
  persist("Habit added");
}

function completeMission(id) {
  const mission = state.missions.find((m) => m.id === id);
  if (!mission || mission.done) return;
  mission.done = true;
  const gained = Math.max(10, Math.round(scoreMission(mission) * 4));
  gainXp(gained);
  state.completedMissions += 1;
  state.lastCompletedAt = Date.now();
  updateStreakOnActivity();
  persist(`Mission complete (+${gained} XP)`);
}

function reopenMission(id) {
  const mission = state.missions.find((m) => m.id === id);
  if (!mission || !mission.done) return;
  mission.done = false;
  persist("Mission moved back to active");
}

function deleteMission(id) {
  if (!confirm("Delete this mission?")) return;
  state.missions = state.missions.filter((m) => m.id !== id);
  persist("Mission deleted");
}

function editMission(id) {
  const mission = state.missions.find((m) => m.id === id);
  if (!mission) return;
  const title = prompt("Edit mission title", mission.title);
  if (title === null) return;
  const impact = prompt("Impact (1-5)", String(mission.impact));
  if (impact === null) return;
  const urgency = prompt("Urgency (1-5)", String(mission.urgency));
  if (urgency === null) return;
  const minutes = prompt("Estimated minutes", String(mission.minutes));
  if (minutes === null) return;
  const due = prompt("Due date (YYYY-MM-DD or blank)", mission.due || "");
  if (due === null) return;

  mission.title = title.trim() || mission.title;
  mission.impact = clampRange(Number(impact), 1, 5, mission.impact);
  mission.urgency = clampRange(Number(urgency), 1, 5, mission.urgency);
  mission.minutes = Math.max(5, Number(minutes) || mission.minutes);
  mission.due = due.trim() || null;
  persist("Mission updated");
}

function markHabitDone(id) {
  const h = state.habits.find((x) => x.id === id);
  if (!h) return;
  const today = DAILY_KEY();
  if (!h.doneDates.includes(today)) {
    h.doneDates.push(today);
    gainXp(8);
    updateStreakOnActivity();
    persist("Habit done (+8 XP)");
  } else {
    notify("Already marked today");
  }
}

function editHabit(id) {
  const habit = state.habits.find((h) => h.id === id);
  if (!habit) return;
  const name = prompt("Edit habit name", habit.name);
  if (name === null) return;
  if (!name.trim()) {
    notify("Habit name cannot be empty");
    return;
  }
  habit.name = name.trim();
  persist("Habit updated");
}

function deleteHabit(id) {
  if (!confirm("Delete this habit?")) return;
  state.habits = state.habits.filter((h) => h.id !== id);
  persist("Habit deleted");
}

function render() {
  renderMissions();
  renderHabits();
  renderStats();
  renderBadges();
  renderTimer();
  syncDemoButtonLabel();
}

function renderMissions() {
  const q = els.search.value.trim().toLowerCase();
  const sort = els.sortMode.value;
  els.questList.innerHTML = "";

  let list = state.missions.filter((m) => {
    const matchesSearch = m.title.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (missionView === "active") return !m.done;
    if (missionView === "completed") return m.done;
    return true;
  });
  list = list.sort((a, b) => sorter(a, b, sort));

  if (list.length === 0) {
    els.questList.innerHTML = `<div class="empty-state"><div class="empty-emoji">🎯</div><p class="muted">No missions in this view.</p></div>`;
    if (missionView === "active") {
      els.smartPick.textContent = "No active mission right now.";
    }
    return;
  }

  if (missionView !== "completed") {
    const top = list.find((m) => !m.done) || list[0];
    els.smartPick.textContent = `Smart pick: "${top.title}" (score ${scoreMission(top)})`;
  } else {
    els.smartPick.textContent = "Viewing completed missions";
  }

  for (const mission of list) {
    const node = els.questTemplate.content.firstElementChild.cloneNode(true);
    node.querySelector(".qt").textContent = mission.title;
    node.querySelector(".qm").textContent = buildMissionMeta(mission);
    node.querySelector(".score").textContent = `Score ${scoreMission(mission)}`;
    node.querySelector(".edit").addEventListener("click", () => editMission(mission.id));
    const completeBtn = node.querySelector(".complete");
    completeBtn.textContent = mission.done ? "Reopen" : "Complete";
    completeBtn.addEventListener("click", () => {
      if (mission.done) reopenMission(mission.id);
      else completeMission(mission.id);
    });
    node.querySelector(".delete").addEventListener("click", () => deleteMission(mission.id));
    els.questList.appendChild(node);
  }
}

function renderHabits() {
  els.habitList.innerHTML = "";
  if (state.habits.length === 0) {
    els.habitList.innerHTML = `<div class="empty-state"><div class="empty-emoji">🔥</div><p class="muted">No habits yet. Add one tiny daily action and keep the streak alive.</p></div>`;
    return;
  }

  for (const habit of state.habits) {
    const node = els.habitTemplate.content.firstElementChild.cloneNode(true);
    const streak = habitStreak(habit);
    node.querySelector(".hn").textContent = habit.name;
    node.querySelector(".hs").textContent = `${streak} day streak`;
    node.querySelector(".check").addEventListener("click", () => markHabitDone(habit.id));
    node.querySelector(".edit-habit").addEventListener("click", () => editHabit(habit.id));
    node.querySelector(".delete-habit").addEventListener("click", () => deleteHabit(habit.id));
    els.habitList.appendChild(node);
  }
}

function renderStats() {
  const level = Math.floor(state.xp / 100) + 1;
  const xpInLevel = state.xp % 100;
  els.level.textContent = String(level);
  els.xp.textContent = String(state.xp);
  els.streak.textContent = `${state.streakDays} days`;
  els.focus.textContent = `${state.focusMinutes} min`;
  els.xpFill.style.width = `${xpInLevel}%`;
}

function renderBadges() {
  els.badges.innerHTML = "";
  let unlockedCount = 0;
  for (const def of getAllBadges()) {
    const unlocked = state.unlockedBadges.includes(def.id);
    if (unlocked) unlockedCount += 1;
    const node = document.createElement("article");
    node.className = `badge ${unlocked ? "unlocked" : "locked"}`;
    const progress = badgeProgress(def);
    node.innerHTML = `<strong>${def.name}</strong><p>${def.desc}</p><small class="muted">${progress}</small>`;
    if (def.kind === "custom") {
      const actions = document.createElement("div");
      actions.className = "row actions-row";
      const editBtn = document.createElement("button");
      editBtn.className = "btn ghost";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => editCustomAchievement(def.id));
      const deleteBtn = document.createElement("button");
      deleteBtn.className = "btn ghost";
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", () => deleteCustomAchievement(def.id));
      actions.append(editBtn, deleteBtn);
      node.appendChild(actions);
    }
    els.badges.appendChild(node);
  }
  els.achievementsStatus.textContent = `${unlockedCount} / ${getAllBadges().length} unlocked`;
}

function syncUnlockedBadges() {
  const allBadges = getAllBadges();
  const validIds = new Set(allBadges.map((b) => b.id));
  state.unlockedBadges = state.unlockedBadges.filter((id) => validIds.has(id));

  for (const def of allBadges) {
    const qualifies = def.unlocked(state);
    const alreadyUnlocked = state.unlockedBadges.includes(def.id);
    if (qualifies && !alreadyUnlocked) {
      state.unlockedBadges.push(def.id);
      notify(`Achievement unlocked: ${def.name}`);
      if (def.kind === "custom") {
        const item = state.customAchievements.find((x) => x.id === def.id);
        if (item) item.unlocked = true;
      }
    }
  }
}

function getAllBadges() {
  const custom = state.customAchievements.map((item) => ({
    id: item.id,
    name: item.name,
    desc: `${labelForMetric(item.metric)} • Target ${item.target}`,
    unlocked: (s) => metricValue(item.metric, s) >= item.target,
    target: item.target,
    metric: item.metric,
    kind: "custom"
  }));
  return [...badgeDefs.map((b) => ({ ...b, kind: "base" })), ...custom];
}

function badgeProgress(def) {
  if (def.kind !== "custom") return state.unlockedBadges.includes(def.id) ? "Completed" : "In progress";
  const current = metricValue(def.metric, state);
  return `${Math.min(current, def.target)} / ${def.target}`;
}

function metricValue(metric, s) {
  if (metric === "completedMissions") return s.completedMissions;
  if (metric === "focusMinutes") return s.focusMinutes;
  if (metric === "streakDays") return s.streakDays;
  if (metric === "totalCreated") return s.totalCreated;
  if (metric === "habitChecks") return s.habits.reduce((sum, h) => sum + h.doneDates.length, 0);
  return 0;
}

function labelForMetric(metric) {
  if (metric === "completedMissions") return "Completed missions";
  if (metric === "focusMinutes") return "Focus minutes";
  if (metric === "streakDays") return "Streak days";
  if (metric === "totalCreated") return "Missions created";
  if (metric === "habitChecks") return "Habit checks";
  return "Progress";
}

function editCustomAchievement(id) {
  const item = state.customAchievements.find((a) => a.id === id);
  if (!item) return;
  const name = prompt("Edit achievement name", item.name);
  if (name === null) return;
  const target = prompt("Edit target value", String(item.target));
  if (target === null) return;
  item.name = name.trim() || item.name;
  item.target = Math.max(1, Number(target) || item.target);
  persist("Achievement updated");
}

function deleteCustomAchievement(id) {
  if (!confirm("Delete this achievement?")) return;
  state.customAchievements = state.customAchievements.filter((a) => a.id !== id);
  state.unlockedBadges = state.unlockedBadges.filter((badgeId) => badgeId !== id);
  persist("Achievement deleted");
}

function resetAllStats() {
  if (!confirm("Reset all stats and streak progress?")) return;
  state.xp = 0;
  state.streakDays = 0;
  state.focusMinutes = 0;
  state.totalCreated = 0;
  state.completedMissions = 0;
  state.lastCompletedAt = null;
  state.lastActiveDay = null;

  for (const mission of state.missions) {
    mission.done = false;
  }
  for (const habit of state.habits) {
    habit.doneDates = [];
  }

  persist("All stats reset");
}

function toggleSprint() {
  if (timer.running) {
    clearInterval(timer.id);
    timer.running = false;
    updateTimerActionLabel();
    notify("Sprint paused");
    return;
  }

  timer.running = true;
  updateTimerActionLabel();
  timer.id = setInterval(() => {
    timer.left -= 1;
    renderTimer();
    if (timer.left <= 0) {
      clearInterval(timer.id);
      timer.running = false;
      updateTimerActionLabel();
      timer.left = timer.total;
      const completedFocus = Math.max(1, Math.round(timer.total / 60));
      state.focusMinutes += completedFocus;
      gainXp(20);
      updateStreakOnActivity();
      persist(`Sprint complete (+20 XP, +${completedFocus} focus)`);
    }
  }, 1000);
}

function resetSprint() {
  clearInterval(timer.id);
  timer.running = false;
  timer.left = timer.total;
  updateTimerActionLabel();
  renderTimer();
}

function renderTimer() {
  const m = Math.floor(timer.left / 60);
  const s = timer.left % 60;
  els.timer.textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  updateTimerActionLabel();
}

function scoreMission(m) {
  const duePressure = dueFactor(m.due);
  const effortPenalty = Math.min(10, Math.floor(m.minutes / 20));
  return m.impact * 12 + m.urgency * 10 + duePressure - effortPenalty;
}

function dueFactor(due) {
  if (!due) return 6;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(due);
  target.setHours(0, 0, 0, 0);
  const days = Math.round((target - today) / 86400000);
  if (days <= 0) return 28;
  if (days === 1) return 18;
  if (days <= 3) return 12;
  return 6;
}

function sorter(a, b, mode) {
  if (mode === "due") {
    const ad = a.due ? new Date(a.due).getTime() : Number.MAX_SAFE_INTEGER;
    const bd = b.due ? new Date(b.due).getTime() : Number.MAX_SAFE_INTEGER;
    return ad - bd;
  }
  if (mode === "impact") return b.impact - a.impact;
  return scoreMission(b) - scoreMission(a);
}

function buildMissionMeta(mission) {
  return `Impact ${mission.impact}/5 | Urgency ${mission.urgency}/5 | ${mission.minutes} min | Due ${mission.due || "anytime"}`;
}

function habitStreak(habit) {
  if (habit.doneDates.length === 0) return 0;
  const done = new Set(habit.doneDates);
  let streak = 0;
  const cursor = new Date();
  for (;;) {
    const key = cursor.toISOString().slice(0, 10);
    if (done.has(key)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
      continue;
    }
    break;
  }
  return streak;
}

function updateStreakOnActivity() {
  const today = DAILY_KEY();
  if (state.lastActiveDay === today) return;
  const yesterday = daysAhead(-1);
  const wasActiveYesterday = state.lastActiveDay === yesterday;
  state.streakDays = wasActiveYesterday ? state.streakDays + 1 : 1;
  state.lastActiveDay = today;
}

function gainXp(amount) {
  state.xp += amount;
}

function toggleTheme() {
  document.body.classList.toggle("light");
  localStorage.setItem(THEME_KEY, document.body.classList.contains("light") ? "light" : "dark");
}

function applyTheme() {
  if (localStorage.getItem(THEME_KEY) === "light") {
    document.body.classList.add("light");
  }
}

function persist(message) {
  syncUnlockedBadges();
  saveState();
  render();
  notify(message);
}

function saveState() {
  if (!currentUserEmail) return;
  localStorage.setItem(storageKey(), JSON.stringify(state));
}

function loadState() {
  if (!currentUserEmail) return freshState();
  try {
    const raw = localStorage.getItem(storageKey());
    if (!raw) return freshState();
    const parsed = JSON.parse(raw);
    return {
      ...freshState(),
      ...parsed,
      missions: Array.isArray(parsed.missions) ? parsed.missions : [],
      habits: Array.isArray(parsed.habits) ? parsed.habits : [],
      unlockedBadges: Array.isArray(parsed.unlockedBadges) ? parsed.unlockedBadges : [],
      customAchievements: Array.isArray(parsed.customAchievements) ? parsed.customAchievements : []
    };
  } catch (_err) {
    return freshState();
  }
}

function freshState() {
  return {
    missions: [],
    habits: [],
    xp: 0,
    streakDays: 0,
    focusMinutes: 0,
    totalCreated: 0,
    completedMissions: 0,
    lastCompletedAt: null,
    lastActiveDay: null,
    unlockedBadges: [],
    customAchievements: []
  };
}

function daysAhead(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

function notify(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  setTimeout(() => els.toast.classList.remove("show"), 1700);
}

function clampRange(value, min, max, fallback) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function adjustTimerMinutes(delta) {
  if (timer.running) {
    notify("Pause sprint before changing duration");
    return;
  }
  const current = Math.round(timer.total / 60);
  const nextMinutes = Math.min(240, Math.max(5, current + delta));
  timer.total = nextMinutes * 60;
  timer.left = timer.total;
  renderTimer();
  notify(`Timer set to ${nextMinutes} min`);
}

function updateTimerActionLabel() {
  els.startTimer.textContent = timer.running ? "Pause" : "Start";
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function setMissionView(view) {
  missionView = view;
  els.viewActive.classList.toggle("active-view", view === "active");
  els.viewCompleted.classList.toggle("active-view", view === "completed");
  els.viewAll.classList.toggle("active-view", view === "all");
  renderMissions();
}

function loadAccounts() {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (_err) {
    return {};
  }
}

function saveAccounts(accounts) {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function toggleDemoMode() {
  if (!currentUserEmail) return;
  if (!isDemoMode()) {
    localStorage.setItem(demoBackupKey(), JSON.stringify(state));
    applyState(demoState());
    missionView = "active";
    localStorage.setItem(demoModeKey(), "1");
    saveState();
    render();
    notify("Live demo started");
    return;
  }

  const backup = localStorage.getItem(demoBackupKey());
  if (!backup) {
    localStorage.removeItem(demoModeKey());
    syncDemoButtonLabel();
    notify("No backup found");
    return;
  }
  try {
    applyState(JSON.parse(backup));
    missionView = "active";
    localStorage.removeItem(demoBackupKey());
    localStorage.removeItem(demoModeKey());
    saveState();
    render();
    notify("Demo stopped and data restored");
  } catch (_err) {
    notify("Restore failed");
  }
}

function isDemoMode() {
  return localStorage.getItem(demoModeKey()) === "1";
}

function syncDemoButtonLabel() {
  if (!els.demoBtn) return;
  els.demoBtn.textContent = isDemoMode() ? "Stop Demo" : "Start Demo";
}

function storageKey() {
  return `${STORAGE_KEY_PREFIX}:${currentUserEmail || "guest"}`;
}

function demoBackupKey() {
  return `momentum_demo_backup:${currentUserEmail || "guest"}`;
}

function demoModeKey() {
  return `momentum_demo_mode:${currentUserEmail || "guest"}`;
}

function applyState(next) {
  const normalized = {
    ...freshState(),
    ...next,
    missions: Array.isArray(next.missions) ? next.missions : [],
    habits: Array.isArray(next.habits) ? next.habits : [],
    customAchievements: Array.isArray(next.customAchievements) ? next.customAchievements : [],
    unlockedBadges: Array.isArray(next.unlockedBadges) ? next.unlockedBadges : []
  };
  Object.assign(state, normalized);
}

function demoState() {
  const now = Date.now();
  return {
    missions: [
      {
        id: crypto.randomUUID(),
        title: "Launch portfolio case study",
        impact: 5,
        urgency: 5,
        minutes: 60,
        due: daysAhead(1),
        done: false,
        createdAt: now
      },
      {
        id: crypto.randomUUID(),
        title: "Refine onboarding UX copy",
        impact: 4,
        urgency: 3,
        minutes: 35,
        due: daysAhead(2),
        done: false,
        createdAt: now
      },
      {
        id: crypto.randomUUID(),
        title: "Fix accessibility checklist",
        impact: 4,
        urgency: 4,
        minutes: 30,
        due: daysAhead(0),
        done: true,
        createdAt: now
      }
    ],
    habits: [
      { id: crypto.randomUUID(), name: "Deep work before social apps", doneDates: [DAILY_KEY()] },
      { id: crypto.randomUUID(), name: "Read 20 minutes", doneDates: [] }
    ],
    xp: 120,
    streakDays: 3,
    focusMinutes: 90,
    totalCreated: 12,
    completedMissions: 4,
    lastCompletedAt: now,
    lastActiveDay: DAILY_KEY(),
    customAchievements: [
      {
        id: crypto.randomUUID(),
        name: "Ship 3 high impact missions",
        metric: "completedMissions",
        target: 3,
        unlocked: true
      }
    ],
    unlockedBadges: []
  };
}
