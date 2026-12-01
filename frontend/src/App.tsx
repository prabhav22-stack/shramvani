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
import { WelcomeScreen } from "./components/WelcomeScreen";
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
import { isPlaceholderUpiId, UPI_PLACEHOLDER } from "./utils/upi";

const LS_LANGUAGE_KEY = "shramvani_language";
const LS_OFFLINE_QUEUE_KEY = "shramvani_offline_queue";
const LS_PROFILE_KEY = "shramvani_worker_profile";
const LS_MUTED_KEY = "shramvani_audio_muted";
const LS_DATA_CACHE_KEY = "shramvani_offline_data_cache";
const LS_TODAY_ATTENDANCE_KEY = "shramvani_today_attendance";
const LS_ACCOUNT_INITIALIZED_KEY = "shramvani_account_initialized";
const LS_ACCOUNT_DATA_MODE_KEY = "shramvani_account_data_mode";
const SS_WELCOMED_KEY = "shramvani_session_welcomed";
const LS_TUTORIAL_DONE_KEY = "shramvani_tutorial_done";

function safeLocalGet(key: string): string | null {
  try { return typeof window === "undefined" ? null : window.localStorage.getItem(key); } catch { return null; }
}

function safeLocalSet(key: string, value: string): void {
  try { if (typeof window !== "undefined") window.localStorage.setItem(key, value); } catch { /* Storage can be blocked or full. */ }
}

function safeSessionGet(key: string): string | null {
  try { return typeof window === "undefined" ? null : window.sessionStorage.getItem(key); } catch { return null; }
}

function safeSessionSet(key: string, value: string): void {
  try { if (typeof window !== "undefined") window.sessionStorage.setItem(key, value); } catch { /* Session storage is optional. */ }
}

function getLocalDayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function getAttendanceClientKey(card: Pick<WorkCard, "client_name" | "trade">): string {
  return `${card.client_name.trim().toLocaleLowerCase()}|${card.trade.trim().toLocaleLowerCase()}`;
}

function getAttendanceKeysFromEntries(entries: LedgerEntry[], today: string): string[] {
  return Array.from(new Set(entries
    .filter((entry) =>
      entry.entry_type === "earning" &&
      entry.note === "Attendance marked · full day" &&
      isLocalDateToday(entry.created_at, today)
    )
    .map((entry) => getAttendanceClientKey(entry))));
}

function isLocalDateToday(value: string, today: string): boolean {
  const normalized = value.includes("T") ? value : value.replace(" ", "T");
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return false;
  const date = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
  return date === today;
}

function readTodayAttendance(): { date: string; keys: string[] } {
  const today = getLocalDayKey();
  try {
    const parsed = JSON.parse(safeLocalGet(LS_TODAY_ATTENDANCE_KEY) || "null") as
      | { date?: string; keys?: string[] }
      | null;
    const savedKeys = parsed?.date === today && Array.isArray(parsed.keys) ? parsed.keys : [];
    const cachedKeys = (readOfflineDataCache()?.ledgerEntries || [])
      .filter((entry) => entry.note === "Attendance marked · full day" && isLocalDateToday(entry.created_at, today))
      .map((entry) => getAttendanceClientKey(entry));
    return { date: today, keys: Array.from(new Set([...savedKeys, ...cachedKeys])) };
  } catch {
    return { date: today, keys: [] };
  }
}

interface OfflineDataCache {
  workCards: WorkCard[];
  ledgerEntries: LedgerEntry[];
  dues: DuesResponse | null;
  bankAlerts: BankAlert[];
}

function readOfflineDataCache(): OfflineDataCache | null {
  try {
    const raw = safeLocalGet(LS_DATA_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OfflineDataCache>;
    if (!Array.isArray(parsed.workCards) || !Array.isArray(parsed.ledgerEntries) || !Array.isArray(parsed.bankAlerts)) return null;
    if (parsed.dues !== null && (!parsed.dues || !Array.isArray(parsed.dues.clients))) return null;
    return parsed as OfflineDataCache;
  } catch {
    return null;
  }
}

const SPOKEN_CONFIRM_WORDS = [
  "haan",
  "han",
  "haa",
  "ha",
  "haan ji",
  "han ji",
  "haanji",
  "hanji",
  "ji haan",
  "jee haan",
  "ji han",
  "haa ji",
  "ha ji",
  "ji",
  "yes",
  "yes ji",
  "yeah",
  "yep",
  "ok",
  "okay",
  "sure",
  "confirm",
  "save",
  "theek hai",
  "theek",
  "sahi",
  "sahi hai",
  "pakka",
  "bilkul",
  "हाँ",
  "हां",
  "हां जी",
  "हाँ जी",
  "हांजी",
  "हाँजी",
  "जी",
  "जी हाँ",
  "जी हां",
  "हा",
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

function normalizeShortVoiceReply(text: string): string {
  return text
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[.,!?;:।॥،؛"'`()[\]{}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesShortVoiceReply(
  transcripts: string[],
  phrases: string[],
  rejectCorrections = false
): boolean {
  return transcripts.some((transcript) => {
    const normalized = normalizeShortVoiceReply(transcript);
    if (!normalized) return false;
    const hasCorrection = /(^|\s)(nahi|nahin|नहीं|नही|wait|ruko|रुको|but|lekin|not)(?=\s|$)/u.test(normalized);
    if (rejectCorrections && hasCorrection) return false;
    return phrases.some((phrase) => {
      const candidate = normalizeShortVoiceReply(phrase);
      return normalized === candidate || normalized.startsWith(`${candidate} `);
    });
  });
}

function normalizeHindiAssistantSpeech(text: string): string {
  // Voice persona changes the audio voice, not ShramVani's feminine self-reference.
  return text
    .replace(/संभाल लूँगा/g, "संभाल लूँगी")
    .replace(/सुन रहा हूँ/g, "सुन रही हूँ")
    .replace(/जोड़ रहा हूँ/g, "जोड़ रही हूँ")
    .replace(/बोल रहा हूँ/g, "बोल रही हूँ")
    .replace(/पढ़कर सुनाऊँगा/g, "पढ़कर सुनाऊँगी")
    .replace(/मैं आपका डिजिटल बही-खाता साथी हूँ/g, "मैं आपकी डिजिटल बही-खाता साथी हूँ")
    .replace(/(आप\b[^।.!?\n]{0,80}?)सकतीं?\s+(?:हैं|है)/gu, "$1सकते हैं")
    .replace(/(आप\b[^।.!?\n]{0,80}?)करती\s+(?:हैं|है)/gu, "$1करते हैं")
    .replace(/(आप\b[^।.!?\n]{0,80}?)रही\s+हैं/gu, "$1रहे हैं")
    .replace(/\b(aap\b[^.!?\n]{0,80}?)samajh sakti hai\b/gi, "$1samajh sakte hain")
    .replace(/\b(aap\b[^.!?\n]{0,80}?)(?:samajh|smjh)\s+(?:sakti|skati)\s+(?:hain|hai)\b/gi, "$1samajh sakte hain")
    .replace(/\b(aap\b[^.!?\n]{0,80}?)kar sakti hai\b/gi, "$1kar sakte hain")
    .replace(/\b(aap\b[^.!?\n]{0,80}?)kar\s+(?:sakti|skati)\s+(?:hain|hai)\b/gi, "$1kar sakte hain")
    .replace(/\b(aap\b[^.!?\n]{0,80}?)kar rahi hain\b/gi, "$1kar rahe hain")
    .replace(/\b(main\b[^.!?\n]{0,80}?)sambhal loonga\b/gi, "$1sambhal loongi")
    .replace(/\b(main\b[^.!?\n]{0,80}?)sun raha hoon\b/gi, "$1sun rahi hoon");
}

export default function App() {
  const [savedLang, setSavedLang] = useState<LanguageCode | null>(() => {
    const raw = safeLocalGet(LS_LANGUAGE_KEY);
    return raw && Object.prototype.hasOwnProperty.call(TRANSLATIONS, raw)
      ? (raw as LanguageCode)
      : null;
  });

  // Show the welcome screen on each page launch; saved language and tutorial
  // completion only change which onboarding actions are offered.
  const [showWelcomeScreen, setShowWelcomeScreen] = useState<boolean>(
    () => true
  );
  const [showLanguageScreen, setShowLanguageScreen] = useState<boolean>(false);

  const activeLanguage: LanguageCode = savedLang || "hinglish";
  const t = TRANSLATIONS[activeLanguage];

  const [workerProfile, setWorkerProfile] = useState<WorkerProfile>(() => {
    try {
      const raw = safeLocalGet(LS_PROFILE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WorkerProfile;
        return {
          name: parsed.name || "",
          trade: parsed.trade || "Karigar",
          upiId: isPlaceholderUpiId(parsed.upiId) ? UPI_PLACEHOLDER : parsed.upiId,
          city: parsed.city || "",
          state: parsed.state || "",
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
      upiId: UPI_PLACEHOLDER,
      city: "",
      state: "",
      eshramUan: "",
      voiceGender: "female",
      voiceSpeed: "normal",
    };
  });
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState<WorkerProfile>(workerProfile);

  const [audioMuted, setAudioMuted] = useState<boolean>(() => {
    return safeLocalGet(LS_MUTED_KEY) === "true";
  });
  const [activeTab, setActiveTab] = useState<TabId>("log");
  const [isOffline, setIsOffline] = useState(
    () => typeof navigator !== "undefined" && !navigator.onLine
  );
  const [snapshotHighlight, setSnapshotHighlight] = useState(false);
  const [openTypeBarSignal, setOpenTypeBarSignal] = useState(0);

  const triggerSnapshotHighlight = useCallback(() => {
    setSnapshotHighlight(true);
    window.setTimeout(() => setSnapshotHighlight(false), 950);
  }, []);

  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedTranscript[]>(() => {
    try {
      const raw = safeLocalGet(LS_OFFLINE_QUEUE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return (parsed as unknown[]).filter((value): value is OfflineQueuedTranscript => {
        if (!value || typeof value !== "object") return false;
        const item = value as Partial<OfflineQueuedTranscript>;
        return typeof item.id === "string" && typeof item.transcript === "string" &&
          typeof item.language === "string" && Object.prototype.hasOwnProperty.call(TRANSLATIONS, item.language) &&
          typeof item.activeTab === "string" && ["log", "dues", "bank"].includes(item.activeTab) &&
          typeof item.createdAt === "string";
      });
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
  const [todayAttendance, setTodayAttendance] = useState(() => ({ date: getLocalDayKey(), keys: [] as string[] }));

  const [pendingParse, setPendingParse] = useState<VoiceParseResponse | null>(null);
  const [focusRepairSignal, setFocusRepairSignal] = useState(0);
  const [promptSuggestionsSignal, setPromptSuggestionsSignal] = useState(0);
  const [activeSettlementCardId, setActiveSettlementCardId] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [demoDataMode, setDemoDataMode] = useState(() => safeLocalGet("shramvani_demo_data_mode") === "true");
  const [demoPassbookOpen, setDemoPassbookOpen] = useState(false);
  const [demoConfirmAnimating, setDemoConfirmAnimating] = useState(false);
  const [completedScenarioIds, setCompletedScenarioIds] = useState<string[]>([]);
  const frameRef = useRef<HTMLDivElement>(null);
  const attendanceInFlightRef = useRef(new Set<string>());
  const dataResetGenerationRef = useRef(0);
  const startTutorialAfterLanguageRef = useRef(false);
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
      const duration = undoData ? 8500 : 5000;
      window.setTimeout(() => {
        setToast((curr) => (curr?.text === text ? null : curr));
      }, duration);
    },
    []
  );

  const refreshData = useCallback(async () => {
    const resetGeneration = dataResetGenerationRef.current;
    try {
      const [h, wc, le, d, ba, prof] = await Promise.all([
        api.health(),
        api.listWorkCards(),
        api.listLedger(),
        api.getDues(),
        api.listBankAlerts(),
        api.getProfile().catch(() => null),
      ]);
      if (resetGeneration !== dataResetGenerationRef.current) return;
      const accountDataMode = safeLocalGet(LS_ACCOUNT_DATA_MODE_KEY);
      const legacyEmptyStart = accountDataMode === null &&
        safeLocalGet(LS_ACCOUNT_INITIALIZED_KEY) === "true" &&
        safeLocalGet("shramvani_demo_data_mode") !== "true";
      if (accountDataMode === "empty" || legacyEmptyStart) {
        safeLocalSet(LS_ACCOUNT_DATA_MODE_KEY, "empty");
        const emptyAttendance = { date: getLocalDayKey(), keys: [] as string[] };
        setHealth(h);
        setWorkCards([]);
        setLedgerEntries([]);
        setDues(null);
        setBankAlerts([]);
        setOfflineQueue([]);
        setTodayAttendance(emptyAttendance);
        safeLocalSet(LS_TODAY_ATTENDANCE_KEY, JSON.stringify(emptyAttendance));
        safeLocalSet(LS_OFFLINE_QUEUE_KEY, "[]");
        safeLocalSet(LS_DATA_CACHE_KEY, JSON.stringify({
          workCards: [],
          ledgerEntries: [],
          dues: null,
          bankAlerts: [],
        }));
        return;
      }
      // Vercel's temporary SQLite database can return an empty card list from
      // a different serverless instance. Keep the browser's known cards in
      // that case; explicit reset/undo flows update the cache before refresh.
      const cached = readOfflineDataCache();
      const keepDemoSnapshot = safeLocalGet("shramvani_demo_data_mode") !== "false";
      const cachedWorkCards = cached?.workCards || [];
      const cachedLedgerEntries = cached?.ledgerEntries || [];
      const cachedDues = cached?.dues || null;
      const cachedBankAlerts = cached?.bankAlerts || [];
      const visibleWorkCards = wc.length < cachedWorkCards.length && keepDemoSnapshot
        ? cachedWorkCards
        : wc;
      const visibleLedgerEntries = le.length < cachedLedgerEntries.length && keepDemoSnapshot
        ? cachedLedgerEntries
        : le;
      const visibleDues = d.clients.length < (cachedDues?.clients.length || 0) && keepDemoSnapshot
        ? cachedDues
        : d;
      const visibleBankAlerts = ba.length < cachedBankAlerts.length && keepDemoSnapshot
        ? cachedBankAlerts
        : ba;
      setHealth(h);
      setWorkCards(visibleWorkCards);
      setLedgerEntries(visibleLedgerEntries);
      setDues(visibleDues);
      setBankAlerts(visibleBankAlerts);
      // Attendance completion is derived from the server-confirmed ledger, not
      // a standalone local flag that can survive a Vercel /tmp database reset.
      const serverAttendance = {
        date: getLocalDayKey(),
        keys: getAttendanceKeysFromEntries(le, getLocalDayKey()),
      };
      setTodayAttendance(serverAttendance);
      safeLocalSet(LS_TODAY_ATTENDANCE_KEY, JSON.stringify(serverAttendance));
      try {
        safeLocalSet(
          LS_DATA_CACHE_KEY,
          JSON.stringify({
            workCards: visibleWorkCards,
            ledgerEntries: visibleLedgerEntries,
            dues: visibleDues,
            bankAlerts: visibleBankAlerts,
          })
        );
      } catch {
        // ignore quota errors
      }
      if (prof && !safeLocalGet(LS_PROFILE_KEY)) {
        setWorkerProfile((prev) => ({
          ...prev,
          name: prof.name || "",
          trade: prof.trade || "Karigar",
          upiId: isPlaceholderUpiId(prof.upi_id) ? UPI_PLACEHOLDER : prof.upi_id,
          eshramUan: prof.eshram_uan || "",
        }));
      }
    } catch (err) {
      if (resetGeneration !== dataResetGenerationRef.current) return;
      const cached = readOfflineDataCache();
      if (cached) {
        setWorkCards(cached.workCards);
        setLedgerEntries(cached.ledgerEntries);
        setDues(cached.dues);
        setBankAlerts(cached.bankAlerts);
        const cachedAttendance = {
          date: getLocalDayKey(),
          keys: getAttendanceKeysFromEntries(cached.ledgerEntries, getLocalDayKey()),
        };
        setTodayAttendance(cachedAttendance);
        safeLocalSet(LS_TODAY_ATTENDANCE_KEY, JSON.stringify(cachedAttendance));
      } else {
        const noAttendance = { date: getLocalDayKey(), keys: [] as string[] };
        setTodayAttendance(noAttendance);
        safeLocalSet(LS_TODAY_ATTENDANCE_KEY, JSON.stringify(noAttendance));
      }
      console.error("Failed to load ShramVani data:", err);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    safeLocalSet(LS_OFFLINE_QUEUE_KEY, JSON.stringify(offlineQueue));
  }, [offlineQueue]);

  const activeGender: VoiceGender = workerProfile.voiceGender || "female";
  const activeSpeed: VoiceSpeed = workerProfile.voiceSpeed || "normal";

  const handleSaveWorkerProfile = useCallback(
    async (profile: WorkerProfile) => {
      const cleaned: WorkerProfile = {
        name: profile.name.trim(),
        trade: profile.trade.trim() || "Karigar",
        upiId: isPlaceholderUpiId(profile.upiId) ? UPI_PLACEHOLDER : profile.upiId.trim(),
        city: (profile.city || "").trim(),
        state: (profile.state || "").trim(),
        eshramUan: (profile.eshramUan || "").trim(),
        voiceGender: profile.voiceGender === "male" ? "male" : "female",
        voiceSpeed:
          profile.voiceSpeed === "slow" || profile.voiceSpeed === "fast"
            ? profile.voiceSpeed
            : "normal",
      };
      setWorkerProfile(cleaned);
      safeLocalSet(LS_PROFILE_KEY, JSON.stringify(cleaned));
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
    const undoneAttendanceKeys = ledgerEntries
      .filter((entry) => entryIds.includes(entry.id) && entry.note === "Attendance marked · full day")
      .map((entry) => `${entry.client_name.trim().toLocaleLowerCase()}|${entry.trade.trim().toLocaleLowerCase()}`);
    if (undoneAttendanceKeys.length) {
      const currentAttendance = readTodayAttendance();
      const nextAttendance = {
        date: getLocalDayKey(),
        keys: currentAttendance.keys.filter((key) => !undoneAttendanceKeys.includes(key)),
      };
      setTodayAttendance(nextAttendance);
      safeLocalSet(LS_TODAY_ATTENDANCE_KEY, JSON.stringify(nextAttendance));
    }
    if (cardIdCreated !== null) {
      const cached = readOfflineDataCache();
      const remainingCards = (cached?.workCards || []).filter((card) => card.id !== cardIdCreated);
      setWorkCards((current) => current.filter((card) => card.id !== cardIdCreated));
      safeLocalSet(
        LS_DATA_CACHE_KEY,
        JSON.stringify({
          workCards: remainingCards,
          ledgerEntries: cached?.ledgerEntries || [],
          dues: cached?.dues || null,
          bankAlerts: cached?.bankAlerts || [],
        })
      );
    }
    await refreshData();
  };

  const handleConfirmLedger = useCallback(
    async (items: LedgerItemDraft[], workCard?: WorkCardCreate | null) => {
      try {
        const referencedIds = Array.from(new Set(items.flatMap((item) => item.card_id === null ? [] : [item.card_id])));
        const recoverCard = !workCard && referencedIds.length === 1
          ? workCards.find((card) => card.id === referencedIds[0])
          : undefined;
        const res = await api.confirmLedger({
          items,
          work_card: workCard || null,
          recover_missing_card: recoverCard ? {
            client_name: recoverCard.client_name,
            trade: recoverCard.trade,
            daily_rate: recoverCard.daily_rate,
            leave_rule: recoverCard.leave_rule,
            payout_cycle: recoverCard.payout_cycle,
            phone: recoverCard.phone,
          } : null,
        });
        safeLocalSet(LS_ACCOUNT_DATA_MODE_KEY, "active");
        if (res.work_card) {
          setWorkCards((current) => [
            res.work_card!,
            ...current.filter((card) => card.id !== res.work_card!.id),
          ]);
        }
        setPendingParse(null);
        await refreshData();
        // Use the create response as the source of truth in case a serverless
        // refresh lands on a different ephemeral SQLite instance.
        if (res.work_card) {
          const createdCard = res.work_card;
          setWorkCards((current) => [
            createdCard,
            ...current.filter((card) => card.id !== createdCard.id),
          ]);
          const cached = readOfflineDataCache();
          const cachedCards = cached?.workCards || [];
          safeLocalSet(
            LS_DATA_CACHE_KEY,
            JSON.stringify({
              workCards: [createdCard, ...cachedCards.filter((card) => card.id !== createdCard.id)],
              ledgerEntries: cached?.ledgerEntries || [],
              dues: cached?.dues || null,
              bankAlerts: cached?.bankAlerts || [],
            })
          );
        }
        playSuccess(audioMuted);
        triggerSnapshotHighlight();
        const entryIds = res.entries.map((e) => e.id);
        const cardIdCreated = res.work_card ? res.work_card.id : null;
        showToast(t.entrySavedMsg, "success", { entryIds, cardIdCreated });
        return true;
      } catch (err) {
        showToast(
          err instanceof Error ? `Could not save: ${err.message}` : "Could not save. Please try again.",
          "info"
        );
        return false;
      }
    },
    [audioMuted, refreshData, showToast, t.entrySavedMsg, triggerSnapshotHighlight, workCards]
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
    (
      text: string,
      overrideLang?: LanguageCode,
      opts?: { urgent?: boolean; onDone?: () => void; preferBrowser?: boolean }
    ) => {
      speak(normalizeHindiAssistantSpeech(text), overrideLang, opts);
    },
    [activeGender, speak]
  );

  const speakTutorial = useCallback(
    (text: string) => speakWithGender(text, activeLanguage),
    [activeLanguage, speakWithGender]
  );

  const handleToggleMute = useCallback(() => {
    setAudioMuted((prev) => {
      const next = !prev;
      safeLocalSet(LS_MUTED_KEY, String(next));
      if (next) stopSpeaking();
      return next;
    });
  }, [stopSpeaking]);

  const processTranscript = useCallback(
    async (
      transcript: string,
      overrideTab?: TabId,
      alternatives?: string[]
    ) => {
      const clean = transcript.trim();
      const targetTab = overrideTab || activeTab;
      const replyCandidates = [clean, ...(alternatives || [])].filter(Boolean);
      const isConfirm = matchesShortVoiceReply(replyCandidates, SPOKEN_CONFIRM_WORDS, true);
      const isCancel = matchesShortVoiceReply(replyCandidates, SPOKEN_CANCEL_WORDS);

      // Explicit user-triggered spoken confirmation or rejection
      if (pendingParse?.status === "parsed" && isConfirm) {
        const saved = await handleConfirmLedger(pendingParse.items, pendingParse.work_card_draft);
        if (saved) {
          speakWithGender(
            activeLanguage === "en" ? "Saved to your ledger!" : "जी, हिसाब पक्का सेव हो गया।"
          );
        }
        return;
      }
      if (pendingParse && isCancel) {
        setPendingParse(null);
        speakWithGender(activeLanguage === "en" ? "Okay, cancelled." : "ठीक है जी, रद्द कर दिया।");
        return;
      }
      if (isConfirm) {
        if (pendingParse?.status === "noise_retry") setPendingParse(null);
        const response = pendingParse?.status === "needs_disambiguation"
          ? activeLanguage === "en"
            ? "Please choose the correct client from the list."
            : "कृपया सूची में सही ग्राहक चुनें।"
          : activeLanguage === "en"
            ? "Okay. Please tell me what you would like to record."
            : activeLanguage === "hi" || activeLanguage === "hinglish"
              ? "जी, बताइए — क्या दर्ज करना है?"
              : t.noiseRetryPrompt;
        speakWithGender(response);
        return;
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
          speakWithGender(res.speech_text || res.readback_text, activeLanguage);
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
      t.noiseRetryPrompt,
    ]
  );

  useEffect(() => {
    processTranscriptRef.current = processTranscript;
  }, [processTranscript]);

  const flushOfflineQueue = useCallback(async () => {
    if (offlineQueue.length === 0) return;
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
      setOfflineQueue((prev) => prev.filter((item) => item.id !== nextItem.id));
      setActiveTab("log");
      setPendingParse(res);
      speakWithGender(res.speech_text || res.readback_text);
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Could not sync yet: ${err.message}. Your command is still queued.`
          : "Could not sync yet. Your command is still queued.",
        "info"
      );
    } finally {
      setIsProcessing(false);
    }
  }, [activeGender, offlineQueue, showToast, speakWithGender]);

  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => {
      setIsOffline(false);
      if (offlineQueue.length > 0) {
        window.setTimeout(() => flushOfflineQueue(), 250);
      }
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [flushOfflineQueue, offlineQueue.length]);

  const handleWelcomeGetStarted = async (skipTour = false) => {
    unlockAudio();
    safeSessionSet(SS_WELCOMED_KEY, "1");
    if (skipTour && safeLocalGet(LS_ACCOUNT_INITIALIZED_KEY) !== "true") {
      await api.clearDemo();
      clearLocalDemoState();
      setDemoDataMode(false);
      safeLocalSet("shramvani_demo_data_mode", "false");
      safeLocalSet(LS_ACCOUNT_INITIALIZED_KEY, "true");
    }
    if (skipTour) safeLocalSet(LS_TUTORIAL_DONE_KEY, "1");
    setShowWelcomeScreen(false);
    if (!savedLang) {
      setShowLanguageScreen(true);
    } else {
      setShowLanguageScreen(false);
      if (!safeLocalGet(LS_TUTORIAL_DONE_KEY)) {
        setTutorialStep(0);
        setActiveTab("log");
        setTutorialOpen(true);
      } else {
        speakWithGender(TRANSLATIONS[savedLang].welcomeGreeting, savedLang);
      }
    }
  };

  const handleWelcomeStartTutorial = () => {
    unlockAudio();
    safeSessionSet(SS_WELCOMED_KEY, "1");
    setShowWelcomeScreen(false);
    if (!savedLang) {
      startTutorialAfterLanguageRef.current = true;
      setShowLanguageScreen(true);
      return;
    }
    setShowLanguageScreen(false);
    setTutorialStep(0);
    setActiveTab("log");
    setTutorialOpen(true);
  };

  const clearLocalDemoState = () => {
    dataResetGenerationRef.current += 1;
    setWorkCards([]);
    setLedgerEntries([]);
    setBankAlerts([]);
    setDues(null);
    setOfflineQueue([]);
    safeLocalSet(LS_OFFLINE_QUEUE_KEY, "[]");
    setPendingParse(null);
    setActiveSettlementCardId(null);
    setCompletedScenarioIds([]);
    const freshAttendance = { date: getLocalDayKey(), keys: [] as string[] };
    setTodayAttendance(freshAttendance);
    safeLocalSet(LS_TODAY_ATTENDANCE_KEY, JSON.stringify(freshAttendance));
    safeLocalSet(LS_ACCOUNT_DATA_MODE_KEY, "empty");
    safeLocalSet(LS_DATA_CACHE_KEY, JSON.stringify({ workCards: [], ledgerEntries: [], dues: null, bankAlerts: [] }));
  };

  const resetWorkerNameForDemo = async () => {
    const clearedProfile = { ...workerProfile, name: "" };
    setProfileDraft(clearedProfile);
    await handleSaveWorkerProfile(clearedProfile);
  };

  const handleSelectLanguage = (
    code: LanguageCode,
    speakWelcome = true,
    spokenProfile?: Partial<Pick<WorkerProfile, "name" | "city" | "state">>
  ) => {
    unlockAudio();
    safeSessionSet(SS_WELCOMED_KEY, "1");
    safeLocalSet(LS_LANGUAGE_KEY, code);
    setSavedLang(code);
    const profileUpdates = Object.fromEntries(
      Object.entries(spokenProfile || {}).filter(([, value]) => Boolean(value?.trim()))
    ) as Partial<Pick<WorkerProfile, "name" | "city" | "state">>;
    if (Object.keys(profileUpdates).length) {
      const updatedProfile = { ...workerProfile, ...profileUpdates };
      setProfileDraft(updatedProfile);
      void handleSaveWorkerProfile(updatedProfile);
    }
    setShowLanguageScreen(false);
    setShowWelcomeScreen(false);
    const shouldStartTutorial = startTutorialAfterLanguageRef.current;
    startTutorialAfterLanguageRef.current = false;
    if (shouldStartTutorial || !safeLocalGet(LS_TUTORIAL_DONE_KEY)) {
      setTutorialStep(0);
      setActiveTab("log");
      setTutorialOpen(true);
    } else if (speakWelcome) {
      speakWithGender(TRANSLATIONS[code].welcomeGreeting, code);
    }
  };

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
    safeLocalSet(LS_TUTORIAL_DONE_KEY, "1");
    setTutorialOpen(false);
    setActiveTab("log");
  };

  const handleTutorialLoadSample = async () => {
    stopSpeaking();
    try {
      clearLocalDemoState();
      const seeded = await api.seedDemo();
      safeLocalSet(LS_ACCOUNT_INITIALIZED_KEY, "true");
      safeLocalSet(LS_ACCOUNT_DATA_MODE_KEY, "demo");
      safeLocalSet(LS_DATA_CACHE_KEY, JSON.stringify({
        workCards: seeded.work_cards,
        ledgerEntries: seeded.ledger_entries,
        dues: seeded.dues,
        bankAlerts: seeded.bank_alerts,
      }));
      await resetWorkerNameForDemo();
      setDemoDataMode(true);
      safeLocalSet("shramvani_demo_data_mode", "true");
      await refreshData();
      safeLocalSet(LS_TUTORIAL_DONE_KEY, "1");
      setTutorialOpen(false);
      setActiveTab("log");
    } catch (err) {
      showToast(
        err instanceof Error ? `Could not load sample data: ${err.message}` : "Could not load sample data. Please try again.",
        "info"
      );
    }
  };

  const handleTutorialStartFresh = async () => {
    stopSpeaking();
    try {
      await api.clearDemo();
      clearLocalDemoState();
      safeLocalSet(LS_ACCOUNT_INITIALIZED_KEY, "true");
      await resetWorkerNameForDemo();
      setDemoDataMode(false);
      safeLocalSet("shramvani_demo_data_mode", "false");
      safeLocalSet(LS_TUTORIAL_DONE_KEY, "1");
      setTutorialOpen(false);
      setActiveTab("log");
    } catch (err) {
      showToast(
        err instanceof Error ? `Could not start fresh: ${err.message}` : "Could not start fresh. Please try again.",
        "info"
      );
    }
  };

  const handleDeleteLedgerEntry = async (entryId: number) => {
    await api.deleteLedgerEntry(entryId);
    await refreshData();
    playSuccess(audioMuted);
    showToast(t.entryDeletedMsg, "info");
  };

  const handleQuickLogDay = async (card: WorkCard) => {
    if (isOffline) {
      await processTranscript(`${card.client_name} ke yahan aaj full day kaam`, "log");
      return;
    }

    const attendanceKey = getAttendanceClientKey(card);
    if (todayAttendance.date === getLocalDayKey() && todayAttendance.keys.includes(attendanceKey)) {
      return;
    }
    if (attendanceInFlightRef.current.has(attendanceKey)) return;

    attendanceInFlightRef.current.add(attendanceKey);
    setIsProcessing(true);
    try {
      const result = await api.confirmLedger({
        items: [{
          card_id: card.id,
          client_name: card.client_name,
          entry_type: "earning",
          amount: card.daily_rate,
          days: 1,
          note: "Attendance marked · full day",
          status: "confirmed",
        }],
        recover_missing_card: {
          client_name: card.client_name,
          trade: card.trade,
          daily_rate: card.daily_rate,
          leave_rule: card.leave_rule,
          payout_cycle: card.payout_cycle,
          phone: card.phone,
        },
      });
      const attendanceEntry = result.entries[0];
      if (!attendanceEntry) throw new Error("Attendance was not returned by the server");
      safeLocalSet(LS_ACCOUNT_DATA_MODE_KEY, "active");

      // Apply the confirmed server response locally before doing another read.
      // On Vercel, a follow-up read can land on a different temporary SQLite instance.
      const resolvedCard = result.work_card || card;
      const nextWorkCards = [
        resolvedCard,
        ...workCards.filter((item) => item.id !== card.id && item.id !== resolvedCard.id),
      ];
      const nextLedgerEntries = [
        ...ledgerEntries.filter((item) => !result.entries.some((saved) => saved.id === item.id)),
        ...result.entries,
      ];
      const priorDues = dues || {
        clients: [],
        income_passbook: {
          month_label: new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" }),
          total_confirmed_earnings: 0,
          total_parts_reimbursed: 0,
          total_verified_jobs: 0,
          active_clients: 0,
        },
      };
      const entryAmount = Number(attendanceEntry.amount) || 0;
      const entryDays = Number(attendanceEntry.days) || 1;
      const dueIndex = priorDues.clients.findIndex(
        (item) => item.card_id === attendanceEntry.card_id ||
          getAttendanceClientKey(item) === getAttendanceClientKey(resolvedCard)
      );
      const currentDue = dueIndex >= 0
        ? priorDues.clients[dueIndex]
        : {
            card_id: attendanceEntry.card_id,
            client_name: resolvedCard.client_name,
            trade: resolvedCard.trade,
            daily_rate: resolvedCard.daily_rate,
            leave_rule: resolvedCard.leave_rule,
            payout_cycle: resolvedCard.payout_cycle,
            phone: resolvedCard.phone,
            total_days: 0,
            total_earnings: 0,
            total_parts: 0,
            total_advances: 0,
            total_payments: 0,
            net_pending: 0,
            entries: [],
          };
      const updatedDue = {
        ...currentDue,
        card_id: attendanceEntry.card_id,
        total_days: Math.round((currentDue.total_days + entryDays) * 100) / 100,
        total_earnings: Math.round((currentDue.total_earnings + entryAmount) * 100) / 100,
        net_pending: Math.round((currentDue.net_pending + entryAmount) * 100) / 100,
        entries: [...currentDue.entries, ...result.entries],
      };
      const nextClients = priorDues.clients.filter((_, index) => index !== dueIndex);
      const nextDues: DuesResponse = {
        clients: [updatedDue, ...nextClients],
        income_passbook: {
          ...priorDues.income_passbook,
          total_confirmed_earnings:
            Math.round((priorDues.income_passbook.total_confirmed_earnings + entryAmount) * 100) / 100,
          total_verified_jobs: priorDues.income_passbook.total_verified_jobs + 1,
          active_clients: dueIndex >= 0
            ? priorDues.income_passbook.active_clients
            : priorDues.income_passbook.active_clients + 1,
        },
      };
      const storedAttendance = readTodayAttendance();
      const nextAttendance = {
        date: getLocalDayKey(),
        keys: Array.from(new Set([...storedAttendance.keys, attendanceKey])),
      };
      setWorkCards(nextWorkCards);
      setLedgerEntries(nextLedgerEntries);
      setDues(nextDues);
      setTodayAttendance(nextAttendance);
      safeLocalSet(LS_TODAY_ATTENDANCE_KEY, JSON.stringify(nextAttendance));
      safeLocalSet(LS_DATA_CACHE_KEY, JSON.stringify({
        workCards: nextWorkCards,
        ledgerEntries: nextLedgerEntries,
        dues: nextDues,
        bankAlerts,
      }));
      playSuccess(audioMuted);
      triggerSnapshotHighlight();
      const message = activeLanguage === "en"
        ? `Today's attendance has been marked for the work of ${card.client_name}.`
        : `आज ${card.client_name} के काम की हाज़िरी लग चुकी है।`;
      showToast(message, "success", {
        entryIds: result.entries.map((entry) => entry.id),
        cardIdCreated: result.work_card?.id ?? null,
      });
    } catch (err) {
      showToast(
        err instanceof Error ? `Could not mark attendance: ${err.message}` : "Could not mark attendance. Please try again.",
        "info"
      );
    } finally {
      attendanceInFlightRef.current.delete(attendanceKey);
      setIsProcessing(false);
    }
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

  const handleAnalyzeBankImage = async (payload: {
    extracted_text?: string;
    question?: string;
  }) => {
    const alert = await api.analyzeBankImage({
      ...payload,
      language: activeLanguage,
      voice_gender: activeGender,
    });
    if (alert.category !== "not_bank" && alert.category !== "unreadable") {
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
    speakWithGender(`${clientName}: ₹${Math.round(amount)} ${t.badgePaid}`);
    showToast(`${clientName}: ${t.badgePaid}`, "success");
  };

  const handleRunDemoScenario = async (scenario: DemoScenario) => {
    setDemoOpen(false);
    if (isOffline && scenario.type !== "offline_queue") setIsOffline(false);
    if (scenario.type !== "passbook") setDemoPassbookOpen(false);
    if (scenario.requiresDemoClients && workCards.length === 0 && ledgerEntries.length === 0 && bankAlerts.length === 0) {
      try {
        const seeded = await api.seedDemo();
        safeLocalSet(LS_ACCOUNT_INITIALIZED_KEY, "true");
        safeLocalSet(LS_ACCOUNT_DATA_MODE_KEY, "demo");
        safeLocalSet(LS_DATA_CACHE_KEY, JSON.stringify({
          workCards: seeded.work_cards,
          ledgerEntries: seeded.ledger_entries,
          dues: seeded.dues,
          bankAlerts: seeded.bank_alerts,
        }));
        setDemoDataMode(true);
        safeLocalSet("shramvani_demo_data_mode", "true");
        await refreshData();
      } catch (err) {
        showToast(err instanceof Error ? `Could not load demo clients: ${err.message}` : "Could not load demo clients", "info");
        return;
      }
    }
    const hindiWorkerTurn = activeLanguage === "hi" || activeLanguage === "hinglish";
    const workerText = hindiWorkerTurn ? scenario.workerSpeechHindi : scenario.workerSpeechEnglish;
    const workerLanguage: LanguageCode = hindiWorkerTurn ? "hi" : "en";
    const markScenarioComplete = () => setCompletedScenarioIds((current) => current.includes(scenario.id) ? current : [...current, scenario.id]);

    if (scenario.type === "bank_upload") {
      setActiveTab("bank");
      await simulateTwoWayDemo({
        workerText,
        langCode: activeLanguage,
        workerLanguage,
        onWorkerEnd: async () => {
          markScenarioComplete();
          return activeLanguage === "en"
            ? "The bank screenshot checker is open. Choose a bank or UPI payment screenshot to check whether it is genuine."
            : "बैंक स्क्रीनशॉट जाँच खुल गई है। असली भुगतान की पुष्टि के लिए बैंक या यूपीआई स्क्रीनशॉट चुनें।";
        },
      });
      return;
    }

    if (scenario.type === "bank_sms") {
      setActiveTab("bank");
      const workerPrompt = !hindiWorkerTurn
        ? scenario.workerQuestionEnglish || "Is this a message saying money has arrived?"
        : scenario.workerQuestion || "Kya yeh paisa aane ka message hai?";
      await simulateTwoWayDemo({
        workerText,
        langCode: activeLanguage,
        workerLanguage,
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
            markScenarioComplete();
            return normalizeHindiAssistantSpeech(alert.speech_text || alert.plain_summary);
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

    if (scenario.type === "passbook") {
      setActiveTab("dues");
      await simulateTwoWayDemo({
        workerText,
        langCode: activeLanguage,
        workerLanguage,
        onWorkerEnd: async () => {
          setDemoPassbookOpen(true);
          markScenarioComplete();
          return activeLanguage === "en"
            ? "Here is your income passbook. Review the monthly earnings and download the PDF passbook using the button above."
            : "यह रही आपकी कमाई की पासबुक। महीने की कमाई देखें और ऊपर दिए बटन से पीडीएफ पासबुक डाउनलोड करें।";
        },
      });
      return;
    }

    if (scenario.type === "offline_queue") {
      setActiveTab("log");
      setIsOffline(true);
      await simulateTwoWayDemo({
        workerText,
        langCode: activeLanguage,
        workerLanguage,
        onWorkerEnd: async () => {
          const queued: OfflineQueuedTranscript = {
            id: `demo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            transcript: scenario.transcript,
            language: activeLanguage,
            activeTab: "log",
            createdAt: new Date().toLocaleTimeString("en-IN", {
              hour: "numeric",
              minute: "2-digit",
              hour12: true,
            }),
          };
          setOfflineQueue((current) => [queued, ...current]);
          markScenarioComplete();
          return activeLanguage === "en"
            ? "You are offline. I added this voice entry to the queue and will sync it when you reconnect."
            : "अभी इंटरनेट नहीं है। आपकी आवाज़ की एंट्री कतार में रख दी है और कनेक्शन आते ही सिंक हो जाएगी।";
        },
      });
      return;
    }

    setActiveTab("log");
    const autoConfirmResponseRef: { current: VoiceParseResponse | null } = { current: null };
    await simulateTwoWayDemo({
      workerText,
      langCode: activeLanguage,
      workerLanguage,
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
            if (
              res.status === "parsed" &&
              !res.uncertain_field &&
              (Boolean(res.work_card_draft) ||
                (res.items.length > 0 && res.items.every((item) => item.card_id !== null && !item.uncertain)))
            ) {
              autoConfirmResponseRef.current = res;
            }
          }
          markScenarioComplete();
          return normalizeHindiAssistantSpeech(res.speech_text || res.readback_text);
        } catch (err) {
          showToast(err instanceof Error ? err.message : "Could not process voice input", "info");
          return "";
        } finally {
          setIsProcessing(false);
        }
      },
    });

    const autoConfirmResponse = autoConfirmResponseRef.current;
    if (autoConfirmResponse) {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 450));
      setDemoConfirmAnimating(true);
      await new Promise<void>((resolve) => window.setTimeout(resolve, 1050));
      try {
        const saved = await handleConfirmLedger(
          autoConfirmResponse.items,
          autoConfirmResponse.work_card_draft
        );
        if (saved) {
          speakWithGender(
            activeLanguage === "en"
              ? "Confirmed and saved to your work ledger."
              : "जी, पुष्टि करके काम के खाते में सेव कर दिया है।"
          );
        }
      } finally {
        setDemoConfirmAnimating(false);
      }
    }
  };

  const handleToggleDemoDataMode = async () => {
    const nextMode = !demoDataMode;
    setResetting(true);
    try {
      clearLocalDemoState();
      let seededData: Awaited<ReturnType<typeof api.seedDemo>> | null = null;
      if (nextMode) {
        seededData = await api.seedDemo();
      } else {
        await api.clearDemo();
      }
      safeLocalSet(LS_ACCOUNT_INITIALIZED_KEY, "true");
      safeLocalSet(LS_ACCOUNT_DATA_MODE_KEY, nextMode ? "demo" : "empty");
      await resetWorkerNameForDemo();
      setDemoDataMode(nextMode);
      safeLocalSet("shramvani_demo_data_mode", String(nextMode));
      if (seededData) {
        const seeded = seededData;
        safeLocalSet(LS_DATA_CACHE_KEY, JSON.stringify({
          workCards: seeded.work_cards,
          ledgerEntries: seeded.ledger_entries,
          dues: seeded.dues,
          bankAlerts: seeded.bank_alerts,
        }));
      }
      await refreshData();
      showToast(nextMode ? (activeLanguage === "en" ? "Demo data loaded." : "डेमो डेटा लोड हो गया।") : t.demoClearedMsg, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update demo data", "info");
    } finally {
      setResetting(false);
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await api.clearDemo();
      clearLocalDemoState();
      safeLocalSet(LS_ACCOUNT_INITIALIZED_KEY, "true");
      safeLocalSet(LS_ACCOUNT_DATA_MODE_KEY, "empty");
      await resetWorkerNameForDemo();
      setDemoDataMode(false);
      safeLocalSet("shramvani_demo_data_mode", "false");
      await refreshData();
      setDemoOpen(false);
      showToast(t.demoClearedMsg, "success");
    } catch (err) {
      showToast(
        err instanceof Error ? `Could not clear demo data: ${err.message}` : "Could not clear demo data. Please try again.",
        "info"
      );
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
    const draftSpeed: VoiceSpeed = profileDraft.voiceSpeed || "normal";
    const sample =
      activeLanguage === "en"
        ? "Namaste! I am your ShramVani voice companion. Your accounts are safe with me."
        : "नमस्ते! श्रमवाणी में आपका स्वागत है। मैं आपका हिसाब संभाल रही हूँ।";
    // Save temporarily & play immediately using selected persona/speed
    handleSaveWorkerProfile(profileDraft);
    const prevSpeak = normalizeHindiAssistantSpeech(sample);
    speak(prevSpeak, activeLanguage, { urgent: draftSpeed === "fast" ? false : false });
  };

  const micState: MicState = demoRole === "worker"
    ? "listening"
    : demoRole === "assistant"
    ? "speaking"
    : isListening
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
      setPromptSuggestionsSignal((signal) => signal + 1);
      startListening();
    }
  };

  const handleMicHoldStart = () => {
    setPromptSuggestionsSignal((signal) => signal + 1);
    startListening();
  };

  const pendingDuesCount = useMemo(
    () => (dues ? dues.clients.filter((c) => c.net_pending > 0).length : 0),
    [dues]
  );

  const hasScamAlert = useMemo(() => bankAlerts.some((a) => a.is_scam), [bankAlerts]);

  return (
    <div className="min-h-dvh w-full bg-[#E2E8F0] flex justify-center md:items-center md:py-4">
      <div
        ref={frameRef}
        className="w-full max-w-[408px] h-dvh md:h-[780px] md:max-h-[calc(100dvh-32px)] md:rounded-[36px] bg-[#F8FAFC] md:border-[6px] md:border-[#0F172A] relative flex flex-col overflow-hidden print-reset-frame"
      >
        {showWelcomeScreen ? (
          <WelcomeScreen
            language={activeLanguage}
            hasSavedLanguage={Boolean(savedLang)}
            onGetStarted={handleWelcomeGetStarted}
            onStartTutorial={handleWelcomeStartTutorial}
            onChangeLanguage={() => {
              safeSessionSet(SS_WELCOMED_KEY, "1");
              setShowWelcomeScreen(false);
              setShowLanguageScreen(true);
            }}
          />
        ) : showLanguageScreen ? (
          <LanguageScreen
            currentLanguage={savedLang}
            offline={isOffline}
            onSelectLanguage={handleSelectLanguage}
          />
        ) : (
          <>
            <TopBar
              language={activeLanguage}
              workerName={workerProfile.name}
              isOffline={isOffline}
              offlineCount={offlineQueue.length}
              onOpenProfileModal={() => {
                setProfileDraft(workerProfile);
                setProfileModalOpen(true);
              }}
              onOpenLanguagePicker={() => setShowLanguageScreen(true)}
              onOpenDemo={() => setDemoOpen(true)}
              onOpenTutorial={handleOpenTutorial}
            />

            {/* Top Emerald Undo Toast Banner */}
            {toast && (
              <div className="absolute top-14 left-3.5 right-3.5 z-40 no-print">
                <div
                  className={`px-4 py-3.5 rounded-2xl flex items-start gap-3 animate-slideUp border shadow-lg ${
                    toast.kind === "success"
                      ? "bg-[#16A34A] text-white border-[#15803D]"
                      : "bg-[#0F172A] text-white border-[#334155]"
                  }`}
                >
                  <div className="w-7 h-7 mt-0.5 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                    {toast.kind === "success" ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Info className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 leading-snug">
                    <div className="text-[15px] font-bold whitespace-normal break-words">{toast.text}</div>
                    {toast.kind === "success" && (
                      <div className="text-[12px] opacity-90 whitespace-normal break-words mt-1">
                        {t.snapshotUpdatedSub}
                      </div>
                    )}
                  </div>
                  {toast.undoData && (
                    <button
                      type="button"
                      onClick={handleUndoToast}
                      className="px-2.5 py-1.5 mt-0.5 rounded-full bg-white text-[#0F172A] text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0"
                    >
                      <RotateCcw className="w-2.5 h-2.5" />
                      <span>{t.undoBtn}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setToast(null)}
                    aria-label={activeLanguage === "en" ? "Close notification" : "सूचना बंद करें"}
                    title={activeLanguage === "en" ? "Close" : "बंद करें"}
                    className="w-7 h-7 mt-0.5 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-3.5 pb-4 space-y-4 relative z-10">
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
                  demoRole={demoRole}
                  hearingLocale={hearingLocale}
                  isProcessing={isProcessing || isDemoProcessing}
                  todayAttendanceKeys={todayAttendance.date === getLocalDayKey() ? todayAttendance.keys : []}
                  confirmedText={confirmedText}
                  interimText={interimText}
                  silenceRemainingMs={silenceRemainingMs}
                  silenceTotalMs={silenceTotalMs}
                  micLevels={micLevels}
                  audioCoachingHint={audioCoachingHint}
                  highlightSnapshot={snapshotHighlight}
                  focusRepairSignal={focusRepairSignal}
                  promptSuggestionsSignal={promptSuggestionsSignal}
                  demoConfirmAnimating={demoConfirmAnimating}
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
                  forcePassbookOpen={(tutorialOpen && tutorialStep === 6) || demoPassbookOpen}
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
                  onAnalyzeImage={handleAnalyzeBankImage}
                  onMarkPaidFromMatch={handleMarkPaidFromMatch}
                  onSpeak={(txt, opts) => speakWithGender(txt, activeLanguage, opts)}
                />
              )}
            </main>

            <MicDock
              language={activeLanguage}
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
              tutorialMicIcon={tutorialOpen && tutorialStep === 3}
              onSelectTab={setActiveTab}
              onMicTap={handleMicTap}
              onMicStartHold={handleMicHoldStart}
              onMicReleaseHold={stopListening}
              onReplayLast={replayLast}
              onToggleMute={handleToggleMute}
              onSkipDemo={stopDemo}
              onSubmitTypedTranscript={(text) => processTranscript(text)}
            />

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
              onSpeak={speakTutorial}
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
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-bold text-[#475569] mb-1">City (Optional)</label>
                        <input
                          type="text"
                          value={profileDraft.city || ""}
                          onChange={(e) => setProfileDraft({ ...profileDraft, city: e.target.value })}
                          placeholder="e.g. Patna"
                          className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#475569] mb-1">State (Optional)</label>
                        <input
                          type="text"
                          value={profileDraft.state || ""}
                          onChange={(e) => setProfileDraft({ ...profileDraft, state: e.target.value })}
                          placeholder="e.g. Bihar"
                          className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                        />
                      </div>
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
                        value={profileDraft.upiId}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, upiId: e.target.value })
                        }
                        placeholder="yourname@upi (placeholder)"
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
