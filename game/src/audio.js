// Tiny synthesized sound effects: a few WebAudio blips, no audio files and no
// network. Created lazily on the first user gesture; silent when muted.

let context = null;

function ac(ui) {
  if (ui.muted) return null;
  try {
    if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
    if (context.state === 'suspended') void context.resume();
    return context;
  } catch {
    return null;
  }
}

function blip(ctx, freq, dur, type = 'sine', gain = 0.08, slide = 0) {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + dur);
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur);
}

const SOUNDS = {
  plant: (ctx) => { blip(ctx, 420, 0.09, 'sine', 0.07, 120); },
  water: (ctx) => { blip(ctx, 900, 0.16, 'sine', 0.05, -500); },
  harvest: (ctx) => { blip(ctx, 660, 0.08, 'triangle', 0.08); blip(ctx, 880, 0.12, 'triangle', 0.08); },
  buy: (ctx) => { blip(ctx, 1200, 0.07, 'square', 0.04); },
  sell: (ctx) => { blip(ctx, 520, 0.1, 'triangle', 0.08, 260); blip(ctx, 780, 0.14, 'triangle', 0.08, 260); },
  day: (ctx) => { blip(ctx, 330, 0.18, 'sine', 0.06, 110); },
  pick: (ctx) => { blip(ctx, 700, 0.05, 'sine', 0.04); },
  refill: (ctx) => { blip(ctx, 500, 0.2, 'sine', 0.05, 300); },
  start: (ctx) => { blip(ctx, 440, 0.1, 'triangle', 0.07); blip(ctx, 660, 0.14, 'triangle', 0.07); },
};

/** Play the named effect, if sound is on. Unknown names are silent. */
export function playSound(ui, name) {
  const ctx = ac(ui);
  if (!ctx) return;
  const fn = SOUNDS[name];
  if (fn) fn(ctx);
}
