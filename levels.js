// levels.js - Scalable configuration for 6 playable sectors

export const LEVELS = [
  {
    id: 1,
    code: "SECTOR 01",
    name: "Cyber Training",
    theme: "#00f0ff",
    duration: 42,
    spawnInterval: 1.35,
    minSpawnInterval: 1.05,
    speedScale: 0.78,
    bossCount: 0,
    tutorial: true,
    objective: "Intercept harmful RED packets • Let safe BLUE packets pass",
    obstacles: [
      { x: 480, y: 235, radius: 24, label: "NODE" },
      { x: 760, y: 495, radius: 24, label: "NODE" },
    ],
    weights: {
      safe: 0.36,
      malware: 0.56,
      phishing: 0.0,
      trojan: 0.0,
      ddos: 0.0,
      powerup: 0.08,
    },
  },
  {
    id: 2,
    code: "SECTOR 02",
    name: "Dual Network Attack",
    theme: "#38bdf8",
    duration: 48,
    spawnInterval: 0.92,
    minSpawnInterval: 0.58,
    speedScale: 1.18,
    bossCount: 0,
    dualLanes: true,
    movingHazards: [
      { x: 540, baseY: 220, amp: 85, speed: 2.1, radius: 20, label: "HAZ" },
      { x: 780, baseY: 500, amp: 85, speed: 2.4, radius: 20, label: "HAZ" },
    ],
    weights: {
      safe: 0.22,
      malware: 0.44,
      phishing: 0.22,
      trojan: 0.06,
      ddos: 0.0,
      powerup: 0.06,
    },
  },
  {
    id: 3,
    code: "SECTOR 03",
    name: "Firewall Breach",
    theme: "#a855f7",
    duration: 54,
    spawnInterval: 0.85,
    minSpawnInterval: 0.52,
    speedScale: 1.24,
    bossCount: 0,
    tripleLanes: true,
    firewallGates: [
      { x: 420, y: 175, height: 110, speed: 1.8 },
      { x: 640, y: 360, height: 110, speed: 2.3 },
      { x: 860, y: 545, height: 110, speed: 2.0 },
    ],
    weights: {
      safe: 0.18,
      malware: 0.34,
      phishing: 0.2,
      trojan: 0.21,
      ddos: 0.0,
      powerup: 0.07,
    },
  },
  {
    id: 4,
    code: "SECTOR 04",
    name: "Malware Storm",
    theme: "#ff2e63",
    duration: 58,
    spawnInterval: 0.72,
    minSpawnInterval: 0.4,
    speedScale: 1.38,
    bossCount: 0,
    waves: [
      { at: 0, label: "WAVE 1/3 — SWARM INGRESS" },
      { at: 19, label: "WAVE 2/3 — DECOY BLITZ" },
      { at: 38, label: "WAVE 3/3 — MALWARE STORM" },
    ],
    movingHazards: [
      { x: 480, baseY: 200, amp: 95, speed: 2.8, radius: 22, label: "STM" },
      { x: 740, baseY: 460, amp: 95, speed: 3.1, radius: 22, label: "STM" },
    ],
    weights: {
      safe: 0.14,
      malware: 0.28,
      phishing: 0.18,
      trojan: 0.12,
      ddos: 0.21,
      powerup: 0.07,
    },
  },
  {
    id: 5,
    code: "SECTOR 05",
    name: "Network Collapse",
    theme: "#ff4f9a",
    duration: 62,
    spawnInterval: 0.66,
    minSpawnInterval: 0.38,
    speedScale: 1.45,
    bossCount: 1,
    quadLanes: true,
    waves: [
      { at: 0, label: "ALERT: 4-LANE BREACH" },
      { at: 20, label: "NETWORK INSTABILITY RISING" },
      { at: 40, label: "CRITICAL COLLAPSE IMMINENT" },
    ],
    movingHazards: [
      { x: 460, baseY: 220, amp: 110, speed: 3.0, radius: 20, label: "ERR" },
      { x: 760, baseY: 480, amp: 110, speed: 3.3, radius: 20, label: "ERR" },
    ],
    firewallGates: [
      { x: 580, y: 240, height: 100, speed: 2.5 },
      { x: 580, y: 480, height: 100, speed: 2.8 },
    ],
    weights: {
      safe: 0.14,
      malware: 0.22,
      phishing: 0.18,
      trojan: 0.18,
      ddos: 0.2,
      powerup: 0.08,
    },
  },
  {
    id: 6,
    code: "SECTOR 06",
    name: "The Ultimate Cyber Attack",
    theme: "#ff2ebd",
    duration: 75,
    spawnInterval: 0.62,
    minSpawnInterval: 0.36,
    speedScale: 1.5,
    bossCount: 1,
    darkCore: true,
    waves: [
      { at: 0, label: "PHASE 1 — DARK CORE AWAKENS" },
      { at: 24, label: "PHASE 2 — SHIELD & DECOY PROTOCOL" },
      { at: 48, label: "FINAL PHASE — OVERDRIVE SIEGE" },
    ],
    weights: {
      safe: 0.12,
      malware: 0.2,
      phishing: 0.2,
      trojan: 0.18,
      ddos: 0.22,
      powerup: 0.08,
    },
  },
];

export function pickPacketType(weights) {
  const entries = Object.entries(weights).filter(([, w]) => w > 0);
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let r = Math.random() * total;
  for (const [type, w] of entries) {
    r -= w;
    if (r <= 0) return type;
  }
  return "malware";
}

export function getLevelById(id) {
  return LEVELS.find((lvl) => lvl.id === id) || LEVELS[0];
}
