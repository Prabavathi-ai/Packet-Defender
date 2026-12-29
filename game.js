// game.js - Core engine, state machine, audio synth, wave spawner, collisions, HUD

import { EffectsManager } from "./effects.js";
import { getLevelById, LEVELS, pickPacketType } from "./levels.js";
import { Packet, Projectile } from "./packets.js";
import { Player } from "./player.js";

class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.sfxVolume = 0.75;
    this.musicVolume = 0.4;
    this.lastSpawnSound = 0;
    this.musicOsc = null;
    this.musicGain = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.updateMusicGain();
    return this.muted;
  }

  setSfxVolume(val) {
    this.sfxVolume = Math.max(0, Math.min(1, val));
  }

  setMusicVolume(val) {
    this.musicVolume = Math.max(0, Math.min(1, val));
    this.updateMusicGain();
  }

  ensureMusic() {
    if (this.musicOsc || this.muted || this.musicVolume <= 0) return;
    this.ensureContext();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.value = 55; // Subtle deep cyber drone (A1)
    filter.type = "lowpass";
    filter.frequency.value = 180;
    gain.gain.value = this.musicVolume * 0.04;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    this.musicOsc = osc;
    this.musicFilter = filter;
    this.musicGain = gain;
    this.musicMood = "menu";
  }

  setMusicMood(mood) {
    if (this.musicMood === mood) return;
    this.musicMood = mood;
    if (!this.musicOsc || !this.musicFilter || !this.ctx) return;
    const moods = {
      menu: { freq: 55, cutoff: 180 },      // Calm futuristic ambient
      gameplay: { freq: 65.4, cutoff: 280 }, // Steady cyber pulse
      intense: { freq: 73.4, cutoff: 420 },  // Tense storm waves
      boss: { freq: 49, cutoff: 540 },       // Ominous DARK CORE battle
    };
    const cfg = moods[mood] || moods.menu;
    const now = this.ctx.currentTime;
    this.musicOsc.frequency.setTargetAtTime(cfg.freq, now, 0.35);
    this.musicFilter.frequency.setTargetAtTime(cfg.cutoff, now, 0.35);
  }

  updateMusicGain() {
    if (this.musicGain && this.ctx) {
      const target = this.muted ? 0 : this.musicVolume * 0.04;
      this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
    } else if (!this.muted && this.musicVolume > 0) {
      this.ensureMusic();
    }
  }

  beep(freq, endFreq, duration, type = "square", volume = 0.06) {
    if (this.muted || this.sfxVolume <= 0) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    const scaledVol = Math.max(0.0001, volume * this.sfxVolume);
    gain.gain.setValueAtTime(scaledVol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  spawn() {
    const now = performance.now();
    if (now - this.lastSpawnSound < 180) return; // Rate-limit to avoid repetition
    this.lastSpawnSound = now;
    const base = 300 + Math.random() * 140;
    this.beep(base, base * 1.15, 0.04, "sine", 0.015);
  }

  shoot() {
    const jitter = (Math.random() - 0.5) * 80;
    this.beep(660 + jitter, 250, 0.065, "triangle", 0.038);
  }

  explode() {
    const jitter = (Math.random() - 0.5) * 40;
    this.beep(200 + jitter, 46, 0.15, "sawtooth", 0.065);
  }

  hit() {
    this.beep(135, 52, 0.22, "sawtooth", 0.085);
  }

  safe() {
    this.beep(520, 880, 0.12, "sine", 0.048);
  }

  scanComplete() {
    this.beep(620, 980, 0.1, "sine", 0.045);
  }

  powerup() {
    this.beep(440, 880, 0.12, "triangle", 0.065);
    setTimeout(() => this.beep(660, 1180, 0.14, "sine", 0.06), 70);
  }

  emp() {
    this.beep(320, 40, 0.45, "sine", 0.11);
  }

  shield() {
    this.beep(420, 920, 0.13, "triangle", 0.06);
  }

  bossAttack() {
    this.beep(180, 68, 0.24, "square", 0.065);
  }

  levelComplete() {
    this.beep(523, 659, 0.16, "triangle", 0.075);
    setTimeout(() => this.beep(659, 784, 0.18, "triangle", 0.075), 110);
    setTimeout(() => this.beep(784, 1046, 0.28, "sine", 0.08), 220);
  }

  uiClick() {
    this.beep(780, 1020, 0.05, "sine", 0.035);
  }
}

export class Game {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.width = 1280;
    this.height = 720;
    this.callbacks = callbacks;

    this.effects = new EffectsManager(this.width, this.height);
    this.player = new Player(this.width, this.height);
    this.sfx = new SoundFX();

    this.state = "MENU"; // MENU | PLAYING | PAUSED | LEVEL_COMPLETE | GAME_OVER | VICTORY
    this.currentLevel = LEVELS[0];
    this.unlockedLevel = this.loadProgress();
    this.bestScores = this.loadBestScores();
    this.achievements = this.loadAchievements();
    this.stats = this.loadStats();
    this.settings = {
      screenShake: true,
      particles: true,
    };

    this.packets = [];
    this.projectiles = [];
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.integrity = 100;
    this.maxIntegrity = 100;
    this.elapsed = 0;
    this.spawnTimer = 0.5;
    this.bossesSpawned = 0;
    this.destroyedCount = 0;
    this.safeSaved = 0;
    this.escapedHarmful = 0;
    this.incorrectInterceptions = 0;
    this.successfulScans = 0;
    this.slowMoTimer = 0;
    this.scannerBoostTimer = 0;
    this.displayScore = 0;
    this.displayIntegrity = 100;
    this.scorePop = 0;
    this.damageVignette = 0;
    this.healVignette = 0;

    this.input = {
      left: false,
      right: false,
      up: false,
      down: false,
      fire: false,
    };
    this.pointer = { active: false, x: this.width / 2, y: this.height - 92, down: false };

    this.rafId = null;
    this.lastTime = 0;
  }

  loadProgress() {
    try {
      const val = parseInt(localStorage.getItem("pd_unlocked_level") || "1", 10);
      return Number.isFinite(val) ? Math.max(1, Math.min(LEVELS.length, val)) : 1;
    } catch {
      return 1;
    }
  }

  saveProgress(levelId) {
    if (levelId > this.unlockedLevel) {
      this.unlockedLevel = Math.min(LEVELS.length, levelId);
      try {
        localStorage.setItem("pd_unlocked_level", String(this.unlockedLevel));
      } catch {
        // Ignore storage errors
      }
    }
  }

  loadBestScores() {
    try {
      return JSON.parse(localStorage.getItem("pd_best_scores") || "{}");
    } catch {
      return {};
    }
  }

  saveBestScore(levelId, score, integrity) {
    const prev = this.bestScores[levelId] || { score: 0, stars: 0 };
    const stars = integrity >= 85 ? 3 : integrity >= 55 ? 2 : 1;
    if (score > prev.score || stars > prev.stars) {
      this.bestScores[levelId] = {
        score: Math.max(prev.score, score),
        stars: Math.max(prev.stars, stars),
      };
      try {
        localStorage.setItem("pd_best_scores", JSON.stringify(this.bestScores));
      } catch {
        // Ignore storage errors
      }
    }
  }

  loadStats() {
    const fallback = { gamesPlayed: 0, totalIntercepted: 0, totalSafe: 0, totalMistakes: 0, bestScore: 0 };
    try {
      const parsed = JSON.parse(localStorage.getItem("pd_stats") || "{}");
      return {
        gamesPlayed: Number(parsed.gamesPlayed) || 0,
        totalIntercepted: Number(parsed.totalIntercepted) || 0,
        totalSafe: Number(parsed.totalSafe) || 0,
        totalMistakes: Number(parsed.totalMistakes) || 0,
        bestScore: Number(parsed.bestScore) || 0,
      };
    } catch {
      return fallback;
    }
  }

  recordRunStats() {
    this.stats.gamesPlayed += 1;
    this.stats.totalIntercepted += this.destroyedCount;
    this.stats.totalSafe += this.safeSaved;
    this.stats.totalMistakes += this.escapedHarmful + this.incorrectInterceptions;
    if (this.score > this.stats.bestScore) this.stats.bestScore = this.score;
    try {
      localStorage.setItem("pd_stats", JSON.stringify(this.stats));
    } catch {
      // Ignore storage errors
    }
  }

  loadAchievements() {
    try {
      return new Set(JSON.parse(localStorage.getItem("pd_achievements") || "[]"));
    } catch {
      return new Set();
    }
  }

  unlockAchievement(id, title) {
    if (this.achievements.has(id)) return;
    this.achievements.add(id);
    try {
      localStorage.setItem("pd_achievements", JSON.stringify([...this.achievements]));
    } catch {
      // Ignore storage errors
    }
    this.sfx.powerup();
    this.effects.spawnPopup(this.width / 2, 152, `★ ACHIEVEMENT: ${title}`, "#ffd400", 17);
  }

  startLoop() {
    if (this.rafId) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  startLevel(levelId = 1, keepScore = false) {
    this.currentLevel = getLevelById(levelId);
    this.packets = [];
    this.projectiles = [];
    this.effects.reset();
    this.player.reset();
    if (!keepScore) this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.integrity = this.maxIntegrity;
    this.elapsed = 0;
    this.spawnTimer = 0.6;
    this.laneTimers = [0.5, 0.95];
    this.lastWaveIndex = -1;
    this.bossesSpawned = 0;
    this.destroyedCount = 0;
    this.safeSaved = 0;
    this.escapedHarmful = 0;
    this.incorrectInterceptions = 0;
    this.successfulScans = 0;
    this.slowMoTimer = 0;
    this.scannerBoostTimer = 0;
    this.displayScore = 0;
    this.displayIntegrity = 100;
    this.scorePop = 0;
    this.damageVignette = 0;
    this.healVignette = 0;
    this.state = "PLAYING";
    this.notifyState();
  }

  togglePause() {
    if (this.state === "PLAYING") {
      this.state = "PAUSED";
      this.notifyState();
    } else if (this.state === "PAUSED") {
      this.state = "PLAYING";
      this.lastTime = performance.now();
      this.notifyState();
    }
  }

  goToMenu() {
    this.state = "MENU";
    this.packets = [];
    this.projectiles = [];
    this.notifyState();
  }

  resetProgress() {
    this.unlockedLevel = 1;
    try {
      localStorage.setItem("pd_unlocked_level", "1");
    } catch {
      // Ignore storage errors
    }
  }

  toggleMute() {
    return this.sfx.toggleMute();
  }

  triggerShield() {
    if (this.state !== "PLAYING") return;
    if (!this.player.activateShield()) return;
    this.sfx.shield();
    this.effects.spawnShockwave(this.player.x, this.player.y, "#00f0ff", 95);
    this.effects.spawnPopup(this.player.x, this.player.y - 38, "SHIELD UP", "#00ffea", 13);
  }

  triggerEmp() {
    if (this.state !== "PLAYING") return;
    if (!this.player.consumeEmp()) return;

    this.sfx.emp();
    this.effects.spawnShockwave(this.player.x, this.player.y, "#00f0ff", 900);
    this.effects.addShake(10, 0.35);
    this.effects.spawnPopup(this.player.x, this.player.y - 36, "EMP NOVA!", "#00f0ff", 22);

    // Clear enemy projectiles
    this.projectiles = this.projectiles.filter((p) => p.fromPlayer);

    // Damage or destroy hostile packets
    for (const pkt of this.packets) {
      if (!pkt.isHostile) continue;
      if (pkt.type === "ransomware") {
        const killed = pkt.takeDamage(6);
        this.effects.spawnSparks(pkt.x, pkt.y, "#00f0ff", 14);
        if (killed) this.handlePacketDestroyed(pkt, true);
      } else {
        pkt.alive = false;
        this.handlePacketDestroyed(pkt, true);
      }
    }
  }

  notifyState() {
    // Smoothly adapt ambient cyber music mood to current game state & sector
    if (this.state === "MENU") {
      this.sfx.setMusicMood("menu");
    } else if (this.state === "PLAYING") {
      if (this.currentLevel.darkCore) this.sfx.setMusicMood("boss");
      else if (this.currentLevel.id >= 4) this.sfx.setMusicMood("intense");
      else this.sfx.setMusicMood("gameplay");
    }

    if (typeof this.callbacks.onStateChange === "function") {
      this.callbacks.onStateChange(this.state, {
        level: this.currentLevel,
        score: this.score,
        integrity: Math.round(this.integrity),
        destroyed: this.destroyedCount,
        safeSaved: this.safeSaved,
        escapedHarmful: this.escapedHarmful,
        incorrectInterceptions: this.incorrectInterceptions,
        successfulScans: this.successfulScans,
        unlockedLevel: this.unlockedLevel,
      });
    }
  }

  handlePacketDestroyed(pkt, fromEmp = false) {
    this.effects.spawnExplosion(pkt.x, pkt.y, pkt.color, pkt.type === "ransomware" ? 36 : 16);
    if (!fromEmp) this.sfx.explode();

    if (pkt.isHostile) {
      const mult = this.player.scoreBoostTimer > 0 ? this.combo * 2 : this.combo;
      const pts = pkt.score * mult;
      this.score += pts;
      this.destroyedCount += 1;
      this.combo = Math.min(8, this.combo + 1);
      this.comboTimer = 2.6;
      this.effects.spawnPopup(pkt.x, pkt.y, `+${pts}`, pkt.color, 15);

      // Animated combo streak milestones
      if (this.combo === 3) {
        this.effects.spawnPopup(this.player.x, this.player.y - 46, "x3 STREAK!", "#00f0ff", 15);
      } else if (this.combo === 5) {
        this.effects.spawnPopup(this.player.x, this.player.y - 46, "x5 UNSTOPPABLE!", "#ffb800", 16);
      } else if (this.combo === 8) {
        this.effects.spawnPopup(this.player.x, this.player.y - 46, "x8 CYBER GODLIKE!", "#ff2ebd", 17);
      }

      if (this.destroyedCount >= 10) {
        this.unlockAchievement("malware_hunter", "MALWARE HUNTER");
      }

      // Trojan splits into two fast malware shards
      if (pkt.type === "trojan" && !fromEmp) {
        this.packets.push(
          new Packet("malware", pkt.x, Math.max(90, pkt.y - 26), this.currentLevel.speedScale, {
            isSplitChild: true,
          }),
          new Packet("malware", pkt.x, Math.min(this.height - 50, pkt.y + 26), this.currentLevel.speedScale, {
            isSplitChild: true,
          })
        );
      }
    } else if (pkt.type === "safe") {
      // Penalty for shooting safe packets
      this.combo = 1;
      this.score = Math.max(0, this.score - 50);
      this.effects.spawnPopup(pkt.x, pkt.y, "-50 FRIENDLY", "#ff3864", 13);
    } else if (pkt.type === "powerup") {
      this.applyPowerup(pkt);
    }
  }

  applyPowerup(pkt) {
    this.sfx.powerup();
    this.effects.spawnShockwave(pkt.x, pkt.y, pkt.color, 90);
    this.effects.spawnSparks(pkt.x, pkt.y, pkt.color, 12);
    if (pkt.powerKind === "slowmo") {
      this.slowMoTimer = 6;
      this.effects.spawnPopup(pkt.x, pkt.y, "SLOW MOTION 6s", "#38bdf8", 16);
    } else if (pkt.powerKind === "shield") {
      this.integrity = Math.min(this.maxIntegrity, this.integrity + 25);
      this.healVignette = 0.7;
      this.effects.spawnPopup(pkt.x, pkt.y, "+25 SHIELD", "#00ff9d", 16);
    } else if (pkt.powerKind === "scanner") {
      this.scannerBoostTimer = 8;
      this.effects.spawnPopup(pkt.x, pkt.y, "SCANNER UPGRADE 8s", "#00ffea", 16);
    } else if (pkt.powerKind === "score") {
      this.player.scoreBoostTimer = 8;
      this.effects.spawnPopup(pkt.x, pkt.y, "2x SCORE 8s", "#ffd400", 16);
    } else if (pkt.powerKind === "energy") {
      this.player.empCharge = 100;
      this.player.shieldCooldown = 0;
      this.effects.spawnPopup(pkt.x, pkt.y, "ENERGY FULL!", "#b84dff", 16);
    }
  }

  spawnWavePacket() {
    const lvl = this.currentLevel;
    // Three network entry points aligned with the left Ingress Portal rings
    const entryNodes = [150, this.height / 2, this.height - 130];
    const pickEntry = () => entryNodes[Math.floor(Math.random() * entryNodes.length)];

    // Spawn boss on levels 5 and 6 at scheduled times from the center Ingress node
    if (lvl.darkCore && this.bossesSpawned < 1 && this.elapsed > 1.5) {
      this.bossesSpawned += 1;
      const boss = new Packet("ransomware", 18, this.height / 2, lvl.speedScale);
      boss.hp = 36;
      boss.maxHp = 36;
      boss.label = "DARK CORE";
      boss.radius = 46;
      this.packets.push(boss);
      this.effects.spawnPopup(this.width / 2, 128, "⚠ BOSS: DARK CORE", "#ff2ebd", 24);
      this.effects.addShake(9, 0.4);
      return;
    }

    if (
      !lvl.darkCore &&
      lvl.bossCount > 0 &&
      this.bossesSpawned < lvl.bossCount &&
      this.elapsed > (lvl.duration / (lvl.bossCount + 1)) * (this.bossesSpawned + 1)
    ) {
      this.bossesSpawned += 1;
      this.packets.push(new Packet("ransomware", 24, this.height / 2, lvl.speedScale));
      this.effects.spawnPopup(this.width / 2, 110, "WARNING: RANSOMWARE NODE", "#ff2ebd", 20);
      this.effects.addShake(7, 0.3);
      return;
    }

    const roll = Math.random();
    if (lvl.id >= 2 && roll < 0.16) {
      // Pattern 1: Twin Flank (top & bottom entry nodes)
      const type = pickPacketType(lvl.weights);
      this.packets.push(
        new Packet(type, 36, entryNodes[0], lvl.speedScale),
        new Packet(type, 36, entryNodes[2], lvl.speedScale)
      );
      return;
    }

    if (lvl.id >= 3 && roll < 0.32) {
      // Pattern 2: Diagonal Cross across network lanes
      this.packets.push(
        new Packet("malware", 36, entryNodes[0], lvl.speedScale, { pattern: "diagonal", vy: 75 }),
        new Packet("malware", 36, entryNodes[2], lvl.speedScale, { pattern: "diagonal", vy: -75 })
      );
      return;
    }

    if (lvl.id >= 4 && roll < 0.48) {
      // Pattern 3: DDoS Micro-Burst from a single entry node
      const y = pickEntry();
      for (let i = 0; i < 3; i++) {
        this.packets.push(
          new Packet("ddos", 20 - i * 44, y + (i - 1) * 18, lvl.speedScale, { pattern: "zigzag" })
        );
      }
      return;
    }

    // Default: Single packet with occasional diagonal or zigzag motion
    const type = pickPacketType(lvl.weights);
    const y = pickEntry();
    const pattern =
      type === "malware" && Math.random() < 0.35
        ? Math.random() < 0.5
          ? "diagonal"
          : "zigzag"
        : null;
    const vy = pattern === "diagonal" ? (Math.random() < 0.5 ? 65 : -65) : 0;
    this.packets.push(new Packet(type, 36, y, lvl.speedScale, { pattern, vy }));
  }

  update(dt) {
    this.effects.update(dt, this.state === "PLAYING" ? this.currentLevel.speedScale : 0.45);
    if (this.state !== "PLAYING") return;

    this.elapsed += dt;

    // Trigger wave notification popups for multi-wave sectors (e.g. Level 4: Malware Storm)
    if (this.currentLevel.waves) {
      for (let i = 0; i < this.currentLevel.waves.length; i++) {
        const w = this.currentLevel.waves[i];
        if (this.elapsed >= w.at && i > this.lastWaveIndex) {
          this.lastWaveIndex = i;
          this.effects.spawnPopup(this.width / 2, 118, w.label, this.currentLevel.theme, 18);
          this.effects.addShake(5, 0.2);
        }
      }
    }

    // Smooth animated HUD values
    if (this.displayScore !== this.score) {
      if (this.score > this.displayScore) this.scorePop = 1;
      const diff = this.score - this.displayScore;
      this.displayScore += diff * Math.min(1, dt * 12);
      if (Math.abs(diff) < 1) this.displayScore = this.score;
    }
    this.scorePop = Math.max(0, this.scorePop - dt * 5);
    this.displayIntegrity += (this.integrity - this.displayIntegrity) * Math.min(1, dt * 10);
    if (this.damageVignette > 0) this.damageVignette = Math.max(0, this.damageVignette - dt * 2.2);
    if (this.healVignette > 0) this.healVignette = Math.max(0, this.healVignette - dt * 2.2);
    if (this.slowMoTimer > 0) this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
    if (this.scannerBoostTimer > 0) this.scannerBoostTimer = Math.max(0, this.scannerBoostTimer - dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    this.player.update(dt, this.input, this.pointer);

    if (this.input.fire || this.pointer.down) {
      const shots = this.player.tryFire();
      if (shots.length > 0) {
        this.projectiles.push(...shots);
        this.sfx.shoot();
      }
    }

    // Dynamic spawn rate ramps up smoothly across the sector
    const progress = Math.min(1, this.elapsed / this.currentLevel.duration);
    const interval =
      this.currentLevel.spawnInterval -
      (this.currentLevel.spawnInterval - this.currentLevel.minSpawnInterval) * progress;

    if (this.currentLevel.dualLanes && this.elapsed < this.currentLevel.duration - 1.5) {
      // Independent dual-lane spawner for Level 2: Dual Network Attack
      const laneYs = [215, 505];
      for (let i = 0; i < 2; i++) {
        this.laneTimers[i] -= dt;
        if (this.laneTimers[i] <= 0) {
          const type = pickPacketType(this.currentLevel.weights);
          this.packets.push(new Packet(type, 36, laneYs[i], this.currentLevel.speedScale));
          this.laneTimers[i] = interval * (1.28 + Math.random() * 0.42);
        }
      }
    } else {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.elapsed < this.currentLevel.duration - 1.5) {
        this.spawnWavePacket();
        this.spawnTimer = interval;
      }
    }

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.update(dt, this.width, this.height);
      if (!p.alive) this.projectiles.splice(i, 1);
    }

    // Update packets
    const spawnEnemyShot = (sx, sy) => {
      this.projectiles.push(
        new Projectile(sx, sy, 330, 0, { fromPlayer: false, color: "#ff2ebd", radius: 7, damage: 10 })
      );
    };

    const packetDt = this.slowMoTimer > 0 ? dt * 0.5 : dt;
    for (let i = this.packets.length - 1; i >= 0; i--) {
      const pkt = this.packets[i];
      pkt.update(packetDt, this.width, this.height, spawnEnemyShot);

      // Reached right-side Cyber Firewall barrier
      if (pkt.x + pkt.radius >= this.width - 56 && pkt.alive) {
        pkt.alive = false;
        if (pkt.type === "safe") {
          this.safeSaved += 1;
          const pts = pkt.score * this.combo;
          this.score += pts;
          this.sfx.safe();
          this.effects.spawnPopup(this.width - 96, pkt.y, `SAFE +${pts}`, "#00ff9d", 14);
          if (this.safeSaved >= 8) {
            this.unlockAchievement("data_protector", "DATA PROTECTOR");
          }
        } else if (pkt.isHostile) {
          this.escapedHarmful += 1;
          this.damageCore(pkt.damage, this.width - 68, pkt.y, pkt.color);
        }
      }

      if (!pkt.alive) this.packets.splice(i, 1);
    }

    // Packet Scanning System: automatically scan yellow suspicious packets in range
    const scanRange = this.scannerBoostTimer > 0 ? 720 : 460;
    const scanRate = this.scannerBoostTimer > 0 ? 3.2 : 1.55;
    this.activeScanTarget = null;
    for (const pkt of this.packets) {
      pkt.beingScanned = false;
      if (!pkt.alive || !pkt.needsScan) continue;
      const dist = Math.hypot(this.player.x - pkt.x, this.player.y - pkt.y);
      if (dist <= scanRange && pkt.x < this.player.x) {
        if (!this.activeScanTarget || dist < Math.hypot(this.player.x - this.activeScanTarget.x, this.player.y - this.activeScanTarget.y)) {
          this.activeScanTarget = pkt;
        }
      }
    }
    if (this.activeScanTarget) {
      const target = this.activeScanTarget;
      target.beingScanned = true;
      target.scanProgress = Math.min(1, target.scanProgress + dt * scanRate);
      if (target.scanProgress >= 1) {
        const result = target.completeScan();
        if (result === "safe") {
          this.successfulScans += 1;
          this.score += 60;
          this.sfx.safe();
          this.effects.spawnPopup(target.x, target.y - 22, "SCAN: SAFE ✓", "#00d4ff", 13);
          this.effects.spawnSparks(target.x, target.y, "#00d4ff", 8);
        } else if (result === "malware") {
          this.successfulScans += 1;
          this.score += 60;
          this.sfx.hit();
          this.effects.spawnPopup(target.x, target.y - 22, "SCAN: MALWARE ✕", "#ff3864", 13);
          this.effects.spawnSparks(target.x, target.y, "#ff3864", 8);
        }
        // Scanning a suspicious packet weakens DARK CORE in Level 6
        const boss = this.packets.find((p) => p.type === "ransomware" && p.alive);
        if (boss) {
          if (boss.takeDamage(2)) {
            this.handlePacketDestroyed(boss);
          } else {
            this.effects.spawnPopup(boss.x, boss.y - 52, "CORE WEAKENED -2", "#00ffea", 12);
          }
        }
        this.activeScanTarget = null;
      }
    }

    // Collisions: Player projectiles vs packets (phase safely through blue SAFE packets!)
    for (const proj of this.projectiles) {
      if (!proj.fromPlayer || !proj.alive) continue;
      for (const pkt of this.packets) {
        if (!pkt.alive || pkt.type === "safe") continue;
        const dist = Math.hypot(proj.x - pkt.x, proj.y - pkt.y);
        if (dist <= pkt.radius + proj.radius + 3) {
          proj.alive = false;
          this.effects.spawnSparks(proj.x, proj.y, pkt.color, 5);
          if (pkt.takeDamage(proj.damage)) {
            this.handlePacketDestroyed(pkt);
          }
          break;
        }
      }
    }

    // Active Aegis Shield Interception: blocks hostile packets, lets SAFE blue packets pass!
    if (this.player.isShieldActive) {
      for (const pkt of this.packets) {
        if (!pkt.alive) continue;
        const dist = Math.hypot(this.player.x - pkt.x, this.player.y - pkt.y);
        if (dist <= this.player.shieldRadius + pkt.radius) {
          if (pkt.type === "safe") {
            // Penalize accidental blocking of safe blue packets once per packet
            if (!pkt.penalized) {
              pkt.penalized = true;
              this.incorrectInterceptions += 1;
              this.combo = 1;
              this.score = Math.max(0, this.score - 50);
              this.effects.spawnPopup(pkt.x, pkt.y - 18, "-50 SAFE BLOCKED", "#ffb800", 13);
            }
            continue;
          }
          if (pkt.type === "powerup") {
            pkt.alive = false;
            this.applyPowerup(pkt);
            continue;
          }
          if (pkt.isHostile) {
            pkt.alive = false;
            this.effects.spawnSparks(pkt.x, pkt.y, "#00ffea", 12);
            this.effects.spawnShockwave(pkt.x, pkt.y, "#00f0ff", 68);
            this.effects.addShake(4, 0.12);
            this.effects.spawnPopup(pkt.x, pkt.y - 16, "INTERCEPT!", "#00ffea", 14);
            this.handlePacketDestroyed(pkt);
          }
        }
      }
    }

    // Collisions: Player ship vs packets
    for (const pkt of this.packets) {
      if (!pkt.alive) continue;
      const dist = Math.hypot(this.player.x - pkt.x, this.player.y - pkt.y);
      if (dist <= this.player.radius + pkt.radius - 2) {
        pkt.alive = false;
        if (pkt.type === "powerup") {
          this.applyPowerup(pkt);
        } else if (pkt.type === "safe") {
          this.safeSaved += 1;
          this.score += pkt.score;
          this.sfx.safe();
          this.effects.spawnPopup(pkt.x, pkt.y, `ESCORT +${pkt.score}`, "#00ff9d", 15);
        } else if (pkt.isHostile && this.player.invulnTimer <= 0) {
          this.player.invulnTimer = 0.85;
          this.damageCore(pkt.damage, pkt.x, pkt.y, pkt.color);
          this.effects.spawnExplosion(pkt.x, pkt.y, pkt.color, 18);
        }
      }
    }

    // Collisions: Enemy projectiles vs player
    for (const proj of this.projectiles) {
      if (proj.fromPlayer || !proj.alive) continue;
      const dist = Math.hypot(this.player.x - proj.x, this.player.y - proj.y);
      if (dist <= this.player.radius + proj.radius && this.player.invulnTimer <= 0) {
        proj.alive = false;
        this.player.invulnTimer = 0.7;
        this.damageCore(proj.damage, proj.x, proj.y, proj.color);
      }
    }

    // Check sector completion (Level 6 DARK CORE victory triggers immediately when boss is defeated)
    const activeBoss = this.packets.find((p) => p.type === "ransomware");
    const darkCoreDefeated =
      this.currentLevel.darkCore && this.bossesSpawned >= 1 && !activeBoss;
    if (darkCoreDefeated || (this.elapsed >= this.currentLevel.duration && !activeBoss)) {
      this.saveBestScore(this.currentLevel.id, this.score, this.integrity);
      this.recordRunStats();
      this.sfx.levelComplete();
      if (this.escapedHarmful === 0 && this.incorrectInterceptions === 0) {
        this.unlockAchievement("perfect_defender", "PERFECT DEFENDER");
      }
      if (this.currentLevel.id >= LEVELS.length) {
        this.unlockAchievement("cyber_master", "CYBER MASTER");
        this.state = "VICTORY";
      } else {
        this.saveProgress(this.currentLevel.id + 1);
        this.state = "LEVEL_COMPLETE";
      }
      this.notifyState();
    }
  }

  damageCore(amount, x, y, color) {
    this.integrity = Math.max(0, this.integrity - amount);
    this.combo = 1;
    this.damageVignette = 0.9;
    this.player.triggerDamage();
    this.sfx.hit();
    this.effects.addShake(8, 0.22);
    this.effects.spawnExplosion(x, y, color, 14);
    this.effects.spawnPopup(x, y, `-${amount}%`, "#ff3864", 16);

    if (this.integrity <= 0) {
      this.recordRunStats();
      this.state = "GAME_OVER";
      this.notifyState();
    }
  }

  render() {
    const ctx = this.ctx;
    const shake = this.settings.screenShake ? this.effects.getShakeOffset() : { x: 0, y: 0 };

    ctx.save();
    ctx.translate(shake.x, shake.y);

    if (this.state === "MENU") {
      this.effects.drawMenuBackground(ctx, this.settings.particles);
      ctx.restore();
      return;
    }

    this.effects.drawBackground(ctx, this.currentLevel.theme);
    this.effects.drawEntryPortal(ctx);
    this.effects.drawFirewallLine(ctx, this.integrity / this.maxIntegrity);

    // Dual-lane highlight strips for Level 2: Dual Network Attack
    if (this.currentLevel.dualLanes) {
      ctx.save();
      const laneYs = [215, 505];
      laneYs.forEach((ly, idx) => {
        ctx.fillStyle = idx === 0 ? "rgba(0, 212, 255, 0.06)" : "rgba(184, 77, 255, 0.06)";
        ctx.fillRect(52, ly - 58, this.width - 114, 116);
        ctx.strokeStyle = idx === 0 ? "rgba(0, 212, 255, 0.28)" : "rgba(184, 77, 255, 0.28)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.moveTo(52, ly - 58);
        ctx.lineTo(this.width - 62, ly - 58);
        ctx.moveTo(52, ly + 58);
        ctx.lineTo(this.width - 62, ly + 58);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = "700 10px ui-monospace, Consolas, monospace";
        ctx.fillStyle = idx === 0 ? "#00d4ff" : "#b84dff";
        ctx.textAlign = "left";
        ctx.fillText(idx === 0 ? "LANE A" : "LANE B", 68, ly - 42);
      });
      ctx.restore();
    }

    // Triple-lane highlight strips & animated laser firewall gates for Level 3: Firewall Breach
    if (this.currentLevel.tripleLanes) {
      ctx.save();
      const laneYs = [175, 360, 545];
      laneYs.forEach((ly, idx) => {
        ctx.fillStyle = idx % 2 === 0 ? "rgba(168, 85, 247, 0.06)" : "rgba(255, 56, 100, 0.05)";
        ctx.fillRect(52, ly - 52, this.width - 114, 104);
        ctx.strokeStyle = idx % 2 === 0 ? "rgba(168, 85, 247, 0.3)" : "rgba(255, 184, 0, 0.26)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(52, ly - 52);
        ctx.lineTo(this.width - 62, ly - 52);
        ctx.moveTo(52, ly + 52);
        ctx.lineTo(this.width - 62, ly + 52);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = "700 10px ui-monospace, Consolas, monospace";
        ctx.fillStyle = idx % 2 === 0 ? "#a855f7" : "#ffb800";
        ctx.textAlign = "left";
        ctx.fillText(`LANE ${String.fromCharCode(65 + idx)}`, 68, ly - 36);
      });

      // Subtle pulsing digital warning text
      const warnAlpha = 0.35 + Math.sin(this.elapsed * 5) * 0.25;
      ctx.globalAlpha = warnAlpha;
      ctx.fillStyle = "#ff3864";
      ctx.font = "700 11px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("⚠ FIREWALL BREACH DETECTED", this.width / 2, 86);
      ctx.restore();
    }

    // Quad-lane damaged network overlay for Level 5: Network Collapse
    if (this.currentLevel.quadLanes) {
      ctx.save();
      const laneYs = [150, 290, 430, 570];
      laneYs.forEach((ly, idx) => {
        ctx.fillStyle = idx % 2 === 0 ? "rgba(255, 79, 154, 0.05)" : "rgba(184, 77, 255, 0.05)";
        ctx.fillRect(52, ly - 44, this.width - 114, 88);
        ctx.strokeStyle = "rgba(255, 79, 154, 0.28)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.moveTo(52, ly - 44);
        ctx.lineTo(this.width - 62, ly - 44);
        ctx.moveTo(52, ly + 44);
        ctx.lineTo(this.width - 62, ly + 44);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = "700 9px ui-monospace, Consolas, monospace";
        ctx.fillStyle = "#ff4f9a";
        ctx.textAlign = "left";
        ctx.fillText(`LANE ${String.fromCharCode(65 + idx)}`, 68, ly - 29);
      });

      const warnAlpha = 0.4 + Math.sin(this.elapsed * 6.5) * 0.3;
      ctx.globalAlpha = warnAlpha;
      ctx.fillStyle = "#ff3864";
      ctx.font = "700 11px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("⚠ CRITICAL: NETWORK COLLAPSE", this.width / 2, 86);
      ctx.restore();
    }

    // Animated laser firewall gates
    if (this.currentLevel.firewallGates) {
      for (const gate of this.currentLevel.firewallGates) {
        const openRatio = (Math.sin(this.elapsed * gate.speed) + 1) / 2;
        const barH = gate.height * (0.25 + openRatio * 0.75);
        ctx.save();
        ctx.strokeStyle = openRatio > 0.65 ? "#ff3864" : "#a855f7";
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(gate.x, gate.y - barH / 2);
        ctx.lineTo(gate.x, gate.y + barH / 2);
        ctx.stroke();

        // Gate emitter caps
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#e6f4ff";
        ctx.fillRect(gate.x - 5, gate.y - gate.height / 2 - 4, 10, 6);
        ctx.fillRect(gate.x - 5, gate.y + gate.height / 2 - 2, 10, 6);
        ctx.restore();
      }
    }

    // Moving network hazards (oscillating patrol nodes)
    if (this.currentLevel.movingHazards) {
      for (const hz of this.currentLevel.movingHazards) {
        const hy = hz.baseY + Math.sin(this.elapsed * hz.speed) * hz.amp;
        ctx.save();
        ctx.translate(hz.x, hy);
        ctx.rotate(this.elapsed * 2.2);
        ctx.fillStyle = "rgba(255, 122, 0, 0.22)";
        ctx.strokeStyle = "#ff7a00";
        ctx.shadowColor = "#ff7a00";
        ctx.shadowBlur = 14;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-hz.radius * 0.8, -hz.radius * 0.8, hz.radius * 1.6, hz.radius * 1.6, 5);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.rotate(-this.elapsed * 2.2);
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 8px ui-monospace, Consolas, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(hz.label || "HAZ", 0, 0);
        ctx.restore();
      }
    }

    // Draw static network obstacles for the sector (e.g. Level 1 Cyber Training relay nodes)
    if (this.currentLevel.obstacles) {
      for (const ob of this.currentLevel.obstacles) {
        ctx.save();
        ctx.translate(ob.x, ob.y);
        ctx.fillStyle = "rgba(18, 36, 72, 0.85)";
        ctx.strokeStyle = "#b84dff";
        ctx.shadowColor = "#b84dff";
        ctx.shadowBlur = 14;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i;
          const px = Math.cos(a) * ob.radius;
          const py = Math.sin(a) * ob.radius;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = "#e6f4ff";
        ctx.font = "700 8px ui-monospace, Consolas, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(ob.label || "NODE", 0, 0);
        ctx.restore();
      }
    }

    for (const pkt of this.packets) pkt.draw(ctx);
    for (const proj of this.projectiles) proj.draw(ctx);

    // Draw live scanning beam to the active yellow suspicious packet
    if (this.state === "PLAYING" && this.activeScanTarget && this.activeScanTarget.alive) {
      const t = this.activeScanTarget;
      ctx.save();
      const grad = ctx.createLinearGradient(this.player.x - 24, this.player.y, t.x, t.y);
      grad.addColorStop(0, "rgba(0, 255, 234, 0.7)");
      grad.addColorStop(1, "rgba(255, 212, 0, 0.45)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3;
      ctx.shadowColor = "#00ffea";
      ctx.shadowBlur = 12;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(this.player.x - 24, this.player.y);
      ctx.lineTo(t.x, t.y);
      ctx.stroke();
      ctx.restore();
    }

    this.player.draw(ctx);

    this.effects.drawEffects(ctx);
    ctx.restore();

    // Damage flash, recovery flash & critical health warning lights
    if (this.damageVignette > 0 || (this.state === "PLAYING" && this.integrity <= 30)) {
      ctx.save();
      const critPulse = this.integrity <= 30 ? 0.14 + Math.sin(this.elapsed * 9) * 0.1 : 0;
      const alpha = Math.min(0.45, this.damageVignette * 0.35 + critPulse);
      const vGrad = ctx.createRadialGradient(
        this.width / 2,
        this.height / 2,
        this.width * 0.25,
        this.width / 2,
        this.height / 2,
        this.width * 0.62
      );
      vGrad.addColorStop(0, "transparent");
      vGrad.addColorStop(1, `rgba(255, 40, 80, ${alpha})`);
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }

    if (this.healVignette > 0) {
      ctx.save();
      const hGrad = ctx.createRadialGradient(
        this.width / 2,
        this.height / 2,
        this.width * 0.3,
        this.width / 2,
        this.height / 2,
        this.width * 0.62
      );
      hGrad.addColorStop(0, "transparent");
      hGrad.addColorStop(1, `rgba(0, 255, 157, ${this.healVignette * 0.25})`);
      ctx.fillStyle = hGrad;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }

    if (this.state === "PLAYING" || this.state === "PAUSED") {
      this.drawHud(ctx);
    }
  }

  drawHud(ctx) {
    ctx.save();
    const mistakes = this.escapedHarmful + this.incorrectInterceptions;

    // Top-left: Sector, Network Health & EMP bars inside subtle glass card
    ctx.fillStyle = "rgba(4, 12, 28, 0.72)";
    ctx.strokeStyle = "rgba(0, 240, 255, 0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(14, 10, 310, 56, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = "700 11px ui-monospace, Consolas, monospace";
    ctx.fillStyle = this.currentLevel.theme;
    ctx.textAlign = "left";
    ctx.fillText(`${this.currentLevel.code} // ${this.currentLevel.name.toUpperCase()}`, 26, 26);

    // Smooth Network Health bar
    const barW = 190;
    const ratio = Math.max(0, Math.min(1, this.displayIntegrity / this.maxIntegrity));
    const barColor = ratio > 0.55 ? "#00ff9d" : ratio > 0.25 ? "#ffb800" : "#ff3864";
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.roundRect(26, 33, barW, 10, 4);
    ctx.fill();
    ctx.fillStyle = barColor;
    ctx.shadowColor = barColor;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.roundRect(26, 33, Math.max(4, barW * ratio), 10, 4);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.font = "700 10px ui-monospace, Consolas, monospace";
    ctx.fillStyle = "#e6f4ff";
    ctx.fillText(`NET ${Math.round(this.displayIntegrity)}%`, 224, 42);

    // EMP Charge bar
    const empRatio = this.player.empCharge / 100;
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.roundRect(26, 50, 120, 6, 3);
    ctx.fill();
    ctx.fillStyle = empRatio >= 1 ? "#00f0ff" : "#3a7ca5";
    ctx.beginPath();
    ctx.roundRect(26, 50, 120 * empRatio, 6, 3);
    ctx.fill();
    ctx.fillStyle = empRatio >= 1 ? "#00f0ff" : "#8aa4c2";
    ctx.fillText(empRatio >= 1 ? "EMP READY [E]" : `EMP ${Math.round(this.player.empCharge)}%`, 154, 56);

    // Top-center: Timer bar + Live Telemetry Strip
    const cx = this.width / 2;
    ctx.fillStyle = "rgba(4, 12, 28, 0.72)";
    ctx.strokeStyle = "rgba(0, 240, 255, 0.28)";
    ctx.beginPath();
    ctx.roundRect(cx - 165, 10, 330, 56, 8);
    ctx.fill();
    ctx.stroke();

    const timeRatio = Math.min(1, this.elapsed / this.currentLevel.duration);
    const leftSec = Math.max(0, Math.ceil(this.currentLevel.duration - this.elapsed));
    ctx.textAlign = "center";
    ctx.fillStyle = "#e6f4ff";
    ctx.font = "700 13px ui-monospace, Consolas, monospace";
    ctx.fillText(`TIME REMAINING: ${leftSec}s`, cx, 26);

    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.roundRect(cx - 135, 32, 270, 6, 3);
    ctx.fill();
    ctx.fillStyle = this.currentLevel.theme;
    ctx.beginPath();
    ctx.roundRect(cx - 135, 32, 270 * timeRatio, 6, 3);
    ctx.fill();

    // Telemetry counts row
    ctx.font = "700 10px ui-monospace, Consolas, monospace";
    ctx.fillStyle = "#00f0ff";
    ctx.fillText(`⚡ ${this.destroyedCount}`, cx - 95, 54);
    ctx.fillStyle = "#00ff9d";
    ctx.fillText(`✓ ${this.safeSaved}`, cx, 54);
    ctx.fillStyle = mistakes > 0 ? "#ff3864" : "#8aa4c2";
    ctx.fillText(`✕ ${mistakes}`, cx + 95, 54);

    // Top-right (left of HTML SFX/PAUSE buttons): Animated Score & Combo
    ctx.fillStyle = "rgba(4, 12, 28, 0.72)";
    ctx.strokeStyle = "rgba(0, 240, 255, 0.28)";
    ctx.beginPath();
    ctx.roundRect(this.width - 348, 10, 178, 56, 8);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(this.width - 182, 34);
    const popScale = 1 + this.scorePop * 0.14;
    ctx.scale(popScale, popScale);
    ctx.textAlign = "right";
    ctx.font = "800 22px ui-monospace, Consolas, monospace";
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = this.scorePop > 0.1 ? "#00f0ff" : "transparent";
    ctx.shadowBlur = this.scorePop > 0.1 ? 14 : 0;
    ctx.fillText(String(Math.round(this.displayScore)).padStart(6, "0"), 0, 0);
    ctx.restore();

    ctx.textAlign = "right";
    ctx.font = "700 10px ui-monospace, Consolas, monospace";
    const comboText =
      this.player.scoreBoostTimer > 0
        ? `COMBO x${this.combo} • 2x BOOST`
        : `COMBO x${this.combo}`;
    ctx.fillStyle = this.combo > 1 || this.player.scoreBoostTimer > 0 ? "#ffb800" : "#8aa4c2";
    ctx.fillText(comboText, this.width - 182, 54);

    ctx.restore();

    // Two-step interactive tutorial banner for Level 1: Cyber Training
    if (this.currentLevel.tutorial && this.state === "PLAYING") {
      const step = this.elapsed < 16 ? 1 : 2;
      const msg =
        step === 1
          ? "STEP 1/2 — IDENTIFY: BLUE (✓ SAFE) passes through  •  RED (✕ MAL) is harmful"
          : "STEP 2/2 — INTERCEPT: Press [F] / R-CLICK for SHIELD  •  [SPACE] / L-CLICK to FIRE";
      const accent = step === 1 ? "#00d4ff" : "#00ff9d";

      ctx.save();
      ctx.fillStyle = "rgba(4, 12, 28, 0.84)";
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(this.width / 2 - 340, this.height - 58, 680, 28, 6);
      ctx.fill();
      ctx.stroke();

      ctx.font = "700 11px ui-monospace, Consolas, monospace";
      ctx.fillStyle = accent;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(msg, this.width / 2, this.height - 44);
      ctx.restore();
    }
  }
}
