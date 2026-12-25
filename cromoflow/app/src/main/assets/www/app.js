/* ==========================================================
   ChronoFlow — Application Controller & State Store
   ========================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'chronoflow_state_v1';
  const RING_CIRCUMFERENCE = 2 * Math.PI * 114; // r=114 -> ~716.28
  const DAY_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const TONE_LABELS = {
    chime: 'Gentle Chime',
    sunrise: 'Sunrise Pulse',
    beep: 'Digital Beep',
    zen: 'Zen Bell',
    radar: 'Radar Alert',
  };

  const VIEW_TITLES = {
    dashboard: 'Overview',
    alarms: 'Alarm Clock',
    tasks: 'Tasks & Schedule',
    focus: 'Focus Timer',
    blocker: 'App Blocker',
    stopwatch: 'Stopwatch',
    settings: 'Settings',
  };

  const STRICT_PLEDGE = 'I choose focus';

  /* ---------------- Utilities ---------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function todayKey(date = new Date()) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function formatTimeParts(hours, minutes, use24h) {
    if (use24h) {
      return { time: `${pad2(hours)}:${pad2(minutes)}`, ampm: '' };
    }
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const h12 = hours % 12 || 12;
    return { time: `${pad2(h12)}:${pad2(minutes)}`, ampm };
  }

  function formatHHMM(hhmm, use24h) {
    if (!hhmm || !hhmm.includes(':')) return hhmm || '';
    const [h, m] = hhmm.split(':').map(Number);
    const { time, ampm } = formatTimeParts(h, m, use24h);
    return ampm ? `${time} ${ampm}` : time;
  }

  function formatDurationLabel(totalMins) {
    const mins = Math.max(0, Math.round(totalMins));
    if (mins < 60) return `${mins}m`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m === 0 ? `${h}h` : `${h}h ${m}m`;
  }

  function formatCountdown(ms) {
    if (ms <= 0) return 'now';
    const totalSec = Math.ceil(ms / 1000);
    const days = Math.floor(totalSec / 86400);
    const hrs = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    if (days > 0) return `${days}d ${hrs}h`;
    if (hrs > 0) return `${hrs}h ${mins}m`;
    if (mins > 0) return `${mins}m`;
    return `${totalSec}s`;
  }

  function formatMMSS(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) return `${hrs}:${pad2(mins)}:${pad2(secs)}`;
    return `${pad2(mins)}:${pad2(secs)}`;
  }

  function formatStopwatch(ms) {
    const clamped = Math.max(0, ms);
    const centi = Math.floor((clamped % 1000) / 10);
    const totalSec = Math.floor(clamped / 1000);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const main = hrs > 0 ? `${pad2(hrs)}:${pad2(mins)}:${pad2(secs)}` : `${pad2(mins)}:${pad2(secs)}`;
    return { main, ms: `.${pad2(centi)}` };
  }

  function toast(message, kind = 'info') {
    const container = $('#toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast${kind === 'warn' ? ' warn' : kind === 'error' ? ' error' : ''}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(12px)';
      el.style.transition = 'all 200ms ease';
      setTimeout(() => el.remove(), 220);
    }, 3200);
  }

  /* ---------------- Default Seed Data ---------------- */
  function createDefaultState() {
    const tk = todayKey();
    const d1 = new Date(); d1.setDate(d1.getDate() - 1);
    const d2 = new Date(); d2.setDate(d2.getDate() - 2);
    const d3 = new Date(); d3.setDate(d3.getDate() - 3);
    const d4 = new Date(); d4.setDate(d4.getDate() - 4);

    return {
      settings: {
        use24h: false,
        theme: 'dark',
        defaultTone: 'chime',
        volume: 75,
        defaultSnooze: 5,
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        autoStart: false,
        keepAwake: true,
      },
      alarms: [
        {
          id: uid('alm'),
          time: '07:00',
          label: 'Morning Wake-Up',
          days: [1, 2, 3, 4, 5],
          tone: 'sunrise',
          snoozeMinutes: 5,
          enabled: true,
        },
        {
          id: uid('alm'),
          time: '14:00',
          label: 'Afternoon Deep Work Check-In',
          days: [1, 2, 3, 4, 5],
          tone: 'chime',
          snoozeMinutes: 10,
          enabled: true,
        },
        {
          id: uid('alm'),
          time: '21:30',
          label: 'Wind Down & Plan Tomorrow',
          days: [0, 1, 2, 3, 4, 5, 6],
          tone: 'zen',
          snoozeMinutes: 5,
          enabled: false,
        },
      ],
      tasks: [
        {
          id: uid('tsk'),
          title: 'Review daily priorities & schedule',
          priority: 'high',
          category: 'work',
          scheduledTime: '09:00',
          duration: 30,
          completed: true,
          pomodoros: 1,
          createdAt: Date.now() - 7200000,
        },
        {
          id: uid('tsk'),
          title: 'Deep work block: core project milestone',
          priority: 'high',
          category: 'work',
          scheduledTime: '13:30',
          duration: 90,
          completed: false,
          pomodoros: 0,
          createdAt: Date.now() - 3600000,
        },
        {
          id: uid('tsk'),
          title: 'Afternoon walk & hydration break',
          priority: 'medium',
          category: 'health',
          scheduledTime: '16:30',
          duration: 30,
          completed: false,
          pomodoros: 0,
          createdAt: Date.now() - 1800000,
        },
        {
          id: uid('tsk'),
          title: 'Read 20 pages before bedtime',
          priority: 'low',
          category: 'study',
          scheduledTime: '21:00',
          duration: 45,
          completed: false,
          pomodoros: 0,
          createdAt: Date.now() - 900000,
        },
      ],
      focusHistory: [
        { id: uid('ses'), date: todayKey(d4), minutes: 50, label: 'Research & notes', completedAt: d4.toISOString() },
        { id: uid('ses'), date: todayKey(d3), minutes: 75, label: 'Feature sprint', completedAt: d3.toISOString() },
        { id: uid('ses'), date: todayKey(d2), minutes: 25, label: 'Inbox zero', completedAt: d2.toISOString() },
        { id: uid('ses'), date: todayKey(d1), minutes: 100, label: 'Project planning', completedAt: d1.toISOString() },
        { id: uid('ses'), date: tk, minutes: 25, label: 'Review daily priorities & schedule', completedAt: new Date(Date.now() - 5400000).toISOString() },
      ],
      blocker: {
        enabled: false,
        strictMode: false,
        autoWithFocus: true,
        tabAlert: true,
        items: [
          { id: uid('blk'), target: 'youtube.com', type: 'site', category: 'video', enabled: true },
          { id: uid('blk'), target: 'instagram.com', type: 'site', category: 'social', enabled: true },
          { id: uid('blk'), target: 'reddit.com', type: 'site', category: 'social', enabled: true },
          { id: uid('blk'), target: 'x.com', type: 'site', category: 'social', enabled: true },
          { id: uid('blk'), target: 'Discord', type: 'app', category: 'chat', enabled: true },
          { id: uid('blk'), target: 'Steam', type: 'app', category: 'gaming', enabled: true },
        ],
        slips: [],
      },
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const defaults = createDefaultState();
      return {
        settings: { ...defaults.settings, ...(parsed.settings || {}) },
        alarms: Array.isArray(parsed.alarms) ? parsed.alarms : defaults.alarms,
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : defaults.tasks,
        focusHistory: Array.isArray(parsed.focusHistory) ? parsed.focusHistory : [],
        blocker: {
          ...defaults.blocker,
          ...(parsed.blocker || {}),
          items: Array.isArray(parsed.blocker?.items) ? parsed.blocker.items : defaults.blocker.items,
          slips: Array.isArray(parsed.blocker?.slips) ? parsed.blocker.slips : [],
        },
      };
    } catch {
      return createDefaultState();
    }
  }

  let state = loadState();
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      toast('Could not save data (storage full).', 'error');
    }
  }

  /* ---------------- Runtime State ---------------- */
  let currentView = 'dashboard';
  let taskViewMode = 'list';
  let taskFilters = { status: 'all', category: 'all', priority: 'all', search: '' };

  // Alarm triggering & snooze state
  let activeRingingAlarm = null;
  let lastTriggeredKey = '';
  let snoozeTarget = null; // { alarmId, label, tone, snoozeMinutes, triggerAt }

  // Focus Timer runtime state
  let timerState = {
    mode: 'focus', // 'focus' | 'short' | 'long'
    totalMs: state.settings.focusMinutes * 60 * 1000,
    remainingMs: state.settings.focusMinutes * 60 * 1000,
    running: false,
    endAt: null,
    cycle: 1,
    linkedTaskId: '',
  };

  // Stopwatch runtime state
  let swState = {
    running: false,
    startedAt: 0,
    elapsedBefore: 0,
    laps: [], // { id, splitMs, totalMs }
  };

  // Focus Shield runtime tracking
  let shieldStartedAt = state.blocker.enabled ? Date.now() : null;
  let tabAwayAt = null;
  let lastBlurAlertAt = 0;

  // PWA Install & Wake Lock runtime
  let deferredInstallPrompt = null;
  let wakeLockSentinel = null;
  let vibrationTimer = null;
  const nativeBridge = window.ChronoFlowNative || null;

  function syncNativeAlarms() {
    if (!nativeBridge || typeof nativeBridge.syncAlarms !== 'function') return;
    try {
      nativeBridge.syncAlarms(JSON.stringify(state.alarms));
    } catch {
      // ignore bridge errors
    }
  }

  function syncNativeBlocker() {
    if (!nativeBridge || typeof nativeBridge.syncBlocker !== 'function') return;
    try {
      nativeBridge.syncBlocker(JSON.stringify({
        enabled: Boolean(state.blocker.enabled),
        strictMode: Boolean(state.blocker.strictMode),
        items: state.blocker.items,
      }));
    } catch {
      // ignore bridge errors
    }
  }

  async function updateWakeLock() {
    const shouldHold = Boolean(state.settings.keepAwake) &&
      (timerState.running || Boolean(activeRingingAlarm) || !$('#zen-overlay').classList.contains('hidden'));
    if (!('wakeLock' in navigator)) return;
    try {
      if (shouldHold && !wakeLockSentinel && !document.hidden) {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        wakeLockSentinel.addEventListener('release', () => { wakeLockSentinel = null; });
      } else if (!shouldHold && wakeLockSentinel) {
        await wakeLockSentinel.release();
        wakeLockSentinel = null;
      }
    } catch {
      // wake lock may fail silently in low-power modes
    }
  }

  function startAlarmVibration() {
    stopAlarmVibration();
    if (!navigator.vibrate) return;
    navigator.vibrate([400, 200, 400, 600]);
    vibrationTimer = setInterval(() => {
      if (!activeRingingAlarm) { stopAlarmVibration(); return; }
      navigator.vibrate([400, 200, 400, 600]);
    }, 1800);
  }

  function stopAlarmVibration() {
    if (vibrationTimer) { clearInterval(vibrationTimer); vibrationTimer = null; }
    if (navigator.vibrate) {
      try { navigator.vibrate(0); } catch { /* noop */ }
    }
  }

  /* ---------------- Alarm Helpers ---------------- */
  function getNextAlarmOccurrence(alarm, now = new Date()) {
    if (!alarm || !alarm.enabled || !alarm.time) return null;
    const [hh, mm] = alarm.time.split(':').map(Number);
    if (Number.isNaN(hh) || Number.isNaN(mm)) return null;

    const hasRepeat = Array.isArray(alarm.days) && alarm.days.length > 0;
    for (let offset = 0; offset <= 7; offset++) {
      const candidate = new Date(now);
      candidate.setHours(hh, mm, 0, 0);
      candidate.setDate(candidate.getDate() + offset);
      if (candidate.getTime() <= now.getTime()) continue;
      if (!hasRepeat || alarm.days.includes(candidate.getDay())) {
        return candidate;
      }
    }
    return null;
  }

  function findSoonestAlarm(now = new Date()) {
    let best = null;
    for (const alarm of state.alarms) {
      if (!alarm.enabled) continue;
      const at = getNextAlarmOccurrence(alarm, now);
      if (at && (!best || at.getTime() < best.at.getTime())) {
        best = { alarm, at };
      }
    }
    if (snoozeTarget && snoozeTarget.triggerAt > now.getTime()) {
      const snoozeAt = new Date(snoozeTarget.triggerAt);
      if (!best || snoozeAt.getTime() < best.at.getTime()) {
        best = {
          alarm: {
            id: snoozeTarget.alarmId,
            label: `${snoozeTarget.label} (Snoozed)`,
            time: `${pad2(snoozeAt.getHours())}:${pad2(snoozeAt.getMinutes())}`,
            tone: snoozeTarget.tone,
          },
          at: snoozeAt,
          isSnooze: true,
        };
      }
    }
    return best;
  }

  function sendNotification(title, body) {
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch {
        // ignore notification errors on unsupported contexts
      }
    }
  }

  function triggerAlarmRing(alarmObj) {
    activeRingingAlarm = {
      id: alarmObj.id || null,
      label: alarmObj.label || 'Alarm',
      time: alarmObj.time || `${pad2(new Date().getHours())}:${pad2(new Date().getMinutes())}`,
      tone: alarmObj.tone || state.settings.defaultTone,
      snoozeMinutes: Number(alarmObj.snoozeMinutes) || state.settings.defaultSnooze || 5,
      isTest: Boolean(alarmObj.isTest),
      isOneTime: Array.isArray(alarmObj.days) && alarmObj.days.length === 0,
    };

    const now = new Date();
    const { time, ampm } = formatTimeParts(now.getHours(), now.getMinutes(), state.settings.use24h);
    $('#ring-time').textContent = ampm ? `${time} ${ampm}` : time;
    $('#ring-label').textContent = activeRingingAlarm.label;
    $('#btn-ring-snooze').textContent = `Snooze ${activeRingingAlarm.snoozeMinutes}m`;
    $('#ring-overlay').classList.remove('hidden');

    window.soundEngine.startAlarmLoop(activeRingingAlarm.tone, state.settings.volume / 100);
    startAlarmVibration();
    updateWakeLock();
    sendNotification('ChronoFlow Alarm', activeRingingAlarm.label);
  }

  function dismissRingingAlarm() {
    if (!activeRingingAlarm) return;
    window.soundEngine.stopAlarmLoop();
    stopAlarmVibration();
    $('#ring-overlay').classList.add('hidden');

    // Auto-disable one-time alarms after dismissal
    if (!activeRingingAlarm.isTest && activeRingingAlarm.isOneTime && activeRingingAlarm.id) {
      const target = state.alarms.find((a) => a.id === activeRingingAlarm.id);
      if (target) {
        target.enabled = false;
        saveState();
        syncNativeAlarms();
      }
    }
    activeRingingAlarm = null;
    updateWakeLock();
    renderAlarms();
    renderDashboard();
  }

  function snoozeRingingAlarm() {
    if (!activeRingingAlarm) return;
    const mins = activeRingingAlarm.snoozeMinutes || 5;
    snoozeTarget = {
      alarmId: activeRingingAlarm.id,
      label: activeRingingAlarm.label,
      tone: activeRingingAlarm.tone,
      snoozeMinutes: mins,
      triggerAt: Date.now() + mins * 60 * 1000,
    };
    window.soundEngine.stopAlarmLoop();
    stopAlarmVibration();
    $('#ring-overlay').classList.add('hidden');
    activeRingingAlarm = null;
    updateWakeLock();
    toast(`Alarm snoozed for ${mins} minutes.`, 'warn');
    renderAlarms();
    updateClockUI();
  }

  function checkAlarms(now) {
    // 1. Check active snooze
    if (snoozeTarget && now.getTime() >= snoozeTarget.triggerAt && !activeRingingAlarm) {
      const fired = snoozeTarget;
      snoozeTarget = null;
      triggerAlarmRing({
        id: fired.alarmId,
        label: fired.label,
        tone: fired.tone,
        snoozeMinutes: fired.snoozeMinutes,
      });
      return;
    }

    // 2. Check scheduled alarms once per minute
    const minuteKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}-${now.getMinutes()}`;
    if (minuteKey === lastTriggeredKey || now.getSeconds() > 5 || activeRingingAlarm) return;

    const currentHHMM = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    const todayDow = now.getDay();

    const matching = state.alarms.find((a) => {
      if (!a.enabled || a.time !== currentHHMM) return false;
      if (Array.isArray(a.days) && a.days.length > 0) {
        return a.days.includes(todayDow);
      }
      return true;
    });

    if (matching) {
      lastTriggeredKey = minuteKey;
      triggerAlarmRing(matching);
    }
  }

  /* ---------------- Theme & View Navigation ---------------- */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    $('#theme-label').textContent = theme === 'dark' ? 'Light Mode' : 'Dark Mode';
    const sel = $('#set-theme');
    if (sel) sel.value = theme;
    const metaTheme = $('#meta-theme-color');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'dark' ? '#0b1120' : '#f4f6fa');
  }

  function switchView(viewName) {
    if (!VIEW_TITLES[viewName]) return;
    currentView = viewName;

    $$('.view').forEach((v) => v.classList.remove('active'));
    $(`#view-${viewName}`).classList.add('active');

    $$('.nav-item').forEach((btn) => {
      const active = btn.dataset.view === viewName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    $$('.mobile-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    $('#page-title').textContent = VIEW_TITLES[viewName];

    if (viewName === 'dashboard') renderDashboard();
    if (viewName === 'alarms') renderAlarms();
    if (viewName === 'tasks') renderTasks();
    if (viewName === 'focus') renderFocusView();
    if (viewName === 'blocker') renderBlocker();
    if (viewName === 'settings') renderSettings();
  }

  /* ---------------- Clock Loop ---------------- */
  function updateClockUI() {
    const now = new Date();
    const use24h = state.settings.use24h;
    const { time, ampm } = formatTimeParts(now.getHours(), now.getMinutes(), use24h);
    const secs = pad2(now.getSeconds());

    // Topbar clock & date
    $('#topbar-clock').textContent = `${time}:${secs}`;
    $('#topbar-ampm').textContent = ampm;
    $('#topbar-date').textContent = now.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });

    // Hero clock
    const hr = now.getHours();
    const greeting = hr < 5 ? 'Late night focus' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : hr < 21 ? 'Good evening' : 'Good night';
    $('#hero-greeting').textContent = greeting;
    $('#hero-time').textContent = time;
    $('#hero-seconds').textContent = secs;
    $('#hero-ampm').textContent = ampm;
    $('#hero-ampm').classList.toggle('hidden', use24h);
    $('#hero-date').textContent = now.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local Time';
    $('#hero-tz').textContent = tz.replace(/_/g, ' ');
    const minProgress = ((now.getSeconds() + now.getMilliseconds() / 1000) / 60) * 100;
    $('#hero-minute-fill').style.width = `${minProgress}%`;

    // Soonest alarm summary
    const soonest = findSoonestAlarm(now);
    if (soonest) {
      const diffMs = soonest.at.getTime() - now.getTime();
      const cd = formatCountdown(diffMs);
      const disp = formatHHMM(soonest.alarm.time, use24h);
      $('#topbar-next-alarm').textContent = `${disp} · ${cd}`;
      $('#sidebar-alarm-val').textContent = `${disp} (in ${cd})`;
      $('#kpi-next-alarm').textContent = disp;
      $('#kpi-next-alarm-sub').textContent = `In ${cd} — ${soonest.alarm.label || 'Alarm'}`;
    } else {
      $('#topbar-next-alarm').textContent = 'No alarm';
      $('#sidebar-alarm-val').textContent = 'No active alarm';
      $('#kpi-next-alarm').textContent = '—';
      $('#kpi-next-alarm-sub').textContent = 'No active alarms';
    }

    // Active Snooze banner
    const snoozeBanner = $('#snooze-banner');
    if (snoozeTarget) {
      const leftMs = Math.max(0, snoozeTarget.triggerAt - now.getTime());
      snoozeBanner.classList.remove('hidden');
      $('#snooze-banner-text').textContent = `"${snoozeTarget.label}" snoozed — rings again in ${formatMMSS(leftMs)}`;
    } else {
      snoozeBanner.classList.add('hidden');
    }

    // Sidebar badges
    $('#nav-alarm-count').textContent = state.alarms.filter((a) => a.enabled).length;
    $('#nav-task-count').textContent = state.tasks.filter((t) => !t.completed).length;

    // Update focus countdown tick
    if (timerState.running) {
      const left = timerState.endAt - Date.now();
      if (left <= 0) {
        completeFocusPhase();
      } else {
        timerState.remainingMs = left;
        updateTimerDisplay();
      }
    }

    // Update topbar focus pill
    const pill = $('#topbar-focus-pill');
    const fDot = $('#nav-focus-dot');
    if (timerState.running) {
      pill.classList.remove('hidden');
      fDot.hidden = false;
      $('#topbar-focus-time').textContent = formatMMSS(timerState.remainingMs);
    } else {
      pill.classList.add('hidden');
      fDot.hidden = true;
    }

    // Update Focus Shield status UI
    const shieldPill = $('#topbar-shield-pill');
    const shieldDot = $('#nav-blocker-dot');
    const isShieldOn = Boolean(state.blocker.enabled);
    shieldPill.classList.toggle('hidden', !isShieldOn);
    shieldDot.hidden = !isShieldOn;
    if (isShieldOn && shieldStartedAt) {
      const streakStr = formatMMSS(Date.now() - shieldStartedAt);
      $('#topbar-shield-text').textContent = `Shield ${streakStr}`;
      if (currentView === 'blocker') {
        const el = $('#blk-kpi-streak');
        if (el) el.textContent = streakStr;
      }
      if (!$('#zen-overlay').classList.contains('hidden')) {
        updateZenOverlay();
      }
    } else if (!$('#zen-overlay').classList.contains('hidden')) {
      updateZenOverlay();
    }

    // Check alarms
    checkAlarms(now);
  }

  /* ---------------- Dashboard Renderer ---------------- */
  function renderDashboard() {
    const totalTasks = state.tasks.length;
    const doneTasks = state.tasks.filter((t) => t.completed).length;
    const activeTasks = state.tasks.filter((t) => !t.completed);
    const pct = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;
    const plannedMins = activeTasks.reduce((sum, t) => sum + (Number(t.duration) || 0), 0);

    const tk = todayKey();
    const todaySessions = state.focusHistory.filter((s) => s.date === tk);
    const todayFocusMins = todaySessions.reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);

    $('#kpi-tasks-done').textContent = `${doneTasks} / ${totalTasks}`;
    $('#kpi-tasks-bar').style.width = `${pct}%`;
    $('#kpi-focus-time').textContent = formatDurationLabel(todayFocusMins);
    $('#kpi-focus-sessions').textContent = `${todaySessions.length} session${todaySessions.length === 1 ? '' : 's'} completed`;
    $('#kpi-planned-time').textContent = formatDurationLabel(plannedMins);
    $('#kpi-pending-count').textContent = `${activeTasks.length} active task${activeTasks.length === 1 ? '' : 's'} remaining`;

    // Priority Tasks list (top 4 active, ordered by priority)
    const prioOrder = { high: 0, medium: 1, low: 2 };
    const topTasks = [...state.tasks]
      .sort((a, b) => Number(a.completed) - Number(b.completed) || prioOrder[a.priority] - prioOrder[b.priority])
      .slice(0, 4);

    const taskListEl = $('#dash-tasks-list');
    if (topTasks.length === 0) {
      taskListEl.innerHTML = `<div class="empty-state-sm">No tasks yet. Add your first priority above!</div>`;
    } else {
      taskListEl.innerHTML = topTasks.map((t) => `
        <div class="dash-item">
          <div class="dash-item-left">
            <button class="task-check ${t.completed ? 'checked' : ''}" data-dash-toggle="${t.id}" aria-label="Toggle task">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><polyline points="20 6 9 17 4 12"></polyline></svg>
            </button>
            <span class="dash-item-title ${t.completed ? 'done' : ''}">${escapeHtml(t.title)}</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
            ${t.scheduledTime ? `<span class="mono small muted">${escapeHtml(formatHHMM(t.scheduledTime, state.settings.use24h))}</span>` : ''}
            <span class="badge badge-${t.priority}">${escapeHtml(t.priority)}</span>
          </div>
        </div>
      `).join('');
    }

    // Upcoming Alarms preview
    const now = new Date();
    const sortedAlarms = [...state.alarms]
      .map((a) => ({ alarm: a, next: getNextAlarmOccurrence(a, now) }))
      .sort((a, b) => {
        if (a.next && b.next) return a.next - b.next;
        if (a.next) return -1;
        if (b.next) return 1;
        return a.alarm.time.localeCompare(b.alarm.time);
      })
      .slice(0, 4);

    const alarmListEl = $('#dash-alarms-list');
    if (sortedAlarms.length === 0) {
      alarmListEl.innerHTML = `<div class="empty-state-sm">No alarms configured yet.</div>`;
    } else {
      alarmListEl.innerHTML = sortedAlarms.map(({ alarm, next }) => {
        const disp = formatHHMM(alarm.time, state.settings.use24h);
        const cd = next ? `In ${formatCountdown(next - now)}` : 'Off';
        return `
          <div class="dash-item">
            <div class="dash-item-left">
              <span class="mono" style="font-weight:700;font-size:15px;">${escapeHtml(disp)}</span>
              <span class="dash-item-title muted">${escapeHtml(alarm.label || 'Alarm')}</span>
            </div>
            <div style="display:flex;align-items:center;gap:10px;flex-shrink:0;">
              <span class="small ${next ? '' : 'muted'}" style="${next ? 'color:var(--teal-text);font-weight:600;' : ''}">${cd}</span>
              <label class="switch" title="Toggle alarm">
                <input type="checkbox" data-alarm-toggle="${alarm.id}" ${alarm.enabled ? 'checked' : ''} />
                <span class="slider"></span>
              </label>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  /* ---------------- Alarms Renderer ---------------- */
  function renderAlarms() {
    updateNotificationBanner();
    const grid = $('#alarms-grid');
    if (state.alarms.length === 0) {
      grid.innerHTML = `<div class="empty-state">No alarms set yet. Click <strong>New Alarm</strong> to schedule your first reminder.</div>`;
      return;
    }

    const now = new Date();
    const sorted = [...state.alarms].sort((a, b) => a.time.localeCompare(b.time));

    grid.innerHTML = sorted.map((alarm) => {
      const [h, m] = alarm.time.split(':').map(Number);
      const { time, ampm } = formatTimeParts(h, m, state.settings.use24h);
      const next = getNextAlarmOccurrence(alarm, now);
      const countdownText = alarm.enabled && next ? `Rings in ${formatCountdown(next - now)}` : 'Disabled';
      const hasDays = Array.isArray(alarm.days) && alarm.days.length > 0;

      const daysHtml = hasDays
        ? DAY_SHORT.map((lbl, idx) => `<span class="day-pill ${alarm.days.includes(idx) ? 'on' : ''}">${lbl}</span>`).join('')
        : `<span class="once-pill">One-time alarm</span>`;

      return `
        <article class="alarm-card ${alarm.enabled ? 'enabled' : 'disabled'}">
          <div class="alarm-top">
            <div>
              <div class="alarm-time-display">
                <span class="alarm-time-val mono">${escapeHtml(time)}</span>
                ${ampm ? `<span class="alarm-ampm-val">${ampm}</span>` : ''}
              </div>
              <div class="alarm-label-text">${escapeHtml(alarm.label || 'Alarm')}</div>
              <div class="alarm-countdown">${countdownText}</div>
            </div>
            <label class="switch" title="Enable or disable alarm">
              <input type="checkbox" data-alarm-toggle="${alarm.id}" ${alarm.enabled ? 'checked' : ''} />
              <span class="slider"></span>
            </label>
          </div>
          <div class="alarm-days-row">${daysHtml}</div>
          <div class="alarm-bottom">
            <div class="alarm-meta-chips">
              <span>${escapeHtml(TONE_LABELS[alarm.tone] || 'Chime')}</span>
              <span>•</span>
              <span>Snooze ${alarm.snoozeMinutes || 5}m</span>
            </div>
            <div class="alarm-actions">
              <button class="icon-btn" data-alarm-preview="${alarm.tone}" title="Preview tone" aria-label="Preview tone">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>
              </button>
              <button class="icon-btn" data-alarm-edit="${alarm.id}" title="Edit alarm" aria-label="Edit alarm">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
              </button>
              <button class="icon-btn danger" data-alarm-delete="${alarm.id}" title="Delete alarm" aria-label="Delete alarm">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  function openAlarmModal(alarm = null) {
    $('#alarm-modal-title').textContent = alarm ? 'Edit Alarm' : 'New Alarm';
    $('#alarm-id').value = alarm ? alarm.id : '';
    const defaultNext = new Date(Date.now() + 30 * 60 * 1000);
    $('#alarm-time').value = alarm ? alarm.time : `${pad2(defaultNext.getHours())}:${pad2(defaultNext.getMinutes())}`;
    $('#alarm-label').value = alarm ? alarm.label : '';
    $('#alarm-tone').value = alarm ? alarm.tone : state.settings.defaultTone;
    $('#alarm-snooze').value = String(alarm ? alarm.snoozeMinutes : state.settings.defaultSnooze);

    const selectedDays = alarm && Array.isArray(alarm.days) ? alarm.days : [];
    $$('#alarm-days-picker .day-btn').forEach((btn) => {
      btn.classList.toggle('selected', selectedDays.includes(Number(btn.dataset.day)));
    });

    $('#alarm-modal').classList.remove('hidden');
    $('#alarm-time').focus();
  }

  /* ---------------- Tasks Renderer ---------------- */
  function getFilteredTasks() {
    const q = taskFilters.search.trim().toLowerCase();
    const prioOrder = { high: 0, medium: 1, low: 2 };
    return state.tasks
      .filter((t) => {
        if (taskFilters.status === 'active' && t.completed) return false;
        if (taskFilters.status === 'completed' && !t.completed) return false;
        if (taskFilters.category !== 'all' && t.category !== taskFilters.category) return false;
        if (taskFilters.priority !== 'all' && t.priority !== taskFilters.priority) return false;
        if (q && !t.title.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed);
        if (a.scheduledTime && b.scheduledTime) return a.scheduledTime.localeCompare(b.scheduledTime);
        if (a.scheduledTime) return -1;
        if (b.scheduledTime) return 1;
        return prioOrder[a.priority] - prioOrder[b.priority];
      });
  }

  function renderTasks() {
    const total = state.tasks.length;
    const done = state.tasks.filter((t) => t.completed).length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    $('#task-summary-text').textContent = `${done} of ${total} task${total === 1 ? '' : 's'} completed`;
    $('#task-summary-pct').textContent = `${pct}%`;
    $('#task-summary-bar').style.width = `${pct}%`;

    $('#tasks-list-wrap').classList.toggle('hidden', taskViewMode !== 'list');
    $('#tasks-timeline-wrap').classList.toggle('hidden', taskViewMode !== 'timeline');

    if (taskViewMode === 'list') {
      const list = getFilteredTasks();
      const wrap = $('#tasks-list-wrap');
      if (list.length === 0) {
        wrap.innerHTML = `<div class="empty-state">No tasks match your current filters.</div>`;
        return;
      }

      wrap.innerHTML = list.map((t) => `
        <div class="task-row ${t.completed ? 'completed' : ''}">
          <div class="task-row-left">
            <button class="task-check ${t.completed ? 'checked' : ''}" data-task-toggle="${t.id}" aria-label="Toggle complete">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><polyline points="20 6 9 17 4 12"></polyline></svg>
            </button>
            <div class="task-info">
              <div class="task-title">${escapeHtml(t.title)}</div>
              <div class="task-badges">
                <span class="badge badge-${t.priority}">${escapeHtml(t.priority)}</span>
                <span class="badge badge-${t.category}">${escapeHtml(t.category)}</span>
                ${t.scheduledTime ? `<span class="badge badge-meta mono">${escapeHtml(formatHHMM(t.scheduledTime, state.settings.use24h))}</span>` : ''}
                ${t.duration ? `<span class="badge badge-meta">${t.duration}m</span>` : ''}
                ${t.pomodoros > 0 ? `<span class="badge badge-meta">${t.pomodoros} focus done</span>` : ''}
              </div>
            </div>
          </div>
          <div class="task-row-actions">
            ${!t.completed ? `
              <button class="icon-btn focus-go" data-task-focus="${t.id}" title="Start focus timer on this task" aria-label="Focus on task">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
              </button>
            ` : ''}
            <button class="icon-btn" data-task-edit="${t.id}" title="Edit task" aria-label="Edit task">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
            </button>
            <button class="icon-btn danger" data-task-delete="${t.id}" title="Delete task" aria-label="Delete task">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path></svg>
            </button>
          </div>
        </div>
      `).join('');
    } else {
      renderTimeline();
    }
  }

  function renderTimeline() {
    const body = $('#timeline-body');
    const scheduled = state.tasks.filter((t) => t.scheduledTime && t.scheduledTime.includes(':'));
    const hoursSet = new Set();
    for (let h = 6; h <= 22; h++) hoursSet.add(h);
    scheduled.forEach((t) => hoursSet.add(Number(t.scheduledTime.split(':')[0])));
    const hours = Array.from(hoursSet).sort((a, b) => a - b);
    const nowHour = new Date().getHours();

    body.innerHTML = hours.map((h) => {
      const slotTasks = scheduled
        .filter((t) => Number(t.scheduledTime.split(':')[0]) === h)
        .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
      const { time, ampm } = formatTimeParts(h, 0, state.settings.use24h);
      const label = ampm ? `${time} ${ampm}` : time;

      return `
        <div class="timeline-hour ${h === nowHour ? 'now-hour' : ''}">
          <div class="timeline-hour-label mono">${label}</div>
          <div class="timeline-slot-items">
            ${slotTasks.map((t) => `
              <div class="timeline-block ${t.priority} ${t.completed ? 'done' : ''}">
                <span class="mono" style="font-weight:700;">${escapeHtml(formatHHMM(t.scheduledTime, state.settings.use24h))}</span>
                <span>${escapeHtml(t.title)}</span>
                <span class="muted small">(${t.duration || 30}m)</span>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }).join('');
  }

  function openTaskModal(task = null) {
    $('#task-modal-title').textContent = task ? 'Edit Task' : 'New Task';
    $('#task-id').value = task ? task.id : '';
    $('#task-title').value = task ? task.title : '';
    $('#task-priority').value = task ? task.priority : 'medium';
    $('#task-category').value = task ? task.category : 'work';
    $('#task-time').value = task ? (task.scheduledTime || '') : '';
    $('#task-duration').value = task ? (task.duration || 30) : 30;
    $('#task-create-alarm').checked = false;
    $('#task-alarm-opt-wrap').classList.toggle('hidden', Boolean(task));

    $('#task-modal').classList.remove('hidden');
    $('#task-title').focus();
  }

  /* ---------------- Focus Timer ---------------- */
  function setTimerMode(mode, customMinutes = null) {
    timerState.running = false;
    timerState.endAt = null;
    timerState.mode = mode;

    let mins = state.settings.focusMinutes;
    if (mode === 'short') mins = state.settings.shortBreakMinutes;
    if (mode === 'long') mins = state.settings.longBreakMinutes;
    if (customMinutes !== null) mins = Math.max(1, Math.min(180, Number(customMinutes) || 25));

    timerState.totalMs = mins * 60 * 1000;
    timerState.remainingMs = timerState.totalMs;
    $('#custom-focus-mins').value = mins;

    $$('.mode-tab').forEach((btn) => btn.classList.toggle('active', btn.dataset.mode === mode));
    updateTimerDisplay();
  }

  function updateTimerDisplay() {
    $('#timer-display').textContent = formatMMSS(timerState.remainingMs);
    const modeNames = { focus: 'Focus Session', short: 'Short Break', long: 'Long Break' };
    $('#timer-mode-label').textContent = modeNames[timerState.mode];
    $('#timer-cycle-label').textContent = `Cycle ${timerState.cycle} of 4`;

    const ratio = timerState.totalMs > 0 ? Math.max(0, Math.min(1, timerState.remainingMs / timerState.totalMs)) : 0;
    const offset = RING_CIRCUMFERENCE * (1 - ratio);
    const ring = $('#timer-progress-ring');
    ring.style.strokeDasharray = String(RING_CIRCUMFERENCE);
    ring.style.strokeDashoffset = String(offset);
    ring.classList.toggle('break-mode', timerState.mode !== 'focus');

    $('#timer-play-icon').classList.toggle('hidden', timerState.running);
    $('#timer-pause-icon').classList.toggle('hidden', !timerState.running);
    $('#timer-toggle-label').textContent = timerState.running ? 'Pause' : (timerState.remainingMs < timerState.totalMs ? 'Resume' : 'Start');
  }

  function toggleTimer() {
    window.soundEngine.ensureContext();
    if (timerState.running) {
      timerState.remainingMs = Math.max(0, timerState.endAt - Date.now());
      timerState.running = false;
      timerState.endAt = null;
    } else {
      if (timerState.remainingMs <= 0) {
        timerState.remainingMs = timerState.totalMs;
      }
      timerState.endAt = Date.now() + timerState.remainingMs;
      timerState.running = true;
      if (timerState.mode === 'focus' && state.blocker.autoWithFocus && !state.blocker.enabled) {
        setShieldEnabled(true, true);
      }
    }
    updateTimerDisplay();
    updateClockUI();
    updateWakeLock();
  }

  function completeFocusPhase() {
    timerState.running = false;
    timerState.endAt = null;
    timerState.remainingMs = 0;

    window.soundEngine.playFocusComplete(state.settings.defaultTone, state.settings.volume / 100);

    if (timerState.mode === 'focus') {
      const mins = Math.max(1, Math.round(timerState.totalMs / 60000));
      let label = 'Focus session';
      if (timerState.linkedTaskId) {
        const task = state.tasks.find((t) => t.id === timerState.linkedTaskId);
        if (task) {
          label = task.title;
          task.pomodoros = (task.pomodoros || 0) + 1;
        }
      }
      state.focusHistory.push({
        id: uid('ses'),
        date: todayKey(),
        minutes: mins,
        label,
        completedAt: new Date().toISOString(),
      });
      saveState();
      toast(`Focus session complete! (+${mins}m logged)`);
      sendNotification('Focus Session Complete', `${label} — time for a break!`);

      if (timerState.cycle >= 4) {
        timerState.cycle = 1;
        setTimerMode('long');
      } else {
        timerState.cycle += 1;
        setTimerMode('short');
      }
    } else {
      toast('Break finished — ready to focus again!');
      sendNotification('Break Complete', 'Time to start your next focus session.');
      setTimerMode('focus');
    }

    if (state.settings.autoStart) {
      toggleTimer();
    }
    renderFocusView();
    renderDashboard();
  }

  /* ---------------- Distraction Blocker ---------------- */
  function setShieldEnabled(nextState, quiet = false) {
    state.blocker.enabled = Boolean(nextState);
    if (state.blocker.enabled) {
      shieldStartedAt = Date.now();
      tabAwayAt = null;
      if (!quiet) toast('Focus Shield enabled — stay locked in!');
    } else {
      shieldStartedAt = null;
      tabAwayAt = null;
      if (!quiet) toast('Focus Shield paused.', 'warn');
    }
    saveState();
    syncNativeBlocker();
    renderBlocker();
    updateClockUI();
  }

  function requestToggleShield() {
    if (state.blocker.enabled) {
      if (state.blocker.strictMode) {
        $('#strict-pledge-input').value = '';
        $('#btn-strict-confirm').disabled = true;
        $('#strict-modal').classList.remove('hidden');
        setTimeout(() => $('#strict-pledge-input').focus(), 40);
        return;
      }
      setShieldEnabled(false);
    } else {
      window.soundEngine.ensureContext();
      setShieldEnabled(true);
    }
  }

  function cleanDomain(raw) {
    return raw.trim()
      .replace(/^https?:\/\//i, '')
      .replace(/^www\./i, '')
      .split('/')[0]
      .toLowerCase();
  }

  function generateBlockerScript() {
    const mins = Math.max(5, Math.min(480, Number($('#os-block-duration')?.value) || state.settings.focusMinutes || 25));
    const activeItems = state.blocker.items.filter((i) => i.enabled);
    const sites = activeItems.filter((i) => i.type === 'site').map((i) => cleanDomain(i.target)).filter(Boolean);
    const apps = activeItems.filter((i) => i.type === 'app').map((i) => i.target.replace(/\.exe$/i, '').trim()).filter(Boolean);

    const hostsLines = sites.flatMap((d) => [`127.0.0.1 ${d} # ChronoFlow`, `127.0.0.1 www.${d} # ChronoFlow`]);
    const appsArray = apps.length ? apps.map((a) => `"${a.replace(/"/g, '')}"`).join(', ') : '';
    const sitesArray = hostsLines.length ? hostsLines.map((l) => `  "${l}"`).join(',\n') : '';

    return `# ChronoFlow Windows Companion Distraction Blocker
# Generated from your active blocklist (${sites.length} websites, ${apps.length} apps)
# Run in PowerShell as Administrator. Press Ctrl+C anytime to stop & restore.

$DurationMinutes = ${mins}
$HostsPath = "$env:SystemRoot\\System32\\drivers\\etc\\hosts"
$BlockedApps = @(${appsArray})
$HostEntries = @(
${sitesArray}
)

if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]"Administrator")) {
  Write-Warning "Please run this script in PowerShell as Administrator to apply website blocks."
  exit 1
}

function Restore-Hosts {
  if (Test-Path $HostsPath) {
    $clean = @(Get-Content $HostsPath -ErrorAction SilentlyContinue) | Where-Object { $_ -notmatch "# ChronoFlow" }
    Set-Content -Path $HostsPath -Value $clean -Encoding ASCII
    ipconfig /flushdns | Out-Null
    Write-Host "[ChronoFlow] Websites unblocked and DNS flushed." -ForegroundColor Green
  }
}

try {
  if ($HostEntries.Count -gt 0) {
    Restore-Hosts
    Add-Content -Path $HostsPath -Value ($HostEntries -join "\`r\`n") -Encoding ASCII
    ipconfig /flushdns | Out-Null
    Write-Host "[ChronoFlow] Blocked $($HostEntries.Count / 2) websites for $DurationMinutes min." -ForegroundColor Cyan
  }

  $EndTime = (Get-Date).AddMinutes($DurationMinutes)
  Write-Host "[ChronoFlow] Focus Shield running until $($EndTime.ToString('HH:mm:ss')). Press Ctrl+C to end early." -ForegroundColor Yellow

  while ((Get-Date) -lt $EndTime) {
    foreach ($app in $BlockedApps) {
      $procs = Get-Process -Name $app -ErrorAction SilentlyContinue
      if ($procs) {
        $procs | ForEach-Object { $_.CloseMainWindow() | Out-Null }
        Start-Sleep -Milliseconds 400
        Get-Process -Name $app -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
        Write-Host "[ChronoFlow] Closed distracting app: $app" -ForegroundColor Magenta
      }
    }
    Start-Sleep -Seconds 3
  }
  Write-Host "[ChronoFlow] Focus session complete! Great work." -ForegroundColor Green
} finally {
  Restore-Hosts
}
`;
  }

  function generateUnblockScript() {
    return `# ChronoFlow Emergency Unblock Script (Run as Administrator)
$HostsPath = "$env:SystemRoot\\System32\\drivers\\etc\\hosts"
$clean = @(Get-Content $HostsPath -ErrorAction SilentlyContinue) | Where-Object { $_ -notmatch "# ChronoFlow" }
Set-Content -Path $HostsPath -Value $clean -Encoding ASCII
ipconfig /flushdns | Out-Null
Write-Host "[ChronoFlow] All ChronoFlow website blocks removed." -ForegroundColor Green
`;
  }

  function downloadTextFile(filename, content) {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function updateZenOverlay() {
    const activeTask = timerState.linkedTaskId
      ? state.tasks.find((t) => t.id === timerState.linkedTaskId)
      : null;
    $('#zen-timer-display').textContent = formatMMSS(timerState.remainingMs);
    $('#zen-task-label').textContent = activeTask ? activeTask.title : (state.blocker.enabled ? 'Deep Focus Mode' : 'Focus Shield Paused');
    const streak = state.blocker.enabled && shieldStartedAt ? formatMMSS(Date.now() - shieldStartedAt) : '00:00';
    $('#zen-streak-stat').textContent = `Streak: ${streak}`;
    const activeBlocked = state.blocker.items.filter((i) => i.enabled);
    $('#zen-blocked-stat').textContent = `${activeBlocked.length} distraction${activeBlocked.length === 1 ? '' : 's'} blocked`;
    const todaySlips = state.blocker.slips.filter((s) => s.date === todayKey()).length;
    $('#zen-slips-stat').textContent = `${todaySlips} slip${todaySlips === 1 ? '' : 's'}`;
    $('#btn-zen-timer-toggle').textContent = timerState.running ? 'Pause Focus Timer' : 'Start Focus Timer';

    $('#zen-blocked-pills').innerHTML = activeBlocked.slice(0, 8)
      .map((i) => `<span class="zen-pill">${escapeHtml(i.target)}</span>`).join('') +
      (activeBlocked.length > 8 ? `<span class="zen-pill">+${activeBlocked.length - 8} more</span>` : '');
  }

  function renderBlocker() {
    const isOn = Boolean(state.blocker.enabled);
    const hero = $('#shield-hero');
    hero.classList.toggle('active', isOn);
    $('#shield-state-eyebrow').textContent = isOn ? 'FOCUS SHIELD ACTIVE' : 'FOCUS SHIELD OFF';
    $('#shield-hero-title').textContent = isOn ? 'Distraction Shield Engaged' : 'Distraction Blocker Ready';
    $('#shield-hero-sub').textContent = isOn
      ? (nativeBridge
          ? 'Native Android Focus Shield is monitoring foreground apps. Stay locked in!'
          : 'Browser tab & window detection is live (warns & logs slips if you leave ChronoFlow). For hard OS-level blocking on Windows, download the .ps1 script below; on Android, install the APK.')
      : (nativeBridge
          ? 'Enable Focus Shield to block distracting Android apps automatically (grant Usage Access & Display Over Apps above).'
          : 'Enable Focus Shield to detect tab/window switches and log slips. Note: browsers cannot block other apps directly — use the Windows .ps1 script below or the Android APK for hard blocking.');
    const btnToggle = $('#btn-shield-toggle');
    btnToggle.textContent = isOn ? (state.blocker.strictMode ? 'Unlock Shield' : 'Disable Shield') : 'Enable Shield';
    btnToggle.className = isOn ? 'btn btn-danger-outline' : 'btn btn-primary';

    // KPIs
    const activeItems = state.blocker.items.filter((i) => i.enabled);
    const siteCount = activeItems.filter((i) => i.type === 'site').length;
    const appCount = activeItems.filter((i) => i.type === 'app').length;
    $('#blk-kpi-count').textContent = String(activeItems.length);
    $('#blk-kpi-breakdown').textContent = `${siteCount} site${siteCount === 1 ? '' : 's'} · ${appCount} app${appCount === 1 ? '' : 's'}`;
    $('#blk-kpi-streak').textContent = isOn && shieldStartedAt ? formatMMSS(Date.now() - shieldStartedAt) : '00:00';
    $('#blk-kpi-streak-sub').textContent = isOn ? 'Uninterrupted focus' : 'Shield is paused';

    const tk = todayKey();
    const todaySlips = state.blocker.slips.filter((s) => s.date === tk);
    const totalAwaySec = todaySlips.reduce((sum, s) => sum + (Number(s.awaySec) || 0), 0);
    $('#blk-kpi-slips').textContent = String(todaySlips.length);
    $('#blk-kpi-away').textContent = `${totalAwaySec}s total time away`;

    $('#blk-kpi-mode').textContent = state.blocker.strictMode ? 'Strict Lock' : 'Standard';
    $('#blk-kpi-mode-sub').textContent = state.blocker.strictMode ? 'Pledge required to unlock' : 'One-click toggle';

    // Option switches
    $('#blk-strict-mode').checked = Boolean(state.blocker.strictMode);
    $('#blk-auto-focus').checked = Boolean(state.blocker.autoWithFocus);
    $('#blk-tab-alert').checked = Boolean(state.blocker.tabAlert);

    // Blocklist items
    const listEl = $('#blocklist-items');
    if (state.blocker.items.length === 0) {
      listEl.innerHTML = `<div class="empty-state-sm">Your blocklist is empty. Add distracting sites or desktop apps above.</div>`;
    } else {
      listEl.innerHTML = state.blocker.items.map((item) => `
        <div class="blk-row ${item.enabled ? '' : 'disabled'}">
          <div class="blk-row-left">
            <span class="blk-type-badge ${item.type === 'app' ? 'app' : ''}">${item.type === 'app' ? 'App' : 'Site'}</span>
            <span class="blk-name">${escapeHtml(item.target)}</span>
            <span class="blk-cat-badge">${escapeHtml(item.category)}</span>
          </div>
          <div class="blk-row-right">
            <label class="switch" title="Toggle block entry">
              <input type="checkbox" data-blk-toggle="${item.id}" ${item.enabled ? 'checked' : ''} />
              <span class="slider"></span>
            </label>
            <button class="icon-btn danger" data-blk-delete="${item.id}" title="Remove entry" aria-label="Remove blocked item">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path></svg>
            </button>
          </div>
        </div>
      `).join('');
    }

    // Distraction slip log
    const slipEl = $('#slip-log');
    if (todaySlips.length === 0) {
      slipEl.innerHTML = `<div class="empty-state-sm">Zero distraction slips today — clean focus streak!</div>`;
    } else {
      slipEl.innerHTML = todaySlips.slice().reverse().map((s) => {
        const dt = new Date(s.timestamp);
        const tStr = formatHHMM(`${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`, state.settings.use24h);
        return `
          <div class="slip-item">
            <div>
              <strong>${escapeHtml(s.reason || 'Left ChronoFlow tab')}</strong>
              <div class="muted small mono">${tStr}</div>
            </div>
            <span class="mono" style="color:var(--rose-text);font-weight:700;">${s.awaySec}s away</span>
          </div>
        `;
      }).join('');
    }

    // Script preview
    const preview = $('#os-script-preview');
    if (preview) preview.textContent = generateBlockerScript();

    // Native Android permission bar (only inside Android APK WebView)
    const permBar = $('#native-perm-bar');
    if (permBar) {
      if (nativeBridge) {
        permBar.classList.remove('hidden');
        const hasUsage = typeof nativeBridge.hasUsageAccess === 'function' ? Boolean(nativeBridge.hasUsageAccess()) : false;
        const hasOverlay = typeof nativeBridge.hasOverlayPermission === 'function' ? Boolean(nativeBridge.hasOverlayPermission()) : false;
        const hasExact = typeof nativeBridge.hasExactAlarmPermission === 'function' ? Boolean(nativeBridge.hasExactAlarmPermission()) : true;

        const uBtn = $('#btn-native-usage-perm');
        uBtn.textContent = hasUsage ? 'Usage Access: Granted' : 'Grant Usage Access (Required)';
        uBtn.className = `native-perm-btn ${hasUsage ? 'granted' : 'needed'}`;

        const oBtn = $('#btn-native-overlay-perm');
        if (oBtn) {
          oBtn.textContent = hasOverlay ? 'Display Over Apps: Granted' : 'Grant Display Over Apps (Required)';
          oBtn.className = `native-perm-btn ${hasOverlay ? 'granted' : 'needed'}`;
        }

        const aBtn = $('#btn-native-alarm-perm');
        if (aBtn) {
          aBtn.textContent = hasExact ? 'Exact Alarms: Granted' : 'Grant Exact Alarms';
          aBtn.className = `native-perm-btn ${hasExact ? 'granted' : 'needed'}`;
        }
      } else {
        permBar.classList.add('hidden');
      }
    }
  }

  window.onNativePermissionsRefresh = () => {
    renderBlocker();
  };

  function handleTabLeave() {
    if (!state.blocker.enabled) return;
    if (!tabAwayAt) {
      tabAwayAt = Date.now();
      const now = Date.now();
      if (state.blocker.tabAlert && now - lastBlurAlertAt > 4000) {
        lastBlurAlertAt = now;
        window.soundEngine.playDistractionAlert(state.settings.volume / 100);
        if (navigator.vibrate) { try { navigator.vibrate([120, 80, 120]); } catch { /* noop */ } }
        sendNotification('Stay Focused! — ChronoFlow', 'Focus Shield is active. Come back to finish your session.');
      }
    }
  }

  function handleTabReturn() {
    if (!state.blocker.enabled || !tabAwayAt) return;
    const awaySec = Math.max(1, Math.round((Date.now() - tabAwayAt) / 1000));
    tabAwayAt = null;
    if (awaySec >= 2) {
      state.blocker.slips.push({
        id: uid('slp'),
        date: todayKey(),
        timestamp: new Date().toISOString(),
        awaySec,
        reason: 'Switched away during Focus Shield',
      });
      // Reset uninterrupted streak on return after significant distraction
      shieldStartedAt = Date.now();
      saveState();
      if (currentView === 'blocker') renderBlocker();
      toast(`Focus slip logged (${awaySec}s away). Streak reset — you've got this!`, 'warn');
    }
  }

  function renderFocusView() {
    // Populate linked task dropdown
    const sel = $('#focus-task-select');
    const prev = timerState.linkedTaskId;
    const activeTasks = state.tasks.filter((t) => !t.completed);
    sel.innerHTML = `<option value="">— No specific task —</option>` +
      activeTasks.map((t) => `<option value="${t.id}" ${t.id === prev ? 'selected' : ''}>${escapeHtml(t.title)}</option>`).join('');

    updateTimerDisplay();

    // 7-day trend chart
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = todayKey(d);
      const mins = state.focusHistory.filter((s) => s.date === key).reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);
      days.push({ label: DAY_NAMES[d.getDay()], mins, isToday: i === 0 });
    }
    const maxMins = Math.max(30, ...days.map((d) => d.mins));
    const weekTotal = days.reduce((sum, d) => sum + d.mins, 0);
    $('#focus-week-total').textContent = `${formatDurationLabel(weekTotal)} total`;

    $('#focus-week-chart').innerHTML = days.map((d) => {
      const hPct = Math.round((d.mins / maxMins) * 100);
      return `
        <div class="chart-col">
          <span class="chart-val mono">${d.mins > 0 ? d.mins : ''}</span>
          <div class="chart-bar-wrap">
            <div class="chart-bar ${d.isToday ? 'today' : ''}" style="height:${Math.max(4, hPct)}%" title="${d.label}: ${d.mins} min"></div>
          </div>
          <span class="chart-day">${d.label}</span>
        </div>
      `;
    }).join('');

    // Today's session log
    const tk = todayKey();
    const todayLogs = state.focusHistory.filter((s) => s.date === tk).slice().reverse();
    $('#focus-today-count').textContent = `${todayLogs.length} done`;
    const logEl = $('#focus-session-log');
    if (todayLogs.length === 0) {
      logEl.innerHTML = `<div class="empty-state-sm">Complete a focus session to log it here.</div>`;
    } else {
      logEl.innerHTML = todayLogs.map((s) => {
        const dt = new Date(s.completedAt);
        const tStr = formatHHMM(`${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`, state.settings.use24h);
        return `
          <div class="session-item">
            <span style="font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(s.label)}</span>
            <span class="mono small muted" style="flex-shrink:0;">${s.minutes}m · ${tStr}</span>
          </div>
        `;
      }).join('');
    }
  }

  /* ---------------- Stopwatch ---------------- */
  let swRafId = null;

  function getStopwatchMs() {
    if (swState.running) return swState.elapsedBefore + (performance.now() - swState.startedAt);
    return swState.elapsedBefore;
  }

  function renderStopwatchFrame() {
    const { main, ms } = formatStopwatch(getStopwatchMs());
    $('#sw-main').textContent = main;
    $('#sw-ms').textContent = ms;
    if (swState.running) {
      swRafId = requestAnimationFrame(renderStopwatchFrame);
    }
  }

  function updateStopwatchControls() {
    $('#sw-toggle-label').textContent = swState.running ? 'Pause' : (swState.elapsedBefore > 0 ? 'Resume' : 'Start');
    $('#btn-sw-lap').disabled = !swState.running;
    $('#btn-sw-reset').disabled = swState.running || swState.elapsedBefore === 0;
    $('#btn-sw-copy').disabled = swState.laps.length === 0;
    $('#nav-stopwatch-dot').hidden = !swState.running;
  }

  function renderLaps() {
    const body = $('#sw-laps-body');
    if (swState.laps.length === 0) {
      body.innerHTML = `<tr><td colspan="4" class="empty-cell">No laps recorded yet. Start the stopwatch and press Lap.</td></tr>`;
      return;
    }

    let minSplit = Infinity;
    let maxSplit = -Infinity;
    if (swState.laps.length >= 2) {
      swState.laps.forEach((l) => {
        if (l.splitMs < minSplit) minSplit = l.splitMs;
        if (l.splitMs > maxSplit) maxSplit = l.splitMs;
      });
    }

    body.innerHTML = swState.laps.slice().reverse().map((l) => {
      const sp = formatStopwatch(l.splitMs);
      const tot = formatStopwatch(l.totalMs);
      let tag = '';
      if (swState.laps.length >= 2 && l.splitMs === minSplit) tag = `<span class="lap-tag best">Fastest</span>`;
      else if (swState.laps.length >= 2 && l.splitMs === maxSplit) tag = `<span class="lap-tag worst">Slowest</span>`;
      return `
        <tr>
          <td class="mono" style="font-weight:700;">#${l.num}</td>
          <td class="mono">${sp.main}${sp.ms}</td>
          <td class="mono muted">${tot.main}${tot.ms}</td>
          <td>${tag}</td>
        </tr>
      `;
    }).join('');
  }

  /* ---------------- Settings ---------------- */
  function updateNotificationBanner() {
    const banner = $('#notif-banner');
    const statusTxt = $('#notif-status-text');
    const btnSet = $('#btn-settings-notif');
    if (!('Notification' in window)) {
      banner.classList.add('hidden');
      if (statusTxt) statusTxt.textContent = 'Not supported in this browser.';
      if (btnSet) btnSet.disabled = true;
      return;
    }
    const perm = Notification.permission;
    if (perm === 'granted') {
      banner.classList.add('hidden');
      if (statusTxt) statusTxt.textContent = 'Enabled — you will receive alerts.';
      if (btnSet) { btnSet.textContent = 'Enabled'; btnSet.disabled = true; }
    } else if (perm === 'denied') {
      banner.classList.remove('hidden');
      if (statusTxt) statusTxt.textContent = 'Blocked by browser settings.';
      if (btnSet) { btnSet.textContent = 'Blocked'; btnSet.disabled = true; }
    } else {
      banner.classList.remove('hidden');
      if (statusTxt) statusTxt.textContent = 'Not enabled yet.';
      if (btnSet) { btnSet.textContent = 'Enable'; btnSet.disabled = false; }
    }
  }

  function requestNotifPermission() {
    if (!('Notification' in window)) return;
    Notification.requestPermission().then((res) => {
      updateNotificationBanner();
      if (res === 'granted') toast('Browser notifications enabled!');
      else if (res === 'denied') toast('Notifications were blocked by the browser.', 'warn');
    });
  }

  function renderSettings() {
    $('#set-24h').checked = state.settings.use24h;
    $('#set-theme').value = state.settings.theme;
    $('#set-default-tone').value = state.settings.defaultTone;
    $('#set-volume').value = state.settings.volume;
    $('#set-volume-val').textContent = `${state.settings.volume}%`;
    $('#set-default-snooze').value = String(state.settings.defaultSnooze);
    $('#set-focus-min').value = state.settings.focusMinutes;
    $('#set-short-min').value = state.settings.shortBreakMinutes;
    $('#set-long-min').value = state.settings.longBreakMinutes;
    $('#set-auto-start').checked = Boolean(state.settings.autoStart);
    $('#set-wakelock').checked = Boolean(state.settings.keepAwake);
    const titleEl = $('#platform-status-title');
    const descEl = $('#platform-status-desc');
    if (nativeBridge) {
      titleEl.textContent = 'Native Android App Active';
      descEl.textContent = 'Real AlarmManager alarms & UsageStats app blocking bridge connected.';
    } else if (!('wakeLock' in navigator)) {
      $('#wakelock-status-text').textContent = 'Not supported in this browser.';
    }
    updateNotificationBanner();
  }

  /* ---------------- Event Binding ---------------- */
  function bindEvents() {
    // Nav tabs (sidebar + mobile + inline goto)
    $$('.nav-item, .mobile-nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    document.addEventListener('click', (e) => {
      const goto = e.target.closest('[data-goto]');
      if (goto) switchView(goto.dataset.goto);

      const closeModalBtn = e.target.closest('[data-close-modal]');
      if (closeModalBtn) {
        $(`#${closeModalBtn.dataset.closeModal}`).classList.add('hidden');
      }
    });

    // Close modals on backdrop click
    $$('.modal-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) bd.classList.add('hidden');
      });
    });

    // Theme & 24h toggle
    $('#btn-theme-toggle').addEventListener('click', () => {
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
      applyTheme(state.settings.theme);
      saveState();
    });
    $('#btn-format-toggle').addEventListener('click', () => {
      state.settings.use24h = !state.settings.use24h;
      saveState();
      updateClockUI();
      if (currentView === 'dashboard') renderDashboard();
      if (currentView === 'alarms') renderAlarms();
      if (currentView === 'tasks') renderTasks();
      if (currentView === 'settings') renderSettings();
      toast(`Switched to ${state.settings.use24h ? '24-hour' : '12-hour'} format.`);
    });

    // Topbar pills
    $('#topbar-alarm-pill').addEventListener('click', () => switchView('alarms'));
    $('#topbar-focus-pill').addEventListener('click', () => switchView('focus'));
    $('#topbar-shield-pill').addEventListener('click', () => switchView('blocker'));

    // Hero buttons
    $('#hero-new-alarm').addEventListener('click', () => {
      window.soundEngine.ensureContext();
      openAlarmModal(null);
    });
    $('#hero-start-focus').addEventListener('click', () => {
      switchView('focus');
      if (!timerState.running) toggleTimer();
    });
    $('#hero-test-alarm').addEventListener('click', () => {
      window.soundEngine.ensureContext();
      triggerAlarmRing({
        label: 'Test Alarm Preview',
        tone: state.settings.defaultTone,
        snoozeMinutes: state.settings.defaultSnooze,
        isTest: true,
      });
    });

    // Quick Focus Presets
    $$('[data-quick-focus]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const mins = Number(chip.dataset.quickFocus);
        const mode = mins <= 10 ? 'short' : 'focus';
        setTimerMode(mode, mins);
        switchView('focus');
        toggleTimer();
      });
    });

    // Dashboard Quick Add Task
    $('#dash-task-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('#dash-task-input');
      const title = input.value.trim();
      if (!title) return;
      state.tasks.unshift({
        id: uid('tsk'),
        title,
        priority: $('#dash-task-priority').value,
        category: 'work',
        scheduledTime: '',
        duration: 30,
        completed: false,
        pomodoros: 0,
        createdAt: Date.now(),
      });
      input.value = '';
      saveState();
      renderDashboard();
      updateClockUI();
      toast('Task added.');
    });

    // Alarms View actions
    $('#btn-open-alarm-modal').addEventListener('click', () => {
      window.soundEngine.ensureContext();
      openAlarmModal(null);
    });
    $('#btn-test-alarm').addEventListener('click', () => {
      window.soundEngine.ensureContext();
      triggerAlarmRing({
        label: 'Test Alarm Preview',
        tone: state.settings.defaultTone,
        snoozeMinutes: state.settings.defaultSnooze,
        isTest: true,
      });
    });
    $('#btn-cancel-snooze').addEventListener('click', () => {
      snoozeTarget = null;
      toast('Snooze cancelled.');
      updateClockUI();
    });
    $('#btn-enable-notif-banner').addEventListener('click', requestNotifPermission);

    // Day picker & shortcuts in Alarm Modal
    $$('#alarm-days-picker .day-btn').forEach((btn) => {
      btn.addEventListener('click', () => btn.classList.toggle('selected'));
    });
    $$('[data-days]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.days;
        const map = {
          none: [],
          weekdays: [1, 2, 3, 4, 5],
          weekends: [0, 6],
          daily: [0, 1, 2, 3, 4, 5, 6],
        };
        const set = map[preset] || [];
        $$('#alarm-days-picker .day-btn').forEach((d) => {
          d.classList.toggle('selected', set.includes(Number(d.dataset.day)));
        });
      });
    });
    $('#btn-modal-preview-tone').addEventListener('click', () => {
      window.soundEngine.playTone($('#alarm-tone').value, state.settings.volume / 100);
    });

    // Alarm Save
    $('#alarm-form').addEventListener('submit', (e) => {
      e.preventDefault();
      window.soundEngine.ensureContext();
      const id = $('#alarm-id').value;
      const time = $('#alarm-time').value;
      if (!time) return;
      const label = $('#alarm-label').value.trim() || 'Alarm';
      const tone = $('#alarm-tone').value;
      const snoozeMinutes = Number($('#alarm-snooze').value) || 5;
      const days = $$('#alarm-days-picker .day-btn.selected').map((b) => Number(b.dataset.day));

      if (id) {
        const existing = state.alarms.find((a) => a.id === id);
        if (existing) {
          Object.assign(existing, { time, label, tone, snoozeMinutes, days, enabled: true });
          toast('Alarm updated.');
        }
      } else {
        state.alarms.push({ id: uid('alm'), time, label, tone, snoozeMinutes, days, enabled: true });
        toast(`Alarm set for ${formatHHMM(time, state.settings.use24h)}.`);
      }

      saveState();
      syncNativeAlarms();
      $('#alarm-modal').classList.add('hidden');
      renderAlarms();
      renderDashboard();
      updateClockUI();
    });

    // Delegated Alarm / Task actions
    document.addEventListener('change', (e) => {
      const toggle = e.target.closest('[data-alarm-toggle]');
      if (toggle) {
        window.soundEngine.ensureContext();
        const alarm = state.alarms.find((a) => a.id === toggle.dataset.alarmToggle);
        if (alarm) {
          alarm.enabled = toggle.checked;
          saveState();
          syncNativeAlarms();
          renderAlarms();
          renderDashboard();
          updateClockUI();
        }
      }
      const blkToggle = e.target.closest('[data-blk-toggle]');
      if (blkToggle) {
        const item = state.blocker.items.find((i) => i.id === blkToggle.dataset.blkToggle);
        if (item) {
          item.enabled = blkToggle.checked;
          saveState();
          syncNativeBlocker();
          renderBlocker();
        }
      }
    });

    document.addEventListener('click', (e) => {
      // Alarm preview/edit/delete
      const prev = e.target.closest('[data-alarm-preview]');
      if (prev) window.soundEngine.playTone(prev.dataset.alarmPreview, state.settings.volume / 100);

      const editAlm = e.target.closest('[data-alarm-edit]');
      if (editAlm) {
        const alarm = state.alarms.find((a) => a.id === editAlm.dataset.alarmEdit);
        if (alarm) openAlarmModal(alarm);
      }

      const delAlm = e.target.closest('[data-alarm-delete]');
      if (delAlm) {
        state.alarms = state.alarms.filter((a) => a.id !== delAlm.dataset.alarmDelete);
        saveState();
        syncNativeAlarms();
        renderAlarms();
        renderDashboard();
        updateClockUI();
        toast('Alarm deleted.');
      }

      // Dashboard quick task toggle
      const dashTog = e.target.closest('[data-dash-toggle]');
      if (dashTog) {
        const t = state.tasks.find((item) => item.id === dashTog.dataset.dashToggle);
        if (t) {
          t.completed = !t.completed;
          saveState();
          renderDashboard();
          updateClockUI();
        }
      }

      // Task list actions
      const tTog = e.target.closest('[data-task-toggle]');
      if (tTog) {
        const t = state.tasks.find((item) => item.id === tTog.dataset.taskToggle);
        if (t) {
          t.completed = !t.completed;
          saveState();
          renderTasks();
          updateClockUI();
        }
      }

      const tFocus = e.target.closest('[data-task-focus]');
      if (tFocus) {
        const t = state.tasks.find((item) => item.id === tFocus.dataset.taskFocus);
        if (t) {
          timerState.linkedTaskId = t.id;
          const mins = t.duration && t.duration <= 90 ? t.duration : state.settings.focusMinutes;
          setTimerMode('focus', mins);
          switchView('focus');
          toggleTimer();
        }
      }

      const tEdit = e.target.closest('[data-task-edit]');
      if (tEdit) {
        const t = state.tasks.find((item) => item.id === tEdit.dataset.taskEdit);
        if (t) openTaskModal(t);
      }

      const tDel = e.target.closest('[data-task-delete]');
      if (tDel) {
        state.tasks = state.tasks.filter((item) => item.id !== tDel.dataset.taskDelete);
        saveState();
        renderTasks();
        updateClockUI();
        toast('Task deleted.');
      }

      const blkDel = e.target.closest('[data-blk-delete]');
      if (blkDel) {
        state.blocker.items = state.blocker.items.filter((i) => i.id !== blkDel.dataset.blkDelete);
        saveState();
        syncNativeBlocker();
        renderBlocker();
        toast('Removed from blocklist.');
      }

      const quickBlk = e.target.closest('[data-quick-blk]');
      if (quickBlk) {
        const [target, type, category] = quickBlk.dataset.quickBlk.split('|');
        const exists = state.blocker.items.some((i) => i.target.toLowerCase() === target.toLowerCase());
        if (exists) {
          toast(`${target} is already in your blocklist.`, 'warn');
        } else {
          state.blocker.items.unshift({ id: uid('blk'), target, type, category, enabled: true });
          saveState();
          syncNativeBlocker();
          renderBlocker();
          toast(`Added ${target} to blocklist.`);
        }
      }
    });

    // App Blocker Controls
    $('#btn-native-usage-perm')?.addEventListener('click', () => {
      nativeBridge?.openUsageAccessSettings?.();
    });
    $('#btn-native-overlay-perm')?.addEventListener('click', () => {
      nativeBridge?.openOverlaySettings?.();
    });
    $('#btn-native-alarm-perm')?.addEventListener('click', () => {
      nativeBridge?.openExactAlarmSettings?.();
    });
    $('#btn-shield-toggle').addEventListener('click', requestToggleShield);
    $('#btn-shield-zen').addEventListener('click', () => {
      if (!state.blocker.enabled) setShieldEnabled(true, true);
      updateZenOverlay();
      $('#zen-overlay').classList.remove('hidden');
      updateWakeLock();
    });
    $('#btn-zen-exit').addEventListener('click', () => {
      $('#zen-overlay').classList.add('hidden');
      updateWakeLock();
    });
    $('#btn-zen-timer-toggle').addEventListener('click', () => {
      toggleTimer();
      updateZenOverlay();
    });
    $('#blk-strict-mode').addEventListener('change', (e) => {
      state.blocker.strictMode = e.target.checked;
      saveState();
      syncNativeBlocker();
      renderBlocker();
    });
    $('#blk-auto-focus').addEventListener('change', (e) => {
      state.blocker.autoWithFocus = e.target.checked;
      saveState();
    });
    $('#blk-tab-alert').addEventListener('change', (e) => {
      state.blocker.tabAlert = e.target.checked;
      saveState();
    });
    $('#blocker-add-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('#blk-input-target');
      const raw = input.value.trim();
      if (!raw) return;
      const type = $('#blk-input-type').value;
      const category = $('#blk-input-cat').value;
      const target = type === 'site' ? cleanDomain(raw) : raw.replace(/\.exe$/i, '').trim();
      if (!target) return;
      const exists = state.blocker.items.some((i) => i.target.toLowerCase() === target.toLowerCase());
      if (exists) {
        toast(`${target} is already blocked.`, 'warn');
        return;
      }
      state.blocker.items.unshift({ id: uid('blk'), target, type, category, enabled: true });
      input.value = '';
      saveState();
      syncNativeBlocker();
      renderBlocker();
      toast(`Added ${target} to blocklist.`);
    });
    $('#btn-clear-slips').addEventListener('click', () => {
      state.blocker.slips = [];
      saveState();
      renderBlocker();
      toast('Distraction log cleared.');
    });
    $('#os-block-duration').addEventListener('change', () => {
      const preview = $('#os-script-preview');
      if (preview) preview.textContent = generateBlockerScript();
    });
    $('#btn-download-ps1').addEventListener('click', () => {
      downloadTextFile('chronoflow-blocker.ps1', generateBlockerScript());
      toast('Downloaded chronoflow-blocker.ps1');
    });
    $('#btn-download-unblock').addEventListener('click', () => {
      downloadTextFile('chronoflow-unblock.ps1', generateUnblockScript());
      toast('Downloaded chronoflow-unblock.ps1');
    });
    $('#btn-copy-ps1').addEventListener('click', () => {
      navigator.clipboard?.writeText(generateBlockerScript())
        .then(() => toast('PowerShell blocker script copied!'))
        .catch(() => toast('Could not copy script.', 'error'));
    });

    // Strict Mode Exit Challenge
    $('#strict-pledge-input').addEventListener('input', (e) => {
      $('#btn-strict-confirm').disabled = e.target.value.trim().toLowerCase() !== STRICT_PLEDGE.toLowerCase();
    });
    $('#strict-unlock-form').addEventListener('submit', (e) => {
      e.preventDefault();
      if ($('#strict-pledge-input').value.trim().toLowerCase() !== STRICT_PLEDGE.toLowerCase()) return;
      $('#strict-modal').classList.add('hidden');
      setShieldEnabled(false);
    });

    // Tab & window visibility detection for Focus Shield & Wake Lock re-acquire
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) handleTabLeave();
      else {
        handleTabReturn();
        updateWakeLock();
      }
    });
    window.addEventListener('blur', handleTabLeave);
    window.addEventListener('focus', () => {
      handleTabReturn();
      updateWakeLock();
    });

    // Wake Lock setting
    $('#set-wakelock').addEventListener('change', (e) => {
      state.settings.keepAwake = e.target.checked;
      saveState();
      updateWakeLock();
    });

    // PWA Install Prompt
    const triggerInstall = async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      $('#btn-install-pwa').classList.add('hidden');
      $('#btn-settings-install').classList.add('hidden');
      if (outcome === 'accepted') toast('ChronoFlow installed!');
    };
    $('#btn-install-pwa').addEventListener('click', triggerInstall);
    $('#btn-settings-install').addEventListener('click', triggerInstall);
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      $('#btn-install-pwa').classList.remove('hidden');
      $('#btn-settings-install').classList.remove('hidden');
    });
    window.addEventListener('appinstalled', () => {
      $('#btn-install-pwa').classList.add('hidden');
      $('#btn-settings-install').classList.add('hidden');
      toast('ChronoFlow added to your Home Screen!');
    });

    // Ringing Overlay Buttons
    $('#btn-ring-dismiss').addEventListener('click', dismissRingingAlarm);
    $('#btn-ring-snooze').addEventListener('click', snoozeRingingAlarm);

    // Tasks View Controls
    $('#btn-open-task-modal').addEventListener('click', () => openTaskModal(null));
    $$('[data-task-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        taskViewMode = btn.dataset.taskMode;
        $$('[data-task-mode]').forEach((b) => b.classList.toggle('active', b === btn));
        renderTasks();
      });
    });
    $('#task-search').addEventListener('input', (e) => {
      taskFilters.search = e.target.value;
      renderTasks();
    });
    $$('#task-status-filters .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        taskFilters.status = chip.dataset.status;
        $$('#task-status-filters .chip').forEach((c) => c.classList.toggle('active', c === chip));
        renderTasks();
      });
    });
    $('#task-category-filter').addEventListener('change', (e) => {
      taskFilters.category = e.target.value;
      renderTasks();
    });
    $('#task-priority-filter').addEventListener('change', (e) => {
      taskFilters.priority = e.target.value;
      renderTasks();
    });
    $('#btn-clear-completed').addEventListener('click', () => {
      const before = state.tasks.length;
      state.tasks = state.tasks.filter((t) => !t.completed);
      const removed = before - state.tasks.length;
      saveState();
      renderTasks();
      updateClockUI();
      toast(removed ? `Cleared ${removed} completed task${removed === 1 ? '' : 's'}.` : 'No completed tasks to clear.');
    });

    // Task Modal Submit
    $('#task-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = $('#task-id').value;
      const title = $('#task-title').value.trim();
      if (!title) return;
      const priority = $('#task-priority').value;
      const category = $('#task-category').value;
      const scheduledTime = $('#task-time').value;
      const duration = Math.max(5, Math.min(480, Number($('#task-duration').value) || 30));
      const createAlarm = $('#task-create-alarm').checked;

      if (id) {
        const existing = state.tasks.find((t) => t.id === id);
        if (existing) {
          Object.assign(existing, { title, priority, category, scheduledTime, duration });
          toast('Task updated.');
        }
      } else {
        state.tasks.unshift({
          id: uid('tsk'),
          title,
          priority,
          category,
          scheduledTime,
          duration,
          completed: false,
          pomodoros: 0,
          createdAt: Date.now(),
        });
        if (createAlarm && scheduledTime) {
          state.alarms.push({
            id: uid('alm'),
            time: scheduledTime,
            label: title,
            days: [],
            tone: state.settings.defaultTone,
            snoozeMinutes: state.settings.defaultSnooze,
            enabled: true,
          });
          toast(`Task saved & alarm set for ${formatHHMM(scheduledTime, state.settings.use24h)}.`);
        } else {
          toast('Task created.');
        }
      }

      saveState();
      $('#task-modal').classList.add('hidden');
      renderTasks();
      renderDashboard();
      updateClockUI();
    });

    // Focus Timer Controls
    $$('.mode-tab').forEach((btn) => {
      btn.addEventListener('click', () => setTimerMode(btn.dataset.mode));
    });
    $('#btn-timer-toggle').addEventListener('click', toggleTimer);
    $('#btn-timer-reset').addEventListener('click', () => {
      timerState.running = false;
      timerState.endAt = null;
      timerState.remainingMs = timerState.totalMs;
      updateTimerDisplay();
      updateClockUI();
    });
    $('#btn-timer-skip').addEventListener('click', completeFocusPhase);
    $('#focus-task-select').addEventListener('change', (e) => {
      timerState.linkedTaskId = e.target.value;
    });
    $('#btn-apply-custom-timer').addEventListener('click', () => {
      const val = Number($('#custom-focus-mins').value);
      if (val >= 1 && val <= 180) {
        setTimerMode(timerState.mode, val);
        toast(`Timer set to ${val} minutes.`);
      }
    });

    // Stopwatch Controls
    $('#btn-sw-toggle').addEventListener('click', () => {
      if (swState.running) {
        swState.elapsedBefore = getStopwatchMs();
        swState.running = false;
        if (swRafId) cancelAnimationFrame(swRafId);
      } else {
        swState.startedAt = performance.now();
        swState.running = true;
        renderStopwatchFrame();
      }
      updateStopwatchControls();
    });

    $('#btn-sw-lap').addEventListener('click', () => {
      if (!swState.running) return;
      const totalMs = getStopwatchMs();
      const prevTotal = swState.laps.length ? swState.laps[swState.laps.length - 1].totalMs : 0;
      swState.laps.push({ num: swState.laps.length + 1, splitMs: totalMs - prevTotal, totalMs });
      renderLaps();
      updateStopwatchControls();
    });

    $('#btn-sw-reset').addEventListener('click', () => {
      swState.running = false;
      swState.elapsedBefore = 0;
      swState.laps = [];
      if (swRafId) cancelAnimationFrame(swRafId);
      $('#sw-main').textContent = '00:00';
      $('#sw-ms').textContent = '.00';
      renderLaps();
      updateStopwatchControls();
    });

    $('#btn-sw-copy').addEventListener('click', () => {
      const lines = swState.laps.map((l) => {
        const sp = formatStopwatch(l.splitMs);
        const tot = formatStopwatch(l.totalMs);
        return `Lap ${l.num}: Split ${sp.main}${sp.ms} | Total ${tot.main}${tot.ms}`;
      }).join('\n');
      navigator.clipboard?.writeText(lines)
        .then(() => toast('Laps copied to clipboard!'))
        .catch(() => toast('Could not copy laps.', 'error'));
    });

    // Settings Controls
    $('#set-24h').addEventListener('change', (e) => {
      state.settings.use24h = e.target.checked;
      saveState();
      updateClockUI();
    });
    $('#set-theme').addEventListener('change', (e) => {
      state.settings.theme = e.target.value;
      applyTheme(state.settings.theme);
      saveState();
    });
    $('#btn-settings-notif').addEventListener('click', requestNotifPermission);
    $('#set-default-tone').addEventListener('change', (e) => {
      state.settings.defaultTone = e.target.value;
      saveState();
    });
    $('#btn-settings-preview-tone').addEventListener('click', () => {
      window.soundEngine.playTone(state.settings.defaultTone, state.settings.volume / 100);
    });
    $('#set-volume').addEventListener('input', (e) => {
      state.settings.volume = Number(e.target.value);
      $('#set-volume-val').textContent = `${state.settings.volume}%`;
      saveState();
    });
    $('#set-default-snooze').addEventListener('change', (e) => {
      state.settings.defaultSnooze = Number(e.target.value);
      saveState();
    });
    $('#set-focus-min').addEventListener('change', (e) => {
      state.settings.focusMinutes = Math.max(1, Math.min(180, Number(e.target.value) || 25));
      saveState();
      if (timerState.mode === 'focus' && !timerState.running) setTimerMode('focus');
    });
    $('#set-short-min').addEventListener('change', (e) => {
      state.settings.shortBreakMinutes = Math.max(1, Math.min(60, Number(e.target.value) || 5));
      saveState();
      if (timerState.mode === 'short' && !timerState.running) setTimerMode('short');
    });
    $('#set-long-min').addEventListener('change', (e) => {
      state.settings.longBreakMinutes = Math.max(1, Math.min(90, Number(e.target.value) || 15));
      saveState();
      if (timerState.mode === 'long' && !timerState.running) setTimerMode('long');
    });
    $('#set-auto-start').addEventListener('change', (e) => {
      state.settings.autoStart = e.target.checked;
      saveState();
    });

    // Export / Import / Reset
    $('#btn-export-data').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `chronoflow-backup-${todayKey()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Backup exported.');
    });

    $('#input-import-data').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = JSON.parse(String(reader.result));
          if (!imported || typeof imported !== 'object') throw new Error('Invalid JSON');
          const defaults = createDefaultState();
          state = {
            settings: { ...defaults.settings, ...(imported.settings || {}) },
            alarms: Array.isArray(imported.alarms) ? imported.alarms : [],
            tasks: Array.isArray(imported.tasks) ? imported.tasks : [],
            focusHistory: Array.isArray(imported.focusHistory) ? imported.focusHistory : [],
            blocker: imported.blocker ? { ...defaults.blocker, ...imported.blocker } : defaults.blocker,
          };
          saveState();
          applyTheme(state.settings.theme);
          renderDashboard();
          renderAlarms();
          renderTasks();
          renderFocusView();
          renderBlocker();
          renderSettings();
          updateClockUI();
          toast('Backup imported successfully!');
        } catch {
          toast('Invalid backup file.', 'error');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    $('#btn-reset-data').addEventListener('click', () => {
      if (!window.confirm('Reset all ChronoFlow alarms, tasks, settings, and focus history to defaults?')) return;
      state = createDefaultState();
      shieldStartedAt = null;
      tabAwayAt = null;
      saveState();
      applyTheme(state.settings.theme);
      setTimerMode('focus');
      renderDashboard();
      renderAlarms();
      renderTasks();
      renderFocusView();
      renderBlocker();
      renderSettings();
      updateClockUI();
      toast('All data reset to defaults.', 'warn');
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        $$('.modal-backdrop:not(.hidden)').forEach((m) => m.classList.add('hidden'));
        $('#zen-overlay').classList.add('hidden');
      }
      const tag = document.activeElement?.tagName;
      if (e.code === 'Space' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && tag !== 'BUTTON') {
        if (currentView === 'stopwatch') {
          e.preventDefault();
          $('#btn-sw-toggle').click();
        } else if (currentView === 'focus') {
          e.preventDefault();
          toggleTimer();
        }
      }
    });
  }

  /* ---------------- Boot ---------------- */
  function registerServiceWorker() {
    if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function init() {
    applyTheme(state.settings.theme);
    bindEvents();
    setTimerMode('focus');
    renderDashboard();
    renderAlarms();
    renderTasks();
    renderFocusView();
    renderBlocker();
    renderSettings();
    updateStopwatchControls();
    updateClockUI();
    syncNativeAlarms();
    syncNativeBlocker();
    registerServiceWorker();

    // Honor home-screen shortcut ?view= parameter
    const startView = new URLSearchParams(window.location.search).get('view');
    if (startView && VIEW_TITLES[startView]) {
      switchView(startView);
    }

    setInterval(updateClockUI, 250);
  }

  init();
})();
