import { CalendarDays, Plus, Volume2 as Speaker, ArrowUpRight, Wallet, Coins, Wrench as Tool, CircleDollarSign } from "lucide-react";
import { ManualEntry } from "./components/ManualEntry";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Info, RotateCcw, Volume2, X } from "lucide-react";
import { api } from "./api";
import { BankTab } from "./components/BankTab";
import { DemoDrawer, DemoScenario } from "./components/DemoDrawer";
import { DuesTab } from "./components/DuesTab";
import { LanguageScreen } from "./components/LanguageScreen";
import { LogTab } from "./components/LogTab";
import { MicDock } from "./components/MicDock";
import { TopBar } from "./components/TopBar";
import { TutorialOverlay } from "./components/TutorialOverlay";

import { useVoice } from "./hooks/useVoice";
import { TRANSLATIONS } from "./i18n/translations";
import { getTutorialBundle } from "./i18n/tutorialTranslations";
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
  VoiceGender,
  VoiceParseResponse,
  VoiceSpeed,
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
const LS_LARGE_TEXT_KEY = "shramvani_large_text";
const LS_DATA_CACHE_KEY = "shramvani_offline_data_cache";

const LS_TUTORIAL_DONE_KEY = "shramvani_tutorial_done";

interface OfflineDataCache {
  workCards: WorkCard[];
  ledgerEntries: LedgerEntry[];
  dues: DuesResponse | null;
  bankAlerts: BankAlert[];
}

function readOfflineDataCache(): OfflineDataCache | null {
  try {
    const raw = localStorage.getItem(LS_DATA_CACHE_KEY);
    return raw ? (JSON.parse(raw) as OfflineDataCache) : null;
  } catch {
    return null;
  }
}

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

function adaptHindiGender(text: string, gender: VoiceGender): string {
  if (gender !== "male") return text;
  return text
    .replace(/संभाल लूँगी/g, "संभाल लूँगा")
    .replace(/सुन रही हूँ/g, "सुन रहा हूँ")
    .replace(/जोड़ रही हूँ/g, "जोड़ रहा हूँ")
    .replace(/बोल रही हूँ/g, "बोल रहा हूँ");
}

export default function App() {
  const [savedLang, setSavedLang] = useState<LanguageCode | null>(() => {
    const raw = localStorage.getItem(LS_LANGUAGE_KEY);
    return raw && raw in TRANSLATIONS ? raw as LanguageCode : null;
  });

  const [manual, setManual] = useState<"client"|"entry"|null>(null);
  const [showLanguageScreen, setShowLanguageScreen] = useState<boolean>(false);

  const activeLanguage: LanguageCode = savedLang || "en";
  const t = TRANSLATIONS[activeLanguage];

  const [workerProfile, setWorkerProfile] = useState<WorkerProfile>(() => {
    try {
      const raw = localStorage.getItem(LS_PROFILE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WorkerProfile;
        return {
          name: parsed.name || "",
          trade: parsed.trade || "Karigar",
          upiId: parsed.upiId === "rajesh@upi" ? "" : parsed.upiId || "",
          eshramUan: parsed.eshramUan || "",
          voiceGender: parsed.voiceGender === "male" ? "male" : "female",
          voiceSpeed:
            parsed.voiceSpeed === "slow" || parsed.voiceSpeed === "fast"
              ? parsed.voiceSpeed
              : "normal",
        };
      }
    } catch {
      // ignore
    }
    return {
      name: "",
      trade: "Karigar",
      upiId: "",
      eshramUan: "",
      voiceGender: "female",
      voiceSpeed: "normal",
    };
  });
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState<WorkerProfile>(workerProfile);

  const [audioMuted, setAudioMuted] = useState<boolean>(() => {
    return localStorage.getItem(LS_MUTED_KEY) === "true";
  });
  const [largeText, setLargeText] = useState<boolean>(() => {
    return localStorage.getItem(LS_LARGE_TEXT_KEY) === "true";
  });

  const [activeTab, setActiveTab] = useState<TabId>("log");
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [snapshotHighlight, setSnapshotHighlight] = useState(false);
  const [openTypeBarSignal, setOpenTypeBarSignal] = useState(0);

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
  const [workCards, setWorkCards] = useState<WorkCard[]>(() => readOfflineDataCache()?.workCards || []);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>(
    () => readOfflineDataCache()?.ledgerEntries || []
  );
  const [dues, setDues] = useState<DuesResponse | null>(() => readOfflineDataCache()?.dues || null);
  const [bankAlerts, setBankAlerts] = useState<BankAlert[]>(
    () => readOfflineDataCache()?.bankAlerts || []
  );

  const [pendingParse, setPendingParse] = useState<VoiceParseResponse | null>(null);
  const [focusRepairSignal, setFocusRepairSignal] = useState(0);
  const [activeSettlementCardId, setActiveSettlementCardId] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoDataMode, setDemoDataMode] = useState(false);
  const [completedScenarioIds, setCompletedScenarioIds] = useState<string[]>([]);
  const [resetting, setResetting] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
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
      try {
        localStorage.setItem(
          LS_DATA_CACHE_KEY,
          JSON.stringify({ workCards: wc, ledgerEntries: le, dues: d, bankAlerts: ba })
        );
      } catch {
        // ignore quota errors
      }
      if (prof && !localStorage.getItem(LS_PROFILE_KEY)) {
        setWorkerProfile((prev) => ({
          ...prev,
          name: prof.name || "",
          trade: prof.trade || "Karigar",
          upiId: prof.upi_id === "rajesh@upi" ? "" : prof.upi_id || "",
          eshramUan: prof.eshram_uan || "",
        }));
      }
    } catch (err) {
      const cached = readOfflineDataCache();
      if (cached) {
        setWorkCards(cached.workCards);
        setLedgerEntries(cached.ledgerEntries);
        setDues(cached.dues);
        setBankAlerts(cached.bankAlerts);
      }
      console.error("Failed to load ShramVani data:", err);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    localStorage.setItem(LS_OFFLINE_QUEUE_KEY, JSON.stringify(offlineQueue));
  }, [offlineQueue]);

  const activeGender: VoiceGender = workerProfile.voiceGender || "female";
  const activeSpeed: VoiceSpeed = workerProfile.voiceSpeed || "normal";

  const handleSaveWorkerProfile = useCallback(
    async (profile: WorkerProfile) => {
      const cleaned: WorkerProfile = {
        name: profile.name.trim(),
        trade: profile.trade.trim() || "Karigar",
        upiId: profile.upiId.trim() || "",
        eshramUan: (profile.eshramUan || "").trim(),
        voiceGender: profile.voiceGender === "male" ? "male" : "female",
        voiceSpeed:
          profile.voiceSpeed === "slow" || profile.voiceSpeed === "fast"
            ? profile.voiceSpeed
            : "normal",
      };
      setWorkerProfile(cleaned);
      localStorage.setItem(LS_PROFILE_KEY, JSON.stringify(cleaned));
      playSuccess(audioMuted);
      try {
        await api.saveProfile({
          name: cleaned.name,
          trade: cleaned.trade,
          upi_id: cleaned.upiId,
          eshram_uan: cleaned.eshramUan || "",
        });
      } catch {
        // Persist locally even while offline
      }
    },
    [audioMuted]
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleSaveWorkerProfile(profileDraft);
    setProfileModalOpen(false);
  };

  const handleUndoToast = async () => {
    if (!toast?.undoData) return;
    const { entryIds, cardIdCreated } = toast.undoData;
    setToast(null);
    await api.undoLedger({ entry_ids: entryIds, card_id_created: cardIdCreated });
    await refreshData();
  };

  const handleConfirmLedger = useCallback(
    async (items: LedgerItemDraft[], workCard?: WorkCardCreate | null) => {
      const res = await api.confirmLedger({ items, work_card: workCard || null }).catch(err=>{
        showToast("Could not save. Check the date, amount and connection.", "info");
        throw err;
      });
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
    (text: string, overrideTab?: TabId, alternatives?: string[]) => Promise<void>
  >(async () => {});

  const {
    isListening,
    isSpeaking,
    confirmedText,
    interimText,
    lastSpokenText,
    voiceSource,
    silenceRemainingMs,
    silenceTotalMs,
    micLevels,
    audioCoachingHint,
    demoRole,
    isDemoProcessing,
    hearingLocale,
    startListening,
    stopListening,
    abortListening,
    toggleHearingLocale,
    unlockAudio,
    speak,
    stopSpeaking,
    replayLast,
    simulateTwoWayDemo,
    stopDemo,
  } = useVoice({
    language: activeLanguage,
    voiceGender: activeGender,
    voiceSpeed: activeSpeed,
    silenceTimeoutMs: 2600,
    muted: audioMuted,
    offline: isOffline,
    onTranscriptFinal: (transcript, alternatives) => {
      processTranscriptRef.current(transcript, undefined, alternatives);
    },
    onSpeechError: (msg, openKeyboard) => {
      if (openKeyboard || msg === "__MIC_UNSUPPORTED__") {
        setOpenTypeBarSignal((s) => s + 1);
      }
      if (msg === "__MIC_UNSUPPORTED__") {
        showToast(t.micUnsupportedMsg, "info");
      } else {
        showToast(msg, "info");
      }
    },
  });

  const speakWithGender = useCallback(
    (text: string, overrideLang?: LanguageCode, opts?: { urgent?: boolean }) => {
      speak(adaptHindiGender(text, activeGender), overrideLang, opts);
    },
    [activeGender, speak]
  );

  const handleToggleMute = useCallback(() => {
    setAudioMuted((prev) => {
      const next = !prev;
      localStorage.setItem(LS_MUTED_KEY, String(next));
      if (next) stopSpeaking();
      return next;
    });
  }, [stopSpeaking]);

  const handleToggleLargeText = useCallback(() => {
    setLargeText((prev) => {
      const next = !prev;
      localStorage.setItem(LS_LARGE_TEXT_KEY, String(next));
      return next;
    });
  }, []);

  const processTranscript = useCallback(
    async (transcript: string, overrideTab?: TabId, alternatives?: string[]) => {
      const clean = transcript.trim();
      const lower = clean.toLowerCase().replace(/[.!?।]+$/, "");
      const targetTab = overrideTab || activeTab;

      // Explicit user-triggered spoken confirmation or rejection
      if (targetTab==="log" && pendingParse && (pendingParse.status === "parsed" || pendingParse.status==="needs_disambiguation") && clean) {
        const isConfirm = SPOKEN_CONFIRM_WORDS.some(
          (w) => lower === w || clean === w
        );
        if (isConfirm) {
          const saveButton=frameRef.current?.querySelector<HTMLButtonElement>("#confirm-draft");
          if(!saveButton || saveButton.disabled) showToast(t.tapToFixLabel,"info");
          else saveButton.click();

          return;
        }
        const isCancel = SPOKEN_CANCEL_WORDS.some(
          (w) => lower === w || clean === w
        );
        if (isCancel) {
          setPendingParse(null);
          speakWithGender(activeLanguage === "en" ? "Okay, cancelled." : "ठीक है जी, रद्द कर दिया।");
          return;
        }
      }

      if (isOffline) {
        if (!clean) {
          speakWithGender(t.noiseRetryPrompt);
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
        speakWithGender(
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
          alternatives,
          language: activeLanguage,
          active_tab: targetTab,
          voice_gender: activeGender,
        });

        if (res.status === "settlement" && res.settlement_summary) {
          setPendingParse(null);
          setActiveTab("dues");
          setActiveSettlementCardId(res.settlement_summary.card_id);
          speakWithGender(res.speech_text || res.readback_text);
        } else {
          setActiveTab("log");
          setPendingParse(res);
          // ZERO Auto-Listen after TTS finishes!
          speakWithGender(res.speech_text || res.readback_text);
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Could not process voice input", "info");
      } finally {
        setIsProcessing(false);
      }
    },
    [
      activeGender,
      activeLanguage,
      activeTab,
      handleConfirmLedger,
      isOffline,
      pendingParse,
      showToast,
      speakWithGender,
      t.noiseRetryPrompt, t.tapToFixLabel,
    ]
  );

  useEffect(() => {
    processTranscriptRef.current = processTranscript;
  }, [processTranscript]);

  const flushOfflineQueue = useCallback(async () => {
    if (offlineQueue.length === 0) return;
    if(pendingParse || isProcessing) return;
    const queueCopy = [...offlineQueue];
    const nextItem = queueCopy[queueCopy.length - 1];
    showToast(`Syncing: "${nextItem.transcript}"`, "info");
    setIsProcessing(true);
    try {
      const res = await api.parseVoice({
        transcript: nextItem.transcript,
        language: nextItem.language,
        active_tab: nextItem.activeTab,
        voice_gender: activeGender,
      });
      setActiveTab("log");
      setOfflineQueue(prev=>prev.filter(q=>q.id!==nextItem.id));
      if(res.settlement_summary){
        setActiveTab("dues");
        setActiveSettlementCardId(res.settlement_summary.card_id);
      } else setPendingParse(res);
      speakWithGender(res.speech_text || res.readback_text);
    } catch {
      showToast("Sync failed. Your entry is still queued.", "info");
    } finally {
      setIsProcessing(false);
    }
  }, [activeGender, offlineQueue, showToast, speakWithGender, pendingParse, isProcessing]);

  const handleToggleOffline = () => {
    const nextOffline = !isOffline;
    setIsOffline(nextOffline);
  };

  const wasOffline = useRef(isOffline);
  useEffect(()=>{
    if(wasOffline.current && !isOffline) void flushOfflineQueue();
    wasOffline.current=isOffline;
  },[isOffline,flushOfflineQueue]);

  const handleSelectLanguage = (code: LanguageCode, speakWelcome = true) => {
    unlockAudio();
    localStorage.setItem(LS_LANGUAGE_KEY, code);
    setSavedLang(code);
    setShowLanguageScreen(false);
    if (speakWelcome) speakWithGender(TRANSLATIONS[code].welcomeGreeting, code);
  };

  useEffect(() => {
    const update = () => setIsOffline(!navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    if (!tutorialOpen) return;
    const steps = getTutorialBundle(activeLanguage).steps;
    const step = steps[Math.max(0, Math.min(tutorialStep, steps.length - 1))];
    if (step) {
      setActiveTab(step.tab);
    }
  }, [tutorialOpen, tutorialStep, activeLanguage]);

  const handleOpenTutorial = () => {
    stopSpeaking();
    setTutorialStep(0);
    setActiveTab("log");
    setTutorialOpen(true);
  };

  const handleSkipTutorial = () => {
    stopSpeaking();
    localStorage.setItem(LS_TUTORIAL_DONE_KEY, "1");
    setTutorialOpen(false);
    setActiveTab("log");
  };

  const handleTutorialLoadSample = async () => {
    stopSpeaking();
    try {
      if(!window.confirm("Replace all clients, ledger entries and alerts with sample data?"))return;
      await api.seedDemo();
      setPendingParse(null);
      await refreshData();
    } catch {
      // keep working even if offline
    }
    localStorage.setItem(LS_TUTORIAL_DONE_KEY, "1");
    setTutorialOpen(false);
    setActiveTab("log");
  };

  const handleTutorialStartFresh = () => {
    stopSpeaking();
    localStorage.setItem(LS_TUTORIAL_DONE_KEY, "1");
    setTutorialOpen(false);
    setActiveTab("log");
  };

  const handleDeleteLedgerEntry = async (entryId: number) => {
    await api.deleteLedgerEntry(entryId);
    await refreshData();
    playSuccess(audioMuted);
    showToast(t.entryDeletedMsg, "info");
  };

  const handleQuickLogDay = (card: WorkCard) => {
    const command = card.client_name+" · "+t.quickDayBtn;
    if(isOffline){void processTranscript(card.client_name+" full day work","log");return}
    setPendingParse({
      status:"parsed",intent:"daily_log",work_card_draft:null,matched_card:card,
      items:[{card_id:card.id,client_name:card.client_name,amount:card.daily_rate,days:1,entry_type:"earning",status:"confirmed",note:t.quickDayBtn}],
      confidence:1,uncertain_field:null,net_balance_preview:card.daily_rate,candidates:[],
      readback_text:command+" · "+formatINR(card.daily_rate),normalized_transcript:command,engine:"local",settlement_summary:null
    });
  };

  const handleAnalyzeBankSms = async (smsText: string, question?: string) => {
    const alert = await api.analyzeBankSms({
      sms_text: smsText,
      question,
      language: activeLanguage,
      voice_gender: activeGender,
    });
    if (alert.category !== "not_bank") {
      await refreshData();
    }
    const toSpeak = alert.speech_text || alert.plain_summary;
    if (alert.is_scam) {
      playScamAlert(audioMuted);
      window.setTimeout(() => {
        speakWithGender(toSpeak, activeLanguage, { urgent: true });
      }, 280);
    } else {
      speakWithGender(toSpeak);
    }
    return alert;
  };

  const handleMarkPaid = async (cardId: number, amount: number) => {
    await api.markDuePaid(cardId, { amount }).catch(e=>{showToast("Payment failed. Check the balance and connection.","info");throw e});
    await refreshData();
    playSuccess(audioMuted);
    triggerSnapshotHighlight();
    showToast(`${formatINR(amount)} ${t.badgePaid}`, "success");
  };

  const handleMarkPaidFromMatch = async (cardId: number, amount: number, clientName: string, alertId:number) => {
    if (!window.confirm(clientName+" · "+formatINR(amount)+" — "+t.markPaid+"?")) return;
    await api.markDuePaid(cardId, {
      amount,
      alert_id:alertId,
      note: `Auto-matched UPI credit from ${clientName}`,
    }).catch(e=>{showToast("Payment failed. Check the balance and connection.","info");throw e});
    await refreshData();
    playSuccess(audioMuted);
    triggerSnapshotHighlight();
    speakWithGender(`${clientName}: ₹${Math.round(amount)} ${t.badgePaid}`);
    showToast(`${clientName}: ${t.badgePaid}`, "success");
  };

  const handleToggleDemoDataMode = async () => {
    setResetting(true);
    try {
      if (demoDataMode) {
        await api.clearDemo();
        setDemoDataMode(false);
        setCompletedScenarioIds([]);
        await refreshData();
        showToast("Demo data cleared", "info");
      } else {
        await api.seedDemo();
        setDemoDataMode(true);
        await refreshData();
        showToast("Demo data loaded", "success");
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not toggle demo data", "info");
    } finally {
      setResetting(false);
    }
  };

  const handleRunDemoScenario = async (scenario: DemoScenario) => {
    setDemoOpen(false);
    setCompletedScenarioIds((prev) => (prev.includes(scenario.id) ? prev : [...prev, scenario.id]));
    if (scenario.type !== "offline_queue" && isOffline) setIsOffline(false);

    if (scenario.type === "bank_upload") {
      setActiveTab("bank");
      showToast("Upload a bank or UPI screenshot to analyze", "info");
      return;
    }

    if (scenario.type === "passbook") {
      setActiveTab("dues");
      showToast("Open Income Passbook to download PDF", "info");
      return;
    }

    if (scenario.type === "offline_queue") {
      setActiveTab("log");
      setIsOffline(true);
      const item: OfflineQueuedTranscript = {
        id: `${Date.now()}`,
        transcript: scenario.transcript,
        language: activeLanguage,
        activeTab: "log",
        createdAt: new Date().toISOString(),
      };
      setOfflineQueue((prev) => [item, ...prev]);
      showToast("Queued offline — switch back online to sync", "info");
      return;
    }

    if (scenario.type === "bank_sms") {
      setActiveTab("bank");
      const workerPrompt = scenario.workerQuestion || "Kya yeh paisa aane ka message hai?";
      await simulateTwoWayDemo({
        workerText: workerPrompt,
        langCode: activeLanguage,
        onWorkerEnd: async () => {
          setIsProcessing(true);
          try {
            const alert = await api.analyzeBankSms({
              sms_text: scenario.transcript,
              question: workerPrompt,
              language: activeLanguage,
              voice_gender: activeGender,
            });
            if (alert.category !== "not_bank") {
              await refreshData();
            }
            if (alert.is_scam) {
              playScamAlert(audioMuted);
            }
            return adaptHindiGender(alert.speech_text || alert.plain_summary, activeGender);
          } catch (err) {
            showToast(err instanceof Error ? err.message : "Could not analyze bank SMS", "info");
            return "";
          } finally {
            setIsProcessing(false);
          }
        },
      });
      return;
    }

    setActiveTab("log");
    await simulateTwoWayDemo({
      workerText: scenario.transcript,
      langCode: activeLanguage,
      onWorkerEnd: async () => {
        setIsProcessing(true);
        try {
          const res = await api.parseVoice({
            transcript: scenario.transcript,
            language: activeLanguage,
            active_tab: scenario.targetTab,
            voice_gender: activeGender,
          });
          if (res.status === "settlement" && res.settlement_summary) {
            setPendingParse(null);
            setActiveTab("dues");
            setActiveSettlementCardId(res.settlement_summary.card_id);
          } else {
            setActiveTab("log");
            setPendingParse(res);
          }
          return adaptHindiGender(res.speech_text || res.readback_text, activeGender);
        } catch (err) {
          showToast(err instanceof Error ? err.message : "Could not process voice input", "info");
          return "";
        } finally {
          setIsProcessing(false);
        }
      },
    });
  };

  const handleResetDemo = async () => {
    if (!window.confirm("Reset all ledger data and queued entries to the sample data?")) return;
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
    const amtRounded = Math.round(amount);
    const summaryText =
      activeLanguage === "en"
        ? `${clientName} has ₹${amtRounded} pending.`
        : activeLanguage === "hi"
        ? `${clientName} के कुल ₹${amtRounded} बाकी हैं।`
        : `${clientName} ka kul ₹${amtRounded} baaki hai.`;
    const spText =
      activeLanguage === "en"
        ? `${clientName} has a pending balance of ₹${amtRounded}.`
        : `${clientName} के कुल ₹${amtRounded} बाकी हैं।`;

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
    speakWithGender(spText);
  };

  const handleTestDraftVoice = () => {
    const draftGender: VoiceGender = profileDraft.voiceGender === "male" ? "male" : "female";
    const draftSpeed: VoiceSpeed = profileDraft.voiceSpeed || "normal";
    const sample =
      activeLanguage === "en"
        ? "Namaste! I am your ShramVani voice companion. Your accounts are safe with me."
        : draftGender === "male"
        ? "नमस्ते जी! मैं मधुर बोल रहा हूँ। आपका सारा काम और हिसाब मैं संभाल लूँगा।"
        : "नमस्ते जी! मैं स्वरा बोल रही हूँ। आपका सारा काम और हिसाब मैं संभाल लूँगी।";
    // Save temporarily & play immediately using selected persona/speed
    handleSaveWorkerProfile(profileDraft);
    const prevSpeak = adaptHindiGender(sample, draftGender);
    speak(prevSpeak, activeLanguage, { urgent: draftSpeed === "fast" ? false : false });
  };

  const micState: MicState = isListening
    ? "listening"
    : isProcessing || isDemoProcessing
    ? "processing"
    : isSpeaking
    ? "speaking"
    : "idle";

  const handleMicTap = () => {
    if (demoRole !== null || isDemoProcessing) {
      stopDemo();
      return;
    }
    if (micState === "listening") {
      stopListening();
    } else if (micState === "speaking") {
      stopSpeaking();
    } else if (micState === "idle") {
      // Explicit user tap only
      startListening();
    }
  };

  const pendingDuesCount = useMemo(
    () => (dues ? dues.clients.filter((c) => c.net_pending > 0).length : 0),
    [dues]
  );

  const hasScamAlert = useMemo(() => bankAlerts.some((a) => a.is_scam), [bankAlerts]);

  const en = activeLanguage==="en";
  const clients = dues?.clients || [];
  const pending = clients.reduce((sum,c)=>sum+Math.max(0,c.net_pending),0);
  const main = useRef<HTMLElement>(null);
  useEffect(()=>{
    const stage=main.current?.querySelector<HTMLElement>(".log .overview");
    main.current?.scrollTo(0, stage && (pendingParse || isListening) ? stage.offsetTop+stage.offsetHeight-95 : 0);
  },[activeTab,pendingParse,isListening]);
  useEffect(()=>{document.documentElement.lang=activeLanguage==="hinglish"?"hi-Latn":activeLanguage},[activeLanguage]);
  return (
    <div>
      <div ref={frameRef} className={"frame print-reset-frame "+(largeText?"big":"")}>
        {showLanguageScreen ? (
          <LanguageScreen
            currentLanguage={savedLang}
            offline={isOffline}
            onSelectLanguage={handleSelectLanguage}
          />
        ) : (
          <>
            <TopBar tab={activeTab} navigate={setActiveTab}
              language={activeLanguage}
              workerName={workerProfile.name}
              isOffline={isOffline}
              offlineCount={offlineQueue.length}
              largeText={largeText}
              onOpenProfileModal={() => {
                setProfileDraft(workerProfile);
                setProfileModalOpen(true);
              }}
              onOpenLanguagePicker={() => setShowLanguageScreen(true)}
              onToggleOffline={handleToggleOffline}
              onToggleLargeText={handleToggleLargeText}
              onOpenDemo={() => setDemoOpen(true)}
              onOpenTutorial={handleOpenTutorial}
            />

            {/* Top Emerald Undo Toast Banner */}
            {toast && (
              <div role="status" className="toast no-print">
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
                    {toast.kind === "success" && (
                      <div className="text-[11px] opacity-90 truncate mt-0.5">
                        {t.snapshotUpdatedSub}
                      </div>
                    )}
                  </div>
                  {toast.undoData && (
                    <button
                      type="button"
                      onClick={handleUndoToast}
                      className="px-2.5 py-1 rounded-full bg-white text-[#0F172A] text-[10.5px] font-extrabold inline-flex items-center gap-1 shrink-0"
                    >
                      <RotateCcw className="w-2.5 h-2.5" />
                      <span>{t.undoBtn}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            <main ref={main}>
            <div className={"wrap workspace "+activeTab}>
            <div className="line titlebar no-print"><div>
              <h1>{activeTab==="log" ? (en?"Work overview":t.workLogViewTab) : activeTab==="dues"?t.pendingDuesHeading:t.bankShieldHeading}</h1>
              <div><CalendarDays size={15}/>{new Date().toLocaleDateString(en||activeLanguage==="hinglish"?"en-IN":activeLanguage+"-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}</div>
            </div>
            <button className="primary" onClick={()=>setManual("entry")}><Plus size={18}/>{en?"Add entry":t.tabLog}</button></div>
            <div className="overview no-print">
            {activeTab==="log" && <section data-tour="snapshot" className="balance">
              <div className="sky"/>
              <div className="flex items-center gap-2"><Wallet size={18}/>{en?"Total pending":t.totalPendingLabel}
                <button className="icon" title={t.speakBalanceBtn} onClick={()=>speakWithGender(t.totalPendingLabel+" "+formatINR(pending))}><Speaker size={16}/></button>
              </div>
              <button className="amount" onClick={()=>setActiveTab("dues")}>{formatINR(pending)}<ArrowUpRight size={24}/></button>
              <button className="sub" onClick={()=>setActiveTab("dues")}>{en?"From "+pendingDuesCount+" client"+(pendingDuesCount===1?"":"s"):t.tabDues+" · "+pendingDuesCount}</button>
              <div className="metrics">
                {([["total_earnings",t.badgeEarned,Coins],["total_advances",en?"Advances":t.badgeAdvance,CircleDollarSign],["total_parts",t.badgeParts,Tool]] as const).map(([key,label,Icon])=>
                  <div key={key}><span><Icon size={15}/>{label}</span><b>{formatINR(clients.reduce((a,c)=>a+c[key],0))}</b></div>)}
              </div>
            </section>}
            <MicDock
              language={activeLanguage}
              voiceGender={activeGender}
              activeTab={activeTab}
              micState={micState}
              demoRole={demoRole}
              interimText={[confirmedText, interimText].filter(Boolean).join(" ")}
              silenceRemainingMs={silenceRemainingMs}
              silenceTotalMs={silenceTotalMs}
              lastSpokenText={lastSpokenText}
              audioMuted={audioMuted}
              pendingDuesCount={pendingDuesCount}
              hasScamAlert={hasScamAlert}
              openTypeBarSignal={openTypeBarSignal}
              onSelectTab={setActiveTab}
              onMicTap={handleMicTap}
              onMicStartHold={() => startListening()}
              onMicReleaseHold={stopListening}
              onReplayLast={replayLast}
              onToggleMute={handleToggleMute}
              onSkipDemo={stopDemo}
              onSubmitTypedTranscript={(text) => processTranscript(text)}
            />

            </div>
            {manual && <ManualEntry language={activeLanguage} initial={manual} cards={workCards} close={()=>setManual(null)} save={handleConfirmLedger}/>}
              {activeTab === "log" && (
                <LogTab addClient={()=>setManual("client")}
                  language={activeLanguage}
                  voiceGender={activeGender}
                  workCards={workCards}
                  ledgerEntries={ledgerEntries}
                  dues={dues}
                  pendingParse={pendingParse}
                  offlineQueue={offlineQueue}
                  isOffline={isOffline}
                  micState={micState}
                  demoRole={demoRole}
                  hearingLocale={hearingLocale}
                  isProcessing={isProcessing || isDemoProcessing}
                  confirmedText={confirmedText}
                  interimText={interimText}
                  silenceRemainingMs={silenceRemainingMs}
                  silenceTotalMs={silenceTotalMs}
                  micLevels={micLevels}
                  audioCoachingHint={audioCoachingHint}
                  highlightSnapshot={snapshotHighlight}
                  focusRepairSignal={focusRepairSignal}
                  forceViewMode={tutorialOpen && tutorialStep === 4 ? "worklog" : null}
                  onQuickLogDay={handleQuickLogDay}
                  onConfirm={handleConfirmLedger}
                  onDismissPending={() => setPendingParse(null)}
                  onSelectQueryCandidate={handleSelectQueryCandidate}
                  onOpenDueClient={(cid) => {
                    setActiveTab("dues");
                    setActiveSettlementCardId(cid);
                  }}
                  onSpeak={(txt) => speakWithGender(txt)}
                  onSyncOfflineQueue={flushOfflineQueue}
                  onRetrySpeak={() => {
                    setPendingParse(null);
                    startListening();
                  }}
                  onStopListening={stopListening}
                  onCancelListening={abortListening}
                  onToggleHearingLocale={toggleHearingLocale}
                  onSkipDemo={stopDemo}
                  onRunPromptText={(txt) => processTranscript(txt, "log")}
                  onReParseQuote={(edited) => processTranscript(edited, "log")}
                  onDeleteEntry={handleDeleteLedgerEntry}
                  onNavigateTab={setActiveTab}
                />
              )}

              {activeTab === "dues" && (
                <DuesTab
                  language={activeLanguage}
                  dues={dues}
                  ledgerEntries={ledgerEntries}
                  workerProfile={workerProfile}
                  activeSettlementCardId={activeSettlementCardId}
                  forcePassbookOpen={tutorialOpen && tutorialStep === 6}
                  onClearSettlementTrigger={() => setActiveSettlementCardId(null)}
                  onMarkPaid={handleMarkPaid}
                  onSpeak={(txt) => speakWithGender(txt)}
                />
              )}

              {activeTab === "bank" && (
                <BankTab
                  language={activeLanguage}
                  alerts={bankAlerts}
                  isOffline={isOffline}
                  onAnalyzeSms={handleAnalyzeBankSms}

                  onMarkPaidFromMatch={handleMarkPaidFromMatch}
                  onSpeak={(txt, opts) => speakWithGender(txt, activeLanguage, opts)}
                />
              )}
            </div></main>

            <DemoDrawer
              open={demoOpen}
              language={activeLanguage}
              health={health}
              voiceSource={voiceSource}
              resetting={resetting}
              demoDataMode={demoDataMode}
              completedScenarioIds={completedScenarioIds}
              onClose={() => setDemoOpen(false)}
              onRunScenario={handleRunDemoScenario}
              onResetDemo={handleResetDemo}
              onToggleDemoDataMode={handleToggleDemoDataMode}
              onReplayTutorial={handleOpenTutorial}
            />

            <TutorialOverlay
              open={tutorialOpen}
              stepIndex={tutorialStep}
              onStepChange={setTutorialStep}
              language={activeLanguage}
              voiceGender={activeGender}
              containerRef={frameRef}
              onSpeak={(txt) => speakWithGender(txt)}
              onStopSpeaking={stopSpeaking}
              onSkip={handleSkipTutorial}
              onLoadSampleAndStart={handleTutorialLoadSample}
              onStartFresh={handleTutorialStartFresh}
            />

            {/* Profile & Voice Settings Modal (Persona Swara/Madhur, Speed Slow/Normal/Fast, Test Voice) */}
            {profileModalOpen && (
              <div className="absolute inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-[2px] flex items-center justify-center p-4 no-print">
                <form
                  onSubmit={handleSaveProfile}
                  className="w-full bg-[#F8FAFC] rounded-[24px] border border-[#E2E8F0] overflow-hidden animate-slideUp"
                >
                  <div className="bg-white text-[#0F172A] px-4 py-3 flex items-center justify-between border-b border-[#E2E8F0]">
                    <span className="font-extrabold text-sm">{t.profileTitle}</span>
                    <button
                      type="button"
                      onClick={() => setProfileModalOpen(false)}
                      className="p-1.5 rounded-full bg-[#F1F5F9] text-[#475569]"
                      aria-label={t.cancel}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-4 space-y-3 text-xs max-h-[75dvh] overflow-y-auto">
                    {/* Voice Persona Selector */}
                    <div className="rounded-2xl bg-white border border-[#E2E8F0] p-3 space-y-2.5">
                      <div className="font-bold text-[#0F172A]">आवाज़ चुनें / Voice Persona</div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setProfileDraft({ ...profileDraft, voiceGender: "female" })
                          }
                          className={`h-10 px-2.5 rounded-xl border text-xs font-bold transition-colors ${
                            (profileDraft.voiceGender || "female") === "female"
                              ? "bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]"
                              : "bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]"
                          }`}
                        >
                          स्वरा (महिला) 👩
                        </button>
                        <button
                          type="button"
                          onClick={() => setProfileDraft({ ...profileDraft, voiceGender: "male" })}
                          className={`h-10 px-2.5 rounded-xl border text-xs font-bold transition-colors ${
                            profileDraft.voiceGender === "male"
                              ? "bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]"
                              : "bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]"
                          }`}
                        >
                          मधुर (पुरुष) 👨
                        </button>
                      </div>

                      {/* Speaking Speed */}
                      <div className="font-bold text-[#0F172A] pt-1">
                        बोलने की गति / Speaking Speed
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: "slow", label: "धीमा / Slow" },
                            { id: "normal", label: "सामान्य / Normal" },
                            { id: "fast", label: "तेज़ / Fast" },
                          ] as const
                        ).map((sp) => (
                          <button
                            key={sp.id}
                            type="button"
                            onClick={() => setProfileDraft({ ...profileDraft, voiceSpeed: sp.id })}
                            className={`h-9 rounded-xl border text-[11px] font-bold transition-colors ${
                              (profileDraft.voiceSpeed || "normal") === sp.id
                                ? "bg-[#0D9488] border-[#0D9488] text-white"
                                : "bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]"
                            }`}
                          >
                            {sp.label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={handleTestDraftVoice}
                        className="w-full h-9 rounded-xl bg-[#F0FDFA] hover:bg-[#CCFBF1] border border-[#99F6E4] text-[#0D9488] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>🔊 आवाज़ सुनकर देखें / Test Voice</span>
                      </button>
                    </div>

                    <div>
                      <label className="block font-bold text-[#475569] mb-1">
                        {t.profileNameLabel}
                      </label>
                      <input
                        type="text"
                        value={profileDraft.name}
                        onChange={(e) => setProfileDraft({ ...profileDraft, name: e.target.value })}
                        placeholder="e.g. Rajesh Mistri"
                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#475569] mb-1">
                        {t.profileTradeLabel}
                      </label>
                      <input
                        type="text"
                        value={profileDraft.trade}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, trade: e.target.value })
                        }
                        placeholder="e.g. Electrician / Plumber"
                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#475569] mb-1">
                        {t.profileUpiLabel}
                      </label>
                      <input
                        type="text"
                        pattern="[^@\s]+@[^@\s]+"
                        value={profileDraft.upiId}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, upiId: e.target.value })
                        }
                        placeholder="e.g. rajesh@okicici"
                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#475569] mb-1">
                        e-Shram UAN (Optional 12-digit)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={14}
                        value={profileDraft.eshramUan || ""}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, eshramUan: e.target.value })
                        }
                        placeholder="e.g. 1234 5678 9012"
                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full h-11 rounded-[14px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm"
                    >
                      {t.profileSaveBtn}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
