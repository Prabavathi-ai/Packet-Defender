// main.js - Bootstrap, UI overlays, input listeners, and responsive canvas mapping

import { Game } from "./game.js";
import { LEVELS } from "./levels.js";

const canvas = document.getElementById("gameCanvas");
const menuOverlay = document.getElementById("menuOverlay");
const pauseOverlay = document.getElementById("pauseOverlay");
const levelCompleteOverlay = document.getElementById("levelCompleteOverlay");
const gameOverOverlay = document.getElementById("gameOverOverlay");
const victoryOverlay = document.getElementById("victoryOverlay");

const levelGrid = document.getElementById("levelGrid");
const muteBtn = document.getElementById("muteBtn");
const pauseBtn = document.getElementById("pauseBtn");

const startBtn = document.getElementById("startBtn");
const resumeBtn = document.getElementById("resumeBtn");
const restartBtn = document.getElementById("restartBtn");
const menuBtn = document.getElementById("menuBtn");
const nextLevelBtn = document.getElementById("nextLevelBtn");
const replayLevelBtn = document.getElementById("replayLevelBtn");
const completeMenuBtn = document.getElementById("completeMenuBtn");
const retryBtn = document.getElementById("retryBtn");
const overMenuBtn = document.getElementById("overMenuBtn");
const playAgainBtn = document.getElementById("playAgainBtn");
const victoryMenuBtn = document.getElementById("victoryMenuBtn");

const completeTitle = document.getElementById("completeTitle");
const completeStats = document.getElementById("completeStats");
const gameOverStats = document.getElementById("gameOverStats");
const victoryStats = document.getElementById("victoryStats");

let selectedLevelId = 1;

function renderStats(container, info) {
  container.innerHTML = `
    <div class="stat-box">
      <div class="label">SCORE</div>
      <div class="value">${info.score}</div>
    </div>
    <div class="stat-box">
      <div class="label">INTEGRITY</div>
      <div class="value">${info.integrity}%</div>
    </div>
    <div class="stat-box">
      <div class="label">NEUTRALIZED</div>
      <div class="value">${info.destroyed}</div>
    </div>
    <div class="stat-box">
      <div class="label">SAFE PASSED</div>
      <div class="value">${info.safeSaved}</div>
    </div>
  `;
}

function renderLevelCards(unlockedLevel) {
  levelGrid.innerHTML = "";
  for (const lvl of LEVELS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "level-card" + (lvl.id === selectedLevelId ? " selected" : "");
    btn.innerHTML = `
      <div class="lvl-num">${lvl.code}</div>
      <div class="lvl-name">${lvl.name}</div>
      <div class="lvl-badge">${lvl.id <= unlockedLevel ? "READY" : "UNLOCKED"}</div>
    `;
    btn.addEventListener("click", () => {
      selectedLevelId = lvl.id;
      renderLevelCards(unlockedLevel);
    });
    levelGrid.appendChild(btn);
  }
}

function showOnly(targetOverlay) {
  [menuOverlay, pauseOverlay, levelCompleteOverlay, gameOverOverlay, victoryOverlay].forEach(
    (el) => el.classList.toggle("visible", el === targetOverlay)
  );
}

const game = new Game(canvas, {
  onStateChange(state, info) {
    pauseBtn.classList.toggle("hidden", state !== "PLAYING" && state !== "PAUSED");
    pauseBtn.textContent = state === "PAUSED" ? "RESUME" : "PAUSE";

    if (state === "MENU") {
      renderLevelCards(info.unlockedLevel);
      showOnly(menuOverlay);
    } else if (state === "PLAYING") {
      showOnly(null);
    } else if (state === "PAUSED") {
      showOnly(pauseOverlay);
    } else if (state === "LEVEL_COMPLETE") {
      completeTitle.textContent = `${info.level.code} CLEARED`;
      renderStats(completeStats, info);
      showOnly(levelCompleteOverlay);
    } else if (state === "GAME_OVER") {
      renderStats(gameOverStats, info);
      showOnly(gameOverOverlay);
    } else if (state === "VICTORY") {
      renderStats(victoryStats, info);
      showOnly(victoryOverlay);
    }
  },
});

// UI Button Bindings
startBtn.addEventListener("click", () => game.startLevel(selectedLevelId, false));
resumeBtn.addEventListener("click", () => game.togglePause());
restartBtn.addEventListener("click", () => game.startLevel(game.currentLevel.id, false));
menuBtn.addEventListener("click", () => game.goToMenu());
nextLevelBtn.addEventListener("click", () => {
  const nextId = Math.min(LEVELS.length, game.currentLevel.id + 1);
  selectedLevelId = nextId;
  game.startLevel(nextId, true);
});
replayLevelBtn.addEventListener("click", () => game.startLevel(game.currentLevel.id, false));
completeMenuBtn.addEventListener("click", () => game.goToMenu());
retryBtn.addEventListener("click", () => game.startLevel(game.currentLevel.id, false));
overMenuBtn.addEventListener("click", () => game.goToMenu());
playAgainBtn.addEventListener("click", () => {
  selectedLevelId = 1;
  game.startLevel(1, false);
});
victoryMenuBtn.addEventListener("click", () => game.goToMenu());

pauseBtn.addEventListener("click", () => game.togglePause());
muteBtn.addEventListener("click", () => {
  const muted = game.toggleMute();
  muteBtn.textContent = muted ? "SFX: OFF" : "SFX: ON";
});

// Keyboard controls
window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    e.preventDefault();
  }
  if (key === "arrowleft" || key === "a") game.input.left = true;
  if (key === "arrowright" || key === "d") game.input.right = true;
  if (key === "arrowup" || key === "w") game.input.up = true;
  if (key === "arrowdown" || key === "s") game.input.down = true;
  if (key === " ") game.input.fire = true;
  if (key === "e" || key === "shift") game.triggerEmp();
  if (key === "p" || key === "escape") game.togglePause();
  if (key === "m") {
    const muted = game.toggleMute();
    muteBtn.textContent = muted ? "SFX: OFF" : "SFX: ON";
  }
});

window.addEventListener("keyup", (e) => {
  const key = e.key.toLowerCase();
  if (key === "arrowleft" || key === "a") game.input.left = false;
  if (key === "arrowright" || key === "d") game.input.right = false;
  if (key === "arrowup" || key === "w") game.input.up = false;
  if (key === "arrowdown" || key === "s") game.input.down = false;
  if (key === " ") game.input.fire = false;
});

// Pointer / Touch controls mapped accurately to 1280x720 logical coordinates
function mapPointerToCanvas(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * canvas.width,
    y: ((clientY - rect.top) / rect.height) * canvas.height,
  };
}

canvas.addEventListener("pointerdown", (e) => {
  const pt = mapPointerToCanvas(e.clientX, e.clientY);
  game.pointer.active = true;
  game.pointer.down = true;
  game.pointer.x = pt.x;
  game.pointer.y = pt.y;
});

canvas.addEventListener("pointermove", (e) => {
  if (!game.pointer.down && e.pointerType !== "mouse") return;
  const pt = mapPointerToCanvas(e.clientX, e.clientY);
  game.pointer.active = true;
  game.pointer.x = pt.x;
  game.pointer.y = pt.y;
});

window.addEventListener("pointerup", () => {
  game.pointer.down = false;
});

// Boot
renderLevelCards(game.unlockedLevel);
game.startLoop();
