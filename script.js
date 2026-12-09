
"use strict";

const $ = (id) => document.getElementById(id);

const arena = $("arena");
const target = $("target");
const startBtn = $("startBtn");
const againBtn = $("againBtn");
const modeSelect = $("mode");
const durationSelect = $("duration");
const sizeSelect = $("targetSize");

let running = false;
let timerId = null;
let deadline = 0;
let duration = 60;
let hits = 0;
let misses = 0;
let score = 0;
let reactionTotal = 0;
let lastSpawn = 0;
let targetSize = 56;
let sessionId = 0;

function getMode() {
  return modeSelect.value;
}

function modeLabel(mode) {
  const labels = {
    flick: "FLICK SHOTS",
    precision: "PRECISION",
    speed: "SPEED TARGETS"
  };
  return labels[mode] || "FLICK SHOTS";
}

function updateAccuracy() {
  const shots = hits + misses;
  const accuracy = shots ? Math.round((hits / shots) * 100) : 0;

  $("accuracy").innerHTML =
    `${accuracy}<span class="unit">%</span>`;

  $("totalScore").textContent = score;
  $("hits").textContent = hits;

  $("reaction").innerHTML = hits
    ? `${Math.round(reactionTotal / hits)}<span class="unit">ms</span>`
    : `—<span class="unit">ms</span>`;

  $("roundHits").textContent = hits;
  $("roundMisses").textContent = misses;
}

function getTargetSize() {
  const sizes = {
    large: 76,
    medium: 56,
    small: 36
  };
  return sizes[sizeSelect.value] || 56;
}

function placeTarget() {
  if (!running) return;

  const bounds = arena.getBoundingClientRect();
  const margin = targetSize / 2 + 12;

  const minX = margin;
  const maxX = Math.max(minX, bounds.width - margin);
  const minY = 48 + targetSize / 2;
  const maxY = Math.max(
    minY,
    bounds.height - 45 - targetSize / 2
  );

  let x = minX + Math.random() * (maxX - minX);
  let y = minY + Math.random() * (maxY - minY);

  // Precision mode favors a smaller target near the center.
  if (getMode() === "precision") {
    const centerX = bounds.width / 2;
    const centerY = bounds.height / 2;

    x = centerX + (Math.random() - 0.5) * bounds.width * 0.55;
    y = centerY + (Math.random() - 0.5) * bounds.height * 0.45;

    x = Math.max(minX, Math.min(maxX, x));
    y = Math.max(minY, Math.min(maxY, y));
  }

  target.style.left = `${x}px`;
  target.style.top = `${y}px`;
  target.style.width = `${targetSize}px`;
  target.style.height = `${targetSize}px`;
  target.style.display = "flex";

  // Restart the appearance animation.
  target.style.animation = "none";
  void target.offsetWidth;
  target.style.animation = "";
  lastSpawn = performance.now();
}

function startSession() {
  stopTimer();

  sessionId++;
  running = true;
  duration = Number(durationSelect.value);
  targetSize = getTargetSize();

  hits = 0;
  misses = 0;
  score = 0;
  reactionTotal = 0;

  $("resultPanel").hidden = true;
  $("arenaMessage").hidden = true;
  $("arenaStatus").textContent = "SESSION ACTIVE";
  $("hudState").textContent = "LIVE TRAINING";
  $("hudMode").textContent = modeLabel(getMode());

  $("timeLeft").textContent = duration.toFixed(1);
  target.style.display = "none";
  startBtn.disabled = true;
  startBtn.textContent = "SESSION RUNNING";

  updateAccuracy();
  placeTarget();

  deadline = performance.now() + duration * 1000;
  const currentSession = sessionId;

  timerId = setInterval(() => {
    if (!running || currentSession !== sessionId) return;

    const remaining = Math.max(
      0,
      (deadline - performance.now()) / 1000
    );

    $("timeLeft").textContent = remaining.toFixed(1);

    if (remaining <= 0) {
      endSession();
    }
  }, 50);
}

function stopTimer() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function registerHit() {
  if (!running) return;

  const now = performance.now();
  const reaction = Math.max(0, now - lastSpawn);

  hits++;
  reactionTotal += reaction;

  // Precision mode awards more points for a successful hit.
  const points = getMode() === "precision" ? 150 : 100;
  score += points;

  updateAccuracy();
  placeTarget();
}

function registerMiss() {
  if (!running) return;

  misses++;
  updateAccuracy();

  // A miss does not move the target, allowing recovery.
}

function endSession() {
  if (!running) return;

  running = false;
  stopTimer();
  target.style.display = "none";

  $("arenaStatus").textContent = "SESSION COMPLETE";
  $("hudState").textContent = "TRAINING COMPLETE";
  $("timeLeft").textContent = "0.0";

  startBtn.disabled = false;
  startBtn.textContent = "▶ START SESSION";

  const shots = hits + misses;
  const accuracy = shots
    ? Math.round((hits / shots) * 100)
    : 0;

  const avgReaction = hits
    ? Math.round(reactionTotal / hits)
    : null;

  $("resultScore").textContent = score;
  $("resultAccuracy").textContent = `${accuracy}%`;
  $("resultHits").textContent = hits;
  $("resultReaction").textContent =
    avgReaction === null ? "—" : `${avgReaction} ms`;

  $("resultPanel").hidden = false;

  $("arenaMessage").hidden = false;
  $("arenaMessage").innerHTML = `
    <div class="message-cross">✓</div>
    <h3>SESSION COMPLETE</h3>
    <p>Score: ${score} · Accuracy: ${accuracy}% · Hits: ${hits}</p>
  `;

  $("resultPanel").scrollIntoView({
    behavior: "smooth",
    block: "nearest"
  });
}

target.addEventListener("click", (event) => {
  event.stopPropagation();
  registerHit();
});

arena.addEventListener("pointerdown", (event) => {
  if (!running) return;

  // Only count clicks on the arena background as misses.
  // Clicks inside the target are handled by the target listener.
  if (event.target === arena || event.target.classList.contains("arena-grid")) {
    registerMiss();
  }
});

startBtn.addEventListener("click", startSession);
againBtn.addEventListener("click", startSession);

modeSelect.addEventListener("change", () => {
  $("hudMode").textContent = modeLabel(getMode());
});

durationSelect.addEventListener("change", () => {
  if (!running) {
    $("timeLeft").textContent =
      Number(durationSelect.value).toFixed(1);
  }
});

sizeSelect.addEventListener("change", () => {
  if (!running) {
    targetSize = getTargetSize();
  }
});

// Keep targets inside the arena if the window is resized.
window.addEventListener("resize", () => {
  if (running) placeTarget();
});

// Initial dashboard state.
$("hudMode").textContent = modeLabel(getMode());
$("timeLeft").textContent = Number(durationSelect.value).toFixed(1);
updateAccuracy();
