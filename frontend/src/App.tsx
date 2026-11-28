import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Info, RotateCcw } from "lucide-react";
import { api } from "./api";
import { BankTab } from "./components/BankTab";
import { DemoDrawer, DemoScenario } from "./components/DemoDrawer";
import { DuesTab } from "./components/DuesTab";
import { LanguageScreen } from "./components/LanguageScreen";
import { LogTab } from "./components/LogTab";
import { MicDock } from "./components/MicDock";
import { TopBar } from "./components/TopBar";
import { useVoice } from "./hooks/useVoice";
import { TRANSLATIONS } from "./i18n/translations";
import {
  BankAlert,
  DuesResponse,
  HealthStatus,
  LanguageCode,
  LedgerEntry,
  LedgerItemDraft,
  MicState,
  OfflineQueuedTranscript,
  TabId,
  VoiceParseResponse,
  WorkCard,
  WorkCardCreate,
  WorkerProfile,
} from "./types";
import { playScamAlert, playSuccess } from "./utils/earcons";
import { formatINR } from "./utils/format";

const LS_LANGUAGE_KEY = "shramvani_language";
const LS_OFFLINE_QUEUE_KEY = "shramvani_offline_queue";
const LS_PROFILE_KEY = "shramvani_worker_profile";
const LS_MUTED_KEY = "shramvani_audio_muted";

const SPOKEN_CONFIRM_WORDS = [
  "haan",
  "han",
  "ha",
  "ji",
  "yes",
  "ok",
  "okay",
  "confirm",
  "save",
  "theek hai",
  "sahi hai",
  "pakka",
  "हाँ",
  "हां",
  "जी",
  "ठीक है",
  "सही है",
  "सेव",
  "आमा",
  "ஆமாம்",
  "అవును",
  "हो",
  "हौदु",
  "হ্যাঁ",
  "હા",
  "അതെ",
];

const SPOKEN_CANCEL_WORDS = ["nahi", "galat", "cancel", "no", "नहीं", "गलत", "रद्द", "mat karo"];

export default function App() {
  const [savedLang, setSavedLang] = useState<LanguageCode | null>(() => {
    const raw = localStorage.getItem(LS_LANGUAGE_KEY);
    return (raw as LanguageCode) || null;
  });
  // Screen 1 loads cleanly first with zero auto GPS popup & immediate 1-tap or voice entry
  const [showLanguageScreen, setShowLanguageScreen] = useState<boolean>(true);

  const activeLanguage: LanguageCode = savedLang || "hinglish";
  const t = TRANSLATIONS[activeLanguage];

  const [workerProfile, setWorkerProfile] = useState<WorkerProfile>(() => {
    try {
      const raw = localStorage.getItem(LS_PROFILE_KEY);
      if (raw) return JSON.parse(raw) as WorkerProfile;
    } catch {
      // ignore
    }
    return { name: "", trade: "Karigar", upiId: "rajesh@upi" };
  });

  const [audioMuted, setAudioMuted] = useState<boolean>(() => {
    return localStorage.getItem(LS_MUTED_KEY) === "true";
  });

  const [activeTab, setActiveTab] = useState<TabId>("log");
  const [isOffline, setIsOffline] = useState(false);
  const [snapshotHighlight, setSnapshotHighlight] = useState(false);
  const [openTypeBarSignal, setOpenTypeBarSignal] = useState(0);
  const consecutiveSpeechFailsRef = useRef<number>(0);

  const triggerSnapshotHighlight = useCallback(() => {
    setSnapshotHighlight(true);
    window.setTimeout(() => setSnapshotHighlight(false), 950);
  }, []);

  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedTranscript[]>(() => {
    try {
      const raw = localStorage.getItem(LS_OFFLINE_QUEUE_KEY);
      return raw ? (JSON.parse(raw) as OfflineQueuedTranscript[]) : [];
    } catch {
      return [];
    }
  });

  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [workCards, setWorkCards] = useState<WorkCard[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [dues, setDues] = useState<DuesResponse | null>(null);
  const [bankAlerts, setBankAlerts] = useState<BankAlert[]>([]);

  const [pendingParse, setPendingParse] = useState<VoiceParseResponse | null>(null);
  const pendingParseRef = useRef<VoiceParseResponse | null>(null);
  useEffect(() => {
    pendingParseRef.current = pendingParse;
  }, [pendingParse]);

  const [isAutoConfirmListening, setIsAutoConfirmListening] = useState(false);
  const autoConfirmActiveRef = useRef<boolean>(false);
  const [focusRepairSignal, setFocusRepairSignal] = useState(0);
  const [simulatedListening, setSimulatedListening] = useState(false);
  const [simulatedText, setSimulatedText] = useState("");
  const [activeSettlementCardId, setActiveSettlementCardId] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [toast, setToast] = useState<{
    text: string;
    kind: "success" | "info";
    undoData?: { entryIds: number[]; cardIdCreated: number | null };
  } | null>(null);

  const showToast = useCallback(
    (
      text: string,
      kind: "success" | "info" = "success",
      undoData?: { entryIds: number[]; cardIdCreated: number | null }
    ) => {
      setToast({ text, kind, undoData });
      const duration = undoData ? 5000 : 3500;
      window.setTimeout(() => {
        setToast((curr) => (curr?.text === text ? null : curr));
      }, duration);
    },
    []
  );

  const refreshData = useCallback(async () => {
    try {
      const [h, wc, le, d, ba, prof] = await Promise.all([
        api.health(),
        api.listWorkCards(),
        api.listLedger(),
        api.getDues(),
        api.listBankAlerts(),
        api.getProfile().catch(() => null),
      ]);
      setHealth(h);
      setWorkCards(wc);
      setLedgerEntries(le);
      setDues(d);
      setBankAlerts(ba);
      if (prof && !localStorage.getItem(LS_PROFILE_KEY)) {
        setWorkerProfile({
          name: prof.name || "",
          trade: prof.trade || "Karigar",
          upiId: prof.upi_id || "rajesh@upi",
        });
      }
    } catch (err) {
      console.error("Failed to load ShramVani data:", err);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    localStorage.setItem(LS_OFFLINE_QUEUE_KEY, JSON.stringify(offlineQueue));
  }, [offlineQueue]);

  const handleSaveWorkerProfile = useCallback(
    async (profile: WorkerProfile) => {
      const cleaned: WorkerProfile = {
        name: profile.name.trim(),
        trade: profile.trade.trim() || "Karigar",
        upiId: profile.upiId.trim() || "rajesh@upi",
      };
      setWorkerProfile(cleaned);
      localStorage.setItem(LS_PROFILE_KEY, JSON.stringify(cleaned));
      playSuccess(audioMuted);
      try {
        await api.saveProfile({
          name: cleaned.name,
          trade: cleaned.trade,
          upi_id: cleaned.upiId,
        });
      } catch {
        // Persist locally even while offline
      }
    },
    [audioMuted]
  );

  const handleUndoToast = async () => {
    if (!toast?.undoData) return;
    const { entryIds, cardIdCreated } = toast.undoData;
    setToast(null);
    await api.undoLedger({ entry_ids: entryIds, card_id_created: cardIdCreated });
    await refreshData();
  };

  const handleConfirmLedger = useCallback(
    async (items: LedgerItemDraft[], workCard?: WorkCardCreate | null) => {
      const res = await api.confirmLedger({ items, work_card: workCard || null });
      setPendingParse(null);
      await refreshData();
      playSuccess(audioMuted);
      triggerSnapshotHighlight();
      const entryIds = res.entries.map((e) => e.id);
      const cardIdCreated = res.work_card ? res.work_card.id : null;
      showToast(t.entrySavedMsg, "success", { entryIds, cardIdCreated });
    },
    [audioMuted, refreshData, showToast, t.entrySavedMsg, triggerSnapshotHighlight]
  );

  const processTranscriptRef = useRef<
    (text: string, overrideTab?: TabId, fromAutoConfirm?: boolean) => Promise<void>
  >(async () => {});

  const {
    isListening,
    isSpeaking,
    interimText,
    lastSpokenText,
    voiceSource,
    silenceRemainingMs,
    isSttSupported,
    startListening,
    stopListening,
    abortListening,
    unlockAudio,
    speak,
    stopSpeaking,
    replayLast,
  } = useVoice({
    language: activeLanguage,
    silenceTimeoutMs: 3000,
    muted: audioMuted,
    offline: isOffline,
    onTranscriptFinal: (transcript) => {
      const wasAutoConfirm = autoConfirmActiveRef.current;
      autoConfirmActiveRef.current = false;
      setIsAutoConfirmListening(false);
      if (wasAutoConfirm && !transcript.trim()) {
        return;
      }
      if (!transcript.trim()) {
        consecutiveSpeechFailsRef.current += 1;
        if (consecutiveSpeechFailsRef.current >= 2) {
          setOpenTypeBarSignal((s) => s + 1);
        }
      } else {
        consecutiveSpeechFailsRef.current = 0;
      }
      processTranscriptRef.current(transcript, undefined, wasAutoConfirm);
    },
    onSpeechError: (msg) => {
      autoConfirmActiveRef.current = false;
      setIsAutoConfirmListening(false);
      if (msg === "__MIC_UNSUPPORTED__") {
        setOpenTypeBarSignal((s) => s + 1);
        showToast(t.micUnsupportedMsg, "info");
      } else {
        consecutiveSpeechFailsRef.current += 1;
        if (consecutiveSpeechFailsRef.current >= 2) {
          setOpenTypeBarSignal((s) => s + 1);
        }
        showToast(msg, "info");
      }
    },
  });

  const cancelAutoConfirm = useCallback(() => {
    if (autoConfirmActiveRef.current) {
      autoConfirmActiveRef.current = false;
      setIsAutoConfirmListening(false);
      abortListening();
    }
  }, [abortListening]);

  const handleToggleMute = useCallback(() => {
    setAudioMuted((prev) => {
      const next = !prev;
      localStorage.setItem(LS_MUTED_KEY, String(next));
      if (next) stopSpeaking();
      return next;
    });
  }, [stopSpeaking]);

  const processTranscript = useCallback(
    async (transcript: string, overrideTab?: TabId, fromAutoConfirm = false) => {
      const clean = transcript.trim();
      const lower = clean.toLowerCase();
      const targetTab = overrideTab || activeTab;

      if (pendingParse && pendingParse.status === "parsed" && clean) {
        const isConfirm = SPOKEN_CONFIRM_WORDS.some(
          (w) => lower === w || lower.startsWith(w + " ") || clean === w
        );
        if (isConfirm) {
          await handleConfirmLedger(pendingParse.items, pendingParse.work_card_draft);
          speak(
            activeLanguage === "en"
              ? "Saved to your ledger!"
              : "जी, हिसाब पक्का सेव हो गया।"
          );
          return;
        }
        const isCancel = SPOKEN_CANCEL_WORDS.some(
          (w) => lower === w || lower.startsWith(w + " ") || clean === w
        );
        if (isCancel) {
          if (fromAutoConfirm) {
            setFocusRepairSignal((s) => s + 1);
            speak(
              activeLanguage === "en"
                ? "Okay, you can edit the amount below."
                : "ठीक है जी, नीचे सही राशि लिख दीजिए।"
            );
          } else {
            setPendingParse(null);
            speak(activeLanguage === "en" ? "Okay, cancelled." : "ठीक है जी, रद्द कर दिया।");
          }
          return;
        }
      }

      if (isOffline) {
        if (!clean) {
          speak(t.noiseRetryPrompt);
          return;
        }
        const entry: OfflineQueuedTranscript = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          transcript: clean,
          language: activeLanguage,
          activeTab: targetTab,
          createdAt: new Date().toLocaleTimeString("en-IN", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
          }),
        };
        setOfflineQueue((prev) => [entry, ...prev]);
        setActiveTab("log");
        speak(
          activeLanguage === "en"
            ? "Saved offline. Will sync automatically when back online."
            : "जी, ऑफलाइन कतार में सेव हो गया। इंटरनेट आते ही सिंक हो जाएगा।"
        );
        return;
      }

      setIsProcessing(true);
      try {
        const res = await api.parseVoice({
          transcript: clean,
          language: activeLanguage,
          active_tab: targetTab,
        });

        if (res.status === "settlement" && res.settlement_summary) {
          setPendingParse(null);
          setActiveTab("dues");
          setActiveSettlementCardId(res.settlement_summary.card_id);
          speak(res.speech_text || res.readback_text);
        } else {
          setActiveTab("log");
          setPendingParse(res);
          const textToSpeak = res.speech_text || res.readback_text;
          if (res.status === "parsed") {
            speak(textToSpeak, activeLanguage, {
              onDone: () => {
                if (
                  isSttSupported &&
                  !audioMuted &&
                  pendingParseRef.current &&
                  pendingParseRef.current.status === "parsed"
                ) {
                  autoConfirmActiveRef.current = true;
                  setIsAutoConfirmListening(true);
                  startListening(4000);
                }
              },
            });
          } else {
            speak(textToSpeak);
          }
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Could not process voice input", "info");
      } finally {
        setIsProcessing(false);
      }
    },
    [
      activeLanguage,
      activeTab,
      audioMuted,
      handleConfirmLedger,
      isOffline,
      isSttSupported,
      pendingParse,
      showToast,
      speak,
      startListening,
      t.noiseRetryPrompt,
    ]
  );

  useEffect(() => {
    processTranscriptRef.current = processTranscript;
  }, [processTranscript]);

  const flushOfflineQueue = useCallback(async () => {
    if (offlineQueue.length === 0) return;
    const queueCopy = [...offlineQueue];
    setOfflineQueue([]);
    const nextItem = queueCopy[queueCopy.length - 1];
    const remaining = queueCopy.slice(0, -1);
    if (remaining.length > 0) {
      setOfflineQueue(remaining);
    }
    showToast(`Syncing: "${nextItem.transcript}"`, "info");
    setIsProcessing(true);
    try {
      const res = await api.parseVoice({
        transcript: nextItem.transcript,
        language: nextItem.language,
        active_tab: nextItem.activeTab,
      });
      setActiveTab("log");
      setPendingParse(res);
      speak(res.speech_text || res.readback_text);
    } finally {
      setIsProcessing(false);
    }
  }, [offlineQueue, showToast, speak]);

  const handleToggleOffline = () => {
    const nextOffline = !isOffline;
    setIsOffline(nextOffline);
    if (!nextOffline && offlineQueue.length > 0) {
      window.setTimeout(() => {
        flushOfflineQueue();
      }, 250);
    }
  };

  const handleSelectLanguage = (code: LanguageCode, speakWelcome = true) => {
    unlockAudio();
    localStorage.setItem(LS_LANGUAGE_KEY, code);
    setSavedLang(code);
    setShowLanguageScreen(false);
    if (speakWelcome) {
      speak(TRANSLATIONS[code].welcomeGreeting, code);
    }
  };

  const handleSpeakTabHelp = () => {
    const msg =
      activeTab === "dues"
        ? t.tabHelpDues
        : activeTab === "bank"
        ? t.tabHelpBank
        : t.tabHelpHome;
    speak(msg);
  };

  const handleDeleteLedgerEntry = async (entryId: number) => {
    await api.deleteLedgerEntry(entryId);
    await refreshData();
    playSuccess(audioMuted);
    showToast(t.entryDeletedMsg, "info");
  };

  const handleAnalyzeBankSms = async (smsText: string, question?: string) => {
    const alert = await api.analyzeBankSms({
      sms_text: smsText,
      question,
      language: activeLanguage,
    });
    if (alert.category !== "not_bank") {
      await refreshData();
    }
    const toSpeak = alert.speech_text || alert.plain_summary;
    if (alert.is_scam) {
      playScamAlert(audioMuted);
      window.setTimeout(() => {
        speak(toSpeak, activeLanguage, { urgent: true });
      }, 280);
    } else {
      speak(toSpeak);
    }
    return alert;
  };

  const handleAnalyzeBankImage = async (payload: {
    image_base64: string;
    mime_type: string;
    extracted_text?: string;
    question?: string;
  }) => {
    const alert = await api.analyzeBankImage({
      ...payload,
      language: activeLanguage,
    });
    if (alert.category !== "not_bank") {
      await refreshData();
    }
    const toSpeak = alert.speech_text || alert.plain_summary;
    if (alert.is_scam) {
      playScamAlert(audioMuted);
      window.setTimeout(() => {
        speak(toSpeak, activeLanguage, { urgent: true });
      }, 280);
    } else {
      speak(toSpeak);
    }
    return alert;
  };

  const handleMarkPaid = async (cardId: number, amount: number) => {
    await api.markDuePaid(cardId, { amount });
    await refreshData();
    playSuccess(audioMuted);
    triggerSnapshotHighlight();
    showToast(`${formatINR(amount)} ${t.badgePaid}`, "success");
  };

  const handleMarkPaidFromMatch = async (cardId: number, amount: number, clientName: string) => {
    await api.markDuePaid(cardId, {
      amount,
      note: `Auto-matched UPI credit from ${clientName}`,
    });
    await refreshData();
    playSuccess(audioMuted);
    triggerSnapshotHighlight();
    speak(`${clientName}: ₹${Math.round(amount)} ${t.badgePaid}`);
    showToast(`${clientName}: ${t.badgePaid}`, "success");
  };

  const handleSimulateDemoScenario = async (payload: string, targetTab: TabId = "log") => {
    cancelAutoConfirm();
    if (isOffline) setIsOffline(false);
    setActiveTab(targetTab);
    setPendingParse(null);

    const words = payload.split(/\s+/);
    setSimulatedListening(true);
    setSimulatedText("");
    const stepCount = Math.min(4, Math.max(2, Math.ceil(words.length / 3)));
    for (let s = 1; s <= stepCount; s++) {
      const end = Math.round((words.length * s) / stepCount);
      setSimulatedText(words.slice(0, end).join(" "));
      await new Promise((r) => window.setTimeout(r, 100));
    }
    setSimulatedListening(false);
    setSimulatedText("");
    await processTranscript(payload, targetTab);
  };

  const handleRunDemoScenario = async (scenario: DemoScenario) => {
    setDemoOpen(false);
    if (isOffline) setIsOffline(false);

    if (scenario.type === "bank_sms") {
      setActiveTab("bank");
      setIsProcessing(true);
      try {
        await handleAnalyzeBankSms(scenario.payload);
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    await handleSimulateDemoScenario(scenario.payload, scenario.targetTab);
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await api.resetDemo();
      setOfflineQueue([]);
      setPendingParse(null);
      setActiveSettlementCardId(null);
      await refreshData();
      setDemoOpen(false);
      showToast("Demo data reset cleanly!", "success");
    } finally {
      setResetting(false);
    }
  };

  const handleSelectQueryCandidate = (cardId: number, clientName: string, amount: number) => {
    cancelAutoConfirm();
    const amtRounded = Math.round(amount);
    const summaryText =
      activeLanguage === "en"
        ? `${clientName} has ₹${amtRounded} pending.`
        : activeLanguage === "hi"
        ? `${clientName} का कुल ₹${amtRounded} बाकी है।`
        : `${clientName} ka kul ₹${amtRounded} baaki hai.`;
    const spText =
      activeLanguage === "en"
        ? `${clientName} has a pending balance of ₹${amtRounded}.`
        : `${clientName} का कुल ₹${amtRounded} बाकी है।`;

    setPendingParse({
      status: "query",
      intent: "query",
      query_type: "client_due",
      card_id: cardId,
      query_amount: amount,
      summary_text: summaryText,
      work_card_draft: null,
      items: [],
      candidates: [],
      matched_card: null,
      net_balance_preview: amount,
      confidence: 1,
      uncertain_field: null,
      readback_text: summaryText,
      speech_text: spText,
      normalized_transcript: clientName,
      settlement_summary: null,
      engine: health?.engine || "local",
    });
    speak(spText);
  };

  const micState: MicState =
    isListening || simulatedListening
      ? "listening"
      : isProcessing
      ? "processing"
      : isSpeaking
      ? "speaking"
      : "idle";

  const handleMicTap = () => {
    cancelAutoConfirm();
    if (micState === "listening") {
      stopListening();
    } else if (micState === "speaking") {
      stopSpeaking();
    } else if (micState === "idle") {
      startListening();
    }
  };

  const pendingDuesCount = useMemo(
    () => (dues ? dues.clients.filter((c) => c.net_pending > 0).length : 0),
    [dues]
  );

  const hasScamAlert = useMemo(() => bankAlerts.some((a) => a.is_scam), [bankAlerts]);

  return (
    <div className="min-h-dvh w-full bg-[#E2E8F0] flex justify-center md:items-center md:py-4">
      <div className="w-full max-w-[408px] h-dvh md:h-[780px] md:max-h-[calc(100dvh-32px)] md:rounded-[36px] bg-[#F8FAFC] md:border-[6px] md:border-[#0F172A] relative flex flex-col overflow-hidden print-reset-frame">
        {showLanguageScreen ? (
          <LanguageScreen
            currentLanguage={savedLang}
            offline={isOffline}
            onSelectLanguage={handleSelectLanguage}
          />
        ) : (
          <>
            <TopBar
              language={activeLanguage}
              isOffline={isOffline}
              offlineCount={offlineQueue.length}
              onOpenLanguagePicker={() => setShowLanguageScreen(true)}
              onOpenDemo={() => setDemoOpen(true)}
              onSpeakTabHelp={handleSpeakTabHelp}
              onToggleOffline={handleToggleOffline}
            />

            {toast && (
              <div className="absolute top-14 left-4 right-4 z-40 no-print">
                <div
                  className={`px-3.5 py-2.5 rounded-2xl flex items-center gap-2.5 animate-slideUp border ${
                    toast.kind === "success"
                      ? "bg-[#16A34A] text-white border-[#15803D]"
                      : "bg-[#0F172A] text-white border-[#334155]"
                  }`}
                >
                  <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                    {toast.kind === "success" ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Info className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="text-[13px] font-bold truncate">{toast.text}</div>
                  </div>
                  {toast.undoData && (
                    <button
                      type="button"
                      onClick={handleUndoToast}
                      className="px-2.5 py-1 rounded-full bg-white text-[#0F172A] text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                    >
                      <RotateCcw className="w-2.5 h-2.5" />
                      <span>{t.undoBtn}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            <main className="flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-5 space-y-4 relative z-10">
              {activeTab === "log" && (
                <LogTab
                  language={activeLanguage}
                  workCards={workCards}
                  ledgerEntries={ledgerEntries}
                  dues={dues}
                  pendingParse={pendingParse}
                  offlineQueue={offlineQueue}
                  isOffline={isOffline}
                  micState={micState}
                  isProcessing={isProcessing}
                  interimText={simulatedListening ? simulatedText : interimText}
                  silenceRemainingMs={silenceRemainingMs}
                  highlightSnapshot={snapshotHighlight}
                  isAutoConfirmListening={isAutoConfirmListening}
                  focusRepairSignal={focusRepairSignal}
                  onConfirm={handleConfirmLedger}
                  onDismissPending={() => {
                    cancelAutoConfirm();
                    setPendingParse(null);
                  }}
                  onCancelAutoConfirm={cancelAutoConfirm}
                  onSelectQueryCandidate={handleSelectQueryCandidate}
                  onOpenDueClient={(cid) => {
                    setActiveTab("dues");
                    setActiveSettlementCardId(cid);
                  }}
                  onSpeak={(txt) => speak(txt)}
                  onSyncOfflineQueue={flushOfflineQueue}
                  onRetrySpeak={() => {
                    cancelAutoConfirm();
                    setPendingParse(null);
                    startListening();
                  }}
                  onStopListening={stopListening}
                  onCancelListening={() => {
                    cancelAutoConfirm();
                    abortListening();
                  }}
                  onDeleteEntry={handleDeleteLedgerEntry}
                  onNavigateTab={(tab) => {
                    cancelAutoConfirm();
                    setActiveTab(tab);
                  }}
                />
              )}

              {activeTab === "dues" && (
                <DuesTab
                  language={activeLanguage}
                  dues={dues}
                  workerProfile={workerProfile}
                  activeSettlementCardId={activeSettlementCardId}
                  onClearSettlementTrigger={() => setActiveSettlementCardId(null)}
                  onMarkPaid={handleMarkPaid}
                  onSaveProfile={handleSaveWorkerProfile}
                  onSpeak={(txt) => speak(txt)}
                />
              )}

              {activeTab === "bank" && (
                <BankTab
                  language={activeLanguage}
                  alerts={bankAlerts}
                  apiKeySet={Boolean(health?.api_key_set)}
                  onAnalyzeSms={handleAnalyzeBankSms}
                  onAnalyzeImage={handleAnalyzeBankImage}
                  onMarkPaidFromMatch={handleMarkPaidFromMatch}
                  onSpeak={(txt, opts) => speak(txt, activeLanguage, opts)}
                />
              )}
            </main>

            <MicDock
              language={activeLanguage}
              activeTab={activeTab}
              micState={micState}
              interimText={simulatedListening ? simulatedText : interimText}
              silenceRemainingMs={silenceRemainingMs}
              silenceTotalMs={isAutoConfirmListening ? 4000 : 3000}
              lastSpokenText={lastSpokenText}
              audioMuted={audioMuted}
              pendingDuesCount={pendingDuesCount}
              hasScamAlert={hasScamAlert}
              openTypeBarSignal={openTypeBarSignal}
              onSelectTab={(tab) => {
                cancelAutoConfirm();
                setActiveTab(tab);
              }}
              onMicTap={handleMicTap}
              onMicStartHold={() => {
                cancelAutoConfirm();
                startListening();
              }}
              onMicReleaseHold={stopListening}
              onReplayLast={replayLast}
              onToggleMute={handleToggleMute}
              onSubmitTypedTranscript={(text) => {
                cancelAutoConfirm();
                processTranscript(text);
              }}
            />

            <DemoDrawer
              open={demoOpen}
              language={activeLanguage}
              health={health}
              voiceSource={voiceSource}
              isOffline={isOffline}
              resetting={resetting}
              onClose={() => setDemoOpen(false)}
              onToggleOffline={handleToggleOffline}
              onRunScenario={handleRunDemoScenario}
              onResetDemo={handleResetDemo}
            />
          </>
        )}
      </div>
    </div>
  );
}
