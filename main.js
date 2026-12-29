// main.js - Bootstrap, futuristic menu navigation, settings, input mapping

import { Game } from "./game.js";
import { LEVELS } from "./levels.js";

const canvas = document.getElementById("gameCanvas");
const menuOverlay = document.getElementById("menuOverlay");
const pauseOverlay = document.getElementById("pauseOverlay");
const levelCompleteOverlay = document.getElementById("levelCompleteOverlay");
const gameOverOverlay = document.getElementById("gameOverOverlay");
const victoryOverlay = document.getElementById("victoryOverlay");

// Menu sub-views
const menuViews = {
  home: document.getElementById("menuHome"),
  levels: document.getElementById("menuLevels"),
  howto: document.getElementById("menuHowTo"),
  settings: document.getElementById("menuSettings"),
  credits: document.getElementById("menuCredits"),
};

const levelGrid = document.getElementById("levelGrid");
const fullscreenBtn = document.getElementById("fullscreenBtn");
const muteBtn = document.getElementById("muteBtn");
const pauseBtn = document.getElementById("pauseBtn");

// Menu navigation buttons
const playBtn = document.getElementById("playBtn");
const levelSelectBtn = document.getElementById("levelSelectBtn");
const howToPlayBtn = document.getElementById("howToPlayBtn");
const settingsBtn = document.getElementById("settingsBtn");
const creditsBtn = document.getElementById("creditsBtn");
const deploySelectedBtn = document.getElementById("deploySelectedBtn");

// Settings controls
const toggleSfxSetting = document.getElementById("toggleSfxSetting");
const sfxVolumeSlider = document.getElementById("sfxVolumeSlider");
const musicVolumeSlider = document.getElementById("musicVolumeSlider");
const toggleShakeSetting = document.getElementById("toggleShakeSetting");
const toggleParticlesSetting = document.getElementById("toggleParticlesSetting");
const resetProgressBtn = document.getElementById("resetProgressBtn");
const progressStatus = document.getElementById("progressStatus");

// Pause & End screen buttons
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

function showMenuView(viewKey) {
  Object.entries(menuViews).forEach(([key, el]) => {
    el.classList.toggle("active", key === viewKey);
  });
}

function attachRipple(button, event) {
  const rect = button.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const ripple = document.createElement("span");
  ripple.className = "click-ripple";
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${event.clientX - rect.left - size / 2}px`;
  ripple.style.top = `${event.clientY - rect.top - size / 2}px`;
  button.appendChild(ripple);
  setTimeout(() => ripple.remove(), 480);
}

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
      <div class="label">INTERCEPTED</div>
      <div class="value">${info.destroyed}</div>
    </div>
    <div class="stat-box">
      <div class="label">SAFE PASSED</div>
      <div class="value">${info.safeSaved}</div>
    </div>
    <div class="stat-box">
      <div class="label">ESCAPED</div>
      <div class="value">${info.escapedHarmful ?? 0}</div>
    </div>
    <div class="stat-box">
      <div class="label">SCANS / MISBLOCKS</div>
      <div class="value">${info.successfulScans ?? 0} / ${info.incorrectInterceptions ?? 0}</div>
    </div>
  `;
}

const DIFFICULTY_LABELS = ["BEGINNER", "EASY", "MEDIUM", "HARD", "EXTREME", "BOSS"];

function renderLevelCards(unlockedLevel) {
  levelGrid.innerHTML = "";
  for (const lvl of LEVELS) {
    const locked = lvl.id > unlockedLevel;
    const record = game.bestScores[lvl.id] || { score: 0, stars: 0 };
    const stars = "★".repeat(record.stars) + "☆".repeat(3 - record.stars);
    const diff = DIFFICULTY_LABELS[lvl.id - 1] || "MEDIUM";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.disabled = locked;
    btn.className = "level-card" + (lvl.id === selectedLevelId ? " selected" : "");
    btn.style.opacity = locked ? "0.48" : "1";
    btn.style.cursor = locked ? "not-allowed" : "pointer";
    btn.style.borderTopColor = !locked && lvl.id === selectedLevelId ? lvl.theme : "";
    btn.innerHTML = `
      <div class="lvl-num" style="color:${lvl.theme}">${lvl.code} • ${diff}</div>
      <div class="lvl-name">${lvl.name}</div>
      <div class="lvl-meta">${locked ? "LOCKED" : `${stars} • BEST ${record.score}`}</div>
    `;
    if (!locked) {
      btn.addEventListener("click", () => {
        game.sfx.uiClick();
        selectedLevelId = lvl.id;
        renderLevelCards(unlockedLevel);
      });
    }
    levelGrid.appendChild(btn);
  }
}

function syncAudioUI() {
  const isOn = !game.sfx.muted;
  muteBtn.textContent = isOn ? "SFX: ON" : "SFX: OFF";
  toggleSfxSetting.textContent = isOn ? "ON" : "OFF";
  toggleSfxSetting.classList.toggle("on", isOn);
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
      showMenuView("home");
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

// Global ripple & click sound on all .cyber-btn buttons
document.querySelectorAll(".cyber-btn").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    attachRipple(btn, e);
    game.sfx.uiClick();
  });
});

// Back buttons inside menu sub-views
document.querySelectorAll("[data-back='home']").forEach((btn) => {
  btn.addEventListener("click", () => {
    game.sfx.uiClick();
    showMenuView("home");
  });
});

// Main Menu Navigation
playBtn.addEventListener("click", () => game.startLevel(selectedLevelId, false));
levelSelectBtn.addEventListener("click", () => {
  renderLevelCards(game.unlockedLevel);
  showMenuView("levels");
});
howToPlayBtn.addEventListener("click", () => showMenuView("howto"));
settingsBtn.addEventListener("click", () => {
  syncAudioUI();
  showMenuView("settings");
});
creditsBtn.addEventListener("click", () => showMenuView("credits"));
deploySelectedBtn.addEventListener("click", () => game.startLevel(selectedLevelId, false));

// Settings toggles
toggleSfxSetting.addEventListener("click", () => {
  game.toggleMute();
  syncAudioUI();
  game.sfx.uiClick();
});

sfxVolumeSlider.addEventListener("input", () => {
  game.sfx.setSfxVolume(Number(sfxVolumeSlider.value) / 100);
});

musicVolumeSlider.addEventListener("input", () => {
  game.sfx.setMusicVolume(Number(musicVolumeSlider.value) / 100);
});

toggleShakeSetting.addEventListener("click", () => {
  game.settings.screenShake = !game.settings.screenShake;
  toggleShakeSetting.textContent = game.settings.screenShake ? "ON" : "OFF";
  toggleShakeSetting.classList.toggle("on", game.settings.screenShake);
  game.sfx.uiClick();
});

toggleParticlesSetting.addEventListener("click", () => {
  game.settings.particles = !game.settings.particles;
  toggleParticlesSetting.textContent = game.settings.particles ? "ON" : "OFF";
  toggleParticlesSetting.classList.toggle("on", game.settings.particles);
  game.sfx.uiClick();
});

resetProgressBtn.addEventListener("click", () => {
  game.resetProgress();
  selectedLevelId = 1;
  renderLevelCards(game.unlockedLevel);
  progressStatus.textContent = "Progress reset to Sector 01.";
  game.sfx.uiClick();
  setTimeout(() => {
    progressStatus.textContent = "Reset unlocked sector data";
  }, 2200);
});

// Pause & End Screen Bindings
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

fullscreenBtn.addEventListener("click", () => {
  if (!document.fullscreenElement) {
    document.getElementById("stageFrame").requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
});

document.addEventListener("fullscreenchange", () => {
  fullscreenBtn.textContent = document.fullscreenElement ? "EXIT" : "FULL";
});

pauseBtn.addEventListener("click", () => game.togglePause());
muteBtn.addEventListener("click", () => {
  game.toggleMute();
  syncAudioUI();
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
  if (key === "f" || key === "q") game.triggerShield();
  if (key === "e" || key === "shift") game.triggerEmp();
  if (key === "p" || key === "escape") game.togglePause();
  if (key === "m") {
    game.toggleMute();
    syncAudioUI();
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

canvas.addEventListener("contextmenu", (e) => e.preventDefault());

canvas.addEventListener("pointerdown", (e) => {
  const pt = mapPointerToCanvas(e.clientX, e.clientY);
  game.pointer.active = true;
  game.pointer.x = pt.x;
  game.pointer.y = pt.y;
  if (e.button === 2) {
    game.triggerShield();
  } else {
    game.pointer.down = true;
  }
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
syncAudioUI();
game.startLoop();
