import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Info } from "lucide-react";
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
} from "./types";
import { formatINR } from "./utils/format";

const LS_LANGUAGE_KEY = "shramvani_language";
const LS_OFFLINE_QUEUE_KEY = "shramvani_offline_queue";

const SPOKEN_CONFIRM_WORDS = [
  "haan",
  "han",
  "yes",
  "ok",
  "okay",
  "confirm",
  "save",
  "theek hai",
  "sahi hai",
];

export default function App() {
  const [savedLang, setSavedLang] = useState<LanguageCode | null>(() => {
    const raw = localStorage.getItem(LS_LANGUAGE_KEY);
    return (raw as LanguageCode) || null;
  });
  const [showLanguageScreen, setShowLanguageScreen] = useState<boolean>(() => {
    return !localStorage.getItem(LS_LANGUAGE_KEY);
  });

  const activeLanguage: LanguageCode = savedLang || "hinglish";
  const t = TRANSLATIONS[activeLanguage];

  const [activeTab, setActiveTab] = useState<TabId>("log");
  const [isOffline, setIsOffline] = useState(false);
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
  const [activeSettlementCardId, setActiveSettlementCardId] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [toast, setToast] = useState<{ text: string; kind: "success" | "info" } | null>(null);

  const showToast = useCallback((text: string, kind: "success" | "info" = "success") => {
    setToast({ text, kind });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3500);
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const [h, wc, le, d, ba] = await Promise.all([
        api.health(),
        api.listWorkCards(),
        api.listLedger(),
        api.getDues(),
        api.listBankAlerts(),
      ]);
      setHealth(h);
      setWorkCards(wc);
      setLedgerEntries(le);
      setDues(d);
      setBankAlerts(ba);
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

  const handleConfirmLedger = useCallback(
    async (items: LedgerItemDraft[], workCard?: WorkCardCreate | null) => {
      await api.confirmLedger({ items, work_card: workCard || null });
      setPendingParse(null);
      await refreshData();
      showToast("Saved to ShramVani ledger!", "success");
    },
    [refreshData, showToast]
  );

  const processTranscriptRef = React.useRef<(text: string, overrideTab?: TabId) => Promise<void>>(
    async () => {}
  );

  const {
    isListening,
    isSpeaking,
    interimText,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  } = useVoice({
    language: activeLanguage,
    silenceTimeoutMs: 3000,
    onTranscriptFinal: (transcript) => {
      processTranscriptRef.current(transcript);
    },
    onSpeechError: (msg) => showToast(msg, "info"),
  });

  const processTranscript = useCallback(
    async (transcript: string, overrideTab?: TabId) => {
      const clean = transcript.trim();
      const targetTab = overrideTab || activeTab;

      // Hands-free spoken confirmation if Confirmation Gate is visible
      if (
        pendingParse &&
        pendingParse.status === "parsed" &&
        clean &&
        SPOKEN_CONFIRM_WORDS.some(
          (w) => clean.toLowerCase() === w || clean.toLowerCase().startsWith(w + " ")
        )
      ) {
        await handleConfirmLedger(pendingParse.items, pendingParse.work_card_draft);
        speak(activeLanguage === "en" ? "Saved!" : "Hisaab save ho gaya!");
        return;
      }

      // Offline mode queuing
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
            : "Offline queue mein save ho gaya. Online aate hi sync ho jayega."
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

        speak(res.readback_text);

        if (res.status === "settlement" && res.settlement_summary) {
          setPendingParse(null);
          setActiveTab("dues");
          setActiveSettlementCardId(res.settlement_summary.card_id);
        } else {
          setActiveTab("log");
          setPendingParse(res);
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
      handleConfirmLedger,
      isOffline,
      pendingParse,
      showToast,
      speak,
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
    showToast(`Syncing offline note: "${nextItem.transcript}"`, "info");
    setIsProcessing(true);
    try {
      const res = await api.parseVoice({
        transcript: nextItem.transcript,
        language: nextItem.language,
        active_tab: nextItem.activeTab,
      });
      setActiveTab("log");
      setPendingParse(res);
      speak(res.readback_text);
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
    localStorage.setItem(LS_LANGUAGE_KEY, code);
    setSavedLang(code);
    setShowLanguageScreen(false);
    if (speakWelcome) {
      speak(TRANSLATIONS[code].welcomeGreeting, code);
    }
  };

  const handleAnalyzeBankSms = async (smsText: string, question?: string) => {
    const alert = await api.analyzeBankSms({
      sms_text: smsText,
      question,
      language: activeLanguage,
    });
    await refreshData();
    speak(alert.plain_summary);
    return alert;
  };

  const handleMarkPaid = async (cardId: number, amount: number) => {
    await api.markDuePaid(cardId, { amount });
    await refreshData();
    showToast(`Marked ${formatINR(amount)} as Paid!`, "success");
  };

  const handleMarkPaidFromMatch = async (cardId: number, amount: number, clientName: string) => {
    await api.markDuePaid(cardId, {
      amount,
      note: `Auto-matched UPI credit from ${clientName}`,
    });
    await refreshData();
    speak(`${clientName}: ${formatINR(amount)} ${t.badgePaid}`);
    showToast(`${clientName} marked as Paid!`, "success");
  };

  const handleRunDemoScenario = async (scenario: DemoScenario) => {
    setDemoOpen(false);
    if (isOffline) {
      setIsOffline(false);
    }
    setActiveTab(scenario.targetTab);

    if (scenario.type === "bank_sms") {
      setIsProcessing(true);
      try {
        await handleAnalyzeBankSms(scenario.payload);
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    await processTranscript(scenario.payload, scenario.targetTab);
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

  const micState: MicState = isListening
    ? "listening"
    : isProcessing
    ? "processing"
    : isSpeaking
    ? "speaking"
    : "idle";

  const handleMicTap = () => {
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
    <div className="min-h-dvh w-full bg-[radial-gradient(circle_at_top,#1B2B4B_0%,#0B1220_65%)] flex justify-center md:items-center md:py-4">
      <div className="w-full max-w-[430px] h-dvh md:h-[calc(100dvh-2rem)] md:max-h-[860px] md:rounded-[28px] bg-[#F6F4EF] md:shadow-[0_24px_80px_rgba(0,0,0,0.55)] md:ring-1 md:ring-white/15 relative flex flex-col overflow-hidden print-reset-frame">
        {showLanguageScreen ? (
          <LanguageScreen
            currentLanguage={savedLang}
            onSelectLanguage={handleSelectLanguage}
          />
        ) : (
          <>
            <TopBar
              language={activeLanguage}
              isOffline={isOffline}
              offlineCount={offlineQueue.length}
              onOpenLanguagePicker={() => setShowLanguageScreen(true)}
              onToggleOffline={handleToggleOffline}
              onOpenDemo={() => setDemoOpen(true)}
            />

            {/* Floating Toast Pill below TopBar */}
            {toast && (
              <div className="absolute top-16 left-3 right-3 z-40 flex justify-center pointer-events-none no-print">
                <div
                  className={`px-3.5 py-2 rounded-full shadow-lg text-xs font-bold flex items-center gap-2 animate-slideUp border ${
                    toast.kind === "success"
                      ? "bg-[#0F1D36] text-emerald-300 border-emerald-500/30"
                      : "bg-[#0F1D36] text-amber-200 border-amber-400/30"
                  }`}
                >
                  {toast.kind === "success" ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <Info className="w-4 h-4 shrink-0" />
                  )}
                  <span className="truncate">{toast.text}</span>
                </div>
              </div>
            )}

            <main className="flex-1 overflow-y-auto overscroll-contain px-4 pt-3.5 pb-6 space-y-4">
              {activeTab === "log" && (
                <LogTab
                  language={activeLanguage}
                  workCards={workCards}
                  ledgerEntries={ledgerEntries}
                  dues={dues}
                  pendingParse={pendingParse}
                  offlineQueue={offlineQueue}
                  isOffline={isOffline}
                  onConfirm={handleConfirmLedger}
                  onDismissPending={() => setPendingParse(null)}
                  onSpeak={(txt) => speak(txt)}
                  onSyncOfflineQueue={flushOfflineQueue}
                  onRetrySpeak={() => {
                    setPendingParse(null);
                    startListening();
                  }}
                  onNavigateTab={setActiveTab}
                />
              )}

              {activeTab === "dues" && (
                <DuesTab
                  language={activeLanguage}
                  dues={dues}
                  activeSettlementCardId={activeSettlementCardId}
                  onClearSettlementTrigger={() => setActiveSettlementCardId(null)}
                  onMarkPaid={handleMarkPaid}
                  onSpeak={(txt) => speak(txt)}
                />
              )}

              {activeTab === "bank" && (
                <BankTab
                  language={activeLanguage}
                  alerts={bankAlerts}
                  onAnalyzeSms={handleAnalyzeBankSms}
                  onMarkPaidFromMatch={handleMarkPaidFromMatch}
                  onSpeak={(txt) => speak(txt)}
                />
              )}
            </main>

            <MicDock
              language={activeLanguage}
              activeTab={activeTab}
              micState={micState}
              interimText={interimText}
              pendingDuesCount={pendingDuesCount}
              hasScamAlert={hasScamAlert}
              onSelectTab={setActiveTab}
              onMicTap={handleMicTap}
              onSubmitTypedTranscript={(text) => processTranscript(text)}
            />

            <DemoDrawer
              open={demoOpen}
              health={health}
              resetting={resetting}
              onClose={() => setDemoOpen(false)}
              onRunScenario={handleRunDemoScenario}
              onResetDemo={handleResetDemo}
            />
          </>
        )}
      </div>
    </div>
  );
}
