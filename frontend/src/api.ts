import {
  BankAlert,
  DuesResponse,
  HealthStatus,
  LedgerEntry,
  LedgerItemDraft,
  VoiceParseResponse,
  WorkCard,
  WorkCardCreate,
} from "./types";

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
    },
    ...options,
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<HealthStatus>("/api/health"),

  listWorkCards: () => request<WorkCard[]>("/api/work-cards"),

  createWorkCard: (payload: WorkCardCreate) =>
    request<WorkCard>("/api/work-cards", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listLedger: () => request<LedgerEntry[]>("/api/ledger"),

  confirmLedger: (payload: {
    items: LedgerItemDraft[];
    work_card?: WorkCardCreate | null;
    recover_missing_card?: WorkCardCreate | null;
  }) =>
    request<{ ok: boolean; work_card: WorkCard | null; entries: LedgerEntry[] }>(
      "/api/ledger/confirm",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  undoLedger: (payload: { entry_ids: number[]; card_id_created?: number | null }) =>
    request<{ ok: boolean }>("/api/ledger/undo", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deleteLedgerEntry: (entryId: number) =>
    request<{ ok: boolean; deleted_id: number }>(`/api/ledger/${entryId}`, {
      method: "DELETE",
    }),

  parseVoice: (payload: {
    transcript: string;
    alternatives?: string[];
    language: string;
    active_tab: string;
    voice_gender?: "female" | "male";
  }) =>
    request<VoiceParseResponse>("/api/voice/parse", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getDues: () => request<DuesResponse>("/api/dues"),

  markDuePaid: (cardId: number, payload: { amount?: number; note?: string; alert_id?: number }) =>
    request<{ ok: boolean; entry: LedgerEntry }>(`/api/dues/${cardId}/mark-paid`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listBankAlerts: () => request<BankAlert[]>("/api/bank/alerts"),

  analyzeBankSms: (payload: {
    sms_text: string;
    question?: string;
    language: string;
    voice_gender?: "female" | "male";
  }) =>
    request<BankAlert>("/api/bank/analyze", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  analyzeBankImage: (payload: {
    extracted_text?: string;
    question?: string;
    language: string;
    voice_gender?: "female" | "male";
  }) =>
    request<BankAlert>("/api/bank/analyze-image", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  resetDemo: () =>
    request<{ ok: boolean; message: string }>("/api/demo/reset", {
      method: "POST",
    }),

  seedDemo: () =>
    request<{
      ok: boolean;
      message: string;
      work_cards: WorkCard[];
      ledger_entries: LedgerEntry[];
      dues: DuesResponse;
      bank_alerts: BankAlert[];
    }>("/api/demo/seed", {
      method: "POST",
    }),

  clearDemo: () =>
    request<{ ok: boolean; message: string }>("/api/demo/clear", {
      method: "POST",
    }),

  getProfile: () =>
    request<{ name: string; trade: string; upi_id: string; eshram_uan: string }>("/api/profile"),

  saveProfile: (payload: {
    name: string;
    trade: string;
    upi_id: string;
    eshram_uan?: string;
  }) =>
    request<{ name: string; trade: string; upi_id: string; eshram_uan: string }>("/api/profile", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  fetchTtsAudio: async (
    payload: {
      text: string;
      language: string;
      voice_gender?: "female" | "male";
      speed?: "slow" | "normal" | "fast";
      urgent?: boolean;
    },
    signal?: AbortSignal
  ): Promise<{ blob: Blob; voice: string }> => {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal,
    });
    if (!res.ok) {
      throw new Error(`TTS HTTP ${res.status}`);
    }
    const voice = res.headers.get("X-TTS-Voice") || "";
    const blob = await res.blob();
    return { blob, voice };
  },
};
