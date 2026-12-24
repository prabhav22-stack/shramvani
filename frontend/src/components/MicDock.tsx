import React, { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Keyboard, RotateCcw, ArrowRight, AudioLines,
  Loader2,
  Mic,
  Send,
  ShieldCheck,
  Square,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from "lucide-react";
import { TRANSLATIONS } from "../i18n/translations";
import { DemoRole } from "../hooks/useVoice";
import { LanguageCode, MicState, TabId, VoiceGender } from "../types";

interface MicDockProps {
  language: LanguageCode;
  voiceGender?: VoiceGender;
  activeTab: TabId;
  micState: MicState;
  demoRole?: DemoRole;
  interimText: string;
  silenceRemainingMs: number;
  silenceTotalMs?: number;
  lastSpokenText: string;
  audioMuted: boolean;
  pendingDuesCount: number;
  hasScamAlert: boolean;
  openTypeBarSignal?: number;
  onSelectTab: (tab: TabId) => void;
  onMicTap: () => void;
  onMicStartHold: () => void;
  onMicReleaseHold: () => void;
  onReplayLast: () => void;
  onToggleMute: () => void;
  onSkipDemo?: () => void;
  onSubmitTypedTranscript: (text: string) => void;
}

export const MicDock: React.FC<MicDockProps> = ({
  language,
  voiceGender = "female",
  activeTab,
  micState,
  demoRole = null,
  interimText,
  silenceRemainingMs,
  silenceTotalMs = 3000,
  lastSpokenText,
  audioMuted,
  pendingDuesCount,
  hasScamAlert,
  openTypeBarSignal = 0,
  onSelectTab,
  onMicTap,
  onMicStartHold,
  onMicReleaseHold,
  onReplayLast,
  onToggleMute,
  onSkipDemo,
  onSubmitTypedTranscript,
}) => {
  const t = TRANSLATIONS[language];
  const [typedText, setTypedText] = useState("");

  // Track Hold-to-Talk vs Tap-to-Talk (~250ms threshold)
  const holdTimerRef = useRef<number | null>(null);
  const isHoldingRef = useRef<boolean>(false);
  const justReleasedHoldRef = useRef<boolean>(false);



  const handleSendTyped = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedText.trim()) return;
    onSubmitTypedTranscript(typedText.trim());
    setTypedText("");

  };

  const handlePointerDown = () => {
    if (micState !== "idle") return;
    isHoldingRef.current = false;
    justReleasedHoldRef.current = false;
    holdTimerRef.current = window.setTimeout(() => {
      isHoldingRef.current = true;
      onMicStartHold();
    }, 250);
  };

  const handlePointerUpOrCancel = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (isHoldingRef.current) {
      isHoldingRef.current = false;
      justReleasedHoldRef.current = true;
      window.setTimeout(() => {
        justReleasedHoldRef.current = false;
      }, 90);
      onMicReleaseHold();
    }
  };

  const handleClickMic = () => {
    if (isHoldingRef.current || justReleasedHoldRef.current) return;
    onMicTap();
  };

  const genderVerb = (text: string) => {
    if (voiceGender !== "male" || (language !== "hi" && language !== "hinglish")) return text;
    return text
      .replace(/सुन रही हूँ/g, "सुन रहा हूँ")
      .replace(/जोड़ रही हूँ/g, "जोड़ रहा हूँ")
      .replace(/बोल रही हूँ/g, "बोल रहा हूँ")
      .replace(/sun rahi hoon/gi, "sun raha hoon")
      .replace(/jod rahi hoon/gi, "jod raha hoon")
      .replace(/bol rahi hoon/gi, "bol raha hoon");
  };

  const listeningLabel = genderVerb(t.micListening);
  const processingLabel = genderVerb(t.micProcessing);
  const speakingLabel = genderVerb(t.micSpeaking);

  const stateLabel =
    micState === "listening"
      ? listeningLabel
      : micState === "processing"
      ? processingLabel
      : micState === "speaking"
      ? speakingLabel
      : t.micIdle;

  const field = useRef<HTMLInputElement>(null);
  useEffect(()=>{if(openTypeBarSignal)field.current?.focus()},[openTypeBarSignal]);
  const en = language==="en";
  return <section className={"voice panel no-print "+micState}>
    <div className="line"><h2><AudioLines size={20}/>{en?"Voice assistant":t.assistantViewTab}</h2>
      <div className="flex">
        {lastSpokenText && <button className="icon" title={t.replayAudioShort} onClick={onReplayLast}><RotateCcw size={17}/></button>}
        <button className="icon" aria-pressed={audioMuted} title={audioMuted?"Enable sound":"Mute"} onClick={onToggleMute}>{audioMuted?<VolumeX size={19}/>:<Volume2 size={19}/>}</button>
      </div>
    </div>
    <div className="waves">
      {[0,1].map(side=><div key={side}>{[4,8,14,7,22,12,8,18,34,20,12,30,43,26,13,22,9].map((h,i)=><i key={i} style={{height:h,animationDelay:(i%5)*-.12+"s"}}/>)}</div>)}
      <button className="talk" data-tour="mic" aria-label={stateLabel} disabled={micState==="processing"}
        onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);handlePointerDown()}}
        onPointerUp={handlePointerUpOrCancel} onPointerCancel={handlePointerUpOrCancel} onClick={handleClickMic}>
        {micState==="processing"?<Loader2 className="animate-spin"/>:micState==="idle"?<Mic size={30}/>:<Square fill="currentColor"/>}
      </button>
    </div>
    <strong aria-live="polite">{micState==="listening" && interimText ? interimText : stateLabel}</strong>
    <form onSubmit={handleSendTyped}><Keyboard size={19}/><input ref={field} maxLength={2000} aria-label={t.micTypeShort} value={typedText} onChange={e=>setTypedText(e.target.value)} placeholder={en?"Or type your entry here…":t.typeFallbackPlaceholder}/>
      <button disabled={!typedText.trim() || micState==="processing" || micState==="listening"} aria-label={t.confirm}><ArrowRight size={18}/></button>
    </form>
  </section>
};
