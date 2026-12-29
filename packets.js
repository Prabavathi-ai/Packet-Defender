// packets.js - Packets, threats, powerups, and projectiles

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
  { kind: "shield", label: "SHD", color: "#00ff9d" },
  { kind: "overdrive", label: "OVR", color: "#ffb800" },
  { kind: "emp", label: "EMP", color: "#00f0ff" },
  { kind: "score", label: "x2", color: "#b84dff" },
];

export class Packet {
  constructor(type, x, y, speedScale = 1, opts = {}) {
    this.type = type;
    this.x = x;
    this.y = y;
    this.baseY = y;
    this.time = Math.random() * Math.PI * 2;
    this.alive = true;
    this.isSplitChild = Boolean(opts.isSplitChild);
    this.hitFlash = 0;

    switch (type) {
      case "safe":
        this.radius = 18;
        this.hp = 1;
        this.maxHp = 1;
        this.speed = 115 * speedScale;
        this.color = "#00ff9d";
        this.score = 120;
        this.damage = 0;
        this.label = "OK";
        break;

      case "phishing":
        this.radius = 19;
        this.hp = 1;
        this.maxHp = 1;
        this.speed = 125 * speedScale;
        this.color = "#ffb800";
        this.score = 160;
        this.damage = 14;
        this.label = "PHISH";
        this.waveAmp = 58 + Math.random() * 28;
        this.waveFreq = 2.6 + Math.random() * 1.1;
        break;

      case "trojan":
        this.radius = 25;
        this.hp = 3;
        this.maxHp = 3;
        this.speed = 92 * speedScale;
        this.color = "#b84dff";
        this.score = 260;
        this.damage = 22;
        this.label = "TRJ";
        break;

      case "ddos":
        this.radius = 13;
        this.hp = 1;
        this.maxHp = 1;
        this.speed = 215 * speedScale;
        this.color = "#ff7a00";
        this.score = 95;
        this.damage = 8;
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
        this.label = "BOSS";
        this.fireCooldown = 1.4;
        this.vy = (Math.random() < 0.5 ? -1 : 1) * 95;
        break;

      case "powerup": {
        const chosen = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
        this.powerKind = chosen.kind;
        this.label = chosen.label;
        this.color = chosen.color;
        this.radius = 18;
        this.hp = 1;
        this.maxHp = 1;
        this.speed = 110;
        this.score = 100;
        this.damage = 0;
        break;
      }

      case "malware":
      default:
        this.type = "malware";
        this.radius = this.isSplitChild ? 14 : 20;
        this.hp = this.isSplitChild ? 1 : 1;
        this.maxHp = this.hp;
        this.speed = (this.isSplitChild ? 185 : 138) * speedScale;
        this.color = "#ff3864";
        this.score = this.isSplitChild ? 80 : 100;
        this.damage = this.isSplitChild ? 8 : 12;
        this.label = this.isSplitChild ? "!" : "MAL";
        break;
    }
  }

  get isHostile() {
    return this.type !== "safe" && this.type !== "powerup";
  }

  update(dt, width, height, spawnEnemyShot) {
    this.time += dt;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);

    if (this.type === "phishing") {
      this.x += this.speed * dt;
      this.y = this.baseY + Math.sin(this.time * this.waveFreq) * this.waveAmp;
      this.y = Math.max(88 + this.radius, Math.min(height - 46 - this.radius, this.y));
    } else if (this.type === "ransomware") {
      // Hover near the left-mid siege zone while strafing vertically and firing rightward
      const targetX = 240;
      if (this.x < targetX) {
        this.x += this.speed * 1.6 * dt;
      } else {
        this.x += Math.sin(this.time * 1.6) * 18 * dt;
      }
      this.y += this.vy * dt;
      if (this.y < this.radius + 88 || this.y > height - this.radius - 46) {
        this.vy *= -1;
      }
      this.fireCooldown -= dt;
      if (this.fireCooldown <= 0 && typeof spawnEnemyShot === "function") {
        this.fireCooldown = 1.55;
        spawnEnemyShot(this.x + this.radius - 4, this.y);
      }
    } else {
      this.x += this.speed * dt;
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

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    const glowColor = this.hitFlash > 0 ? "#ffffff" : this.color;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = this.type === "ransomware" ? 24 : 14;

    if (this.type === "safe") {
      // Glowing diamond data packet
      ctx.rotate(Math.sin(this.time * 2) * 0.08);
      ctx.fillStyle = "rgba(0, 255, 157, 0.16)";
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -this.radius);
      ctx.lineTo(this.radius, 0);
      ctx.lineTo(0, this.radius);
      ctx.lineTo(-this.radius, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (this.type === "powerup") {
      // Pulsing circular capsule
      const pulse = 1 + Math.sin(this.time * 6) * 0.08;
      ctx.scale(pulse, pulse);
      ctx.fillStyle = "rgba(6, 14, 30, 0.9)";
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (this.type === "ransomware") {
      // Heavy hexagonal boss node
      ctx.fillStyle = this.hitFlash > 0 ? "rgba(255,255,255,0.45)" : "rgba(255, 46, 189, 0.2)";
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

      // Small armor pip indicator
      const bw = 34;
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(-bw / 2, -this.radius - 10, bw, 4);
      ctx.fillStyle = this.color;
      ctx.fillRect(-bw / 2, -this.radius - 10, bw * (this.hp / this.maxHp), 4);
    } else {
      // Standard square/hex cyber packet (malware, phishing, ddos)
      const r = this.radius;
      ctx.rotate(this.type === "phishing" ? Math.sin(this.time * 4) * 0.22 : 0);
      ctx.fillStyle = this.hitFlash > 0 ? "rgba(255,255,255,0.45)" : `${this.color}2e`;
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-r * 0.9, -r * 0.9, r * 1.8, r * 1.8, 6);
      ctx.fill();
      ctx.stroke();
    }

    // Center label
    ctx.shadowBlur = 0;
    ctx.fillStyle = this.hitFlash > 0 ? "#06101e" : "#ffffff";
    ctx.font = `700 ${this.type === "ddos" ? 8 : this.type === "ransomware" ? 13 : 10}px ui-monospace, Consolas, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.label, 0, 1);

    ctx.restore();
  }
}
