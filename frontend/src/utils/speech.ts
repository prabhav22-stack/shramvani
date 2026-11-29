import { api } from "../api";
import { getLanguageMeta } from "../i18n/translations";
import { LanguageCode, VoiceGender, VoiceSpeed } from "../types";

const TIER1_NEURAL_NAMES = [
  "swara",
  "neerja",
  "madhur",
  "pallavi",
  "shruti",
  "mohan",
  "sapna",
  "tanishaa",
  "dhwani",
  "aarohi",
  "sobhna",
];

const TIER2_GOOGLE_NAMES = [
  "google हिन्दी",
  "google தமிழ்",
  "google తెలుగు",
  "google मराठी",
  "google ಕನ್ನಡ",
  "google বাংলা",
  "google ગુજરાતી",
  "google മലയാളം",
  "google uk english female",
  "google us english",
];

const TIER3_QUALITY_NAMES = ["lekha", "rishi", "veena", "sangeeta", "enhanced", "premium"];
const LEGACY_ROBOTIC_NAMES = ["david", "zira", "mark", "espeak", "hemant"];

let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesInitStarted = false;
const activeUtterances: SpeechSynthesisUtterance[] = [];

export function initVoicesCache(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const load = () => {
    const list = window.speechSynthesis.getVoices();
    if (list && list.length > 0) {
      cachedVoices = list;
    }
  };
  load();
  if (!voicesInitStarted) {
    voicesInitStarted = true;
    window.speechSynthesis.onvoiceschanged = load;
  }
}

export async function waitForVoices(maxWaitMs = 1500): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  initVoicesCache();
  if (cachedVoices.length > 0) return cachedVoices;

  const startedAt = Date.now();
  while (Date.now() - startedAt < maxWaitMs) {
    const list = window.speechSynthesis.getVoices();
    if (list && list.length > 0) {
      cachedVoices = list;
      return cachedVoices;
    }
    await new Promise((r) => window.setTimeout(r, 100));
  }
  return cachedVoices;
}

export function selectBestVoice(lang: LanguageCode): SpeechSynthesisVoice | null {
  const voices =
    cachedVoices.length > 0
      ? cachedVoices
      : typeof window !== "undefined" && "speechSynthesis" in window
      ? window.speechSynthesis.getVoices()
      : [];
  if (!voices || voices.length === 0) return null;

  const meta = getLanguageMeta(lang);
  const targetLocale = meta.ttsLocale.toLowerCase();
  const targetPrefix = targetLocale.split("-")[0];

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -999;

  for (const v of voices) {
    const vName = (v.name || "").toLowerCase();
    const vLang = (v.lang || "").toLowerCase();
    let score = 0;

    if (lang === "hinglish") {
      if (vLang === "hi-in") score += 45;
      else if (vLang === "en-in") score += 42;
      else if (vLang.startsWith("hi") || vLang.endsWith("-in")) score += 25;
      else if (vLang === "en-us") score -= 35;
    } else {
      if (vLang === targetLocale) score += 50;
      else if (vLang.startsWith(targetPrefix)) score += 32;
      else if (vLang.endsWith("-in")) score += 12;
      else if (vLang === "en-us" && lang !== "en") score -= 30;
    }

    const isIndianMatch = vLang.endsWith("-in") || vLang.startsWith(targetPrefix);
    if (
      TIER1_NEURAL_NAMES.some((n) => vName.includes(n)) ||
      (isIndianMatch &&
        (vName.includes("natural") || vName.includes("online") || vName.includes("neural")))
    ) {
      score += 100;
    } else if (
      TIER2_GOOGLE_NAMES.some((n) => vName.includes(n)) ||
      (vName.includes("google") && isIndianMatch)
    ) {
      score += 80;
    } else if (TIER3_QUALITY_NAMES.some((n) => vName.includes(n))) {
      score += 50;
    }

    if (LEGACY_ROBOTIC_NAMES.some((n) => vName.includes(n))) {
      score -= 40;
    }

    if (score > bestScore) {
      bestScore = score;
      best = v;
    }
  }

  return best;
}

const DEMO_MALE_HINTS = [
  "madhur",
  "mohan",
  "prabhat",
  "valluvar",
  "manohar",
  "gagan",
  "bashkar",
  "niranjan",
  "midhun",
  "rishi",
  "hemant",
  "male",
  "man",
  "guy",
];

const DEMO_FEMALE_HINTS = [
  "swara",
  "neerja",
  "pallavi",
  "shruti",
  "aarohi",
  "sapna",
  "tanishaa",
  "dhwani",
  "sobhna",
  "lekha",
  "veena",
  "sangeeta",
  "female",
  "woman",
  "google हिन्दी",
];

export function selectDemoPersonaVoice(
  lang: LanguageCode,
  role: "worker" | "assistant"
): SpeechSynthesisVoice | null {
  const voices =
    cachedVoices.length > 0
      ? cachedVoices
      : typeof window !== "undefined" && "speechSynthesis" in window
      ? window.speechSynthesis.getVoices()
      : [];
  if (!voices || voices.length === 0) return null;

  const meta = getLanguageMeta(lang);
  const targetLocale = meta.ttsLocale.toLowerCase();
  const targetPrefix = targetLocale.split("-")[0];
  const preferredHints = role === "worker" ? DEMO_MALE_HINTS : DEMO_FEMALE_HINTS;
  const oppositeHints = role === "worker" ? DEMO_FEMALE_HINTS : DEMO_MALE_HINTS;

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -999;

  for (const v of voices) {
    const vName = (v.name || "").toLowerCase();
    const vLang = (v.lang || "").toLowerCase();
    let score = 0;

    if (vLang === targetLocale || vLang === "hi-in") score += 45;
    else if (vLang === "en-in") score += 40;
    else if (vLang.startsWith(targetPrefix) || vLang.endsWith("-in")) score += 28;
    else if (vLang.startsWith("en-")) score += 5;

    if (preferredHints.some((h) => vName.includes(h))) score += 90;
    if (oppositeHints.some((h) => vName.includes(h))) score -= 35;

    if (vName.includes("natural") || vName.includes("neural") || vName.includes("google")) {
      score += 20;
    }

    if (score > bestScore) {
      bestScore = score;
      best = v;
    }
  }

  return best || selectBestVoice(lang);
}

const CURRENCY_WORD: Record<LanguageCode, string> = {
  hinglish: "rupaye",
  hi: "रुपये",
  ta: "ரூபாய்",
  te: "రూపాయలు",
  mr: "रुपये",
  kn: "ರೂಪಾಯಿ",
  bn: "টাকা",
  gu: "રૂપિયા",
  ml: "രൂപ",
  en: "rupees",
};

export function prepareForNaturalSpeech(text: string, lang: LanguageCode): string {
  if (!text) return "";

  let out = text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ")
    .replace(/[•|·*_#`~[\]()✕✓→←]/g, " ");

  const curWord = CURRENCY_WORD[lang] || "rupees";
  out = out.replace(/(?<=\d),(?=\d)/g, "");
  out = out.replace(/[+-]?\s*₹\s*(\d+(?:\.\d+)?)/g, (_m, num) => ` ${num} ${curWord} `);

  if (lang === "hi") {
    out = out.replace(/\b1\.5\s*(?:din|day|दिन)\b/gi, "डेढ़ दिन");
    out = out.replace(/\b0\.5\s*(?:din|day|दिन)\b/gi, "आधा दिन");
    out = out.replace(/\b2\.5\s*(?:din|day|दिन)\b/gi, "ढाई दिन");
    out = out.replace(/\/\s*(?:day|din|दिन)/gi, " प्रति दिन");
    out = out
      .replace(/\bUPI\b/gi, "यूपीआई")
      .replace(/\bKYC\b/gi, "केवाईसी")
      .replace(/\bMAB\b/gi, "मिनिमम बैलेंस")
      .replace(/\bSMS\b/gi, "एसएमएस")
      .replace(/\bPIN\b/gi, "पिन");
  } else if (lang === "hinglish") {
    out = out.replace(/\b1\.5\s*(?:din|day)\b/gi, "dedh din");
    out = out.replace(/\b0\.5\s*(?:din|day)\b/gi, "aadha din");
    out = out.replace(/\b2\.5\s*(?:din|day)\b/gi, "dhai din");
    out = out.replace(/\/\s*(?:day|din)/gi, " roz");
    out = out
      .replace(/\bUPI\b/gi, "U P I")
      .replace(/\bKYC\b/gi, "K Y C")
      .replace(/\bMAB\b/gi, "minimum balance")
      .replace(/\bSMS\b/gi, "S M S");
  } else {
    out = out.replace(/\b1\.5\s*days?\b/gi, "one and a half days");
    out = out.replace(/\b0\.5\s*days?\b/gi, "half a day");
    out = out.replace(/\/\s*(?:day|din)/gi, " per day");
    out = out
      .replace(/\bUPI\b/gi, "U P I")
      .replace(/\bKYC\b/gi, "K Y C")
      .replace(/\bMAB\b/gi, "minimum balance")
      .replace(/\bSMS\b/gi, "S M S");
  }

  return out.replace(/\s+/g, " ").trim();
}

function splitIntoNaturalChunks(text: string, maxLen = 140): string[] {
  const sentences = text
    .split(/(?<=[।.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const s of sentences) {
    if (s.length <= maxLen) {
      chunks.push(s);
      continue;
    }
    const subParts = s.split(/,\s*/);
    let current = "";
    for (const part of subParts) {
      if ((current + ", " + part).length <= maxLen) {
        current = current ? `${current}, ${part}` : part;
      } else {
        if (current) chunks.push(current);
        current = part;
      }
    }
    if (current) chunks.push(current);
  }
  return chunks;
}

export interface SpeakSessionHandle {
  cancel: () => void;
}

const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

let audioAutoplayPrimed = false;

/**
 * Silently prime an HTMLAudioElement during the first user gesture so Chrome/Safari
 * autoplay policies never block subsequent async POST /api/tts neural audio responses.
 */
export function unlockSpeechAudio(audioElement?: HTMLAudioElement | null): void {
  if (audioAutoplayPrimed || typeof window === "undefined") return;
  audioAutoplayPrimed = true;
  const el = audioElement || new Audio();
  try {
    el.muted = true;
    el.src = SILENT_WAV_DATA_URI;
    const p = el.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        el.pause();
        el.muted = false;
        el.removeAttribute("src");
      }).catch(() => {
        el.muted = false;
        audioAutoplayPrimed = false;
      });
    } else {
      el.muted = false;
    }
  } catch {
    el.muted = false;
    audioAutoplayPrimed = false;
  }
}

const NEURAL_LABEL: Record<LanguageCode, Record<VoiceGender, string>> = {
  hi: { female: "Neural Voice: Swara", male: "Neural Voice: Madhur" },
  hinglish: { female: "Neural Voice: Swara", male: "Neural Voice: Madhur" },
  en: { female: "Neural Voice: Neerja", male: "Neural Voice: Prabhat" },
  ta: { female: "Neural Voice: Pallavi", male: "Neural Voice: Valluvar" },
  te: { female: "Neural Voice: Shruti", male: "Neural Voice: Mohan" },
  mr: { female: "Neural Voice: Aarohi", male: "Neural Voice: Manohar" },
  kn: { female: "Neural Voice: Sapna", male: "Neural Voice: Gagan" },
  bn: { female: "Neural Voice: Tanishaa", male: "Neural Voice: Bashkar" },
  gu: { female: "Neural Voice: Dhwani", male: "Neural Voice: Niranjan" },
  ml: { female: "Neural Voice: Sobhna", male: "Neural Voice: Midhun" },
};

/**
 * Primary Neural Voice Path: calls backend POST /api/tts (Microsoft Neural Indian voices via edge-tts)
 * and plays via a single managed HTMLAudioElement.
 * Automatically falls back to upgraded chunked browser speechSynthesis when offline or if /api/tts fails.
 */
export function speakSmart(
  rawText: string,
  lang: LanguageCode,
  options: {
    voiceGender?: VoiceGender;
    voiceSpeed?: VoiceSpeed;
    urgent?: boolean;
    muted?: boolean;
    offline?: boolean;
    preferBrowser?: boolean;
    voiceWaitMs?: number;
    browserFallback?: boolean;
    audioElement?: HTMLAudioElement | null;
    onSourceResolved?: (source: string) => void;
    onStart?: () => void;
    onDone?: () => void;
  } = {}
): SpeakSessionHandle {
  const gender: VoiceGender = options.voiceGender === "male" ? "male" : "female";
  const speed: VoiceSpeed = options.voiceSpeed || "normal";
  let cancelled = false;
  let abortCtrl: AbortController | null = null;
  let fallbackHandle: SpeakSessionHandle | null = null;
  let activeObjectUrl: string | null = null;

  const stopManagedAudio = () => {
    const el = options.audioElement;
    if (el) {
      try {
        el.pause();
        el.removeAttribute("src");
        el.load();
      } catch {
        // ignore
      }
    }
    if (activeObjectUrl) {
      URL.revokeObjectURL(activeObjectUrl);
      activeObjectUrl = null;
    }
  };

  const cancelAll = () => {
    cancelled = true;
    if (abortCtrl) {
      abortCtrl.abort();
      abortCtrl = null;
    }
    stopManagedAudio();
    if (fallbackHandle) {
      fallbackHandle.cancel();
      fallbackHandle = null;
    }
  };

  if (options.muted || !rawText.trim()) {
    options.onDone?.();
    return { cancel: cancelAll };
  }

  const startBrowserFallback = () => {
    if (cancelled) return;
    if (options.browserFallback === false) {
      options.onSourceResolved?.("Neural Voice Unavailable");
      options.onDone?.();
      return;
    }
    options.onSourceResolved?.(options.preferBrowser ? "Browser Voice" : "Offline Fallback");
    fallbackHandle = speakBrowserChunked(rawText, lang, {
      urgent: options.urgent,
      muted: options.muted,
      voiceGender: gender,
      voiceWaitMs: options.voiceWaitMs,
      onStart: options.onStart,
      onDone: options.onDone,
    });
  };

  if (options.offline || options.preferBrowser) {
    startBrowserFallback();
    return { cancel: cancelAll };
  }

  // Primary path: Microsoft Neural Indian Voices via POST /api/tts.
  const runNeural = async () => {
    abortCtrl = new AbortController();
    const timeoutId = window.setTimeout(() => abortCtrl?.abort(), 12000);

    try {
      options.onStart?.();
      const { blob, voice } = await api.fetchTtsAudio(
        {
          text: prepareForNaturalSpeech(rawText, lang) || rawText,
          language: lang,
          voice_gender: gender,
          speed,
          urgent: Boolean(options.urgent),
        },
        abortCtrl.signal
      );
      window.clearTimeout(timeoutId);

      if (cancelled) return;

      const shortVoice = voice ? voice.replace(/^[a-z]{2}-[A-Z]{2}-/, "").replace(/Neural$/, "") : "";
      options.onSourceResolved?.(
        shortVoice
          ? `Neural Voice: ${shortVoice}`
          : NEURAL_LABEL[lang]?.[gender] || "Neural Voice: Swara"
      );

      const audioEl = options.audioElement || new Audio();
      activeObjectUrl = URL.createObjectURL(blob);
      audioEl.src = activeObjectUrl;

      await new Promise<void>((resolve, reject) => {
        if (cancelled) {
          resolve();
          return;
        }
        const cleanupHandlers = () => {
          audioEl.onended = null;
          audioEl.onerror = null;
        };
        audioEl.onended = () => {
          cleanupHandlers();
          stopManagedAudio();
          resolve();
        };
        audioEl.onerror = () => {
          cleanupHandlers();
          stopManagedAudio();
          reject(new Error("Audio element playback failed"));
        };
        audioEl.play().catch((err) => {
          cleanupHandlers();
          stopManagedAudio();
          reject(err);
        });
      });

      if (!cancelled) {
        options.onDone?.();
      }
    } catch {
      window.clearTimeout(timeoutId);
      if (!cancelled) {
        startBrowserFallback();
      }
    }
  };

  runNeural();

  return { cancel: cancelAll };
}

export function speakBrowserChunked(
  rawText: string,
  lang: LanguageCode,
  options: {
    urgent?: boolean;
    muted?: boolean;
    voiceGender?: VoiceGender;
    voiceWaitMs?: number;
    onStart?: () => void;
    onDone?: () => void;
  } = {}
): SpeakSessionHandle {
  let cancelled = false;
  let breathTimer: number | null = null;
  let watchdogTimer: number | null = null;

  const cleanup = () => {
    cancelled = true;
    if (breathTimer !== null) window.clearTimeout(breathTimer);
    if (watchdogTimer !== null) window.clearTimeout(watchdogTimer);
  };

  if (
    options.muted ||
    typeof window === "undefined" ||
    !("speechSynthesis" in window) ||
    !rawText.trim()
  ) {
    options.onDone?.();
    return { cancel: cleanup };
  }

  const cleanSpeech = prepareForNaturalSpeech(rawText, lang);
  const chunks = splitIntoNaturalChunks(cleanSpeech);
  if (chunks.length === 0) {
    options.onDone?.();
    return { cancel: cleanup };
  }

  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }

  const run = async () => {
    await waitForVoices(options.voiceWaitMs ?? 900);
    if (cancelled) return;

    const voice = options.voiceGender
      ? selectDemoPersonaVoice(lang, options.voiceGender === "male" ? "worker" : "assistant") || selectBestVoice(lang)
      : selectBestVoice(lang);
    const meta = getLanguageMeta(lang);
    const baseRate = lang === "en" || lang === "hinglish" ? 0.96 : 0.93;
    const rate = options.urgent ? 0.95 : baseRate;
    const pitch = options.urgent ? 1.0 : 1.03;

    options.onStart?.();

    for (let i = 0; i < chunks.length; i++) {
      if (cancelled) break;
      const chunk = chunks[i];

      await new Promise<void>((resolve) => {
        if (cancelled) {
          resolve();
          return;
        }

        const utt = new SpeechSynthesisUtterance(chunk);
        activeUtterances.push(utt);
        utt.lang = voice?.lang || meta.ttsLocale;
        if (voice) utt.voice = voice;
        utt.rate = rate;
        utt.pitch = pitch;

        let settled = false;
        const finishChunk = () => {
          if (settled) return;
          settled = true;
          if (watchdogTimer !== null) {
            window.clearTimeout(watchdogTimer);
            watchdogTimer = null;
          }
          const idx = activeUtterances.indexOf(utt);
          if (idx !== -1) activeUtterances.splice(idx, 1);
          resolve();
        };

        utt.onend = finishChunk;
        utt.onerror = finishChunk;

        const guardMs = Math.max(4500, chunk.length * 145);
        watchdogTimer = window.setTimeout(finishChunk, guardMs);

        try {
          window.speechSynthesis.speak(utt);
        } catch {
          finishChunk();
        }
      });

      if (!cancelled && i < chunks.length - 1) {
        await new Promise((r) => {
          breathTimer = window.setTimeout(r, 120);
        });
      }
    }

    if (!cancelled) {
      options.onDone?.();
    }
  };

  run();

  return {
    cancel: () => {
      cleanup();
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
      activeUtterances.length = 0;
    },
  };
}
