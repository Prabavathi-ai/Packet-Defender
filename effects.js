// effects.js - Visual effects, particles, shockwaves, floating text, cyber background

export class EffectsManager {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.particles = [];
    this.popups = [];
    this.shockwaves = [];
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.gridOffset = 0;

    // Pre-generate scrolling binary/data streams for background depth
    this.streams = Array.from({ length: 22 }, (_, i) => ({
      x: (i / 22) * width + Math.random() * 24,
      y: Math.random() * height,
      speed: 35 + Math.random() * 85,
      length: 60 + Math.random() * 140,
      alpha: 0.05 + Math.random() * 0.12,
    }));
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
  }

  reset() {
    this.particles.length = 0;
    this.popups.length = 0;
    this.shockwaves.length = 0;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
  }

  addShake(intensity = 6, duration = 0.2) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  spawnExplosion(x, y, color, count = 18, speed = 190) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = speed * (0.35 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.35,
        size: 2 + Math.random() * 3.5,
        color,
      });
    }
  }

  spawnSparks(x, y, color, count = 6) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0,
        maxLife: 0.2 + Math.random() * 0.2,
        size: 1.5 + Math.random() * 2,
        color,
      });
    }
  }

  spawnShockwave(x, y, color = "#00f0ff", maxRadius = 460) {
    this.shockwaves.push({
      x,
      y,
      radius: 14,
      maxRadius,
      alpha: 0.95,
      color,
    });
  }

  spawnPopup(x, y, text, color = "#ffffff", size = 16) {
    this.popups.push({
      x,
      y,
      vy: -55,
      text,
      color,
      size,
      life: 0,
      maxLife: 0.95,
    });
  }

  update(dt, speedMultiplier = 1) {
    this.gridOffset = (this.gridOffset + dt * 52 * speedMultiplier) % 64;

    for (const s of this.streams) {
      s.y += s.speed * dt * speedMultiplier;
      if (s.y - s.length > this.height) {
        s.y = -20;
        s.x = Math.random() * this.width;
      }
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeIntensity = 0;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const w = this.shockwaves[i];
      w.radius += dt * 980;
      w.alpha = Math.max(0, 1 - w.radius / w.maxRadius);
      if (w.radius >= w.maxRadius) {
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life += dt;
      if (pop.life >= pop.maxLife) {
        this.popups.splice(i, 1);
        continue;
      }
      pop.y += pop.vy * dt;
      pop.vy *= 0.95;
    }
  }

  getShakeOffset() {
    if (this.shakeTime <= 0) return { x: 0, y: 0 };
    const mag = this.shakeIntensity * (this.shakeTime * 4);
    return {
      x: (Math.random() - 0.5) * mag,
      y: (Math.random() - 0.5) * mag,
    };
  }

  drawBackground(ctx, theme = "#00f0ff") {
    // Deep gradient base
    const grad = ctx.createLinearGradient(0, 0, 0, this.height);
    grad.addColorStop(0, "#040814");
    grad.addColorStop(0.55, "#071022");
    grad.addColorStop(1, "#09142c");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle moving cyber grid
    ctx.save();
    ctx.strokeStyle = theme;
    ctx.globalAlpha = 0.08;
    ctx.lineWidth = 1;
    const step = 64;
    ctx.beginPath();
    for (let x = 0; x <= this.width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    for (let y = -step + this.gridOffset; y <= this.height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }
    ctx.stroke();

    // Vertical data stream streaks
    for (const s of this.streams) {
      const sg = ctx.createLinearGradient(s.x, s.y - s.length, s.x, s.y);
      sg.addColorStop(0, "transparent");
      sg.addColorStop(1, theme);
      ctx.globalAlpha = s.alpha;
      ctx.strokeStyle = sg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - s.length);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawFirewallLine(ctx, integrityRatio, theme = "#00f0ff") {
    const y = this.height - 26;
    const barColor =
      integrityRatio > 0.55 ? "#00ff9d" : integrityRatio > 0.25 ? "#ffb800" : "#ff3864";

    ctx.save();
    ctx.strokeStyle = barColor;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(this.width, y);
    ctx.stroke();

    // Subtle bottom glow
    ctx.setLineDash([]);
    const glow = ctx.createLinearGradient(0, y, 0, this.height);
    glow.addColorStop(0, barColor);
    glow.addColorStop(1, "transparent");
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = glow;
    ctx.fillRect(0, y, this.width, 26);

    // Side anchor ticks
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = theme;
    ctx.fillRect(0, y - 5, 10, 10);
    ctx.fillRect(this.width - 10, y - 5, 10, 10);
    ctx.restore();
  }

  drawEffects(ctx) {
    // Shockwaves
    ctx.save();
    for (const w of this.shockwaves) {
      ctx.globalAlpha = w.alpha;
      ctx.strokeStyle = w.color;
      ctx.lineWidth = 6 * w.alpha + 2;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Particles
    for (const p of this.particles) {
      const alpha = 1 - p.life / p.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + alpha * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating popups
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const pop of this.popups) {
      const alpha = 1 - pop.life / pop.maxLife;
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${pop.size}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = pop.color;
      ctx.shadowColor = pop.color;
      ctx.shadowBlur = 10;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }
}
