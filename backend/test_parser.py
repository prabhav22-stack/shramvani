from __future__ import annotations

import os
import re
import subprocess
import sys
from pathlib import Path

import pytest

# Ensure backend directory is importable
BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import database  # noqa: E402
from bank_analyzer import analyze_bank_sms  # noqa: E402
from models import ClientDueSummary, WorkCardOut  # noqa: E402
from parser import apply_self_corrections, normalize_indian_numbers, parse_voice_command  # noqa: E402


@pytest.fixture()
def sample_cards() -> list[WorkCardOut]:
    return [
        WorkCardOut(
            id=1,
            client_name="Ramesh ji",
            trade="Painting",
            daily_rate=650.0,
            leave_rule="Sunday chhutti",
            payout_cycle="Saturday",
            phone="+919876543210",
            created_at="2026-01-01 10:00:00",
        ),
        WorkCardOut(
            id=2,
            client_name="Sharma Electronics",
            trade="Electrical",
            daily_rate=800.0,
            leave_rule="None",
            payout_cycle="Per job",
            phone="+919811223344",
            created_at="2026-01-01 10:00:00",
        ),
        WorkCardOut(
            id=3,
            client_name="Sharma ji (Flat 302)",
            trade="Plumbing",
            daily_rate=700.0,
            leave_rule="None",
            payout_cycle="Monthly",
            phone="+919822334455",
            created_at="2026-01-01 10:00:00",
        ),
    ]


def test_indian_spoken_numbers_and_fractions():
    assert "1.5" in normalize_indian_numbers("dedh din")
    assert "2.5" in normalize_indian_numbers("dhai din")
    assert "0.5" in normalize_indian_numbers("aadha din")
    assert "650" in normalize_indian_numbers("saade cheh sau")
    assert "750" in normalize_indian_numbers("saade saat sau roz")
    assert "450" in normalize_indian_numbers("saade chaar sau")
    assert "3.5" in normalize_indian_numbers("saade teen")
    assert "1750" in normalize_indian_numbers("paune do hazaar")
    assert "475" in normalize_indian_numbers("paune paanch sau")
    assert "280" in normalize_indian_numbers("do sau assi")
    assert "500" in normalize_indian_numbers("paanch sau")


def test_mid_sentence_self_correction():
    normalized = normalize_indian_numbers("500... nahi 600 kharchi liya")
    corrected = apply_self_corrections(normalized)
    assert "600 kharchi liya" in corrected
    assert "500" not in corrected

    norm2 = normalize_indian_numbers("dedh... sorry dhai din kaam")
    corr2 = apply_self_corrections(norm2)
    assert "2.5" in corr2
    assert "1.5" not in corr2


def test_multi_intent_with_self_correction(sample_cards):
    transcript = "Aaj Ramesh ji ke yahan dedh din kaam, 500... nahi 600 kharchi liya, aur 280 ka brush kharida"
    res = parse_voice_command(transcript, "hinglish", sample_cards)

    assert res.status == "parsed"
    assert res.intent == "daily_log"
    assert res.matched_card is not None
    assert res.matched_card.client_name == "Ramesh ji"
    assert len(res.items) == 3

    earning = next(i for i in res.items if i.entry_type == "earning")
    advance = next(i for i in res.items if i.entry_type == "advance")
    parts = next(i for i in res.items if i.entry_type == "parts")

    assert earning.days == 1.5
    assert earning.amount == 975.0  # 1.5 * 650
    assert advance.amount == 600.0
    assert parts.amount == 280.0
    assert "Brush" in parts.note
    assert res.net_balance_preview == 655.0  # 975 + 280 - 600
    assert len(res.corrections) == 1
    assert res.corrections[0].original == 500.0
    assert res.corrections[0].corrected == 600.0


def test_create_work_card_intent(sample_cards):
    transcript = "Verma ji ke ghar plumbing ka kaam, saade saat sau roz, Sunday chhutti, Saturday payment"
    res = parse_voice_command(transcript, "hinglish", sample_cards)

    assert res.status == "parsed"
    assert res.intent == "create_work_card"
    assert res.work_card_draft is not None
    assert "Verma" in res.work_card_draft.client_name
    assert res.work_card_draft.trade == "Plumbing"
    assert res.work_card_draft.daily_rate == 750.0
    assert "Sunday" in res.work_card_draft.leave_rule
    assert res.work_card_draft.payout_cycle == "Saturday"


def test_duplicate_client_disambiguation(sample_cards):
    transcript = "Sharma ji ke yahan aaj full day aur 300 advance liya"
    res = parse_voice_command(transcript, "hinglish", sample_cards)

    assert res.status == "needs_disambiguation"
    assert len(res.candidates) == 2
    names = {c.client_name for c in res.candidates}
    assert "Sharma Electronics" in names
    assert "Sharma ji (Flat 302)" in names

    elec = next(c for c in res.candidates if c.client_name == "Sharma Electronics")
    flat = next(c for c in res.candidates if c.client_name == "Sharma ji (Flat 302)")
    assert elec.net_balance_preview == 500.0  # 800 - 300
    assert flat.net_balance_preview == 400.0  # 700 - 300


def test_noise_and_empty_retry(sample_cards):
    for bad in ("", "   ", "...", "uh", "hmm"):
        res = parse_voice_command(bad, "hi", sample_cards)
        assert res.status == "noise_retry"
        assert res.intent == "unclear_noise"
        assert len(res.readback_text) > 5


def test_upi_collect_scam_and_mab_translation():
    dues = [
        ClientDueSummary(
            card_id=1,
            client_name="Ramesh ji",
            trade="Painting",
            daily_rate=650.0,
            leave_rule="Sunday chhutti",
            payout_cycle="Saturday",
            phone="",
            total_days=1.0,
            total_earnings=650.0,
            total_parts=180.0,
            total_advances=200.0,
            total_payments=0.0,
            net_pending=630.0,
            entries=[],
        )
    ]

    scam_sms = "You have received a UPI Collect Request of Rs. 4,500 from KYC-Verify. Enter UPI PIN to receive cashback."
    scam_res = analyze_bank_sms(scam_sms, "hinglish", dues)
    assert scam_res["is_scam"] is True
    assert scam_res["category"] == "scam"
    assert "UPI PIN" in str(scam_res["plain_summary"])

    mab_sms = "SBI: A/c X4821 debited by Rs. 177.00 towards MAB Penalty / Min Bal Chrg."
    mab_res = analyze_bank_sms(mab_sms, "hinglish", dues)
    assert mab_res["is_scam"] is False
    assert mab_res["category"] == "charge"
    assert "177" in str(mab_res["plain_summary"])

    credit_sms = "Rs. 630.00 credited to your A/c via UPI/CR from Ramesh."
    credit_res = analyze_bank_sms(credit_sms, "hinglish", dues)
    assert credit_res["is_scam"] is False
    assert credit_res["category"] == "credit"
    assert credit_res["matched_card_id"] == 1
    assert credit_res["matched_client_name"] == "Ramesh ji"


def test_db_init_and_reset(tmp_path):
    db_file = str(tmp_path / "test_shramvani.db")
    database.init_db(db_file)
    with database.db_session(db_file) as conn:
        cards = conn.execute("SELECT COUNT(*) FROM work_cards").fetchone()[0]
        entries = conn.execute("SELECT COUNT(*) FROM ledger_entries").fetchone()[0]
        assert cards == 0
        assert entries == 0

    database.reset_db(db_file)
    with database.db_session(db_file) as conn:
        assert conn.execute("SELECT COUNT(*) FROM work_cards").fetchone()[0] == 6
        assert conn.execute("SELECT COUNT(*) FROM ledger_entries").fetchone()[0] == 23


def test_vercel_database_path_and_import_cold_start(monkeypatch, tmp_path):
    monkeypatch.delenv("SHRAMVANI_DB_PATH", raising=False)
    monkeypatch.setenv("VERCEL", "1")
    assert database._default_db_path() == "/tmp/shramvani.db"
    monkeypatch.setenv("SHRAMVANI_DB_PATH", str(tmp_path / "explicit.db"))
    assert database._default_db_path() == str(tmp_path / "explicit.db")

    cold_db = tmp_path / "import-cold-start.db"
    child_env = os.environ.copy()
    child_env.pop("GEMINI_API_KEY", None)
    child_env.pop("GROQ_API_KEY", None)
    child_env.pop("OPENAI_API_KEY", None)
    child_env.pop("ANTHROPIC_API_KEY", None)
    child_env["SHRAMVANI_DB_PATH"] = str(cold_db)
    child_env["PYTHONPATH"] = str(BACKEND_DIR)
    result = subprocess.run(
        [sys.executable, "-c", "import main; assert main.health_check().engine == 'local'; assert main.list_work_cards() == []"],
        cwd=BACKEND_DIR,
        env=child_env,
        capture_output=True,
        text=True,
        timeout=10,
        check=False,
    )
    assert result.returncode == 0, result.stderr


def test_tts_preprocessor():
    from tts_engine import prepare_for_speech

    cleaned = prepare_for_speech("🚨 ₹1,830 UPI PIN मत डालिएगा •", "hi")
    assert "₹" not in cleaned
    assert "•" not in cleaned
    assert "1830 रुपये" in cleaned
    assert "यूपीआई" in cleaned

    paused = prepare_for_speech("Sharma ji ₹2,400 baaki hain", "hinglish")
    assert "Sharma ji, 2400 rupaye, baaki hain" == paused


def test_non_bank_screenshot_rejection_and_strict_amount():
    from bank_analyzer import extract_amount

    # Random browser / clock / date screenshot text MUST be rejected with amount=None
    random_desktop = "Good evening 08:28 PM 27-11-2026 Chrome New Tab 2026 VyaparVoice"
    res = analyze_bank_sms(random_desktop, "hi", [])
    assert res["category"] == "not_bank"
    assert res["amount"] is None
    assert res["is_scam"] is False
    assert res["matched_card_id"] is None

    # Masked account suffixes, dates, and years must NOT be misparsed as amounts
    assert extract_amount("HDFC A/c XX9102 dated 27-11-2026 SMS info") is None
    assert extract_amount("SBI A/c X4821 debited by Rs. 177.00 on 27-11-2026") == 177.0

    # GPay / PhonePe / Paytm UI + ₹ OCR misreads ('R' or 'F')
    gpay_credit = analyze_bank_sms("Payment successful Received from Ramesh Kumar Banking name Ramesh F630.00", "hi", [])
    assert gpay_credit["category"] == "credit"
    assert gpay_credit["amount"] == 630.0

    phonepe_scam = analyze_bank_sms("Request from KYC Verify Enter UPI PIN R4500", "hi", [])
    assert phonepe_scam["is_scam"] is True
    assert phonepe_scam["amount"] == 4500.0


def test_devanagari_hindi_live_mic_parsing(sample_cards):
    # Pure Devanagari Chrome Web Speech transcript: multi-intent + self-correction
    transcript = "आज रमेश जी के यहाँ डेढ़ दिन काम, 500 नहीं 600 खर्ची लिया और 280 का ब्रश खरीदा"
    res = parse_voice_command(transcript, "hi", sample_cards)
    assert res.status == "parsed"
    assert res.matched_card is not None
    assert res.matched_card.client_name == "Ramesh ji"
    assert res.raw_transcript == transcript
    assert len(res.items) == 3
    earning = next(i for i in res.items if i.entry_type == "earning")
    advance = next(i for i in res.items if i.entry_type == "advance")
    parts = next(i for i in res.items if i.entry_type == "parts")
    assert earning.days == 1.5
    assert earning.amount == 975.0
    assert advance.amount == 600.0
    assert parts.amount == 280.0
    assert res.net_balance_preview == 655.0
    assert len(res.corrections) == 1
    assert res.corrections[0].original == 500.0
    assert res.corrections[0].corrected == 600.0

    # Devanagari Work Card creation with spoken fraction
    wc_res = parse_voice_command(
        "वर्मा जी के घर प्लंबिंग का काम, साढ़े सात सौ रोज़, रविवार छुट्टी, शनिवार पेमेंट",
        "hi",
        sample_cards,
    )
    assert wc_res.status == "parsed"
    assert wc_res.intent == "create_work_card"
    assert wc_res.work_card_draft is not None
    assert "Verma" in wc_res.work_card_draft.client_name
    assert wc_res.work_card_draft.trade == "Plumbing"
    assert wc_res.work_card_draft.daily_rate == 750.0

    # Devanagari Duplicate Client Disambiguation
    dis_res = parse_voice_command(
        "शर्मा जी के यहाँ आज पूरा दिन और तीन सौ एडवांस लिया",
        "hi",
        sample_cards,
    )
    assert dis_res.status == "needs_disambiguation"
    assert len(dis_res.candidates) == 2


def test_voice_query_intent(sample_cards):
    dues_by_card = {
        1: ClientDueSummary(
            card_id=1,
            client_name="Ramesh ji",
            trade="Painting",
            daily_rate=650.0,
            leave_rule="Sunday chhutti",
            payout_cycle="Saturday",
            phone="",
            total_days=1.0,
            total_earnings=650.0,
            total_parts=180.0,
            total_advances=200.0,
            total_payments=0.0,
            net_pending=630.0,
            entries=[],
        ),
        2: ClientDueSummary(
            card_id=2,
            client_name="Sharma Electronics",
            trade="Electrical",
            daily_rate=800.0,
            leave_rule="None",
            payout_cycle="Per job",
            phone="",
            total_days=1.5,
            total_earnings=1200.0,
            total_parts=0.0,
            total_advances=0.0,
            total_payments=0.0,
            net_pending=1200.0,
            entries=[],
        ),
        3: ClientDueSummary(
            card_id=3,
            client_name="Sharma ji (Flat 302)",
            trade="Plumbing",
            daily_rate=700.0,
            leave_rule="None",
            payout_cycle="Monthly",
            phone="",
            total_days=0.0,
            total_earnings=0.0,
            total_parts=0.0,
            total_advances=0.0,
            total_payments=0.0,
            net_pending=1200.0,
            entries=[],
        ),
    }

    # Exact client due query
    q1 = parse_voice_command("Ramesh ji ka kitna baaki hai?", "hinglish", sample_cards, dues_by_card, 1850.0)
    assert q1.intent == "query"
    assert q1.status == "query"
    assert q1.query_type == "client_due"
    assert q1.card_id == 1
    assert q1.query_amount == 630.0
    assert q1.speech_text and "630" in q1.speech_text

    # Ambiguous client query triggers disambiguation with query intent
    q2 = parse_voice_command("Sharma ji ka kitna baaki hai?", "hinglish", sample_cards, dues_by_card, 1850.0)
    assert q2.intent == "query"
    assert q2.status == "needs_disambiguation"
    assert len(q2.candidates) == 2

    # Earnings summary query ("Aaj kitna kamaya?")
    q3 = parse_voice_command("Aaj kitna kamaya?", "hi", sample_cards, dues_by_card, 1850.0)
    assert q3.intent == "query"
    assert q3.status == "query"
    assert q3.query_type == "earnings_summary"
    assert q3.query_amount == 1850.0

    # Total pending breakdown query
    q4 = parse_voice_command("Mera kul kitna baaki hai?", "hinglish", sample_cards, dues_by_card, 1850.0)
    assert q4.intent == "query"
    assert q4.status == "query"
    assert q4.query_amount == 3030.0
    assert "Ramesh" in (q4.speech_text or "")


def test_hindi_gender_agreement_and_unseen_client(sample_cards):
    # Grammatically proper feminine/masculine Hindi nouns
    res = parse_voice_command(
        "आज रमेश जी के यहाँ पूरा दिन काम, 200 खर्ची लिया, और 180 का ब्रश खरीदा",
        "hi",
        sample_cards,
    )
    assert res.speech_text
    assert "रुपये की कमाई जुड़ी है" in res.speech_text
    assert "रुपये की खर्ची कटी है" in res.speech_text
    assert "रुपये का ब्रश जुड़ा है" in res.speech_text

    # Smart unmatched / new client handling (creates work_card_draft + entry seamlessly)
    unseen = parse_voice_command("आज गुप्ता जी के यहाँ 800 रुपये का काम किया", "hi", sample_cards)
    assert unseen.status == "parsed"
    assert unseen.uncertain_field is None
    assert unseen.work_card_draft is not None
    assert "Gupta" in unseen.work_card_draft.client_name
    assert unseen.items[0].amount == 800.0


def test_tts_persona_mapping():
    from tts_engine import VOICE_PERSONAS, get_neural_voice_id

    assert get_neural_voice_id("hi", "female") == "hi-IN-SwaraNeural"
    assert get_neural_voice_id("hi", "male") == "hi-IN-MadhurNeural"
    assert get_neural_voice_id("hinglish", "female") == "hi-IN-SwaraNeural"
    assert get_neural_voice_id("hinglish", "male") == "hi-IN-MadhurNeural"
    assert get_neural_voice_id("en", "male") == "en-IN-PrabhatNeural"
    assert get_neural_voice_id("ml", "female") == "ml-IN-SobhanaNeural"
    assert len(VOICE_PERSONAS) == 10


def test_nbest_rescoring_and_asr_repair(sample_cards):
    # 1. N-Best rescoring prefers domain-correct alternative over non-domain mishearing
    res = parse_voice_command(
        "Ramesh ji ko 600 catchy diya",
        "hinglish",
        sample_cards,
        alternatives=["Ramesh ji ko 600 kharchi diya"],
    )
    assert res.status == "parsed"
    assert res.matched_card is not None and res.matched_card.client_name == "Ramesh ji"
    assert any(i.entry_type == "advance" and i.amount == 600.0 for i in res.items)

    # 2. Context-aware ASR confusion repair + multi-intent + self-correction
    rep = parse_voice_command(
        "Aaj Ramesh ji ke yahan dead din kaam, 500 nahi 600 catchy liya, aur 280 ka salmon kharida",
        "hinglish",
        sample_cards,
    )
    assert rep.status == "parsed"
    assert len(rep.items) == 3
    earning = next(i for i in rep.items if i.entry_type == "earning")
    advance = next(i for i in rep.items if i.entry_type == "advance")
    parts = next(i for i in rep.items if i.entry_type == "parts")
    assert earning.days == 1.5
    assert earning.amount == 975.0
    assert advance.amount == 600.0
    assert parts.amount == 280.0
    assert len(rep.corrections) == 1
    assert rep.corrections[0].original == 500.0
    assert rep.corrections[0].corrected == 600.0

    # 3. Native Devanagari digits + Devanagari spoken Hindi
    dev_digits = parse_voice_command(
        "रमेश जी के यहाँ डेढ़ दिन काम और ५०० नहीं ६०० खर्ची लिया",
        "hi",
        sample_cards,
    )
    assert dev_digits.status == "parsed"
    assert dev_digits.matched_card is not None
    assert dev_digits.matched_card.client_name == "Ramesh ji"
    assert any(i.entry_type == "advance" and i.amount == 600.0 for i in dev_digits.items)

    # 4. Fuzzy phonetic client matching + Devanagari disambiguation
    fuzzy = parse_voice_command("Ramish ji ke yahan 400 advance liya", "hinglish", sample_cards)
    assert fuzzy.status == "parsed"
    assert fuzzy.matched_card is not None and fuzzy.matched_card.client_name == "Ramesh ji"

    dis = parse_voice_command("शर्मा जी के यहाँ 500 काम", "hi", sample_cards)
    assert dis.status == "needs_disambiguation"
    assert len(dis.candidates) == 2

    # 5. Indian compound fractions
    from parser import normalize_indian_numbers

    assert normalize_indian_numbers("सवा सौ") == "125"
    assert normalize_indian_numbers("डेढ़ हज़ार") == "1500"
    assert normalize_indian_numbers("ढाई सौ") == "250"
    assert normalize_indian_numbers("पौने दो हज़ार") == "1750"


def test_multilingual_indic_transliteration_and_rapidfuzz(sample_cards):
    # Tamil, Telugu, Devanagari, and misspelled Latin names should all match Ramesh ji cleanly
    tamil_res = parse_voice_command("ரமேஷ் 650 work done", "ta", sample_cards)
    assert tamil_res.matched_card is not None
    assert tamil_res.matched_card.client_name == "Ramesh ji"

    telugu_res = parse_voice_command("రమేష్ 500 kharchi liya", "te", sample_cards)
    assert telugu_res.matched_card is not None
    assert telugu_res.matched_card.client_name == "Ramesh ji"

    bengali_res = parse_voice_command("রমেশ জি ৭০০", "bn", sample_cards)
    assert bengali_res.matched_card is not None
    assert bengali_res.matched_card.client_name == "Ramesh ji"

    # RapidFuzz typo tolerance ("Varma ji" -> "Verma ji", without colliding with Sharma)
    cards_with_verma = list(sample_cards) + [
        WorkCardOut(
            id=4,
            client_name="Verma ji",
            trade="Carpentry",
            daily_rate=750.0,
            leave_rule="None",
            payout_cycle="Weekly",
            phone="+919800112233",
            created_at="2026-01-01 10:00:00",
        )
    ]
    verma_res = parse_voice_command("Varma ji 900 work", "hinglish", cards_with_verma)
    assert verma_res.matched_card is not None
    assert verma_res.matched_card.client_name == "Verma ji"

    # Fuzzy "Sharma Electrics" -> "Sharma Electronics" without triggering Flat 302
    elec_res = parse_voice_command("Sharma Electrics 800 kaam", "hinglish", sample_cards)
    assert elec_res.status == "parsed"
    assert elec_res.matched_card is not None
    assert elec_res.matched_card.client_name == "Sharma Electronics"


def test_spoken_relative_dates_and_kharch_repair(sample_cards):
    from datetime import datetime, timedelta

    res_kal = parse_voice_command("कल रमेश जी के यहाँ 500 खर्च लिया", "hi", sample_cards)
    assert res_kal.status == "parsed"
    assert res_kal.matched_card is not None and res_kal.matched_card.client_name == "Ramesh ji"
    assert any(i.entry_type == "advance" and i.amount == 500.0 for i in res_kal.items)
    expected_yest = (datetime.now() - timedelta(days=1)).strftime("%Y-%m-%d")
    assert any(expected_yest in i.note for i in res_kal.items)

    res_parso = parse_voice_command("परसों रमेश जी 650 काम", "hi", sample_cards)
    expected_parso = (datetime.now() - timedelta(days=2)).strftime("%Y-%m-%d")
    assert any(expected_parso in i.note for i in res_parso.items)

    res_en = parse_voice_command("Yesterday Ramesh ji 400 advance liya", "en", sample_cards)
    assert any(expected_yest in i.note for i in res_en.items)


def test_all_five_scam_families_and_non_bank_guard():
    # 1. UPI Collect / Enter PIN trap
    s1 = analyze_bank_sms("UPI Collect Request Rs. 4,500 from KYC-Verify. Enter UPI PIN to receive.", "hinglish", [])
    assert s1["is_scam"] is True and s1["category"] == "scam" and s1["amount"] == 4500.0

    # 2. Wrongly-credited money + refund trap
    s2 = analyze_bank_sms("Bhai galti se 2000 send ho gaya hai, please refund back to 9876543210@ybl", "hinglish", [])
    assert s2["is_scam"] is True and s2["category"] == "scam"

    # 3. KYC / SIM / Electricity block + short link
    s3 = analyze_bank_sms("Alert: Your SBI KYC expired and SIM card will be blocked tonight. Update bit.ly/kyc-now", "en", [])
    assert s3["is_scam"] is True and s3["category"] == "scam"
    judge_kyc = analyze_bank_sms(
        "Your SIM and bank account will be blocked today. Complete KYC now at https://kyc-update.example and enter your account number and OTP.",
        "en",
        [],
    )
    assert judge_kyc["is_scam"] is True and judge_kyc["category"] == "scam"

    # 4. Remote screen-sharing app scam
    s4 = analyze_bank_sms("Download AnyDesk QuickSupport and share 9 digit code for bank refund Rs 3000", "hinglish", [])
    assert s4["is_scam"] is True and s4["category"] == "scam"

    # 5. Fake government / lottery registration fee trap
    s5 = analyze_bank_sms("Congratulations! KBC Lottery Rs 25000 approved. Pay registration fee Rs 999 for e-Shram bonus", "hinglish", [])
    assert s5["is_scam"] is True and s5["category"] == "scam"

    # 6. Random non-bank screenshot text must be strictly rejected
    nb = analyze_bank_sms("Good evening 08:28 Search Google New Tab WhatsApp Chats Settings", "hinglish", [])
    assert nb["category"] == "not_bank"
    assert nb["amount"] is None
    assert nb["is_scam"] is False


# ---------------------------------------------------------------------------
# Comprehensive Real-World Casual Speech Suite (30+ total tests)
# ---------------------------------------------------------------------------

def test_devanagari_multi_intent_with_self_correction(sample_cards):
    t = "आज रमेश जी के यहाँ डेढ़ दिन काम और 500 नहीं 600 खर्ची लिया और 280 का ब्रश खरीदा"
    res = parse_voice_command(t, "hi", sample_cards)
    assert res.status == "parsed"
    assert res.matched_card is not None and res.matched_card.client_name == "Ramesh ji"
    earning = next(i for i in res.items if i.entry_type == "earning")
    advance = next(i for i in res.items if i.entry_type == "advance")
    parts = next(i for i in res.items if i.entry_type == "parts")
    assert earning.days == 1.5 and earning.amount == 975.0
    assert advance.amount == 600.0
    assert parts.amount == 280.0
    assert res.net_balance_preview == 655.0


def test_devanagari_create_work_card(sample_cards):
    t = "वर्मा जी के घर प्लंबिंग का काम साढ़े सात सौ रोज़ रविवार छुट्टी शनिवार पेमेंट"
    res = parse_voice_command(t, "hi", sample_cards)
    assert res.status == "parsed"
    assert res.intent == "create_work_card"
    assert res.work_card_draft is not None
    assert "Verma" in res.work_card_draft.client_name
    assert res.work_card_draft.trade == "Plumbing"
    assert res.work_card_draft.daily_rate == 750.0


def test_devanagari_disambiguation(sample_cards):
    t = "शर्मा जी के यहाँ आज फुल डे और 300 एडवांस लिया"
    res = parse_voice_command(t, "hi", sample_cards)
    assert res.status == "needs_disambiguation"
    assert len(res.candidates) == 2


def test_devanagari_settlement_request(sample_cards):
    dues = {1: ClientDueSummary(card_id=1, client_name="Ramesh ji", trade="Painting", daily_rate=650.0, leave_rule="Sunday chhutti", payout_cycle="Saturday", total_days=4.0, total_earnings=2600.0, total_parts=280.0, total_advances=600.0, total_payments=0.0, net_pending=2280.0, phone="+919876543210")}
    res = parse_voice_command("रमेश जी का हिसाब बनाओ", "hi", sample_cards, dues_by_card=dues)
    assert res.status == "settlement"
    assert res.intent == "settlement_request"
    assert res.matched_card is not None and res.matched_card.client_name == "Ramesh ji"


def test_devanagari_payment_received(sample_cards):
    res = parse_voice_command("रमेश जी ने 1000 रुपये दिए", "hi", sample_cards)
    assert res.status == "parsed"
    assert any(i.entry_type == "payment" and i.amount == 1000.0 for i in res.items)
    assert res.net_balance_preview == -1000.0


def test_devanagari_digits_self_correction(sample_cards):
    res = parse_voice_command("रमेश जी के यहाँ ५०० नहीं ६०० खर्ची लिया", "hi", sample_cards)
    assert res.status == "parsed"
    assert any(i.entry_type == "advance" and i.amount == 600.0 for i in res.items)


def test_devanagari_yesterday_full_day(sample_cards):
    res = parse_voice_command("कल रमेश जी के यहाँ पूरा दिन काम किया", "hi", sample_cards)
    assert res.status == "parsed"
    assert res.matched_card is not None and res.matched_card.client_name == "Ramesh ji"
    assert any(i.entry_type == "earning" and i.amount == 650.0 for i in res.items)


def test_casual_english_worked_and_advance(sample_cards):
    res = parse_voice_command("I worked full day at Ramesh and took 300 advance", "en", sample_cards)
    assert res.status == "parsed"
    assert res.matched_card is not None and res.matched_card.client_name == "Ramesh ji"
    assert any(i.entry_type == "earning" and i.amount == 650.0 for i in res.items)
    assert any(i.entry_type == "advance" and i.amount == 300.0 for i in res.items)


def test_casual_english_payments(sample_cards):
    r1 = parse_voice_command("Ramesh paid me 1000", "en", sample_cards)
    assert r1.status == "parsed"
    assert any(i.entry_type == "payment" and i.amount == 1000.0 for i in r1.items)

    r2 = parse_voice_command("Got 500 from Sharma Electronics", "en", sample_cards)
    assert r2.status == "parsed"
    assert r2.matched_card is not None and r2.matched_card.client_name == "Sharma Electronics"
    assert any(i.entry_type == "payment" and i.amount == 500.0 for i in r2.items)


def test_casual_english_bought_parts(sample_cards):
    res = parse_voice_command("Bought wire for 250 for Sharma Electronics", "en", sample_cards)
    assert res.status == "parsed"
    assert res.matched_card is not None and res.matched_card.client_name == "Sharma Electronics"
    assert any(i.entry_type == "parts" and i.amount == 250.0 for i in res.items)


def test_comma_less_multi_intent(sample_cards):
    res = parse_voice_command("Ramesh ji full day 300 advance 280 brush", "hinglish", sample_cards)
    assert res.status == "parsed"
    assert len(res.items) == 3
    assert any(i.entry_type == "earning" and i.amount == 650.0 for i in res.items)
    assert any(i.entry_type == "advance" and i.amount == 300.0 for i in res.items)
    assert any(i.entry_type == "parts" and i.amount == 280.0 for i in res.items)


def test_english_spoken_numbers_and_direct_earning(sample_cards):
    r1 = parse_voice_command("Worked one and a half days for Ramesh", "en", sample_cards)
    assert r1.status == "parsed"
    assert any(i.entry_type == "earning" and i.days == 1.5 and i.amount == 975.0 for i in r1.items)

    r2 = parse_voice_command("Ramesh six fifty work", "en", sample_cards)
    assert r2.status == "parsed"
    assert any(i.entry_type == "earning" and i.amount == 650.0 for i in r2.items)

    r3 = parse_voice_command("Aaj Ramesh ji ke yahan 800 ka kaam kiya", "hinglish", sample_cards)
    assert r3.status == "parsed"
    assert any(i.entry_type == "earning" and i.amount == 800.0 for i in r3.items)


def test_missing_client_returns_all_candidates(sample_cards):
    for phrase in (
        "Spent 200 on petrol",
        "Aaj full day kaam aur 300 kharchi",
        "Took 500 advance",
        "आज पूरा दिन काम किया",
    ):
        res = parse_voice_command(phrase, "hinglish", sample_cards)
        assert res.status == "needs_disambiguation"
        assert len(res.candidates) == len(sample_cards)


def test_balance_summary_queries(sample_cards):
    dues = {1: ClientDueSummary(card_id=1, client_name="Ramesh ji", trade="Painting", daily_rate=650.0, leave_rule="Sunday chhutti", payout_cycle="Saturday", total_days=2.0, total_earnings=1300.0, total_parts=0.0, total_advances=300.0, total_payments=0.0, net_pending=1000.0, phone="")}
    for q in ("How much is pending?", "मेरा कितना बकाया है?", "Check my balance"):
        res = parse_voice_command(q, "hi", sample_cards, dues_by_card=dues)
        assert res.status == "query"
        assert res.query_amount == 1000.0


def test_judge_demo_scenarios_parse_intended_outcomes(sample_cards):
    payment = parse_voice_command(
        "रमेश जी ने अभी छह सौ तीस रुपये यूपीआई से दे दिए।", "hi", sample_cards
    )
    assert payment.status == "parsed"
    assert any(item.entry_type == "payment" and item.amount == 630 for item in payment.items)

    yesterday = parse_voice_command(
        "कल शर्मा इलेक्ट्रॉनिक्स के यहाँ पूरा दिन काम किया और दो सौ रुपये का तार खरीदा।",
        "hi",
        sample_cards,
    )
    assert yesterday.status == "parsed"
    assert any(item.entry_type == "parts" and item.amount == 200 and "Wire" in item.note for item in yesterday.items)
    assert any("2026-" in (item.note or "") for item in yesterday.items)

    dues = {
        1: ClientDueSummary(
            card_id=1,
            client_name="Ramesh ji",
            trade="Painting",
            daily_rate=650.0,
            leave_rule="Sunday chhutti",
            payout_cycle="Saturday",
            total_days=2.0,
            total_earnings=1300.0,
            total_parts=0.0,
            total_advances=300.0,
            total_payments=0.0,
            net_pending=1000.0,
            phone="",
        )
    }
    combined = parse_voice_command(
        "मेरा अभी कुल कितना बकाया है और आज कितनी कमाई हुई?",
        "hi",
        sample_cards,
        dues_by_card=dues,
        today_earnings=450.0,
    )
    assert combined.status == "query"
    assert combined.query_amount == 1000.0
    assert "आज की कमाई 450 रुपये" in combined.summary_text

    unnamed = parse_voice_command(
        "Aaj 300 kharchi liya aur 200 ka petrol bharwaya", "hinglish", sample_cards
    )
    assert unnamed.status == "needs_disambiguation"
    assert len(unnamed.candidates) == len(sample_cards)


def test_all_20_demo_scenarios_backend_smoke(monkeypatch, tmp_path):
    import database as database_module
    import main

    monkeypatch.setattr(database_module, "DB_PATH", str(tmp_path / "scenario-smoke.db"))
    database_module.init_db()
    main.demo_seed()
    cards = main._fetch_work_cards()
    dues = main._compute_dues()
    dues_by_card = {client.card_id: client for client in dues.clients}

    source = (BACKEND_DIR.parent / "frontend" / "src" / "components" / "DemoDrawer.tsx").read_text(encoding="utf-8")
    scenarios = []
    for line in source.splitlines():
        if 'id: "' not in line or 'step:' not in line:
            continue
        values = dict(re.findall(r'(id|targetTab|type|transcript): "([^"]*)"', line))
        if {"id", "targetTab", "type", "transcript"}.issubset(values):
            scenarios.append(values)
    assert len(scenarios) == 20

    expected_voice = {
        "add_new_client": ("parsed", "create_work_card"),
        "new_card": ("parsed", "create_work_card"),
        "multi_intent": ("parsed", "daily_log"),
        "disambiguation": ("needs_disambiguation", "daily_log"),
        "settlement": ("settlement", "settlement_request"),
        "payment": ("parsed", "daily_log"),
        "yesterday": ("parsed", "daily_log"),
        "balance": ("query", "query"),
        "missing_client": ("needs_disambiguation", "daily_log"),
        "attendance_full": ("needs_disambiguation", "daily_log"),
        "attendance_half": ("needs_disambiguation", "daily_log"),
        "offline_queue": ("parsed", "daily_log"),
    }
    expected_bank = {
        "scam_shield": "scam",
        "bank_charge": "charge",
        "wrong_refund": "scam",
        "kyc_scam": "scam",
        "remote_access_scam": "scam",
        "fake_fee_scam": "scam",
    }
    for scenario in scenarios:
        sid = scenario["id"]
        if scenario["type"] in ("voice", "offline_queue"):
            parsed = parse_voice_command(
                scenario["transcript"], "hinglish", cards,
                dues_by_card=dues_by_card, today_earnings=0,
            )
            assert (parsed.status, parsed.intent) == expected_voice[sid], sid
        elif scenario["type"] == "bank_sms":
            analyzed = analyze_bank_sms(scenario["transcript"], "en", dues.clients)
            assert analyzed["category"] == expected_bank[sid], sid
        elif scenario["type"] == "passbook":
            assert len(cards) == 6 and len(main.list_ledger()) == 23
        else:
            # Screenshot upload has no server-side sample image; this verifies
            # its target tab and upload scenario remain wired in the drawer.
            assert scenario["type"] == "bank_upload" and scenario["targetTab"] == "bank"


def test_parser_fuzz_inputs_and_unknown_language_never_raise():
    cases = ["", "   ", "...", "🎉🔥", "0", "-500", "a", "x" * 2000]
    for text in cases:
        result = parse_voice_command(text, "zz", [], alternatives=[])
        assert result.status in {"parsed", "needs_disambiguation", "noise_retry", "settlement", "query"}
        assert isinstance(result.readback_text, str)


def test_tts_text_sanitizing_and_empty_input():
    from tts_engine import _MAX_CACHE_ITEMS, _TTS_CACHE, prepare_for_speech

    cleaned = prepare_for_speech('Rate & parts < 500 > "done"\x00', "en")
    assert "&" not in cleaned and "<" not in cleaned and ">" not in cleaned
    assert "and" in cleaned
    assert prepare_for_speech("   \x00", "hi") == ""
    assert _MAX_CACHE_ITEMS == 80


def test_empty_database_api_safety_seed_clear_and_idempotency(monkeypatch, tmp_path):
    from fastapi import HTTPException
    import database as database_module
    import main
    from models import (
        LedgerConfirmRequest,
        LedgerItemDraft,
        LedgerUndoRequest,
        MarkPaidRequest,
        WorkCardCreate,
    )

    isolated_db = tmp_path / "api-edge-cases.db"
    monkeypatch.setattr(database_module, "DB_PATH", str(isolated_db))
    database_module.init_db()
    assert main.list_work_cards() == []
    assert main.list_ledger() == []

    # A serverless cold start may leave the browser holding a card snapshot
    # whose ID is absent from this SQLite instance. Attendance must recover it
    # atomically, update the balance, and remain exactly undoable.
    recovered = main.confirm_ledger(LedgerConfirmRequest(
        items=[LedgerItemDraft(
            card_id=999,
            client_name="Cold Start Client",
            entry_type="earning",
            amount=650,
            days=1,
            note="Attendance marked · full day",
        )],
        recover_missing_card=WorkCardCreate(
            client_name="Cold Start Client",
            trade="Painting",
            daily_rate=650,
            leave_rule="None",
            payout_cycle="Weekly",
            phone="",
        ),
    ))
    recovered_card = recovered["work_card"]
    recovered_entry = recovered["entries"][0]
    assert recovered_card.id == recovered_entry.card_id
    assert main._compute_dues().clients[0].net_pending == 650
    main.undo_ledger(LedgerUndoRequest(
        entry_ids=[recovered_entry.id], card_id_created=recovered_card.id
    ))
    assert main.list_work_cards() == []
    assert main.list_ledger() == []

    main.demo_seed()
    seed_counts = (len(main.list_work_cards()), len(main.list_ledger()), len(main.list_bank_alerts()))
    assert seed_counts[:2] == (6, 23)
    seeded_dues = main._compute_dues()
    ramesh_due = next(due for due in seeded_dues.clients if due.client_name == "Ramesh ji")
    credit = analyze_bank_sms(
        "Rs. 630.00 credited to your A/c via UPI/CR from Ramesh",
        "en",
        seeded_dues.clients,
    )
    assert credit["category"] == "credit"
    assert credit["matched_card_id"] == ramesh_due.card_id
    before_due = ramesh_due.net_pending
    main.mark_due_paid(ramesh_due.card_id, MarkPaidRequest(amount=630))
    after_due = next(
        due.net_pending for due in main._compute_dues().clients
        if due.card_id == ramesh_due.card_id
    )
    assert round(before_due - after_due, 2) == 630

    main.demo_seed()
    assert (len(main.list_work_cards()), len(main.list_ledger()), len(main.list_bank_alerts())) == seed_counts

    with pytest.raises(HTTPException) as empty_confirm:
        main.confirm_ledger(LedgerConfirmRequest())
    assert empty_confirm.value.status_code == 400
    invalid_reference = LedgerConfirmRequest(items=[LedgerItemDraft(card_id=999999, entry_type="earning", amount=1)])
    with pytest.raises(HTTPException) as invalid_confirm:
        main.confirm_ledger(invalid_reference)
    assert invalid_confirm.value.status_code == 404
    assert len(main.list_ledger()) == seed_counts[1]

    with pytest.raises(HTTPException) as missing_delete:
        main.delete_ledger_entry(999999)
    assert missing_delete.value.status_code == 404
    with pytest.raises(HTTPException) as missing_payment:
        main.mark_due_paid(999999, MarkPaidRequest(amount=10))
    assert missing_payment.value.status_code == 404
    with pytest.raises(HTTPException) as zero_payment:
        main.mark_due_paid(1, MarkPaidRequest(amount=0))
    assert zero_payment.value.status_code == 400
    with pytest.raises(HTTPException) as overpayment:
        main.mark_due_paid(1, MarkPaidRequest(amount=999999))
    assert overpayment.value.status_code == 400
    main.demo_clear()
    assert main.list_work_cards() == []
    assert main.list_ledger() == []
    assert main.list_bank_alerts() == []


def test_non_bank_analyzer_never_persists_and_has_no_false_scam(monkeypatch, tmp_path):
    import database as database_module
    import main

    monkeypatch.setattr(database_module, "DB_PATH", str(tmp_path / "bank-edge-cases.db"))
    database_module.init_db()
    for text in (
        "Good evening 08:28 PM 27-11-2026 Chrome New Tab",
        "Hello friend",
        "2026 12345",
    ):
        result = analyze_bank_sms(text, "en", [])
        assert result["category"] == "not_bank"
        assert result["amount"] is None
        assert result["is_scam"] is False
        main._persist_or_return_bank_alert(text, result)
        assert main.list_bank_alerts() == []


def test_asr_confusions_and_nbest_rescoring(sample_cards):
    res1 = parse_voice_command(
        "Ramesh ji ko 600 catchy diya",
        "hinglish",
        sample_cards,
        alternatives=["Ramesh ji ko 600 catchy diya", "Ramesh ji ko 600 kharchi diya"],
    )
    assert res1.status == "parsed"
    assert any(i.entry_type == "advance" and i.amount == 600.0 for i in res1.items)

    res2 = parse_voice_command("Aaj Ramesh ji ke yahan dead din kaam, 280 ka salmon kharida", "hinglish", sample_cards)
    assert res2.status == "parsed"
    assert any(i.entry_type == "earning" and i.days == 1.5 for i in res2.items)
    assert any(i.entry_type == "parts" and i.amount == 280.0 for i in res2.items)


def test_schwa_deletion_and_indic_names(sample_cards):
    for name in ("Ramish ji 500 kharchi", "रमेश 500 खर्ची", "ரமேஷ் 500 advance", "రమేష్ 500 advance"):
        res = parse_voice_command(name, "hinglish", sample_cards)
        assert res.matched_card is not None and res.matched_card.client_name == "Ramesh ji"


def test_true_gibberish_still_noise_retry(sample_cards):
    for junk in ("", "   ", "uhh umm hmm", "hello"):
        res = parse_voice_command(junk, "hinglish", sample_cards)
        assert res.status == "noise_retry"


def test_native_script_half_day_attendance_all_supported_languages(sample_cards):
    cases = {
        "hinglish": "Ramesh ji ke yahan aadha din kaam",
        "hi": "रमेश जी के यहां आधा दिन काम",
        "ta": "ரமேஷ் இன்று அரை நாள் வேலை",
        "te": "రమేష్ ఈరోజు సగం రోజు పని",
        "mr": "रमेश आज अर्धा दिवस काम",
        "kn": "ರಮೇಶ್ ಇಂದು ಅರ್ಧ ದಿನ ಕೆಲಸ",
        "bn": "রমেশ আজ অর্ধেক দিন কাজ",
        "gu": "રમેશ આજે અડધો દિવસ કામ",
        "ml": "രമേഷ് ഇന്ന് അര ദിവസം ജോലി",
        "en": "Ramesh worked half day today",
    }
    for language, transcript in cases.items():
        result = parse_voice_command(transcript, language, sample_cards)
        assert result.status == "parsed", (language, result.status, result.normalized_transcript)
        assert result.intent == "daily_log", (language, result.intent)
        assert result.matched_card and result.matched_card.client_name == "Ramesh ji"
        assert len(result.items) == 1
        assert result.items[0].entry_type == "earning"
        assert result.items[0].days == 0.5
        assert result.items[0].amount == 325.0


def test_database_busy_timeout_is_explicit(tmp_path):
    conn = database.get_connection(str(tmp_path / "busy-timeout.db"))
    try:
        assert conn.execute("PRAGMA busy_timeout").fetchone()[0] == 10000
    finally:
        conn.close()


def test_parallel_ledger_writes_wait_for_sqlite_lock(tmp_path):
    from concurrent.futures import ThreadPoolExecutor

    db_file = str(tmp_path / "parallel-writes.db")
    database.init_db(db_file)
    with database.db_session(db_file) as conn:
        conn.execute(
            "INSERT INTO work_cards (client_name, trade, daily_rate) VALUES ('Concurrent', 'Painting', 650)"
        )

    def insert_entry(_index: int) -> None:
        with database.db_session(db_file) as conn:
            conn.execute(
                "INSERT INTO ledger_entries (card_id, entry_type, amount, days) VALUES (1, 'earning', 650, 1)"
            )

    with ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(insert_entry, range(64)))
    with database.db_session(db_file) as conn:
        assert conn.execute("SELECT COUNT(*) FROM ledger_entries").fetchone()[0] == 64


def test_tts_timeout_returns_clean_service_unavailable(monkeypatch):
    import main
    from fastapi import HTTPException
    from models import TTSRequest

    async def timed_out(**_kwargs):
        raise TimeoutError

    monkeypatch.setattr(main, "synthesize_speech", timed_out)
    with pytest.raises(HTTPException) as result:
        main.generate_tts(TTSRequest(text="Hello", language="en")).send(None)
    assert result.value.status_code == 503
    assert "device voice" in result.value.detail


def test_edge_tts_is_bounded_by_timeout(monkeypatch):
    import tts_engine

    async def timeout_immediately(awaitable, *, timeout):
        assert timeout == 0.001
        awaitable.close()
        raise TimeoutError

    monkeypatch.setattr(tts_engine.asyncio, "wait_for", timeout_immediately)
    monkeypatch.setattr(tts_engine, "TTS_TIMEOUT_SECONDS", 0.001)
    with pytest.raises(TimeoutError):
        tts_engine.synthesize_speech("slow test phrase", language="en").send(None)


@pytest.mark.parametrize("phrase,kind,amount", [
    ("Ramesh paid one thousand two hundred and thirty five", "payment", 1235),
    ("Ramesh payment 2.5k", "payment", 2500),
    ("Ramesh paid ₹1,250.50", "payment", 1250.50),
    ("Ramesh paid one lakh twenty five thousand", "payment", 125000),
    ("Ramesh worked 1.5 days", "earning", 975),
    ("Ramesh worked 4 hours at 150 per hour", "earning", 600),
    ("Ramesh 2 days at 800 per day", "earning", 1600),
    ("Ramesh bought 2 brushes for 360", "parts", 360),
    ("Sharma ji flat 302 paid 500", "payment", 500),
    ("Ramesh 500 nahi 600 nahi 700 advance", "advance", 700),
])
def test_prices_identifiers_and_rates(sample_cards, phrase, kind, amount):
    result = parse_voice_command(phrase, "en", sample_cards)
    assert result.status == "parsed"
    assert [(i.entry_type, i.amount) for i in result.items] == [(kind, amount)]


def test_safe_fallbacks(sample_cards):
    for phrase in ("Ramesh did not work", "Ramesh has not paid 800", "no work today"):
        assert parse_voice_command(phrase, "en", sample_cards).status == "noise_retry"
    result = parse_voice_command("send bill", "en", sample_cards)
    assert result.status == "needs_disambiguation"
    assert len(result.candidates) == len(sample_cards)
    result = parse_voice_command("yesterday Sharma ji full day", "en", sample_cards)
    assert all(c.items[0].work_date for c in result.candidates)


def test_english_earnings_questions_are_read_only(sample_cards):
    for phrase in ("How much did I earn today?", "How much have I earned today?"):
        result = parse_voice_command(phrase, "en", sample_cards, today_earnings=420)
        assert result.status == "query" and result.query_amount == 420 and not result.items


@pytest.fixture()
def scratch_ledger(tmp_path, monkeypatch):
    import main
    monkeypatch.setattr(database, "DB_PATH", str(tmp_path / "scratch.db"))
    database.reset_db(str(tmp_path / "scratch.db"))
    return main


def test_backdated_confirmation_and_batch_rollback(scratch_ledger):
    from fastapi import HTTPException
    from models import LedgerConfirmRequest, LedgerItemDraft
    app = scratch_ledger
    before = app._fetch_today_earnings()
    yesterday = parse_voice_command("yesterday Ramesh full day", "en", app.list_work_cards())
    saved = app.confirm_ledger(LedgerConfirmRequest(items=yesterday.items))
    assert saved["entries"][0].created_at.startswith(yesterday.items[0].work_date)
    assert app._fetch_today_earnings() == before
    count = len(app.list_ledger())
    for day in ("2026-02-31", "2999-12-12"):
        bad = LedgerItemDraft(card_id=1, entry_type="earning", amount=100, work_date=day)
        with pytest.raises(HTTPException):
            app.confirm_ledger(LedgerConfirmRequest(items=[*yesterday.items, bad]))
        assert len(app.list_ledger()) == count


def test_payment_cannot_be_applied_twice(scratch_ledger):
    from fastapi import HTTPException
    from models import BankAnalyzeRequest, MarkPaidRequest
    app = scratch_ledger
    credit = app.analyze_bank(BankAnalyzeRequest(sms_text="Rs. 630.00 credited to your A/c via UPI/CR from Ramesh."))
    assert credit.matched_card_id
    with pytest.raises(HTTPException):
        app.mark_due_paid(credit.matched_card_id, MarkPaidRequest(amount=9999, alert_id=credit.id))
    payload = MarkPaidRequest(amount=100, alert_id=credit.id)
    app.mark_due_paid(credit.matched_card_id, payload)
    with pytest.raises(HTTPException):
        app.mark_due_paid(credit.matched_card_id, payload)


@pytest.mark.parametrize("language,phrase", [
    ("ta", "நேற்று Ramesh இரண்டு நாள் வேலை மற்றும் 200 முன்பணம்"),
    ("te", "నిన్న Ramesh రెండు రోజులు పని మరియు 200 అడ్వాన్స్"),
    ("mr", "काल Ramesh दोन दिवस काम आणि 200 उचल"),
    ("kn", "ನಿನ್ನೆ Ramesh ಎರಡು ದಿನ ಕೆಲಸ ಮತ್ತು 200 ಮುಂಗಡ"),
    ("bn", "গতকাল Ramesh দুই দিন কাজ এবং ২০০ অ্যাডভান্স"),
    ("gu", "ગઈકાલે Ramesh બે દિવસ કામ અને ૨૦૦ ઉપાડ"),
    ("ml", "ഇന്നലെ Ramesh രണ്ട് ദിവസം ജോലി കൂടാതെ 200 അഡ്വാൻസ്"),
])
def test_regional_work_and_advance(sample_cards, language, phrase):
    result = parse_voice_command(phrase, language, sample_cards)
    assert result.status == "parsed"
    assert [(i.entry_type, i.amount) for i in result.items] == [("earning", 1300), ("advance", 200)]
    assert all(i.work_date for i in result.items)


def test_amount_alone_cannot_match_flat_number(sample_cards):
    result = parse_voice_command("302 advance", "en", sample_cards)
    assert result.status == "needs_disambiguation"
    assert len(result.candidates) == 3
