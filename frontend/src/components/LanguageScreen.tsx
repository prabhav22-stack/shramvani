import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, MapPin, Mic, MicOff, Volume2 } from "lucide-react";
import { LANGUAGES, TRANSLATIONS } from "../i18n/translations";
import { useVoice } from "../hooks/useVoice";
import { LanguageCode } from "../types";
import { unlockAudioContext } from "../utils/earcons";
import {
  detectLanguagesByCoords,
  LANGUAGE_PREVIEW_SPEECH,
  matchLanguageOrCity,
  OnboardingVoiceDetails,
  parseOnboardingUtterance,
  REGION_QUICK_PILLS,
} from "../utils/localeDetect";

const ROTATING_PROMPTS = [
  "Apni bhasha ya shehar bolein…",
  "अपनी भाषा या शहर बोलें…",
  "Speak your language or city…",
];

interface LanguageScreenProps {
  currentLanguage: LanguageCode | null;
  offline?: boolean;
  onSelectLanguage: (
    code: LanguageCode,
    speakWelcome?: boolean,
    profile?: Pick<OnboardingVoiceDetails, "name" | "city" | "state">
  ) => void;
}

export const LanguageScreen: React.FC<LanguageScreenProps> = ({
  currentLanguage,
  offline = false,
  onSelectLanguage,
}) => {
  const [promptIdx, setPromptIdx] = useState(0);
  const [voiceHint, setVoiceHint] = useState<string>("");
  const [previewingCode, setPreviewingCode] = useState<LanguageCode | null>(null);
  const [recommendedLangs, setRecommendedLangs] = useState<LanguageCode[]>([]);
  const [activeRegionId, setActiveRegionId] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [spokenProfile, setSpokenProfile] = useState<Pick<OnboardingVoiceDetails, "name" | "city" | "state">>({});

  useEffect(() => {
    const id = window.setInterval(() => {
      setPromptIdx((i) => (i + 1) % ROTATING_PROMPTS.length);
    }, 2800);
    return () => window.clearInterval(id);
  }, []);

  const {
    isListening,
    isSpeaking,
    interimText,
    hearingLocale,
    toggleHearingLocale,
    unlockAudio,
    startListening,
    stopListening,
    speak,
  } =
    useVoice({
      language: currentLanguage || "hi",
      sttLocaleOptions: LANGUAGES.map((language) => language.sttLocale),
      silenceTimeoutMs: 3200,
      offline,
      onTranscriptFinal: (transcript, alternatives = []) => {
        if (!transcript && alternatives.length === 0) {
          setVoiceHint("Could not catch that — tap any language card below.");
          return;
        }
        const candidates = [transcript, ...alternatives].filter(Boolean);
        const parsed = candidates
          .map((candidate) => parseOnboardingUtterance(candidate))
          .sort((a, b) =>
            Number(b.languageExplicit) - Number(a.languageExplicit) ||
            Number(Boolean(b.language)) - Number(Boolean(a.language)) ||
            (Number(Boolean(b.name)) + Number(Boolean(b.city)) + Number(Boolean(b.state))) -
              (Number(Boolean(a.name)) + Number(Boolean(a.city)) + Number(Boolean(a.state)))
          );
        const recognized = parsed.find((candidate) => candidate.language) ||
          parsed[0] ||
          { language: matchLanguageOrCity(transcript), languageExplicit: false };
        const details = {
          name: recognized.name || spokenProfile.name,
          city: recognized.city || spokenProfile.city,
          state: recognized.state || spokenProfile.state,
        };
        if (details.name || details.city || details.state) setSpokenProfile(details);
        if (recognized.language) {
          setVoiceHint("");
          unlockAudioContext();
          unlockAudio();
          onSelectLanguage(recognized.language, true, details);
        } else if (details.name || details.city || details.state) {
          const noted = [details.name, details.city, details.state].filter(Boolean).join(" · ");
          setVoiceHint(`${noted} — now say a language or your city/state.`);
        } else {
          setVoiceHint(`"${transcript || alternatives[0] || ""}" — try "Patna", "Chennai", "Pune", or tap a card.`);
        }
      },
      onSpeechError: (msg) => {
        setVoiceHint(
          msg === "__MIC_UNSUPPORTED__"
            ? "Voice mic unavailable here — tap any language card below."
            : msg
        );
      },
    });

  const handleHeroMicTap = () => {
    unlockAudioContext();
    unlockAudio();
    if (isListening) {
      stopListening();
    } else {
      setVoiceHint("");
      startListening();
    }
  };

  const handlePreviewVoice = (e: React.MouseEvent, code: LanguageCode) => {
    e.stopPropagation();
    unlockAudioContext();
    unlockAudio();
    setPreviewingCode(code);
    speak(LANGUAGE_PREVIEW_SPEECH[code] || TRANSLATIONS[code].welcomeGreeting, code);
  };

  const handleDetectArea = () => {
    if (!("geolocation" in navigator)) {
      setVoiceHint("GPS unavailable — choose a region chip instead.");
      return;
    }
    setLocating(true);
    setActiveRegionId("gps");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const recs = detectLanguagesByCoords(pos.coords.latitude, pos.coords.longitude);
        setRecommendedLangs(recs);
        setLocating(false);
        setVoiceHint("");
      },
      () => {
        setLocating(false);
        setActiveRegionId(null);
        setVoiceHint("Location permission skipped — tap a quick region or language card.");
      },
      { timeout: 6000, maximumAge: 60000 }
    );
  };

  const handleRegionChip = (pillId: string, langs: LanguageCode[]) => {
    if (activeRegionId === pillId) {
      setActiveRegionId(null);
      setRecommendedLangs([]);
      return;
    }
    setActiveRegionId(pillId);
    setRecommendedLangs(langs);
    setVoiceHint("");
  };

  const orderedLanguages = useMemo(() => {
    const english = LANGUAGES.find((language) => language.code === "en");
    const otherLanguages = LANGUAGES.filter((language) => language.code !== "en");
    if (!english) return LANGUAGES;
    if (recommendedLangs.length === 0) return [english, ...otherLanguages];
    const recSet = new Set(recommendedLangs);
    const prioritized = recommendedLangs
      .filter((code) => code !== "en")
      .map((code) => otherLanguages.find((language) => language.code === code))
      .filter((x): x is (typeof LANGUAGES)[number] => Boolean(x));
    const rest = otherLanguages.filter((language) => !recSet.has(language.code));
    return [english, ...prioritized, ...rest];
  }, [recommendedLangs]);

  const activeT = TRANSLATIONS[currentLanguage || "hinglish"];
  const hearingLanguageLabel = hearingLocale.startsWith("en")
    ? "English / Hinglish"
    : LANGUAGES.find((language) => language.sttLocale === hearingLocale)?.englishName || hearingLocale;

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] relative overflow-hidden">
      <div className="flex-1 overflow-y-auto px-4 pt-6 pb-6 space-y-5">
        {/* Brand Header */}
        <header className="text-center space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#1D4ED8]">
            ShramVani
          </div>
          <h1 className="text-[20px] font-bold text-[#0F172A] tracking-tight leading-snug">
            {ROTATING_PROMPTS[promptIdx]}
          </h1>
        </header>

        {/* Hero Top — Gently Pulsing Voice-First Language & City Mic */}
        <section className="flex flex-col items-center space-y-3">
          <div className="relative w-[88px] h-[88px] flex items-center justify-center">
            <span
              className={`absolute inset-0 rounded-full pointer-events-none ${
                isListening
                  ? "bg-[#0D9488]/20 animate-activePulse"
                  : "bg-[#1D4ED8]/12 animate-idleBreath"
              }`}
            />
            <button
              type="button"
              onClick={handleHeroMicTap}
              aria-label="Speak your language or city"
              aria-pressed={isListening}
              data-onboarding-mic="true"
              className={`relative z-10 w-[72px] h-[72px] rounded-full flex items-center justify-center border-2 border-white transition-all active:scale-95 ${
                isListening
                  ? "bg-[#0D9488] text-white scale-105"
                  : "bg-[#1D4ED8] hover:bg-[#1E40AF] text-white"
              }`}
            >
              {isListening ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
            </button>
          </div>

          <button
            type="button"
            onClick={toggleHearingLocale}
            className="px-3 py-1 rounded-full bg-white border border-[#E2E8F0] text-[11px] font-semibold text-[#475569] hover:border-[#1D4ED8]"
            aria-label="Switch speech recognition language"
            title="Tap to change the language used to recognize your speech"
          >
            Listening: {hearingLanguageLabel} · change
          </button>

          {(interimText || voiceHint) && (
            <div className="w-full max-w-[340px] px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[13px] font-medium text-[#0F172A] text-center">
              {interimText ? `“${interimText}”` : voiceHint}
            </div>
          )}
        </section>

        {/* Optional Zero-Auto-Popup Area Shortcut + Compact Region Pills */}
        <section className="space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={handleDetectArea}
              disabled={locating}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold border transition-colors ${
                activeRegionId === "gps"
                  ? "bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]"
                  : "bg-white border-[#E2E8F0] text-[#475569] hover:border-[#1D4ED8]/50"
              }`}
            >
              <MapPin className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>{locating ? "..." : activeT.detectMyAreaBtn}</span>
            </button>

            {REGION_QUICK_PILLS.map((pill) => {
              const active = activeRegionId === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => handleRegionChip(pill.id, pill.languages)}
                  className={`px-2.5 py-1.5 rounded-full text-[11.5px] font-semibold border transition-colors ${
                    active
                      ? "bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]"
                      : "bg-white border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* 2-Column Native-Script Grid with Corner Audio Preview */}
        <section className="grid grid-cols-2 gap-3">
          {orderedLanguages.map((lang) => {
            const isSelected = currentLanguage === lang.code;
            const isRecommended = recommendedLangs.includes(lang.code);
            const isPreviewing = isSpeaking && previewingCode === lang.code;

            return (
              <div
                key={lang.code}
                role="button"
                tabIndex={0}
                onClick={() => {
                  unlockAudioContext();
                  unlockAudio();
                  onSelectLanguage(lang.code, true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    unlockAudioContext();
                    unlockAudio();
                    onSelectLanguage(lang.code, true);
                  }
                }}
                className={`relative min-h-[68px] rounded-[16px] px-3.5 py-3 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer border active:scale-[0.98] ${
                  isSelected
                    ? "border-[#1D4ED8] bg-[#EFF6FF]"
                    : isRecommended
                    ? "border-[#99F6E4] bg-white hover:border-[#0D9488]"
                    : "border-[#E2E8F0] bg-white hover:border-[#1D4ED8]/50"
                }`}
              >
                <div className="min-w-0 flex-1">
                  {isRecommended && (
                    <div className="text-[10px] font-bold text-[#0D9488] leading-tight mb-0.5 truncate">
                      {activeT.recommendedAreaTag}
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[16px] font-semibold leading-snug text-[#0F172A] truncate">
                      {lang.nativeName}
                    </span>
                    {isSelected && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                    )}
                  </div>
                  <div className="text-[12px] text-[#64748B] truncate mt-0.5">
                    {lang.englishName}
                  </div>
                </div>

                <button
                  type="button"
                  aria-label={`Listen preview in ${lang.englishName}`}
                  onClick={(e) => handlePreviewVoice(e, lang.code)}
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                    isPreviewing
                      ? "bg-[#0D9488] text-white animate-pulse"
                      : "bg-[#F1F5F9] hover:bg-[#EFF6FF] text-[#475569] hover:text-[#1D4ED8]"
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
};
