export type AudioCoachingHint = "whisper" | "noisy" | null;

export interface AudioMeterHandle {
  stop: () => void;
}

const DEFAULT_IDLE_BARS = [0.22, 0.34, 0.45, 0.28, 0.52, 0.36, 0.26, 0.42, 0.3];

/**
 * Non-blocking real-time microphone volume meter via Web Audio API AnalyserNode.
 * Never blocks SpeechRecognition: if getUserMedia is denied or unavailable,
 * silently leaves fallback CSS animation active and releases any tracks immediately.
 */
export function startAudioMeter(callbacks: {
  onLevels: (bars: number[]) => void;
  onCoachingHint?: (hint: AudioCoachingHint) => void;
  hasSpeechStarted: () => boolean;
}): AudioMeterHandle {
  let stopped = false;
  let stream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let rafId: number | null = null;
  const startedAt = Date.now();
  let highNoiseFrames = 0;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (stream) {
      stream.getTracks().forEach((tr) => {
        try {
          tr.stop();
        } catch {
          // ignore
        }
      });
      stream = null;
    }
    if (audioCtx) {
      try {
        audioCtx.close();
      } catch {
        // ignore
      }
      audioCtx = null;
    }
    callbacks.onLevels(DEFAULT_IDLE_BARS);
    callbacks.onCoachingHint?.(null);
  };

  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== "function"
  ) {
    return { stop };
  }

  navigator.mediaDevices
    .getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    })
    .then((mediaStream) => {
      if (stopped) {
        mediaStream.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = mediaStream;
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxCtor) {
        stop();
        return;
      }
      audioCtx = new AudioCtxCtor();
      const source = audioCtx.createMediaStreamSource(mediaStream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let lastTick = 0;

      const loop = (now: number) => {
        if (stopped) return;
        rafId = window.requestAnimationFrame(loop);
        if (now - lastTick < 55) return;
        lastTick = now;

        analyser.getByteFrequencyData(dataArray);
        const bars: number[] = [];
        let sumSq = 0;
        const binCount = Math.min(24, dataArray.length);
        for (let i = 0; i < binCount; i++) {
          const v = dataArray[i] / 255;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / Math.max(1, binCount));

        for (let b = 0; b < 9; b++) {
          const binIdx = Math.min(dataArray.length - 1, b * 2 + 1);
          const raw = dataArray[binIdx] / 255;
          // Shape bars nicely around center (bar index 4 tallest)
          const centerWeight = 1 - Math.abs(b - 4) * 0.08;
          const level = Math.max(0.14, Math.min(1, raw * 1.45 * centerWeight + rms * 0.25));
          bars.push(Number(level.toFixed(2)));
        }
        callbacks.onLevels(bars);

        const elapsed = Date.now() - startedAt;
        if (!callbacks.hasSpeechStarted() && elapsed > 2500 && rms < 0.04) {
          callbacks.onCoachingHint?.("whisper");
        } else if (rms > 0.36) {
          highNoiseFrames++;
          if (highNoiseFrames > 28) {
            callbacks.onCoachingHint?.("noisy");
          }
        } else {
          highNoiseFrames = Math.max(0, highNoiseFrames - 1);
          if (callbacks.hasSpeechStarted() || rms >= 0.05) {
            callbacks.onCoachingHint?.(highNoiseFrames > 28 ? "noisy" : null);
          }
        }
      };

      rafId = window.requestAnimationFrame(loop);
    })
    .catch(() => {
      // Safe mobile guard: never block SpeechRecognition if getUserMedia fails or contends
      stop();
    });

  return { stop };
}
