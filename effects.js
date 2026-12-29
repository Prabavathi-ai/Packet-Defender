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

    // Pre-generate horizontal data streams for parallax depth
    this.streams = Array.from({ length: 18 }, (_, i) => ({
      x: Math.random() * width,
      y: 65 + ((i * 36) % (height - 130)),
      speed: 50 + Math.random() * 110,
      length: 70 + Math.random() * 160,
      alpha: 0.08 + Math.random() * 0.14,
      color: i % 2 === 0 ? "#00d4ff" : "#a855f7",
    }));

    // Holographic background network nodes (mid/far parallax layer)
    this.holoNodes = Array.from({ length: 14 }, (_, i) => ({
      x: Math.random() * width,
      y: 80 + Math.random() * (height - 160),
      speed: 14 + Math.random() * 24,
      radius: 10 + Math.random() * 16,
      phase: Math.random() * Math.PI * 2,
      color: i % 3 === 0 ? "#b84dff" : "#00d4ff",
    }));

    // Circuit pathways running across the arena (horizontal PCB lanes)
    this.arenaLanes = [0.22, 0.36, 0.5, 0.64, 0.78].map((frac, idx) => ({
      y: height * frac,
      color: idx % 2 === 0 ? "#00d4ff" : "#b84dff",
      pulseOffset: Math.random(),
      pulseSpeed: 0.22 + Math.random() * 0.14,
    }));

    // Floating binary particles for the main menu
    this.binaryParticles = Array.from({ length: 42 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      speed: 18 + Math.random() * 44,
      char: Math.random() < 0.5 ? "0" : "1",
      size: 11 + Math.floor(Math.random() * 9),
      alpha: 0.12 + Math.random() * 0.28,
      drift: (Math.random() - 0.5) * 14,
    }));

    // Moving network constellation nodes
    this.networkNodes = Array.from({ length: 26 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 26,
      vy: (Math.random() - 0.5) * 20,
      radius: 2 + Math.random() * 2.5,
      pulse: Math.random() * Math.PI * 2,
    }));

    // Circuit-board PCB traces with traveling signal pulses
    this.circuitTraces = Array.from({ length: 14 }, (_, i) => {
      const startX = (i % 2 === 0 ? -40 : width + 40);
      const dir = i % 2 === 0 ? 1 : -1;
      const y1 = 70 + ((i * 53) % (height - 140));
      const seg1 = 140 + Math.random() * 220;
      const stepY = (Math.random() < 0.5 ? -1 : 1) * (40 + Math.random() * 80);
      const seg2 = 120 + Math.random() * 180;
      return {
        points: [
          { x: startX, y: y1 },
          { x: startX + dir * seg1, y: y1 },
          { x: startX + dir * (seg1 + 40), y: y1 + stepY },
          { x: startX + dir * (seg1 + 40 + seg2), y: y1 + stepY },
        ],
        progress: Math.random(),
        speed: 0.14 + Math.random() * 0.16,
        color: i % 3 === 0 ? "#00ff9d" : "#00f0ff",
      };
    });
    this.menuTime = 0;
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
    if (this.particles.length > 180) count = Math.min(count, 6);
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
    if (this.particles.length > 180) return;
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
    this.menuTime += dt;
    this.gridOffset = (this.gridOffset + dt * 44 * speedMultiplier) % 64;

    for (const s of this.streams) {
      s.x += s.speed * dt * speedMultiplier;
      if (s.x - s.length > this.width) {
        s.x = -20;
        s.y = 65 + Math.random() * (this.height - 130);
      }
    }

    for (const hn of this.holoNodes) {
      hn.x -= hn.speed * dt * speedMultiplier;
      hn.phase += dt * 1.8;
      if (hn.x + hn.radius < -20) {
        hn.x = this.width + hn.radius + 20;
        hn.y = 80 + Math.random() * (this.height - 160);
      }
    }

    for (const lane of this.arenaLanes) {
      lane.pulseOffset = (lane.pulseOffset + lane.pulseSpeed * dt * speedMultiplier) % 1;
    }

    for (const bp of this.binaryParticles) {
      bp.y -= bp.speed * dt;
      bp.x += bp.drift * dt;
      if (bp.y < -24) {
        bp.y = this.height + 16;
        bp.x = Math.random() * this.width;
        bp.char = Math.random() < 0.5 ? "0" : "1";
      }
      if (bp.x < -20) bp.x = this.width + 20;
      if (bp.x > this.width + 20) bp.x = -20;
    }

    for (const n of this.networkNodes) {
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      n.pulse += dt * 2.4;
      if (n.x < 10 || n.x > this.width - 10) n.vx *= -1;
      if (n.y < 10 || n.y > this.height - 10) n.vy *= -1;
    }

    for (const tr of this.circuitTraces) {
      tr.progress = (tr.progress + tr.speed * dt) % 1;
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

  drawMenuBackground(ctx, showParticles = true) {
    // Deep cyber background with subtle radial core glow
    const bg = ctx.createLinearGradient(0, 0, 0, this.height);
    bg.addColorStop(0, "#03060f");
    bg.addColorStop(0.5, "#060e20");
    bg.addColorStop(1, "#040814");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.width, this.height);

    const coreGlow = ctx.createRadialGradient(
      this.width / 2,
      this.height * 0.42,
      40,
      this.width / 2,
      this.height * 0.42,
      560
    );
    coreGlow.addColorStop(0, "rgba(0, 240, 255, 0.14)");
    coreGlow.addColorStop(0.5, "rgba(0, 90, 200, 0.06)");
    coreGlow.addColorStop(1, "transparent");
    ctx.fillStyle = coreGlow;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle perspective-feel grid
    ctx.save();
    ctx.strokeStyle = "#00f0ff";
    ctx.globalAlpha = 0.055;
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

    // Circuit-board traces with traveling signal pulses
    for (const tr of this.circuitTraces) {
      const pts = tr.points;
      ctx.globalAlpha = 0.2;
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      // Solder pads at ends/corners
      ctx.fillStyle = tr.color;
      ctx.globalAlpha = 0.35;
      for (let i = 1; i < pts.length; i++) {
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Traveling signal pulse along the trace
      const segCount = pts.length - 1;
      const tTotal = tr.progress * segCount;
      const segIdx = Math.min(segCount - 1, Math.floor(tTotal));
      const localT = tTotal - segIdx;
      const px = pts[segIdx].x + (pts[segIdx + 1].x - pts[segIdx].x) * localT;
      const py = pts[segIdx].y + (pts[segIdx + 1].y - pts[segIdx].y) * localT;

      ctx.globalAlpha = 0.9;
      ctx.shadowColor = tr.color;
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(px, py, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Moving network connection lines
    if (showParticles) {
      const maxDist = 175;
      ctx.lineWidth = 1;
      for (let i = 0; i < this.networkNodes.length; i++) {
        const a = this.networkNodes[i];
        for (let j = i + 1; j < this.networkNodes.length; j++) {
          const b = this.networkNodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < maxDist) {
            ctx.globalAlpha = (1 - d / maxDist) * 0.24;
            ctx.strokeStyle = "#00f0ff";
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Glowing network nodes
      for (const n of this.networkNodes) {
        const p = 0.65 + Math.sin(n.pulse) * 0.35;
        ctx.globalAlpha = 0.45 * p;
        ctx.fillStyle = "#00f0ff";
        ctx.shadowColor = "#00f0ff";
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius * (0.9 + p * 0.2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // Floating binary particles
      ctx.font = "700 13px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const bp of this.binaryParticles) {
        ctx.globalAlpha = bp.alpha;
        ctx.fillStyle = bp.char === "1" ? "#00f0ff" : "#00ff9d";
        ctx.font = `700 ${bp.size}px ui-monospace, Consolas, monospace`;
        ctx.fillText(bp.char, bp.x, bp.y);
      }
    }

    ctx.restore();
  }

  drawBackground(ctx, theme = "#00d4ff") {
    // Deep dark-navy futuristic base gradient
    const grad = ctx.createLinearGradient(0, 0, this.width, this.height);
    grad.addColorStop(0, "#030716");
    grad.addColorStop(0.5, "#071029");
    grad.addColorStop(1, "#0a0822");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle neon blue (left) and purple (right) ambient lighting pools
    const leftGlow = ctx.createRadialGradient(80, this.height / 2, 20, 80, this.height / 2, 420);
    leftGlow.addColorStop(0, "rgba(0, 212, 255, 0.16)");
    leftGlow.addColorStop(1, "transparent");
    ctx.fillStyle = leftGlow;
    ctx.fillRect(0, 0, this.width, this.height);

    const rightGlow = ctx.createRadialGradient(
      this.width - 70,
      this.height / 2,
      20,
      this.width - 70,
      this.height / 2,
      440
    );
    rightGlow.addColorStop(0, "rgba(184, 77, 255, 0.16)");
    rightGlow.addColorStop(1, "transparent");
    ctx.fillStyle = rightGlow;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.save();

    // Parallax Layer 1: Animated scrolling grid
    ctx.strokeStyle = "#00d4ff";
    ctx.globalAlpha = 0.065;
    ctx.lineWidth = 1;
    const step = 64;
    ctx.beginPath();
    for (let x = -step + this.gridOffset; x <= this.width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    for (let y = 0; y <= this.height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }
    ctx.stroke();

    // Parallax Layer 2: Holographic floating network nodes
    for (const hn of this.holoNodes) {
      const pulse = 0.75 + Math.sin(hn.phase) * 0.25;
      ctx.globalAlpha = 0.12 * pulse;
      ctx.strokeStyle = hn.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hn.x, hn.y, hn.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.08 * pulse;
      ctx.beginPath();
      ctx.arc(hn.x, hn.y, hn.radius * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = hn.color;
      ctx.fill();
    }

    // Parallax Layer 3: Glowing horizontal circuit pathways & traveling pulses
    for (const lane of this.arenaLanes) {
      ctx.globalAlpha = 0.14;
      ctx.strokeStyle = lane.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(56, lane.y);
      ctx.lineTo(this.width - 72, lane.y);
      ctx.stroke();

      // Traveling signal pulse from Entry Point -> Firewall
      const px = 56 + (this.width - 128) * lane.pulseOffset;
      const pg = ctx.createLinearGradient(px - 70, lane.y, px + 10, lane.y);
      pg.addColorStop(0, "transparent");
      pg.addColorStop(1, lane.color);
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = pg;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px - 70, lane.y);
      ctx.lineTo(px + 10, lane.y);
      ctx.stroke();
    }

    // Horizontal data stream streaks
    for (const s of this.streams) {
      const sg = ctx.createLinearGradient(s.x - s.length, s.y, s.x, s.y);
      sg.addColorStop(0, "transparent");
      sg.addColorStop(1, s.color);
      ctx.globalAlpha = s.alpha;
      ctx.strokeStyle = sg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x - s.length, s.y);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }

    // Top & bottom subtle rail frames
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = theme;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 62);
    ctx.lineTo(this.width, 62);
    ctx.moveTo(0, this.height - 22);
    ctx.lineTo(this.width, this.height - 22);
    ctx.stroke();

    ctx.restore();
  }

  drawEntryPortal(ctx) {
    const x = 44;
    const cy = this.height / 2;
    const t = this.menuTime;

    ctx.save();
    // Vertical emitter spine
    const grad = ctx.createLinearGradient(0, 64, 90, 64);
    grad.addColorStop(0, "rgba(0, 212, 255, 0.28)");
    grad.addColorStop(1, "transparent");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 64, 90, this.height - 88);

    // Core ingress beam line
    ctx.strokeStyle = "#00f0ff";
    ctx.shadowColor = "#00f0ff";
    ctx.shadowBlur = 18;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, 76);
    ctx.lineTo(x, this.height - 34);
    ctx.stroke();

    // Pulsing holographic ingress rings
    for (let i = 0; i < 3; i++) {
      const yPos = 150 + i * ((this.height - 260) / 2);
      const r = 14 + Math.sin(t * 4 + i * 1.4) * 3;
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = "#041428";
      ctx.strokeStyle = "#00f0ff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, yPos, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Label
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = "#00f0ff";
    ctx.font = "700 10px ui-monospace, Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText("INGRESS", 12, 82);
    ctx.restore();
  }

  drawFirewallLine(ctx, integrityRatio) {
    const x = this.width - 56;
    const t = this.menuTime;
    const barColor =
      integrityRatio > 0.55 ? "#00f0ff" : integrityRatio > 0.25 ? "#ffb800" : "#ff3864";
    const secColor = "#b84dff";

    ctx.save();
    // Ambient shield glow zone on right side
    const glow = ctx.createLinearGradient(x - 42, 0, this.width, 0);
    glow.addColorStop(0, "transparent");
    glow.addColorStop(1, barColor);
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = glow;
    ctx.fillRect(x - 42, 62, this.width - (x - 42), this.height - 84);

    // Main vertical energy firewall barrier
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = barColor;
    ctx.shadowColor = barColor;
    ctx.shadowBlur = 20;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, 66);
    ctx.lineTo(x, this.height - 26);
    ctx.stroke();

    // Secondary purple dashed shield weave
    ctx.shadowBlur = 0;
    ctx.strokeStyle = secColor;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -t * 48;
    ctx.beginPath();
    ctx.moveTo(x + 12, 66);
    ctx.lineTo(x + 12, this.height - 26);
    ctx.stroke();
    ctx.setLineDash([]);

    // Label
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = barColor;
    ctx.font = "700 10px ui-monospace, Consolas, monospace";
    ctx.textAlign = "right";
    ctx.fillText("FIREWALL", this.width - 14, 82);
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
