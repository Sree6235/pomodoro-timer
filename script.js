// ── Config ──────────────────────────────────────────────────────────────────
const MODES = {
  pomodoro: { label: 'Focus Time',   minutes: 25 },
  short:    { label: 'Short Break',  minutes: 5  },
  long:     { label: 'Long Break',   minutes: 15 },
};

// ── State ────────────────────────────────────────────────────────────────────
let currentMode    = 'pomodoro';
let totalSeconds   = MODES.pomodoro.minutes * 60;
let remainingSeconds = totalSeconds;
let isRunning      = false;
let intervalId     = null;
let sessionCount   = 1;     // 1-4

// ── DOM Refs ─────────────────────────────────────────────────────────────────
const minutesEl   = document.getElementById('timer-minutes');
const secondsEl   = document.getElementById('timer-seconds');
const btnLabel    = document.getElementById('btn-label');
const sessionLabel= document.getElementById('session-label');
const sessionText = document.getElementById('session-text');
const timerCard   = document.querySelector('.timer-card');
const ringEl      = document.getElementById('ring-progress');

// ── Ring Setup ───────────────────────────────────────────────────────────────
const RADIUS       = 130;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

ringEl.style.strokeDasharray  = CIRCUMFERENCE;
ringEl.style.strokeDashoffset = 0;

function updateRing() {
  const progress = remainingSeconds / totalSeconds;
  const offset   = CIRCUMFERENCE * (1 - progress);
  ringEl.style.strokeDashoffset = offset;
}

// ── Display ──────────────────────────────────────────────────────────────────
function pad(n) { return String(n).padStart(2, '0'); }

function updateDisplay() {
  const m = Math.floor(remainingSeconds / 60);
  const s = remainingSeconds % 60;
  minutesEl.textContent = pad(m);
  secondsEl.textContent = pad(s);
  document.title = `${pad(m)}:${pad(s)} — Pomodoro`;
  updateRing();
}

// ── Timer Control ─────────────────────────────────────────────────────────────
function toggleTimer() {
  if (isRunning) {
    pauseTimer();
  } else {
    startTimer();
  }
}

function startTimer() {
  isRunning = true;
  btnLabel.textContent = 'Pause';
  timerCard.classList.add('running');

  intervalId = setInterval(() => {
    if (remainingSeconds <= 0) {
      clearInterval(intervalId);
      isRunning = false;
      timerCard.classList.remove('running');
      onTimerComplete();
      return;
    }
    remainingSeconds--;
    updateDisplay();
  }, 1000);
}

function pauseTimer() {
  isRunning = false;
  clearInterval(intervalId);
  btnLabel.textContent = 'Resume';
  timerCard.classList.remove('running');
}

function resetTimer() {
  clearInterval(intervalId);
  isRunning = false;
  remainingSeconds = totalSeconds;
  btnLabel.textContent = 'Start';
  timerCard.classList.remove('running');
  updateDisplay();
}

function skipSession() {
  clearInterval(intervalId);
  isRunning = false;
  timerCard.classList.remove('running');
  advanceSession();
}

// ── Session Advancement ───────────────────────────────────────────────────────
function advanceSession() {
  if (currentMode === 'pomodoro') {
    // Mark dot as completed
    const dot = document.getElementById(`dot-${sessionCount}`);
    if (dot) dot.classList.replace('active', 'completed');

    if (sessionCount < 4) {
      // Short break
      sessionCount++;
      setMode('short', false);
      showNotification('🎉 Great work! Take a short break.');
    } else {
      // Long break after 4 sessions
      sessionCount = 1;
      resetDots();
      setMode('long', false);
      showNotification('🏆 Four sessions done! Take a long break.');
    }
  } else {
    // After any break → back to pomodoro
    setMode('pomodoro', false);
    highlightDot();
    showNotification('🍅 Break over! Time to focus.');
  }
}

function onTimerComplete() {
  playSound();
  advanceSession();
  // Auto-start next session
  startTimer();
}

// ── Mode Switching ────────────────────────────────────────────────────────────
function setMode(mode, resetSession = true) {
  currentMode = mode;

  // Update tabs
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.getElementById(`tab-${mode}`).classList.add('active');

  // Update timer
  totalSeconds     = MODES[mode].minutes * 60;
  remainingSeconds = totalSeconds;
  sessionLabel.textContent = MODES[mode].label;

  if (resetSession) {
    sessionCount = 1;
    resetDots();
    highlightDot();
  }

  sessionText.textContent = `Session ${sessionCount} of 4`;
  btnLabel.textContent = 'Start';
  isRunning = false;
  timerCard.classList.remove('running');
  clearInterval(intervalId);
  updateDisplay();
}

// ── Session Dots ──────────────────────────────────────────────────────────────
function resetDots() {
  for (let i = 1; i <= 4; i++) {
    const d = document.getElementById(`dot-${i}`);
    d.classList.remove('active', 'completed');
  }
}

function highlightDot() {
  resetDots();
  const dot = document.getElementById(`dot-${sessionCount}`);
  if (dot) dot.classList.add('active');
  sessionText.textContent = `Session ${sessionCount} of 4`;
}

// ── Web Audio Notification Sound ──────────────────────────────────────────────
function playSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();

    // Play three pleasant ding tones
    const tones = [523.25, 659.25, 783.99]; // C5, E5, G5
    tones.forEach((freq, i) => {
      const osc   = ctx.createOscillator();
      const gain  = ctx.createGain();

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.type      = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.22);

      gain.gain.setValueAtTime(0, ctx.currentTime + i * 0.22);
      gain.gain.linearRampToValueAtTime(0.5, ctx.currentTime + i * 0.22 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.22 + 0.7);

      osc.start(ctx.currentTime + i * 0.22);
      osc.stop(ctx.currentTime + i * 0.22 + 0.7);
    });

    // Close context after sounds finish
    setTimeout(() => ctx.close(), 2200);
  } catch (e) {
    console.warn('Audio not available:', e);
  }
}

// ── Toast Notification ────────────────────────────────────────────────────────
let notifTimeout = null;

function showNotification(message) {
  // Remove existing
  const existing = document.querySelector('.notification');
  if (existing) existing.remove();
  clearTimeout(notifTimeout);

  const el = document.createElement('div');
  el.className = 'notification';
  el.textContent = message;
  document.body.appendChild(el);

  // Trigger animation
  requestAnimationFrame(() => {
    requestAnimationFrame(() => el.classList.add('show'));
  });

  notifTimeout = setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 600);
  }, 3500);
}

// ── Init ──────────────────────────────────────────────────────────────────────
updateDisplay();
highlightDot();
