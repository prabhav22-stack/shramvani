import React, { useEffect, useLayoutEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Database,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { LanguageCode } from "../types";
import { getTutorialBundle } from "../i18n/tutorialTranslations";

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
  containerHeight: number;
}

interface TutorialOverlayProps {
  open: boolean;
  stepIndex: number;
  onStepChange: (nextIndex: number) => void;
  language: LanguageCode;
  voiceGender: "female" | "male";
  containerRef: React.RefObject<HTMLDivElement | null>;
  onSpeak: (text: string) => void;
  onStopSpeaking: () => void;
  onSkip: () => void;
  onLoadSampleAndStart: () => Promise<void>;
  onStartFresh: () => void;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  open,
  stepIndex,
  onStepChange,
  language,
  voiceGender,
  containerRef,
  onSpeak,
  onStopSpeaking,
  onSkip,
  onLoadSampleAndStart,
  onStartFresh,
}) => {
  const bundle = getTutorialBundle(language);
  const { ui, steps } = bundle;
  const totalSteps = steps.length;
  const safeIndex = Math.max(0, Math.min(stepIndex, totalSteps - 1));
  const currentStep = steps[safeIndex];

  const [audioEnabled, setAudioEnabled] = useState(true);
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [seeding, setSeeding] = useState(false);

  // The worker is addressed in masculine forms; the selected voice only
  // controls the audio persona and must not change the narration's wording.
  const spokenText = currentStep.spokenMale;

  // Measure target element relative to mobile container
  const measureTarget = React.useCallback(() => {
    const container = containerRef.current;
    if (!open || !container || !currentStep.targetTour) {
      setRect(null);
      return;
    }

    const target = container.querySelector<HTMLElement>(
      `[data-tour="${currentStep.targetTour}"]`
    );
    if (!target) {
      setRect(null);
      return;
    }

    const cRect = container.getBoundingClientRect();
    const tRect = target.getBoundingClientRect();
    const pad = 6;

    const top = Math.max(4, tRect.top - cRect.top - pad);
    const left = Math.max(4, tRect.left - cRect.left - pad);
    const maxW = cRect.width - left - 4;
    const maxH = cRect.height - top - 4;

    setRect({
      top,
      left,
      width: Math.min(maxW, Math.max(48, tRect.width + pad * 2)),
      height: Math.min(maxH, Math.max(36, tRect.height + pad * 2)),
      containerHeight: cRect.height,
    });
  }, [open, containerRef, currentStep.targetTour]);

  useLayoutEffect(() => {
    if (!open) return;
    const container = containerRef.current;
    if (container && currentStep.targetTour) {
      const target = container.querySelector<HTMLElement>(
        `[data-tour="${currentStep.targetTour}"]`
      );
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }

    measureTarget();
    const t1 = window.setTimeout(measureTarget, 90);
    const t2 = window.setTimeout(measureTarget, 320);

    const handleResize = () => measureTarget();
    window.addEventListener("resize", handleResize);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener("resize", handleResize);
    };
  }, [open, safeIndex, currentStep.targetTour, containerRef, measureTarget]);

  // Speak step narration when step changes and audio is enabled
  useEffect(() => {
    if (!open) return;
    onStopSpeaking();
    if (!audioEnabled) return;
    const timer = window.setTimeout(() => {
      onSpeak(spokenText);
    }, 180);
    return () => {
      window.clearTimeout(timer);
    };
  }, [open, safeIndex, language, voiceGender, audioEnabled]);

  if (!open) return null;

  const isFirst = safeIndex === 0;
  const isLast = safeIndex === totalSteps - 1;
  const progressPct = Math.round(((safeIndex + 1) / totalSteps) * 100);

  // Determine smart Coach Card placement inside mobile frame
  let cardPositionClass = "inset-x-3 top-1/2 -translate-y-1/2";
  if (rect) {
    const targetCenterY = rect.top + rect.height / 2;
    if (targetCenterY < rect.containerHeight * 0.5) {
      cardPositionClass = "inset-x-3 bottom-4";
    } else {
      cardPositionClass = "inset-x-3 top-4";
    }
  }

  const stepCounterLabel = ui.stepOf
    .replace("{current}", String(safeIndex + 1))
    .replace("{total}", String(totalSteps));

  const handleToggleAudio = () => {
    if (audioEnabled) {
      onStopSpeaking();
      setAudioEnabled(false);
    } else {
      setAudioEnabled(true);
      onSpeak(spokenText);
    }
  };

  const handleSkipClick = () => {
    onStopSpeaking();
    onSkip();
  };

  const handleLoadSample = async () => {
    if (seeding) return;
    setSeeding(true);
    onStopSpeaking();
    try {
      await onLoadSampleAndStart();
    } finally {
      setSeeding(false);
    }
  };

  const handleStartFresh = () => {
    onStopSpeaking();
    onStartFresh();
  };

  return (
    <div
      className="absolute inset-0 z-50 overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label={currentStep.title}
    >
      {/* Dimmed backdrop when there is no target rect (Step 1) */}
      {!rect && (
        <div className="absolute inset-0 bg-slate-900/55 backdrop-blur-[1px] transition-opacity duration-300" />
      )}

      {/* Glowing Royal Blue spotlight ring with dimmed outer mask */}
      {rect && (
        <div
          className="absolute ring-[3px] ring-[#1D4ED8] shadow-[0_0_0_9999px_rgba(15,23,42,0.52)] rounded-2xl pointer-events-none transition-all duration-300"
          style={{
            top: `${rect.top}px`,
            left: `${rect.left}px`,
            width: `${rect.width}px`,
            height: `${rect.height}px`,
          }}
        />
      )}

      {/* Smart-docked Trust & Clarity Coach Card */}
      <div
        className={`absolute ${cardPositionClass} z-10 rounded-[18px] bg-white border border-[#E2E8F0] shadow-2xl p-4 space-y-3 transition-all duration-300`}
      >
        {/* Top Row: Step Badge + Audio Controls + Skip */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-[11px] font-bold">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>{stepCounterLabel}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onStopSpeaking();
                onSpeak(spokenText);
              }}
              className="h-7 px-2 rounded-lg bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#334155] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
              title={ui.replayAudio}
            >
              <RotateCcw className="w-3 h-3" />
              <span>{ui.replayAudio}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleAudio}
              className={`h-7 px-2 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
                audioEnabled
                  ? "bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]"
                  : "bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B]"
              }`}
              title={audioEnabled ? ui.audioOn : ui.audioOff}
            >
              {audioEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleSkipClick}
              className="h-7 px-2 rounded-lg bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
            >
              <X className="w-3 h-3" />
              <span>{ui.skip}</span>
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
          <div
            className="h-full bg-[#1D4ED8] rounded-full transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Title & Concise Bullets */}
        <div className="space-y-2">
          <h3 className="text-[16px] leading-snug font-bold text-[#0F172A]">
            {currentStep.title}
          </h3>
          <ul className="space-y-1.5">
            {currentStep.bullets.map((bullet, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-[12.5px] leading-snug text-[#334155]"
              >
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#1D4ED8] shrink-0" />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Navigation / Final CTAs */}
        {isLast ? (
          <div className="pt-1 space-y-2">
            <button
              type="button"
              disabled={seeding}
              onClick={handleLoadSample}
              className="w-full h-11 px-4 rounded-[12px] bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow-sm"
            >
              <Database className="w-4 h-4 shrink-0" />
              <span>{ui.loadSampleStart}</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onStepChange(safeIndex - 1)}
                className="h-10 px-3 rounded-[12px] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#334155] font-semibold text-xs inline-flex items-center justify-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>{ui.back}</span>
              </button>
              <button
                type="button"
                onClick={handleStartFresh}
                className="flex-1 h-10 px-3 rounded-[12px] bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F172A] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>{ui.startFresh}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="pt-1 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => onStepChange(safeIndex - 1)}
              className="h-10 px-3.5 rounded-[12px] bg-[#F8FAFC] hover:bg-[#F1F5F9] disabled:opacity-40 disabled:pointer-events-none border border-[#E2E8F0] text-[#334155] font-semibold text-xs inline-flex items-center gap-1 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{ui.back}</span>
            </button>

            <button
              type="button"
              onClick={() => onStepChange(safeIndex + 1)}
              className="flex-1 h-10 px-4 rounded-[12px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors shadow-sm"
            >
              <span>{ui.next}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
