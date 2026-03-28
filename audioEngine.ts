// Audio Engine - Web Audio API based sound generation for trading alerts
// Generates distinct tones for BUY and SELL signals with multiple preset options

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!audioContext || audioContext.state === 'closed') {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }
  return audioContext;
}

export type AlertTone =
  | 'classic_bell'
  | 'digital_chime'
  | 'radar_ping'
  | 'cash_register'
  | 'sonar_pulse'
  | 'power_up'
  | 'crystal'
  | 'alarm_urgent';

export interface TonePreset {
  id: AlertTone;
  name: string;
  description: string;
  category: 'gentle' | 'moderate' | 'urgent';
}

export const TONE_PRESETS: TonePreset[] = [
  { id: 'classic_bell', name: 'Classic Bell', description: 'Clean bell chime', category: 'gentle' },
  { id: 'digital_chime', name: 'Digital Chime', description: 'Modern electronic chime', category: 'gentle' },
  { id: 'radar_ping', name: 'Radar Ping', description: 'Radar-style ping sweep', category: 'moderate' },
  { id: 'cash_register', name: 'Cash Register', description: 'Ka-ching money sound', category: 'moderate' },
  { id: 'sonar_pulse', name: 'Sonar Pulse', description: 'Deep submarine sonar', category: 'moderate' },
  { id: 'power_up', name: 'Power Up', description: 'Ascending power-up tone', category: 'moderate' },
  { id: 'crystal', name: 'Crystal', description: 'Sparkling crystal resonance', category: 'gentle' },
  { id: 'alarm_urgent', name: 'Urgent Alarm', description: 'High-priority alert', category: 'urgent' },
];

// Helper: create a gain node with volume
function createGain(ctx: AudioContext, volume: number, time: number): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, time);
  return gain;
}

// Helper: play a tone with envelope
function playTone(
  ctx: AudioContext,
  frequency: number,
  type: OscillatorType,
  startTime: number,
  duration: number,
  volume: number,
  destination: AudioNode,
  detune: number = 0
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, startTime);
  if (detune) osc.detune.setValueAtTime(detune, startTime);
  gain.gain.setValueAtTime(0, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
  osc.connect(gain);
  gain.connect(destination);
  osc.start(startTime);
  osc.stop(startTime + duration);
}

// Classic Bell - pure sine with harmonics
function playClassicBell(ctx: AudioContext, isBuy: boolean, volume: number) {
  const now = ctx.currentTime;
  const masterGain = createGain(ctx, volume, now);
  masterGain.connect(ctx.destination);

  const baseFreq = isBuy ? 880 : 587;
  const harmonics = isBuy ? [1, 2.4, 3.8] : [1, 1.5, 2.2];

  harmonics.forEach((h, i) => {
    playTone(ctx, baseFreq * h, 'sine', now + i * 0.08, 0.8 - i * 0.15, 0.3 / (i + 1), masterGain);
  });

  // Second chime for BUY (ascending), descending for SELL
  if (isBuy) {
    playTone(ctx, baseFreq * 1.5, 'sine', now + 0.3, 0.6, 0.25, masterGain);
  } else {
    playTone(ctx, baseFreq * 0.75, 'sine', now + 0.3, 0.6, 0.25, masterGain);
  }
}

// Digital Chime - square wave with filter sweep
function playDigitalChime(ctx: AudioContext, isBuy: boolean, volume: number) {
  const now = ctx.currentTime;
  const masterGain = createGain(ctx, volume * 0.6, now);
  masterGain.connect(ctx.destination);

  const notes = isBuy ? [523, 659, 784, 1047] : [784, 659, 523, 392];

  notes.forEach((freq, i) => {
    playTone(ctx, freq, 'square', now + i * 0.1, 0.3, 0.15, masterGain);
    playTone(ctx, freq * 2, 'sine', now + i * 0.1, 0.2, 0.08, masterGain);
  });
}

// Radar Ping - frequency sweep
function playRadarPing(ctx: AudioContext, isBuy: boolean, volume: number) {
  const now = ctx.currentTime;
  const masterGain = createGain(ctx, volume * 0.7, now);
  masterGain.connect(ctx.destination);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  const startFreq = isBuy ? 400 : 1200;
  const endFreq = isBuy ? 1600 : 300;
  osc.frequency.setValueAtTime(startFreq, now);
  osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.3);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.4, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.8);

  // Echo ping
  const osc2 = ctx.createOscillator();
  const gain2 = ctx.createGain();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(isBuy ? 1200 : 500, now + 0.4);
  gain2.gain.setValueAtTime(0, now + 0.4);
  gain2.gain.linearRampToValueAtTime(0.15, now + 0.42);
  gain2.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
  osc2.connect(gain2);
  gain2.connect(masterGain);
  osc2.start(now + 0.4);
  osc2.stop(now + 1.0);
}

// Cash Register - ka-ching
function playCashRegister(ctx: AudioContext, isBuy: boolean, volume: number) {
  const now = ctx.currentTime;
  const masterGain = createGain(ctx, volume * 0.5, now);
  masterGain.connect(ctx.destination);

  // Mechanical click
  const noise = ctx.createBufferSource();
  const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);
  for (let i = 0; i < noiseData.length; i++) {
    noiseData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.01));
  }
  noise.buffer = noiseBuffer;
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.3, now);
  noise.connect(noiseGain);
  noiseGain.connect(masterGain);
  noise.start(now);

  // Chime notes
  const chimeNotes = isBuy ? [1318, 1568, 2093] : [1047, 880, 784];
  chimeNotes.forEach((freq, i) => {
    playTone(ctx, freq, 'sine', now + 0.05 + i * 0.06, 0.5, 0.3, masterGain);
    playTone(ctx, freq * 3, 'sine', now + 0.05 + i * 0.06, 0.3, 0.08, masterGain);
  });
}

// Sonar Pulse - deep submarine ping
function playSonarPulse(ctx: AudioContext, isBuy: boolean, volume: number) {
  const now = ctx.currentTime;
  const masterGain = createGain(ctx, volume * 0.7, now);
  masterGain.connect(ctx.destination);

  for (let i = 0; i < 2; i++) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const baseFreq = isBuy ? 1200 : 440;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now + i * 0.5);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * (isBuy ? 0.5 : 2), now + i * 0.5 + 0.4);
    gain.gain.setValueAtTime(0, now + i * 0.5);
    gain.gain.linearRampToValueAtTime(0.35, now + i * 0.5 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.5 + 0.45);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now + i * 0.5);
    osc.stop(now + i * 0.5 + 0.5);
  }
}

// Power Up - ascending sweep
function playPowerUp(ctx: AudioContext, isBuy: boolean, volume: number) {
  const now = ctx.currentTime;
  const masterGain = createGain(ctx, volume * 0.5, now);
  masterGain.connect(ctx.destination);

  const steps = isBuy ? [262, 330, 392, 523, 659, 784] : [784, 659, 523, 392, 330, 262];

  steps.forEach((freq, i) => {
    playTone(ctx, freq, 'square', now + i * 0.07, 0.15, 0.2, masterGain);
    playTone(ctx, freq * 2, 'sine', now + i * 0.07, 0.12, 0.1, masterGain);
  });

  // Final sustain
  const lastFreq = isBuy ? 784 : 262;
  playTone(ctx, lastFreq, 'sine', now + 0.5, 0.6, 0.25, masterGain);
}

// Crystal - sparkling harmonics
function playCrystal(ctx: AudioContext, isBuy: boolean, volume: number) {
  const now = ctx.currentTime;
  const masterGain = createGain(ctx, volume * 0.5, now);
  masterGain.connect(ctx.destination);

  const baseFreq = isBuy ? 1047 : 698;
  const intervals = isBuy ? [0, 0.08, 0.16, 0.28] : [0, 0.1, 0.2, 0.35];
  const freqMults = isBuy ? [1, 1.26, 1.5, 2] : [1, 0.84, 0.75, 0.5];

  intervals.forEach((delay, i) => {
    playTone(ctx, baseFreq * freqMults[i], 'sine', now + delay, 1.0 - i * 0.15, 0.2, masterGain);
    playTone(ctx, baseFreq * freqMults[i] * 3, 'sine', now + delay, 0.6 - i * 0.1, 0.06, masterGain);
  });
}

// Urgent Alarm - rapid alternating tones
function playAlarmUrgent(ctx: AudioContext, isBuy: boolean, volume: number) {
  const now = ctx.currentTime;
  const masterGain = createGain(ctx, volume * 0.4, now);
  masterGain.connect(ctx.destination);

  const freq1 = isBuy ? 880 : 660;
  const freq2 = isBuy ? 1100 : 440;

  for (let i = 0; i < 6; i++) {
    const freq = i % 2 === 0 ? freq1 : freq2;
    playTone(ctx, freq, 'sawtooth', now + i * 0.1, 0.1, 0.25, masterGain);
  }

  // Final tone
  playTone(ctx, isBuy ? 1320 : 330, 'sine', now + 0.65, 0.5, 0.3, masterGain);
}

// Main play function
export function playAlertSound(
  tone: AlertTone,
  direction: 'BUY' | 'SELL',
  volume: number = 0.7
): void {
  try {
    const ctx = getAudioContext();
    const isBuy = direction === 'BUY';
    const clampedVolume = Math.max(0, Math.min(1, volume));

    switch (tone) {
      case 'classic_bell':
        playClassicBell(ctx, isBuy, clampedVolume);
        break;
      case 'digital_chime':
        playDigitalChime(ctx, isBuy, clampedVolume);
        break;
      case 'radar_ping':
        playRadarPing(ctx, isBuy, clampedVolume);
        break;
      case 'cash_register':
        playCashRegister(ctx, isBuy, clampedVolume);
        break;
      case 'sonar_pulse':
        playSonarPulse(ctx, isBuy, clampedVolume);
        break;
      case 'power_up':
        playPowerUp(ctx, isBuy, clampedVolume);
        break;
      case 'crystal':
        playCrystal(ctx, isBuy, clampedVolume);
        break;
      case 'alarm_urgent':
        playAlarmUrgent(ctx, isBuy, clampedVolume);
        break;
      default:
        playClassicBell(ctx, isBuy, clampedVolume);
    }
  } catch (err) {
    console.warn('Audio playback failed:', err);
  }
}

// Play a quick test beep
export function playTestBeep(volume: number = 0.5): void {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume * 0.3, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  } catch (err) {
    console.warn('Test beep failed:', err);
  }
}



// Play execution bell — distinctive bell sound for trade execution moment
export function playExecutionBell(volume: number = 0.8): void {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const masterGain = createGain(ctx, Math.max(0, Math.min(1, volume)), now);
    masterGain.connect(ctx.destination);

    // Triple bell strike for emphasis
    const bellFreqs = [880, 1100, 1320];
    bellFreqs.forEach((freq, i) => {
      playTone(ctx, freq, 'sine', now + i * 0.15, 1.2, 0.35, masterGain);
      playTone(ctx, freq * 2.4, 'sine', now + i * 0.15, 0.8, 0.12, masterGain);
      playTone(ctx, freq * 3.8, 'sine', now + i * 0.15, 0.5, 0.06, masterGain);
    });

    // Final resonant tone
    playTone(ctx, 1760, 'sine', now + 0.5, 1.5, 0.2, masterGain);
    playTone(ctx, 880, 'sine', now + 0.5, 1.5, 0.15, masterGain);
  } catch (err) {
    console.warn('Execution bell failed:', err);
  }
}

// Initialize audio context on user interaction (required by browsers)
export function initAudioContext(): void {
  try {
    getAudioContext();
  } catch (err) {
    // Will be initialized on next user interaction
  }
}

// Cleanup
export function closeAudioContext(): void {
  if (audioContext && audioContext.state !== 'closed') {
    audioContext.close();
    audioContext = null;
  }
}
