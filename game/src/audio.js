// Synthesized sound: no audio files, just WebAudio oscillators.
// A soft pentatonic pluck for cards, a thump for hits, a chime arpeggio for wins.

let ctx = null;
let enabled = true;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

export function toggleSound() {
  enabled = !enabled;
  return enabled;
}

function tone(freq, dur = 0.18, type = "sine", gain = 0.12, when = 0) {
  if (!enabled) return;
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export const sfx = {
  play() { tone(PENTA[Math.floor(Math.random() * 4)], 0.22, "triangle", 0.14); },
  draw() { tone(392, 0.12, "sine", 0.06); },
  hit() { tone(130, 0.2, "square", 0.1); tone(82, 0.28, "sine", 0.16); },
  shield() { tone(740, 0.25, "sine", 0.08); tone(1108, 0.3, "sine", 0.05, 0.05); },
  heal() { tone(659, 0.3, "sine", 0.08); tone(988, 0.35, "sine", 0.06, 0.08); },
  resonance() { PENTA.slice(0, 3).forEach((f, i) => tone(f, 0.3, "triangle", 0.1, i * 0.07)); },
  festival() { PENTA.forEach((f, i) => tone(f, 0.4, "triangle", 0.11, i * 0.09)); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.5, "triangle", 0.12, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, "sine", 0.1, i * 0.16)); },
  click() { tone(880, 0.07, "sine", 0.05); },
};
