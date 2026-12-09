import { mkdirSync, writeFileSync } from 'node:fs';

// Original mono Foley made from filtered noise and small resonators.
// Regenerate with: node scripts/generate-yard-sounds.mjs
const rate = 24000;
const target = new URL('../assets/audio/yard/', import.meta.url);
mkdirSync(target, { recursive: true });
const tau = 2 * Math.PI;
const fade = (t, length, attack = 0.008, release = 0.035) =>
  Math.max(0, Math.min(1, t / attack, (length - t) / release));

function make(name, length, peak, compose) {
  const samples = new Float64Array(Math.round(rate * length));
  function layer(start, duration, voice) {
    const first = Math.round(rate * start);
    for (let i = 0; i + first < samples.length && i < rate * duration; i++) {
      samples[i + first] += voice(i / rate) * fade(i / rate, duration);
    }
  }
  // Pitch slides are integrated to keep phase continuous.
  function tone(start, length, from, to, gain, decay, color = 0) {
    let phase = 0;
    layer(start, length, t => {
      phase += tau * (to + (from - to) * Math.exp(-t * 17)) / rate;
      return gain * Math.exp(-t * decay) *
        (Math.sin(phase) + color * (0.65 * Math.sin(2 * phase) + 0.35 * Math.sin(3 * phase)));
    });
  }
  function brush(start, length, low, high, gain, decay, seed, flutter = 0) {
    let fast = 0;
    let slow = 0;
    const a = 1 - Math.exp(-tau * high / rate);
    const b = 1 - Math.exp(-tau * low / rate);
    layer(start, length, t => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      fast += a * (white - fast);
      slow += b * (white - slow);
      return (fast - slow) * gain * Math.exp(-t * decay) *
        (1 - 0.35 * flutter * (1 + Math.cos(tau * 23 * t)));
    });
  }

  compose({ layer, tone, brush });
  const max = samples.reduce((value, sample) => Math.max(value, Math.abs(sample)), 0);
  const wav = Buffer.alloc(44 + samples.length * 2);
  wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => wav.writeInt16LE(Math.round(v * (32767 * peak / max)), 44 + 2 * i));
  writeFileSync(new URL(`${name}.wav`, target), wav);
}

for (const [side, pitch, seed] of [['left', 155, 73], ['right', 174, 109]]) {
  make(`pad-${side}`, 0.13, 0.19, ({ tone, brush }) => {
    tone(0, 0.11, pitch, pitch * 0.55, 0.7, 33, 0.26);
    brush(0.004, 0.126, 190, 1850, 1, 21, seed);
  });
}

make('coo', 0.59, 0.28, ({ layer, brush }) => {
  for (const [start, length, pitch, gain] of [[0, 0.27, 345, 1], [0.245, 0.345, 410, 0.75]]) {
    let phase = 0;
    layer(start, length, t => {
      const s = t / length;
      phase += tau * (pitch + 79 * Math.sin(Math.PI * s) - 67 * s + 6 * Math.sin(tau * 10 * t)) / rate;
      return gain * Math.sin(Math.PI * s) ** 1.3 *
        (Math.sin(phase) + 0.31 * Math.sin(2 * phase) + 0.095 * Math.sin(3 * phase));
    });
    brush(start, length, 420, 1900, 0.14, 5, pitch);
  }
});

make('swing', 0.43, 0.23, ({ layer, brush }) => {
  let phase = 0;
  layer(0, 0.42, t => {
    phase += tau * (420 + 195 * Math.sin(Math.PI * t / 0.42) + 39 * Math.sin(tau * 12 * t)) / rate;
    return Math.sin(Math.PI * t / 0.42) ** 2 * (Math.sin(phase) + 0.32 * Math.sin(2 * phase));
  });
  brush(0.035, 0.395, 350, 2400, 1.1, 2, 119, 1);
});

make('apple-rustle', 0.23, 0.23, ({ tone, brush }) => {
  for (const [t, pitch] of [[0, 412], [0.049, 285], [0.105, 340]]) {
    brush(t, 0.12, 460, 3900, 1.2, 22, pitch);
    tone(t, 0.085, pitch, pitch * 0.62, 0.33, 29, 0.32);
  }
});

make('apple-plop', 0.29, 0.36, ({ tone, brush }) => {
  tone(0, 0.25, 295, 79, 1, 15, 0.48);
  brush(0, 0.12, 120, 2400, 0.85, 26, 984);
  tone(0.108, 0.14, 231, 103, 0.21, 27, 0.24);
});

function hinge(layer, start, length, base, gain) {
  let phase = 0;
  layer(start, length, t => {
    const s = t / length;
    phase += tau * (base + 85 * s + 42 * Math.sin(tau * 13 * t)) / rate;
    return gain * Math.sin(Math.PI * s) *
      (Math.sin(phase) + 0.43 * Math.sin(2 * phase) + 0.18 * Math.sin(5 * phase));
  });
}

make('gate-open', 0.45, 0.28, ({ layer, tone, brush }) => {
  tone(0, 0.11, 880, 510, 1, 30, 0.5);
  brush(0, 0.105, 420, 4200, 0.8, 31, 51);
  hinge(layer, 0.06, 0.38, 196, 0.65);
});
make('gate-close', 0.52, 0.33, ({ layer, tone, brush }) => {
  hinge(layer, 0, 0.32, 158, 0.52);
  tone(0.325, 0.19, 220, 113, 1, 21, 0.62);
  brush(0.325, 0.18, 180, 3450, 1.5, 27, 183);
});

make('health-up', 0.47, 0.25, ({ tone }) => {
  tone(0, 0.30, 523.25, 523.25, 0.63, 11, 0.35);
  tone(0.085, 0.31, 659.25, 659.25, 0.8, 10, 0.35);
  tone(0.17, 0.30, 783.99, 783.99, 1, 8, 0.28);
});
make('health-down', 0.47, 0.21, ({ tone }) => {
  tone(0, 0.24, 440, 440, 0.75, 10, 0.24);
  tone(0.10, 0.26, 349.23, 349.23, 0.88, 9, 0.2);
  tone(0.20, 0.27, 293.66, 293.66, 1, 8, 0.19);
});
