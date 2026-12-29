// player.js - Cyber Guardian futuristic defensive control station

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
    this.vx = 0;
    this.vy = 0;
    this.radius = 26;
    this.maxSpeed = 540;
    this.tilt = 0;

    this.fireTimer = 0;
    this.baseFireRate = 0.16;
    this.muzzleFlash = 0;
    this.recoilX = 0;

    this.overdriveTimer = 0;
    this.scoreBoostTimer = 0;
    this.empCharge = 100; // Starts ready

    // Active Aegis Intercept Shield
    this.shieldActiveTimer = 0;
    this.shieldCooldown = 0;
    this.shieldRadius = 56;
    this.shieldFlare = 0;

    // Animations & reactions
    this.animTime = 0;
    this.activationTimer = 0.85; // Boot-up animation when deploying
    this.damageFlash = 0;
    this.invulnTimer = 0;
    this.aimY = this.y;
    this.usingPointer = false;
  }

  triggerDamage() {
    this.damageFlash = 0.35;
    this.recoilX = 12;
  }

  activateShield() {
    if (this.shieldCooldown > 0) return false;
    this.shieldActiveTimer = 0.75;
    this.shieldCooldown = 0.9;
    this.shieldFlare = 0.25;
    return true;
  }

  get isShieldActive() {
    return this.shieldActiveTimer > 0;
  }

  update(dt, input, pointerTarget) {
    this.animTime += dt;
    if (this.activationTimer > 0) this.activationTimer = Math.max(0, this.activationTimer - dt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt);
    if (this.muzzleFlash > 0) this.muzzleFlash = Math.max(0, this.muzzleFlash - dt);
    if (this.shieldActiveTimer > 0) this.shieldActiveTimer = Math.max(0, this.shieldActiveTimer - dt);
    if (this.shieldCooldown > 0) this.shieldCooldown = Math.max(0, this.shieldCooldown - dt);
    if (this.shieldFlare > 0) this.shieldFlare = Math.max(0, this.shieldFlare - dt);
    if (this.fireTimer > 0) this.fireTimer = Math.max(0, this.fireTimer - dt);
    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    if (this.scoreBoostTimer > 0) this.scoreBoostTimer = Math.max(0, this.scoreBoostTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    // Smooth recoil recovery
    this.recoilX += (0 - this.recoilX) * Math.min(1, dt * 16);

    // Passive EMP recharge
    this.empCharge = Math.min(100, this.empCharge + dt * 6.5);

    let dx = 0;
    let dy = 0;
    if (input.left) dx -= 1;
    if (input.right) dx += 1;
    if (input.up) dy -= 1;
    if (input.down) dy += 1;

    if (dx !== 0 || dy !== 0) {
      this.usingPointer = false;
      const len = Math.hypot(dx, dy);
      const targetVx = (dx / len) * this.maxSpeed;
      const targetVy = (dy / len) * this.maxSpeed;
      this.vx += (targetVx - this.vx) * Math.min(1, dt * 14);
      this.vy += (targetVy - this.vy) * Math.min(1, dt * 14);
    } else if (pointerTarget && pointerTarget.active) {
      this.usingPointer = true;
      this.aimY = pointerTarget.y;
      const pdx = pointerTarget.x - this.x;
      const pdy = pointerTarget.y - this.y;
      const targetVx = Math.max(-this.maxSpeed, Math.min(this.maxSpeed, pdx * 8));
      const targetVy = Math.max(-this.maxSpeed, Math.min(this.maxSpeed, pdy * 8));
      this.vx += (targetVx - this.vx) * Math.min(1, dt * 15);
      this.vy += (targetVy - this.vy) * Math.min(1, dt * 15);
    } else {
      // Smooth damping
      this.vx *= Math.pow(0.001, dt);
      this.vy *= Math.pow(0.001, dt);
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Gentle banking tilt based on vertical velocity
    const targetTilt = (this.vy / this.maxSpeed) * 0.22;
    this.tilt += (targetTilt - this.tilt) * Math.min(1, dt * 12);

    // Clamp inside arena between Ingress Portal (left) and Cyber Firewall (right)
    this.x = Math.max(130, Math.min(this.width - 96, this.x));
    this.y = Math.max(92, Math.min(this.height - 52, this.y));
  }

  tryFire() {
    if (this.fireTimer > 0) return [];
    const overdrive = this.overdriveTimer > 0;
    this.fireTimer = overdrive ? 0.095 : this.baseFireRate;
    this.muzzleFlash = 0.09;
    this.recoilX = 5;

    const shots = [];
    if (overdrive) {
      shots.push(
        new Projectile(this.x - 28, this.y, -880, 0, { color: "#ffb800", damage: 1 }),
        new Projectile(this.x - 18, this.y - 18, -830, -110, { color: "#00f0ff", damage: 1 }),
        new Projectile(this.x - 18, this.y + 18, -830, 110, { color: "#00f0ff", damage: 1 })
      );
    } else {
      shots.push(
        new Projectile(this.x - 22, this.y - 11, -840, 0, { color: "#00f0ff", damage: 1 }),
        new Projectile(this.x - 22, this.y + 11, -840, 0, { color: "#00f0ff", damage: 1 })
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
    this.muzzleFlash = 0.2;
    return true;
  }

  draw(ctx) {
    // Idle vertical bobbing when calm
    const idleBob = Math.sin(this.animTime * 3.1) * 3.5;
    const drawX = this.x + this.recoilX;
    const drawY = this.y + idleBob;

    // Determine primary theme color
    const isDamaged = this.damageFlash > 0;
    const isOverdrive = this.overdriveTimer > 0;
    const primary = isDamaged ? "#ff3864" : isOverdrive ? "#ffb800" : "#00f0ff";
    const secondary = isDamaged ? "#ff7a99" : "#b84dff";

    // Activation scale & expanding boot ring
    const actProgress = 1 - this.activationTimer / 0.85;
    const scale = this.activationTimer > 0 ? 0.55 + actProgress * 0.45 : 1;

    ctx.save();
    ctx.translate(drawX, drawY);

    // Subtle targeting guide line toward Ingress Portal when firing / aiming
    if (this.muzzleFlash > 0 || this.usingPointer) {
      ctx.save();
      const guide = ctx.createLinearGradient(-32, 0, -240, 0);
      guide.addColorStop(0, `${primary}44`);
      guide.addColorStop(1, "transparent");
      ctx.strokeStyle = guide;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(-32, 0);
      ctx.lineTo(-240, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Activation boot-up ring
    if (this.activationTimer > 0) {
      ctx.save();
      ctx.globalAlpha = 1 - actProgress;
      ctx.strokeStyle = "#00f0ff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 26 + actProgress * 58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.scale(scale, scale);

    // Blink gently during invulnerability frames
    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 18) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    // 1. Animated Glowing Outer Shield Arcs
    ctx.save();
    ctx.shadowColor = primary;
    ctx.shadowBlur = this.isShieldActive ? 28 : 16;
    ctx.strokeStyle = this.isShieldActive ? "#00ffea" : primary;
    ctx.lineWidth = this.isShieldActive ? 4.5 : isDamaged ? 3.5 : 2.2;
    ctx.globalAlpha = this.isShieldActive ? 0.95 : isDamaged ? 0.95 : 0.65;

    // Front shield arc (left-facing)
    ctx.rotate(Math.sin(this.animTime * 2) * 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, this.radius + 11, Math.PI * 0.62, Math.PI * 1.38);
    ctx.stroke();

    // Active Aegis Intercept Barrier (bright expanding energy dome)
    if (this.isShieldActive) {
      const sRatio = this.shieldActiveTimer / 0.75;
      const domeR = this.shieldRadius + (1 - sRatio) * 6;
      const domeGrad = ctx.createRadialGradient(0, 0, this.radius * 0.5, 0, 0, domeR);
      domeGrad.addColorStop(0, "rgba(0, 255, 234, 0.04)");
      domeGrad.addColorStop(0.75, "rgba(0, 240, 255, 0.22)");
      domeGrad.addColorStop(1, "rgba(0, 255, 234, 0.5)");
      ctx.fillStyle = domeGrad;
      ctx.beginPath();
      ctx.arc(0, 0, domeR, Math.PI * 0.45, Math.PI * 1.55);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, domeR, Math.PI * 0.45, Math.PI * 1.55);
      ctx.stroke();
    }

    // Counter-rotating purple energy segments
    ctx.strokeStyle = secondary;
    ctx.rotate(this.animTime * (isOverdrive ? 3.2 : 1.4));
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 3; i++) {
      const start = (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 16, start, start + 0.55);
      ctx.stroke();
    }
    ctx.restore();

    // Tilt chassis slightly with vertical movement
    ctx.rotate(this.tilt);

    // 2. Rear thruster stabilizers (right side)
    const thrust = 12 + Math.sin(this.animTime * 38) * 4;
    ctx.fillStyle = primary;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.moveTo(18, -9);
    ctx.lineTo(18 + thrust, 0);
    ctx.lineTo(18, 9);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // 3. Futuristic Defensive Control Station Hull (octagon + twin left emitters)
    ctx.shadowColor = primary;
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#08142b";
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.6;

    // Winged sentinel body facing left
    ctx.beginPath();
    ctx.moveTo(-26, -10);
    ctx.lineTo(-10, -24);
    ctx.lineTo(16, -20);
    ctx.lineTo(22, -8);
    ctx.lineTo(22, 8);
    ctx.lineTo(16, 20);
    ctx.lineTo(-10, 24);
    ctx.lineTo(-26, 10);
    ctx.lineTo(-18, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dual rail-cannon emitters on left side
    ctx.fillStyle = "#0b2244";
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 2;
    ctx.fillRect(-31, -15, 14, 7);
    ctx.strokeRect(-31, -15, 14, 7);
    ctx.fillRect(-31, 8, 14, 7);
    ctx.strokeRect(-31, 8, 14, 7);

    // Muzzle flash glow
    if (this.muzzleFlash > 0) {
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = primary;
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(-33, -11.5, 5, 0, Math.PI * 2);
      ctx.arc(-33, 11.5, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Pulsing Central Energy Core
    const corePulse = 7 + Math.sin(this.animTime * (isOverdrive ? 14 : 6)) * 1.8;
    const coreGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, corePulse * 1.6);
    coreGrad.addColorStop(0, "#ffffff");
    coreGrad.addColorStop(0.45, primary);
    coreGrad.addColorStop(1, "transparent");
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, corePulse * 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Core inner diamond
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -corePulse);
    ctx.lineTo(corePulse, 0);
    ctx.lineTo(0, corePulse);
    ctx.lineTo(-corePulse, 0);
    ctx.closePath();
    ctx.stroke();

    // Damage shield fracture flash
    if (isDamaged) {
      ctx.fillStyle = "rgba(255, 56, 100, 0.25)";
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 10, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
