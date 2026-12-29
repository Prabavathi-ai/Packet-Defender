// packets.js - Visually distinct packets, threats, powerups, and projectiles

export class Projectile {
  constructor(x, y, vx, vy, { fromPlayer = true, damage = 1, color = "#00f0ff", radius = 5 } = {}) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.fromPlayer = fromPlayer;
    this.damage = damage;
    this.color = color;
    this.radius = radius;
    this.alive = true;
  }

  update(dt, width, height) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.y < -40 || this.y > height + 40 || this.x < -40 || this.x > width + 40) {
      this.alive = false;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 12;
    if (this.fromPlayer) {
      ctx.beginPath();
      ctx.roundRect(this.x - 10, this.y - 3, 20, 6, 3);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

const POWERUP_TYPES = [
  { kind: "slowmo", label: "SLW", symbol: "⏱", color: "#38bdf8" },
  { kind: "shield", label: "SHD", symbol: "⛨", color: "#00ff9d" },
  { kind: "scanner", label: "SCN", symbol: "◎", color: "#00ffea" },
  { kind: "score", label: "2x", symbol: "★", color: "#ffd400" },
  { kind: "energy", label: "ENG", symbol: "⚡", color: "#b84dff" },
];

export class Packet {
  constructor(type, x, y, speedScale = 1, opts = {}) {
    this.type = type;
    this.x = x;
    this.y = y;
    this.baseY = y;
    this.vy = opts.vy || 0;
    this.pattern = opts.pattern || null;
    this.time = Math.random() * Math.PI * 2;
    this.alive = true;
    this.isSplitChild = Boolean(opts.isSplitChild);
    this.hitFlash = 0;

    // Motion & glowing particle trail history
    this.trail = [];
    this.trailTimer = 0;

    // Packet scanning state (for yellow suspicious packets)
    this.needsScan = type === "phishing" || type === "suspicious";
    this.scanProgress = 0;
    this.scanned = false;
    this.beingScanned = false;
    this.scanResult = null; // "safe" | "malware"

    switch (type) {
      // 1. BLUE — SAFE DATA (Diamond / Shield)
      case "safe":
        this.radius = 20;
        this.hp = 1;
        this.maxHp = 1;
        this.speed = 115 * speedScale;
        this.color = "#00d4ff";
        this.score = 120;
        this.damage = 0;
        this.symbol = "✓";
        this.label = "SAFE";
        this.glideAmp = 10 + Math.random() * 6;
        this.glideFreq = 2.0;
        break;

      // 2. YELLOW — SUSPICIOUS DATA (Warning Triangle)
      case "phishing":
      case "suspicious":
        this.type = "phishing";
        this.radius = 21;
        this.hp = 1;
        this.maxHp = 1;
        this.speed = 122 * speedScale;
        this.color = "#ffd400";
        this.score = 160;
        this.damage = 14;
        this.symbol = "!";
        this.label = "SUSP";
        this.waveAmp = 54 + Math.random() * 26;
        this.waveFreq = 2.5 + Math.random() * 1.0;
        break;

      // 3. GREEN — BONUS DATA (Hexagon / Crystal)
      case "powerup":
      case "bonus": {
        this.type = "powerup";
        const chosen = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
        this.powerKind = chosen.kind;
        this.symbol = chosen.symbol;
        this.label = chosen.label;
        this.color = chosen.color;
        this.radius = 20;
        this.hp = 1;
        this.maxHp = 1;
        this.speed = 112 * speedScale;
        this.score = 180;
        this.damage = 0;
        break;
      }

      case "trojan":
        this.radius = 26;
        this.hp = 3;
        this.maxHp = 3;
        this.speed = 92 * speedScale;
        this.color = "#b84dff";
        this.score = 260;
        this.damage = 22;
        this.symbol = "◈";
        this.label = "TRJ";
        break;

      case "ddos":
        this.radius = 14;
        this.hp = 1;
        this.maxHp = 1;
        this.speed = 215 * speedScale;
        this.color = "#ff7a00";
        this.score = 95;
        this.damage = 8;
        this.symbol = "»";
        this.label = "DOS";
        break;

      case "ransomware":
        this.radius = 40;
        this.hp = 18;
        this.maxHp = 18;
        this.speed = 48 * speedScale;
        this.color = "#ff2ebd";
        this.score = 1200;
        this.damage = 35;
        this.symbol = "☠";
        this.label = "BOSS";
        this.fireCooldown = 1.4;
        this.vy = (Math.random() < 0.5 ? -1 : 1) * 95;
        break;

      // 4. RED — MALWARE (Spiked Hazard Polygon)
      case "malware":
      default:
        this.type = "malware";
        this.radius = this.isSplitChild ? 15 : 21;
        this.hp = 1;
        this.maxHp = 1;
        this.speed = (this.isSplitChild ? 185 : 138) * speedScale;
        this.color = "#ff3864";
        this.score = this.isSplitChild ? 80 : 100;
        this.damage = this.isSplitChild ? 8 : 12;
        this.symbol = "✕";
        this.label = this.isSplitChild ? "SHD" : "MAL";
        break;
    }
  }

  get isHostile() {
    return this.type !== "safe" && this.type !== "powerup";
  }

  update(dt, width, height, spawnEnemyShot) {
    this.time += dt;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);

    // Record glowing particle trail points smoothly
    this.trailTimer += dt;
    if (this.trailTimer >= 0.028) {
      this.trailTimer = 0;
      this.trail.push({ x: this.x, y: this.y, life: 0.28 });
      if (this.trail.length > 9) this.trail.shift();
    }
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].life -= dt;
      if (this.trail[i].life <= 0) this.trail.splice(i, 1);
    }

    const minY = 84 + this.radius;
    const maxY = height - 42 - this.radius;

    if (this.pattern === "diagonal") {
      this.x += this.speed * dt;
      this.y += this.vy * dt;
      if (this.y < minY) {
        this.y = minY;
        this.vy = Math.abs(this.vy);
      } else if (this.y > maxY) {
        this.y = maxY;
        this.vy = -Math.abs(this.vy);
      }
    } else if (this.pattern === "zigzag") {
      this.x += this.speed * dt;
      const tri = (2 / Math.PI) * Math.asin(Math.sin(this.time * 3.1));
      this.y = Math.max(minY, Math.min(maxY, this.baseY + tri * 52));
    } else if (this.type === "safe") {
      // Smooth gentle sine glide
      this.x += this.speed * dt;
      this.y = Math.max(minY, Math.min(maxY, this.baseY + Math.sin(this.time * this.glideFreq) * this.glideAmp));
    } else if (this.type === "phishing") {
      // Suspicious sinusoidal vertical weaving
      this.x += this.speed * dt;
      this.y = this.baseY + Math.sin(this.time * this.waveFreq) * this.waveAmp;
      this.y = Math.max(minY, Math.min(maxY, this.y));
    } else if (this.type === "powerup") {
      // Gentle bobbing crystal drift
      this.x += this.speed * dt;
      this.y = Math.max(minY, Math.min(maxY, this.baseY + Math.sin(this.time * 3.4) * 14));
    } else if (this.type === "ransomware") {
      // Hover near the left-mid siege zone while strafing vertically and firing rightward
      const targetX = 240;
      if (this.x < targetX) {
        this.x += this.speed * 1.6 * dt;
      } else {
        this.x += Math.sin(this.time * 1.6) * 18 * dt;
      }
      this.y += this.vy * dt;
      if (this.y < minY || this.y > maxY) {
        this.vy *= -1;
      }
      this.fireCooldown -= dt;
      if (this.fireCooldown <= 0 && typeof spawnEnemyShot === "function") {
        this.fireCooldown = 1.55;
        spawnEnemyShot(this.x + this.radius - 4, this.y);
      }
    } else {
      this.x += this.speed * dt;
      if (this.vy !== 0) {
        this.y += this.vy * dt;
        if (this.y < minY || this.y > maxY) this.vy *= -1;
      }
    }

    if (this.x - this.radius > width + 20) {
      this.alive = false;
    }
  }

  takeDamage(amount) {
    this.hp -= amount;
    this.hitFlash = 0.12;
    if (this.hp <= 0) {
      this.alive = false;
      return true;
    }
    return false;
  }

  completeScan() {
    if (!this.needsScan || this.scanned) return null;
    this.scanned = true;
    this.needsScan = false;
    this.beingScanned = false;
    // 45% chance suspicious packet is actually SAFE, 55% MALWARE
    const isThreat = Math.random() < 0.55;
    this.scanResult = isThreat ? "malware" : "safe";
    if (isThreat) {
      this.type = "malware";
      this.color = "#ff3864";
      this.symbol = "✕";
      this.label = "MAL!";
      this.damage = 14;
      this.score = 220;
    } else {
      this.type = "safe";
      this.color = "#00d4ff";
      this.symbol = "✓";
      this.label = "SAFE";
      this.damage = 0;
      this.score = 200;
    }
    return this.scanResult;
  }

  drawTrail(ctx) {
    if (this.trail.length === 0) return;
    ctx.save();
    for (let i = 0; i < this.trail.length; i++) {
      const pt = this.trail[i];
      const frac = Math.max(0, pt.life / 0.28);
      ctx.globalAlpha = frac * 0.36;
      ctx.fillStyle = this.color;
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, this.radius * (0.28 + frac * 0.38), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  draw(ctx) {
    // Draw glowing particle trail behind packet
    this.drawTrail(ctx);

    ctx.save();
    ctx.translate(this.x, this.y);

    const glowColor = this.hitFlash > 0 ? "#ffffff" : this.color;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = this.type === "ransomware" ? 24 : 15;

    if (this.type === "safe") {
      // BLUE SAFE DATA: Rounded Diamond Shield
      ctx.save();
      ctx.rotate(Math.sin(this.time * 2.5) * 0.08);
      ctx.fillStyle = "rgba(0, 212, 255, 0.18)";
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -this.radius);
      ctx.lineTo(this.radius, 0);
      ctx.lineTo(0, this.radius);
      ctx.lineTo(-this.radius, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (this.type === "malware") {
      // RED MALWARE: Spiked Hazard Star Polygon
      ctx.save();
      ctx.rotate(this.time * 1.9);
      ctx.fillStyle = this.hitFlash > 0 ? "rgba(255,255,255,0.5)" : "rgba(255, 56, 100, 0.24)";
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2.4;
      const spikes = 8;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const a = (Math.PI * i) / spikes;
        const r = i % 2 === 0 ? this.radius : this.radius * 0.68;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (this.type === "powerup") {
      // GREEN BONUS DATA: Pulsing Hexagon Crystal
      ctx.save();
      const pulse = 1 + Math.sin(this.time * 5.5) * 0.08;
      ctx.scale(pulse, pulse);
      ctx.fillStyle = "rgba(0, 255, 157, 0.2)";
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        const px = Math.cos(a) * this.radius;
        const py = Math.sin(a) * this.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (this.type === "phishing") {
      // YELLOW SUSPICIOUS DATA: Warning Triangle
      ctx.save();
      ctx.rotate(Math.sin(this.time * 4.2) * 0.14);
      ctx.fillStyle = "rgba(255, 212, 0, 0.2)";
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2.6;
      const r = this.radius * 1.12;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.96, r * 0.78);
      ctx.lineTo(-r * 0.96, r * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (this.type === "ransomware") {
      // Heavy hexagonal boss node
      ctx.fillStyle = this.hitFlash > 0 ? "rgba(255,255,255,0.45)" : "rgba(255, 46, 189, 0.22)";
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + this.time * 0.5;
        const px = Math.cos(a) * this.radius;
        const py = Math.sin(a) * this.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Boss HP bar
      const bw = 72;
      const ratio = Math.max(0, this.hp / this.maxHp);
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(-bw / 2, -this.radius - 14, bw, 6);
      ctx.fillStyle = this.color;
      ctx.fillRect(-bw / 2, -this.radius - 14, bw * ratio, 6);
    } else if (this.type === "trojan") {
      // Armored octagon
      ctx.fillStyle = this.hitFlash > 0 ? "rgba(255,255,255,0.4)" : "rgba(184, 77, 255, 0.2)";
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i + 0.39;
        const px = Math.cos(a) * this.radius;
        const py = Math.sin(a) * this.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Armor bar
      const bw = 34;
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(-bw / 2, -this.radius - 10, bw, 4);
      ctx.fillStyle = this.color;
      ctx.fillRect(-bw / 2, -this.radius - 10, bw * (this.hp / this.maxHp), 4);
    } else {
      // DDoS fast diamond-chevron
      const r = this.radius;
      ctx.fillStyle = `${this.color}30`;
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-r * 0.9, -r * 0.9, r * 1.8, r * 1.8, 5);
      ctx.fill();
      ctx.stroke();
    }

    // Center symbol (never relying on color alone!)
    ctx.shadowBlur = 0;
    ctx.fillStyle = this.hitFlash > 0 ? "#06101e" : "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const symSize = this.type === "ransomware" ? 20 : this.type === "ddos" ? 11 : 13;
    ctx.font = `800 ${symSize}px ui-monospace, Consolas, monospace`;
    ctx.fillText(this.symbol, 0, this.type === "phishing" ? 2 : -1);

    // Compact label badge underneath the packet for instant accessibility
    ctx.font = "700 8px ui-monospace, Consolas, monospace";
    ctx.fillStyle = this.color;
    ctx.globalAlpha = 0.92;
    ctx.fillText(this.label, 0, this.radius + 10);

    // Circular scan progress ring for yellow suspicious packets
    if (this.needsScan && this.scanProgress > 0) {
      const ringR = this.radius + 9;
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = "rgba(255, 212, 0, 0.25)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#00ffea";
      ctx.shadowColor = "#00ffea";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.scanProgress);
      ctx.stroke();
    }

    ctx.restore();
  }
}
