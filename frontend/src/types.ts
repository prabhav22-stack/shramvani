export type LanguageCode =
  | "hinglish"
  | "hi"
  | "ta"
  | "te"
  | "mr"
  | "kn"
  | "bn"
  | "gu"
  | "ml"
  | "en";

export type TabId = "log" | "dues" | "bank";

export type MicState = "idle" | "listening" | "processing" | "speaking";

export type VoiceGender = "female" | "male";

export type VoiceSpeed = "slow" | "normal" | "fast";

export interface WorkerProfile {
  name: string;
  trade: string;
  upiId: string;
  city?: string;
  state?: string;
  eshramUan?: string;
  voiceGender?: VoiceGender;
  voiceSpeed?: VoiceSpeed;
}

export interface WorkCard {
  id: number;
  client_name: string;
  trade: string;
  daily_rate: number;
  leave_rule: string;
  payout_cycle: string;
  phone: string;
  created_at: string;
}

export interface WorkCardCreate {
  client_name: string;
  trade: string;
  daily_rate: number;
  leave_rule: string;
  payout_cycle: string;
  phone: string;
}

export interface LedgerEntry {
  id: number;
  card_id: number;
  client_name: string;
  trade: string;
  entry_type: "earning" | "advance" | "parts" | "payment";
  amount: number;
  days: number | null;
  note: string;
  status: "confirmed" | "paid";
  created_at: string;
}

export interface LedgerItemDraft {
  card_id: number | null;
  client_name: string | null;
  entry_type: "earning" | "advance" | "parts" | "payment";
  amount: number;
  days: number | null;
  note: string;
  status: "confirmed" | "paid";
  uncertain?: boolean;
  work_date?: string | null;
}

export interface SelfCorrectionItem {
  original: number;
  corrected: number;
}

export interface DisambiguationCandidate {
  card_id: number;
  client_name: string;
  trade: string;
  daily_rate: number;
  items: LedgerItemDraft[];
  net_balance_preview: number;
}

export interface ClientDueSummary {
  card_id: number;
  client_name: string;
  trade: string;
  daily_rate: number;
  leave_rule: string;
  payout_cycle: string;
  phone: string;
  total_days: number;
  total_earnings: number;
  total_parts: number;
  total_advances: number;
  total_payments: number;
  net_pending: floatLike;
  entries: LedgerEntry[];
}

type floatLike = number;

export interface IncomePassbookSummary {
  month_label: string;
  total_confirmed_earnings: number;
  total_parts_reimbursed: number;
  total_verified_jobs: number;
  active_clients: number;
}

export interface DuesResponse {
  clients: ClientDueSummary[];
  income_passbook: IncomePassbookSummary;
}

export interface VoiceParseResponse {
  status: "parsed" | "needs_disambiguation" | "noise_retry" | "settlement" | "query";
  intent: "create_work_card" | "daily_log" | "settlement_request" | "unclear_noise" | "query";
  query_type?: "client_due" | "earnings_summary" | null;
  card_id?: number | null;
  query_amount?: number | null;
  summary_text?: string | null;
  work_card_draft: WorkCardCreate | null;
  items: LedgerItemDraft[];
  candidates: DisambiguationCandidate[];
  matched_card: WorkCard | null;
  net_balance_preview: number;
  confidence: number;
  uncertain_field: "amount" | "client" | null;
  readback_text: string;
  speech_text?: string | null;
  raw_transcript?: string;
  normalized_transcript: string;
  settlement_summary: ClientDueSummary | null;
  corrections?: SelfCorrectionItem[];
  engine: "local" | "gemini";
}

export interface BankAlert {
  id: number;
  raw_text: string;
  category: "credit" | "charge" | "scam" | "info" | "not_bank" | "unreadable";
  amount: number | null;
  plain_summary: string;
  speech_text?: string | null;
  is_scam: boolean;
  matched_card_id: number | null;
  matched_client_name: string | null;
  matched_pending_amount: number | null;
  created_at: string;
}

export interface HealthStatus {
  status: "ok";
  engine: "gemini" | "local";
  api_key_set: boolean;
  details: Record<string, unknown>;
}

export interface OfflineQueuedTranscript {
  id: string;
  transcript: string;
  language: LanguageCode;
  activeTab: TabId;
  createdAt: string;
}
