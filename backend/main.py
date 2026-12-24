from __future__ import annotations

import asyncio
import base64
import logging
import os
import re
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles

from bank_analyzer import analyze_bank_sms
from database import clear_db, db_session, init_db, reset_db
from models import (
    BankAlertOut,
    BankAnalyzeRequest,
    BankImageAnalyzeRequest,
    ClientDueSummary,
    DuesResponse,
    HealthResponse,
    IncomePassbookSummary,
    LedgerConfirmRequest,
    LedgerEntryOut,
    LedgerUndoRequest,
    MarkPaidRequest,
    TTSRequest,
    VoiceParseRequest,
    VoiceParseResponse,
    WorkCardCreate,
    WorkCardOut,
    WorkerProfileModel,
)
from parser import parse_voice_command
from tts_engine import prewarm_tts_cache, synthesize_speech

init_db()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    task = asyncio.create_task(prewarm_tts_cache())
    try:
        yield
    finally:
        if not task.done():
            task.cancel()


app = FastAPI(title="ShramVani API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _fetch_work_cards() -> List[WorkCardOut]:
    with db_session() as conn:
        rows = conn.execute("SELECT * FROM work_cards ORDER BY id DESC").fetchall()
        return [WorkCardOut(**dict(r)) for r in rows]


def _fetch_ledger_entries() -> List[LedgerEntryOut]:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT l.*, w.client_name, w.trade
            FROM ledger_entries l
            JOIN work_cards w ON w.id = l.card_id
            ORDER BY l.created_at DESC, l.id DESC
            """
        ).fetchall()
        return [LedgerEntryOut(**dict(r)) for r in rows]


def _compute_dues() -> DuesResponse:
    cards = _fetch_work_cards()
    entries = _fetch_ledger_entries()

    entries_by_card: Dict[int, List[LedgerEntryOut]] = {c.id: [] for c in cards}
    for e in entries:
        entries_by_card.setdefault(e.card_id, []).append(e)

    clients: List[ClientDueSummary] = []
    total_confirmed_earnings = 0.0
    total_parts_reimbursed = 0.0
    total_verified_jobs = 0

    for c in cards:
        c_entries = entries_by_card.get(c.id, [])
        t_days = sum(float(e.days or 0.0) for e in c_entries if e.entry_type == "earning")
        t_earn = sum(float(e.amount) for e in c_entries if e.entry_type == "earning")
        t_parts = sum(float(e.amount) for e in c_entries if e.entry_type == "parts")
        t_adv = sum(float(e.amount) for e in c_entries if e.entry_type == "advance")
        t_pay = sum(float(e.amount) for e in c_entries if e.entry_type == "payment")
        net = round(t_earn + t_parts - t_adv - t_pay, 2)

        total_confirmed_earnings += t_earn
        total_parts_reimbursed += t_parts
        total_verified_jobs += sum(1 for e in c_entries if e.entry_type == "earning")

        clients.append(
            ClientDueSummary(
                card_id=c.id,
                client_name=c.client_name,
                trade=c.trade,
                daily_rate=c.daily_rate,
                leave_rule=c.leave_rule,
                payout_cycle=c.payout_cycle,
                phone=c.phone,
                total_days=round(t_days, 2),
                total_earnings=round(t_earn, 2),
                total_parts=round(t_parts, 2),
                total_advances=round(t_adv, 2),
                total_payments=round(t_pay, 2),
                net_pending=net,
                entries=c_entries,
            )
        )

    month_label = datetime.now().strftime("%B %Y")
    passbook = IncomePassbookSummary(
        month_label=month_label,
        total_confirmed_earnings=round(total_confirmed_earnings, 2),
        total_parts_reimbursed=round(total_parts_reimbursed, 2),
        total_verified_jobs=total_verified_jobs,
        active_clients=len(cards),
    )
    return DuesResponse(clients=clients, income_passbook=passbook)


@app.get("/api/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    api_key_set = bool(os.environ.get("GEMINI_API_KEY", "").strip())
    return HealthResponse(
        status="ok",
        engine="gemini" if api_key_set else "local",
        api_key_set=api_key_set,
        details={
            "voice_mode": "gemini_enhanced" if api_key_set else "deterministic_local",
            "ocr": "client_tesseract",
            "tts": "edge-tts",
            "parser": "local-indic-rapidfuzz-dateparser",
        },
    )


@app.get("/api/work-cards", response_model=List[WorkCardOut])
def list_work_cards() -> List[WorkCardOut]:
    return _fetch_work_cards()


@app.post("/api/work-cards", response_model=WorkCardOut)
def create_work_card(payload: WorkCardCreate) -> WorkCardOut:
    with db_session() as conn:
        cur = conn.execute(
            """
            INSERT INTO work_cards (client_name, trade, daily_rate, leave_rule, payout_cycle, phone)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                payload.client_name.strip(),
                payload.trade.strip(),
                float(payload.daily_rate),
                payload.leave_rule.strip() or "None",
                payload.payout_cycle.strip() or "Weekly",
                payload.phone.strip(),
            ),
        )
        row = conn.execute("SELECT * FROM work_cards WHERE id = ?", (cur.lastrowid,)).fetchone()
        return WorkCardOut(**dict(row))


@app.get("/api/ledger", response_model=List[LedgerEntryOut])
def list_ledger() -> List[LedgerEntryOut]:
    return _fetch_ledger_entries()


@app.post("/api/ledger/confirm")
def confirm_ledger(payload: LedgerConfirmRequest) -> Dict[str, object]:
    if not payload.items and payload.work_card is None:
        raise HTTPException(status_code=400, detail="Add a work card or at least one ledger item")

    created_card: WorkCardOut | None = None
    created_entries: List[LedgerEntryOut] = []

    with db_session() as conn:
        supplied_card_ids = {item.card_id for item in payload.items if item.card_id is not None}
        if supplied_card_ids:
            placeholders = ",".join("?" for _ in supplied_card_ids)
            found_ids = {
                int(row["id"])
                for row in conn.execute(
                    f"SELECT id FROM work_cards WHERE id IN ({placeholders})",
                    tuple(supplied_card_ids),
                ).fetchall()
            }
            missing_ids = supplied_card_ids - found_ids
            if missing_ids:
                if payload.recover_missing_card is None or len(missing_ids) != 1:
                    raise HTTPException(status_code=404, detail="One or more work cards were not found")
                # Vercel's temporary SQLite storage can lose a card between
                # page load and mutation. Recreate the one card from the
                # client's cached details in the same transaction as attendance.
                payload.work_card = payload.recover_missing_card
                created_for_missing_id = next(iter(missing_ids))
            else:
                created_for_missing_id = None
        else:
            created_for_missing_id = None

        if payload.work_card is not None:
            cur = conn.execute(
                """
                INSERT INTO work_cards (client_name, trade, daily_rate, leave_rule, payout_cycle, phone)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.work_card.client_name.strip(),
                    payload.work_card.trade.strip(),
                    float(payload.work_card.daily_rate),
                    payload.work_card.leave_rule.strip() or "None",
                    payload.work_card.payout_cycle.strip() or "Weekly",
                    payload.work_card.phone.strip(),
                ),
            )
            row = conn.execute("SELECT * FROM work_cards WHERE id = ?", (cur.lastrowid,)).fetchone()
            created_card = WorkCardOut(**dict(row))

        for item in payload.items:
            if item.amount <= 0:
                raise HTTPException(status_code=400, detail="Enter a positive amount")
            now = datetime.now()
            try:
                day = datetime.strptime(item.work_date, "%Y-%m-%d").date() if item.work_date else now.date()
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid work date")
            if day > now.date():
                raise HTTPException(status_code=400, detail="Work date cannot be in the future")
            target_card_id = (
                created_card.id
                if created_card and item.card_id == created_for_missing_id
                else item.card_id or (created_card.id if created_card else None)
            )
            if target_card_id is None:
                raise HTTPException(status_code=400, detail="Missing card_id for ledger item")

            cur = conn.execute(
                """
                INSERT INTO ledger_entries (card_id, entry_type, amount, days, note, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    target_card_id,
                    item.entry_type,
                    float(item.amount),
                    item.days,
                    item.note.strip(),
                    item.status,
                    f"{day} {now:%H:%M:%S}",
                ),
            )
            row = conn.execute(
                """
                SELECT l.*, w.client_name, w.trade
                FROM ledger_entries l
                JOIN work_cards w ON w.id = l.card_id
                WHERE l.id = ?
                """,
                (cur.lastrowid,),
            ).fetchone()
            created_entries.append(LedgerEntryOut(**dict(row)))

    return {"ok": True, "work_card": created_card, "entries": created_entries}


def _fetch_today_earnings() -> float:
    with db_session() as conn:
        row = conn.execute(
            """
            SELECT COALESCE(SUM(amount), 0.0) AS total
            FROM ledger_entries
            WHERE entry_type = 'earning'
              AND date(created_at) = date('now', 'localtime')
            """
        ).fetchone()
        return float(row["total"]) if row else 0.0


@app.post("/api/voice/parse", response_model=VoiceParseResponse)
def voice_parse(payload: VoiceParseRequest) -> VoiceParseResponse:
    cards = _fetch_work_cards()
    dues = _compute_dues()
    dues_map = {c.card_id: c for c in dues.clients}
    result = parse_voice_command(
        transcript=payload.transcript,
        language=payload.language,
        cards=cards,
        dues_by_card=dues_map,
        today_earnings=_fetch_today_earnings(),
        voice_gender=payload.voice_gender,
        alternatives=payload.alternatives,
    )
    if payload.language in ("hi", "hinglish"):
        def clean_indic_text(value: str) -> str:
            value = re.sub(r"₹\s*([\d,]+(?:\.\d+)?)", r"\1 रुपये", value)
            value = value.replace("₹", "रुपये ").replace("•", " ").replace("/", " प्रति ")
            # voice_gender chooses the synthesized voice only. ShramVani keeps
            # feminine self-reference while addressing this worker as male.
            value = value.replace("संभाल लूँगा", "संभाल लूँगी")
            value = value.replace("सुन रहा हूँ", "सुन रही हूँ")
            value = value.replace("जोड़ रहा हूँ", "जोड़ रही हूँ")
            value = value.replace("बोल रहा हूँ", "बोल रही हूँ")
            value = value.replace("पढ़कर सुनाऊँगा", "पढ़कर सुनाऊँगी")
            value = value.replace("मैं आपका डिजिटल बही-खाता साथी हूँ", "मैं आपकी डिजिटल बही-खाता साथी हूँ")
            value = re.sub(r"(आप[^।.!?\n]{0,80}?)सकतीं?\s+(?:हैं|है)", r"\1सकते हैं", value)
            value = re.sub(r"(आप[^।.!?\n]{0,80}?)करती\s+(?:हैं|है)", r"\1करते हैं", value)
            value = re.sub(r"(आप[^।.!?\n]{0,80}?)रही\s+हैं", r"\1रहे हैं", value)
            value = re.sub(r"(आप[^.!?\n]{0,80}?)समझ सकती है", r"\1समझ सकते हैं", value)
            value = re.sub(r"(आप[^.!?\n]{0,80}?)कर सकती है", r"\1कर सकते हैं", value)
            return re.sub(r"\s+", " ", value).strip()

        result.readback_text = clean_indic_text(result.readback_text)
        if result.summary_text is not None:
            result.summary_text = clean_indic_text(result.summary_text)
        if result.speech_text is not None:
            result.speech_text = clean_indic_text(result.speech_text)
    return result


@app.post("/api/voice/transcribe")
async def transcribe_voice_audio(request: Request) -> Dict[str, object]:
    """
    Optional cloud audio transcription upgrade when GROQ_API_KEY (or GEMINI_API_KEY) is set.
    Returns {available: false} gracefully in zero-API-key mode.
    """
    groq_key = os.environ.get("GROQ_API_KEY", "").strip()
    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not groq_key and not gemini_key:
        return {"available": False, "transcript": ""}

    try:
        form = await request.form()
        upload = form.get("file") or form.get("audio")
        if upload is None or not hasattr(upload, "read"):
            return {"available": True, "transcript": ""}
        audio_bytes = await upload.read()
        mime_type = getattr(upload, "content_type", None) or "audio/webm"
        filename = getattr(upload, "filename", None) or "voice.webm"

        if groq_key:
            cards = _fetch_work_cards()
            client_names = ", ".join(c.client_name for c in cards[:15])
            prompt_hint = (
                f"Indian worker voice ledger (Hinglish/Hindi/regional). Active clients: {client_names}. "
                "Common words: kharchi, advance, samaan, hisaab, dihadi, dedh, dhai, saade, paune."
            )
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(
                    "https://api.groq.com/openai/v1/audio/transcriptions",
                    headers={"Authorization": f"Bearer {groq_key}"},
                    files={"file": (filename, audio_bytes, mime_type)},
                    data={
                        "model": "whisper-large-v3-turbo",
                        "prompt": prompt_hint,
                        "response_format": "json",
                    },
                )
                if resp.is_success:
                    text = str(resp.json().get("text") or "").strip()
                    if text:
                        return {"available": True, "transcript": text}

        if gemini_key:
            b64 = base64.b64encode(audio_bytes).decode("ascii")
            url = (
                "https://generativelanguage.googleapis.com/v1beta/models/"
                f"gemini-2.0-flash:generateContent?key={gemini_key}"
            )
            body = {
                "contents": [
                    {
                        "parts": [
                            {
                                "text": (
                                    "Transcribe this Indian worker voice memo accurately "
                                    "(Hindi/Hinglish/regional + numbers). Output only the spoken transcript."
                                )
                            },
                            {"inline_data": {"mime_type": mime_type, "data": b64}},
                        ]
                    }
                ]
            }
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(url, json=body)
                if resp.is_success:
                    data = resp.json()
                    text = (
                        data.get("candidates", [{}])[0]
                        .get("content", {})
                        .get("parts", [{}])[0]
                        .get("text", "")
                        .strip()
                    )
                    return {"available": True, "transcript": text}
    except Exception as exc:
        logger.warning("Optional cloud audio transcribe failed: %s", exc)
    return {"available": True, "transcript": ""}


@app.get("/api/profile", response_model=WorkerProfileModel)
def get_profile() -> WorkerProfileModel:
    with db_session() as conn:
        row = conn.execute(
            "SELECT name, trade, upi_id, eshram_uan FROM worker_profile WHERE id = 1"
        ).fetchone()
        if not row:
            return WorkerProfileModel()
        return WorkerProfileModel(**dict(row))


@app.post("/api/profile", response_model=WorkerProfileModel)
def save_profile(payload: WorkerProfileModel) -> WorkerProfileModel:
    cleaned = WorkerProfileModel(
        name=payload.name.strip(),
        trade=payload.trade.strip() or "Karigar",
        upi_id=payload.upi_id.strip() or "yourname@upi",
        eshram_uan=payload.eshram_uan.strip()[:16],
    )
    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO worker_profile (id, name, trade, upi_id, eshram_uan)
            VALUES (1, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                name = excluded.name,
                trade = excluded.trade,
                upi_id = excluded.upi_id,
                eshram_uan = excluded.eshram_uan
            """,
            (cleaned.name, cleaned.trade, cleaned.upi_id, cleaned.eshram_uan),
        )
    return cleaned


@app.get("/api/dues", response_model=DuesResponse)
def get_dues() -> DuesResponse:
    return _compute_dues()


@app.post("/api/dues/{card_id}/mark-paid")
def mark_due_paid(card_id: int, payload: MarkPaidRequest) -> Dict[str, object]:
    dues = _compute_dues()
    target = next((c for c in dues.clients if c.card_id == card_id), None)
    if target is None:
        raise HTTPException(status_code=404, detail="Work card not found")

    pay_amount = float(payload.amount) if payload.amount is not None else max(0.0, target.net_pending)
    if pay_amount <= 0:
        raise HTTPException(status_code=400, detail="No pending amount to mark as paid")
    if pay_amount > target.net_pending:
        raise HTTPException(status_code=400, detail="Payment amount cannot exceed the pending balance")

    note = payload.note or f"Settlement payment received ({target.client_name})"
    with db_session() as conn:
        conn.execute("BEGIN IMMEDIATE")
        if payload.alert_id is not None:
            consumed = conn.execute(
                """
                UPDATE bank_alerts SET matched_card_id = NULL
                WHERE id = ? AND matched_card_id = ? AND category = 'credit' AND is_scam = 0
                """,
                (payload.alert_id, card_id),
            )
            if consumed.rowcount != 1:
                raise HTTPException(status_code=409, detail="Credit is no longer available")
        remaining = conn.execute(
            """
            SELECT ROUND(SUM(CASE WHEN entry_type IN ('earning','parts') THEN amount ELSE -amount END), 2)
            FROM ledger_entries WHERE card_id = ?
            """,
            (card_id,),
        ).fetchone()[0] or 0
        if pay_amount > remaining:
            raise HTTPException(status_code=409, detail="Payment exceeds the current balance")
        cur = conn.execute(
            """
            INSERT INTO ledger_entries (card_id, entry_type, amount, days, note, status)
            VALUES (?, 'payment', ?, NULL, ?, 'paid')
            """,
            (card_id, pay_amount, note),
        )
        row = conn.execute(
            """
            SELECT l.*, w.client_name, w.trade
            FROM ledger_entries l
            JOIN work_cards w ON w.id = l.card_id
            WHERE l.id = ?
            """,
            (cur.lastrowid,),
        ).fetchone()

    return {"ok": True, "entry": LedgerEntryOut(**dict(row))}


@app.get("/api/bank/alerts", response_model=List[BankAlertOut])
def list_bank_alerts() -> List[BankAlertOut]:
    dues = _compute_dues()
    dues_map = {c.card_id: c for c in dues.clients}
    with db_session() as conn:
        rows = conn.execute("SELECT * FROM bank_alerts ORDER BY id DESC").fetchall()
        results: List[BankAlertOut] = []
        for r in rows:
            d = dict(r)
            mcid = d.get("matched_card_id")
            due_info = dues_map.get(mcid) if mcid else None
            results.append(
                BankAlertOut(
                    id=d["id"],
                    raw_text=d["raw_text"],
                    category=d["category"],
                    amount=d["amount"],
                    plain_summary=d["plain_summary"],
                    is_scam=bool(d["is_scam"]),
                    matched_card_id=mcid,
                    matched_client_name=due_info.client_name if due_info else None,
                    matched_pending_amount=due_info.net_pending if due_info else None,
                    created_at=d["created_at"],
                )
            )
        return results


logger = logging.getLogger("shramvani.api")


def _persist_or_return_bank_alert(
    raw_text: str,
    analysis: Dict[str, object],
) -> BankAlertOut:
    # Do NOT pollute alert history with random / non-bank screenshots
    if analysis["category"] == "not_bank":
        return BankAlertOut(
            id=0,
            raw_text=raw_text.strip(),
            category="not_bank",
            amount=None,
            plain_summary=str(analysis["plain_summary"]),
            speech_text=str(analysis.get("speech_text") or analysis["plain_summary"]),
            is_scam=False,
            matched_card_id=None,
            matched_client_name=None,
            matched_pending_amount=None,
        created_at=datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S"),
        )

    with db_session() as conn:
        cur = conn.execute(
            """
            INSERT INTO bank_alerts (raw_text, category, amount, plain_summary, is_scam, matched_card_id)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                raw_text.strip(),
                analysis["category"],
                analysis["amount"],
                analysis["plain_summary"],
                1 if analysis["is_scam"] else 0,
                analysis["matched_card_id"],
            ),
        )
        row = conn.execute("SELECT * FROM bank_alerts WHERE id = ?", (cur.lastrowid,)).fetchone()

    return BankAlertOut(
        id=row["id"],
        raw_text=row["raw_text"],
        category=row["category"],
        amount=row["amount"],
        plain_summary=row["plain_summary"],
        speech_text=str(analysis.get("speech_text") or row["plain_summary"]),
        is_scam=bool(row["is_scam"]),
        matched_card_id=analysis["matched_card_id"],  # type: ignore[arg-type]
        matched_client_name=analysis["matched_client_name"],  # type: ignore[arg-type]
        matched_pending_amount=analysis["matched_pending_amount"],  # type: ignore[arg-type]
        created_at=row["created_at"],
    )


@app.post("/api/bank/analyze", response_model=BankAlertOut)
def analyze_bank(payload: BankAnalyzeRequest) -> BankAlertOut:
    dues = _compute_dues()
    analysis = analyze_bank_sms(
        sms_text=payload.sms_text,
        language=payload.language,
        dues=dues.clients,
        question=payload.question,
    )
    return _persist_or_return_bank_alert(payload.sms_text, analysis)


@app.post("/api/bank/analyze-image", response_model=BankAlertOut)
def analyze_bank_image(payload: BankImageAnalyzeRequest) -> BankAlertOut:
    """
    Analyze text extracted client-side from an uploaded bank/UPI screenshot (via pre-warmed tesseract.js).
    Zero ML binaries on server. Does NOT save unreadable or random non-bank images to SQLite.
    """
    extracted = (payload.extracted_text or "").strip()
    if not extracted or len(extracted) < 10:
        unreadable_msg = (
            "फोटो साफ नहीं दिख रही है जी। कृपया बैंक मैसेज का साफ और पूरा स्क्रीनशॉट दोबारा अपलोड करें।"
            if payload.language in ("hi", "hinglish")
            else "Could not read the image clearly. Please upload a sharper, complete screenshot of the bank message."
        )
        return BankAlertOut(
            id=0,
            raw_text="",
            category="unreadable",
            amount=None,
            plain_summary=unreadable_msg,
            speech_text=unreadable_msg,
            is_scam=False,
            matched_card_id=None,
            matched_client_name=None,
            matched_pending_amount=None,
            created_at=datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S"),
        )

    dues = _compute_dues()
    analysis = analyze_bank_sms(
        sms_text=extracted,
        language=payload.language,
        dues=dues.clients,
        question=(payload.question or "").strip() or None,
    )
    return _persist_or_return_bank_alert(extracted, analysis)


@app.post("/api/demo/reset")
def demo_reset() -> Dict[str, object]:
    # Keep the legacy reset route safe for already-open browser tabs running
    # cached frontend code that still calls /demo/reset.
    clear_db()
    return {"ok": True, "message": "Demo data cleared"}


@app.post("/api/demo/seed")
def demo_seed() -> Dict[str, object]:
    reset_db()
    # Return the seeded snapshot so browser clients can display demo mode even
    # when later requests are routed to a different serverless instance.
    return {
        "ok": True,
        "message": "Sample demo data loaded cleanly",
        "work_cards": [card.model_dump() for card in _fetch_work_cards()],
        "ledger_entries": [entry.model_dump() for entry in _fetch_ledger_entries()],
        "dues": _compute_dues().model_dump(),
        "bank_alerts": [],
    }


@app.post("/api/demo/clear")
def demo_clear() -> Dict[str, object]:
    clear_db()
    return {"ok": True, "message": "Started with an empty ledger"}


@app.post("/api/ledger/undo")
def undo_ledger(payload: LedgerUndoRequest) -> Dict[str, object]:
    with db_session() as conn:
        for entry_id in payload.entry_ids:
            conn.execute("DELETE FROM ledger_entries WHERE id = ?", (entry_id,))
        if payload.card_id_created is not None:
            conn.execute(
                "DELETE FROM work_cards WHERE id = ? AND NOT EXISTS (SELECT 1 FROM ledger_entries WHERE card_id = work_cards.id)",
                (payload.card_id_created,),
            )
    return {"ok": True}


@app.delete("/api/ledger/{entry_id}")
def delete_ledger_entry(entry_id: int) -> Dict[str, object]:
    with db_session() as conn:
        cur = conn.execute("DELETE FROM ledger_entries WHERE id = ?", (entry_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Ledger entry not found")
    return {"ok": True, "deleted_id": entry_id}


@app.post("/api/tts")
async def generate_tts(payload: TTSRequest) -> Response:
    if not payload.text.strip():
        raise HTTPException(status_code=400, detail="Text must contain at least one speakable character")
    try:
        audio_bytes, voice_id = await synthesize_speech(
            text=payload.text,
            language=payload.language,
            voice_gender=payload.voice_gender,
            speed=payload.speed,
            urgent=payload.urgent,
        )
        return Response(
            content=audio_bytes,
            media_type="audio/mpeg",
            headers={
                "Cache-Control": "public, max-age=3600",
                "X-TTS-Engine": "edge-tts-neural",
                "X-TTS-Voice": voice_id,
            },
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except TimeoutError as exc:
        logger.info("Neural TTS timed out for lang=%s", payload.language)
        raise HTTPException(status_code=503, detail="Neural voice timed out; use the device voice instead") from exc
    except Exception as exc:
        logger.error("Neural TTS synthesis failed for lang=%s: %s", payload.language, exc)
        raise HTTPException(status_code=503, detail=f"Neural TTS unavailable: {exc}") from exc


# Mount built frontend SPA when present
FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if FRONTEND_DIST.exists() and (FRONTEND_DIST / "index.html").exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str) -> FileResponse:
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found")
        target = FRONTEND_DIST / full_path
        if full_path and target.exists() and target.is_file():
            return FileResponse(str(target))
        return FileResponse(str(FRONTEND_DIST / "index.html"))
