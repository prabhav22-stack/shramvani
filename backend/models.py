from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class WorkCardDraft(BaseModel):
    client_name: str = Field(..., min_length=1, max_length=120)
    trade: str = Field(default="General Work", max_length=80)
    daily_rate: float = Field(..., ge=0, allow_inf_nan=False)
    leave_rule: str = Field(default="None", max_length=120)
    payout_cycle: str = Field(default="Weekly", max_length=80)
    phone: str = Field(default="", max_length=32)


class WorkCardCreate(WorkCardDraft):
    daily_rate: float = Field(..., gt=0, allow_inf_nan=False)


class WorkCardOut(BaseModel):
    id: int
    client_name: str
    trade: str
    daily_rate: float
    leave_rule: str
    payout_cycle: str
    phone: str
    created_at: str


class LedgerItemDraft(BaseModel):
    card_id: Optional[int] = None
    client_name: Optional[str] = None
    entry_type: Literal["earning", "advance", "parts", "payment"]
    amount: float = Field(..., ge=0, allow_inf_nan=False)
    days: Optional[float] = None
    note: str = ""
    status: Literal["confirmed", "paid"] = "confirmed"
    uncertain: bool = False
    work_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")


class LedgerConfirmRequest(BaseModel):
    items: List[LedgerItemDraft] = Field(default_factory=list)
    work_card: Optional[WorkCardCreate] = None
    recover_missing_card: Optional[WorkCardCreate] = None


class LedgerEntryOut(BaseModel):
    id: int
    card_id: int
    client_name: str
    trade: str
    entry_type: Literal["earning", "advance", "parts", "payment"]
    amount: float
    days: Optional[float] = None
    note: str
    status: Literal["confirmed", "paid"]
    created_at: str


class VoiceParseRequest(BaseModel):
    transcript: str = Field(max_length=2000)
    alternatives: Optional[List[str]] = None
    language: str = "hinglish"
    active_tab: str = "log"
    voice_gender: Literal["female", "male"] = "female"


class DisambiguationCandidate(BaseModel):
    card_id: int
    client_name: str
    trade: str
    daily_rate: float
    items: List[LedgerItemDraft]
    net_balance_preview: float


class ClientDueSummary(BaseModel):
    card_id: int
    client_name: str
    trade: str
    daily_rate: float
    leave_rule: str
    payout_cycle: str
    phone: str
    total_days: float
    total_earnings: float
    total_parts: float
    total_advances: float
    total_payments: float
    net_pending: float
    entries: List[LedgerEntryOut] = Field(default_factory=list)


class IncomePassbookSummary(BaseModel):
    month_label: str
    total_confirmed_earnings: float
    total_parts_reimbursed: float
    total_verified_jobs: int
    active_clients: int


class DuesResponse(BaseModel):
    clients: List[ClientDueSummary]
    income_passbook: IncomePassbookSummary


class SelfCorrectionItem(BaseModel):
    original: float
    corrected: float


class WorkerProfileModel(BaseModel):
    name: str = ""
    trade: str = "Karigar"
    upi_id: str = "yourname@upi"
    eshram_uan: str = ""


class VoiceParseResponse(BaseModel):
    status: Literal["parsed", "needs_disambiguation", "noise_retry", "settlement", "query"]
    intent: Literal["create_work_card", "daily_log", "settlement_request", "unclear_noise", "query"]
    query_type: Optional[Literal["client_due", "earnings_summary"]] = None
    card_id: Optional[int] = None
    query_amount: Optional[float] = None
    summary_text: Optional[str] = None
    work_card_draft: Optional[WorkCardDraft] = None
    items: List[LedgerItemDraft] = Field(default_factory=list)
    candidates: List[DisambiguationCandidate] = Field(default_factory=list)
    matched_card: Optional[WorkCardOut] = None
    net_balance_preview: float = 0.0
    confidence: float = 1.0
    uncertain_field: Optional[Literal["amount", "client"]] = None
    readback_text: str
    speech_text: Optional[str] = None
    raw_transcript: str = ""
    normalized_transcript: str = ""
    settlement_summary: Optional[ClientDueSummary] = None
    corrections: List[SelfCorrectionItem] = Field(default_factory=list)
    engine: Literal["local", "gemini"] = "local"


class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1500)
    language: str = "hinglish"
    voice_gender: Literal["female", "male"] = "female"
    speed: Literal["slow", "normal", "fast"] = "normal"
    urgent: bool = False


class LedgerUndoRequest(BaseModel):
    entry_ids: List[int] = Field(default_factory=list)
    card_id_created: Optional[int] = None


class MarkPaidRequest(BaseModel):
    alert_id: Optional[int] = None
    amount: Optional[float] = None
    note: Optional[str] = None


class BankAnalyzeRequest(BaseModel):
    sms_text: str = Field(..., min_length=1)
    question: Optional[str] = None
    language: str = "hinglish"
    voice_gender: Literal["female", "male"] = "female"


class BankImageAnalyzeRequest(BaseModel):
    extracted_text: Optional[str] = None
    question: Optional[str] = None
    language: str = "hinglish"
    voice_gender: Literal["female", "male"] = "female"


class BankAlertOut(BaseModel):
    id: int
    raw_text: str
    category: Literal["credit", "charge", "scam", "info", "not_bank", "unreadable"]
    amount: Optional[float] = None
    plain_summary: str
    speech_text: Optional[str] = None
    is_scam: bool
    matched_card_id: Optional[int] = None
    matched_client_name: Optional[str] = None
    matched_pending_amount: Optional[float] = None
    created_at: str


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    engine: Literal["gemini", "local"]
    api_key_set: bool
    details: Dict[str, Any] = Field(default_factory=dict)
