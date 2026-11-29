let sharedCtx: AudioContext | null = null;

export function unlockAudioContext(): void {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
  } catch {
    // ignore
  }
}

export function triggerHaptic(pattern: number | number[] = 18): void {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctor();
  }
  if (sharedCtx.state === "suspended") {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  delaySec = 0,
  volume = 0.07,
  type: OscillatorType = "sine"
) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(freqEnd, now + durationSec);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Gracefully ignore audio restrictions
  }
}

export function playMicStart(muted = false) {
  triggerHaptic(18);
  if (muted) return;
  playTone(520, 520, 0.055, 0, 0.07, "triangle");
  playTone(680, 680, 0.07, 0.055, 0.08, "sine");
}

export function playMicStop(muted = false) {
  triggerHaptic(12);
  if (muted) return;
  playTone(560, 440, 0.09, 0, 0.06, "sine");
}

export function playSuccess(muted = false) {
  triggerHaptic([16, 40, 22]);
  if (muted) return;
  playTone(523.25, 523.25, 0.09, 0, 0.065, "triangle");
  playTone(659.25, 659.25, 0.09, 0.075, 0.07, "triangle");
  playTone(783.99, 783.99, 0.14, 0.15, 0.075, "sine");
}

export function playScamAlert(muted = false) {
  triggerHaptic([40, 50, 60]);
  if (muted) return;
  playTone(880, 740, 0.12, 0, 0.09, "triangle");
  playTone(880, 660, 0.15, 0.14, 0.09, "triangle");
}
