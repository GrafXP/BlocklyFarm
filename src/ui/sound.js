import { loadLocal, saveLocal } from "../storage.js";

// Kleine Töne, mit WebAudio erzeugt: keine Dateien. Safari auf dem iPad spielt
// erst nach einer Berührung Töne ab; unlock() wird beim ersten Antippen gerufen.

let ctx = null;
let muted = loadLocal("muted", false);

export const isMuted = () => muted;
export function setMuted(value) {
  muted = value;
  saveLocal("muted", value);
}

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
}

function tone(freq, { dur = 0.12, type = "sine", vol = 0.12, at = 0, to = null } = {}) {
  if (muted || !ctx || ctx.state !== "running") return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// Nicht mehr als ein Ernte-Ton alle 60 ms, damit schnelles Ernten nicht dröhnt.
let lastPop = 0;

export const sfx = {
  harvest() {
    const now = performance.now();
    if (now - lastPop < 60) return;
    lastPop = now;
    tone(520, { dur: 0.09, type: "triangle", to: 880 });
  },
  plant: () => tone(330, { dur: 0.1, type: "sine", to: 500, vol: 0.08 }),
  till: () => tone(140, { dur: 0.12, type: "square", vol: 0.04, to: 90 }),
  water: () => tone(900, { dur: 0.15, type: "sine", vol: 0.05, to: 400 }),
  fail: () => {
    tone(260, { dur: 0.14, type: "square", vol: 0.05 });
    tone(200, { dur: 0.18, type: "square", vol: 0.05, at: 0.12 });
  },
  say: () => tone(700, { dur: 0.06, type: "triangle", vol: 0.06, to: 760 }),
  start: () => {
    tone(440, { dur: 0.08, type: "triangle" });
    tone(660, { dur: 0.1, type: "triangle", at: 0.07 });
  },
  stop: () => tone(330, { dur: 0.12, type: "triangle", to: 220 }),
  buy: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { dur: 0.14, type: "triangle", at: i * 0.07, vol: 0.1 })),
  task: () => [659, 784, 988, 1319].forEach((f, i) => tone(f, { dur: 0.18, type: "sine", at: i * 0.09, vol: 0.12 })),
  fanfare: () => [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, { dur: 0.22, type: "triangle", at: i * 0.13, vol: 0.12 })),
};
