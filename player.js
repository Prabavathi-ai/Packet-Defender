// player.js - Cyber Guardian player craft, movement, weapons, and EMP Nova

import { Projectile } from "./packets.js";

export class Player {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.reset();
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.x = Math.max(130, Math.min(width - 96, this.x));
    this.y = Math.max(92, Math.min(height - 52, this.y));
  }

  reset() {
    this.x = this.width - 148;
    this.y = this.height / 2;
    this.radius = 22;
    this.speed = 500;
    this.tilt = 0;
    this.fireTimer = 0;
    this.baseFireRate = 0.17;
    this.overdriveTimer = 0;
    this.scoreBoostTimer = 0;
    this.empCharge = 100; // Starts ready!
    this.invulnTimer = 0;
    this.thrustTime = 0;
  }

  update(dt, input, pointerTarget) {
    this.thrustTime += dt;
    if (this.fireTimer > 0) this.fireTimer = Math.max(0, this.fireTimer - dt);
    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    if (this.scoreBoostTimer > 0) this.scoreBoostTimer = Math.max(0, this.scoreBoostTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.empCharge = Math.min(100, this.empCharge + dt * 6.5);

    let dx = 0;
    let dy = 0;
    if (input.left) dx -= 1;
    if (input.right) dx += 1;
    if (input.up) dy -= 1;
    if (input.down) dy += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      this.x += dx * this.speed * dt;
      this.y += dy * this.speed * dt;
      this.tilt = this.tilt + (dx * 0.28 - this.tilt) * Math.min(1, dt * 12);
    } else if (pointerTarget && pointerTarget.active) {
      const pdx = pointerTarget.x - this.x;
      const pdy = pointerTarget.y - this.y;
      const dist = Math.hypot(pdx, pdy);
      if (dist > 4) {
        const move = Math.min(dist, this.speed * 1.15 * dt);
        this.x += (pdx / dist) * move;
        this.y += (pdy / dist) * move;
        this.tilt += ((pdx / 180) * 0.28 - this.tilt) * Math.min(1, dt * 10);
      } else {
        this.tilt *= 0.85;
      }
    } else {
      this.tilt *= 0.85;
    }

    // Clamp to arena between Ingress Portal (left) and Cyber Firewall (right)
    this.x = Math.max(130, Math.min(this.width - 96, this.x));
    this.y = Math.max(92, Math.min(this.height - 52, this.y));
  }

  tryFire() {
    if (this.fireTimer > 0) return [];
    const overdrive = this.overdriveTimer > 0;
    this.fireTimer = overdrive ? 0.1 : this.baseFireRate;

    const shots = [];
    if (overdrive) {
      shots.push(
        new Projectile(this.x - 24, this.y, -860, 0, { color: "#ffb800", damage: 1 }),
        new Projectile(this.x - 14, this.y - 16, -820, -110, { color: "#00f0ff", damage: 1 }),
        new Projectile(this.x - 14, this.y + 16, -820, 110, { color: "#00f0ff", damage: 1 })
      );
    } else {
      shots.push(
        new Projectile(this.x - 18, this.y - 10, -820, 0, { color: "#00f0ff", damage: 1 }),
        new Projectile(this.x - 18, this.y + 10, -820, 0, { color: "#00f0ff", damage: 1 })
      );
    }
    return shots;
  }

  canUseEmp() {
    return this.empCharge >= 100;
  }

  consumeEmp() {
    if (!this.canUseEmp()) return false;
    this.empCharge = 0;
    return true;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(-Math.PI / 2 + this.tilt * 0.6);

    // Blink softly when invulnerable
    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 18) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    const accent = this.overdriveTimer > 0 ? "#ffb800" : "#00f0ff";

    // Engine thrust flame
    const flameH = 14 + Math.sin(this.thrustTime * 42) * 5;
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.moveTo(-8, 16);
    ctx.lineTo(0, 16 + flameH);
    ctx.lineTo(8, 16);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Outer wing hull
    ctx.shadowColor = accent;
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#08172d";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(24, 16);
    ctx.lineTo(10, 10);
    ctx.lineTo(0, 18);
    ctx.lineTo(-10, 10);
    ctx.lineTo(-24, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cockpit core
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(6, 4);
    ctx.lineTo(0, 8);
    ctx.lineTo(-6, 4);
    ctx.closePath();
    ctx.fill();

    // Shield ring when overdrive or invuln active
    if (this.overdriveTimer > 0) {
      ctx.strokeStyle = "rgba(255, 184, 0, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
