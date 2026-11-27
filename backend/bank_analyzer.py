from __future__ import annotations

import re
from typing import Dict, List, Optional, Tuple

from models import ClientDueSummary

SCAM_PATTERNS = (
    r"collect\s+request",
    r"upi\s+collect",
    r"enter\s+(?:your\s+)?upi\s+pin",
    r"enter\s+pin\s+to\s+receive",
    r"pin\s+to\s+receive",
    r"approve\s+mandate",
    r"kyc[\s-]*verify",
    r"cashback\s+request",
    r"pay\s+to\s+receive",
    r"scan\s+(?:qr|code)\s+to\s+receive",
    r"pin\s+daal",
    r"pin\s+dalo",
)

CREDIT_PATTERNS = (
    r"credited",
    r"received\s+(?:rs|inr|₹)",
    r"upi/cr",
    r"deposited",
    r"has\s+sent\s+(?:rs|inr|₹)",
    r"paid\s+you",
)

SCAM_WARNINGS: Dict[str, str] = {
    "hinglish": "Ruko ji! Savdhaan rahiye! Yeh paise aane ka nahi, balki aapke khate se paise katne ka fraud request hai. Bhoolkar bhi apna UPI PIN mat daalna!",
    "hi": "रुको जी! सावधान रहिए! यह पैसे आने का नहीं, बल्कि आपके खाते से पैसे कटने का फ्रॉड रिक्वेस्ट है। भूलकर भी अपना यूपीआई पिन मत डालिएगा!",
    "ta": "நில்லுங்கள்! கவனமாக இருங்கள்! இது பணம் வரும் கோரிக்கை அல்ல, உங்கள் கணக்கிலிருந்து பணம் எடுப்பதற்கான மோசடி. ஒருபோதும் UPI PIN போடாதீர்கள்!",
    "te": "ఆగండి! జాగ్రత్త! ఇది డబ్బు వచ్చే రిక్వెస్ట్ కాదు, మీ ఖాతా నుండి డబ్బు కట్ చేసే మోసం. ఎట్టి పరిస్థితుల్లోనూ UPI PIN ఎంటర్ చేయకండి!",
    "mr": "थांबा जी! सावध राहा! ही पैसे येण्याची नाही तर खात्यातून पैसे कापण्याची फसवणूक आहे. चुकूनही UPI पिन टाकू नका!",
    "kn": "ನಿಲ್ಲಿಸಿ! ಎಚ್ಚರ! ಇದು ಹಣ ಬರುವ ವಿನಂತಿಯಲ್ಲ, ನಿಮ್ಮ ಖಾತೆಯಿಂದ ಹಣ ಕದಿಯುವ ವಂಚನೆ. ಎಂದಿಗೂ UPI PIN ನಮೂದಿಸಬೇಡಿ!",
    "bn": "থামুন! সাবধান! এটি টাকা আসার নয়, আপনার অ্যাকাউন্ট থেকে টাকা কাটার প্রতারণা। ভুল করেও UPI PIN দেবেন না!",
    "gu": "થોભો! સાવધાન રહેજો! આ પૈસા આવવાની નહીં પણ ખાતામાંથી પૈસા કાપવાની છેતરપિંડી છે. ભૂલથી પણ UPI PIN નાખશો નહીં!",
    "ml": "നിൽക്കൂ! സൂക്ഷിക്കുക! ഇത് പണം വരാനുള്ളതല്ല, അക്കൗണ്ടിൽ നിന്ന് പണം തട്ടാനുള്ള തട്ടിപ്പാണ്. ഒരിക്കലും UPI PIN നൽകരുത്!",
    "en": "Stop and be careful! This is a fraud request to deduct money from your account, not to send you money. Never enter your UPI PIN to receive cash!",
}

MAB_EXPLANATIONS: Dict[str, str] = {
    "hinglish": "Ji, bank ne khate mein minimum balance kam hone par {amt} rupaye ka fine (MAB Penalty) kaata hai. Agar aap Zero-Balance Jan Dhan ya BSBDA khata rakhein toh yeh charge nahi lagega.",
    "hi": "जी, बैंक ने खाते में न्यूनतम बैलेंस कम होने पर {amt} रुपये का जुर्माना काटा है। जीरो-बैलेंस जन धन खाते में यह शुल्क नहीं लगता।",
    "ta": "வங்கியில் குறைந்தபட்ச இருப்பு இல்லாததால் {amt} ரூபாய் அபராதம் பிடித்தம் செய்யப்பட்டுள்ளது.",
    "te": "బ్యాంక్ ఖాతాలో కనీస బ్యాలెన్స్ లేకపోవడం వల్ల {amt} రూపాయలు జరిమానా కట్ అయింది.",
    "mr": "जी, बँक खात्यात किमान शिल्लक नसल्यामुळे {amt} रुपये दंड कापला गेला आहे.",
    "kn": "ಬ್ಯಾಂಕ್ ಖಾತೆಯಲ್ಲಿ ಕನಿಷ್ಠ ಬ್ಯಾಲೆನ್ಸ್ ಇಲ್ಲದ ಕಾರಣ {amt} ರೂಪಾಯಿ ದಂಡ ಕಡಿತವಾಗಿದೆ.",
    "bn": "ব্যাঙ্ক অ্যাকাউন্টে ন্যূনতম ব্যালেন্স না থাকায় {amt} টাকা জরিমানা কাটা হয়েছে।",
    "gu": "બેંક ખાતામાં મિનિમમ બેલેન્સ ઓછું હોવાથી {amt} રૂપિયા દંડ કપાયો છે.",
    "ml": "ബാങ്ക് അക്കൗണ്ടിൽ മിനിമം ബാലൻസ് ഇല്ലാത്തതിനാൽ {amt} രൂപ പിഴ ഈടാക്കിയിരിക്കുന്നു.",
    "en": "Your bank deducted {amt} rupees as a minimum average balance penalty. Switching to a zero-balance Jan Dhan or BSBDA account avoids this fee.",
}

CREDIT_EXPLANATIONS: Dict[str, str] = {
    "hinglish": "Badhai ho ji! Aapke bank khate mein {amt} rupaye UPI se jama hue hain.",
    "hi": "बधाई हो जी! आपके बैंक खाते में {amt} रुपये यूपीआई से जमा हुए हैं।",
    "ta": "நல்ல செய்தி! உங்கள் வங்கிக் கணக்கில் {amt} ரூபாய் UPI மூலம் வரவு வைக்கப்பட்டுள்ளது.",
    "te": "శుభవార్త అండీ! మీ బ్యాంక్ ఖాతాలోకి {amt} రూపాయలు UPI ద్వారా జమ అయ్యాయి.",
    "mr": "छान बातमी जी! तुमच्या बँक खात्यात {amt} रुपये UPI द्वारे जमा झाले आहेत.",
    "kn": "ಶುಭ ಸುದ್ದಿ! ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ಖಾತೆಗೆ {amt} ರೂಪಾಯಿ UPI ಮೂಲಕ ಜಮೆಯಾಗಿದೆ.",
    "bn": "সুখবর! আপনার ব্যাঙ্ক অ্যাকাউন্টে {amt} টাকা UPI-এর মাধ্যমে জমা হয়েছে।",
    "gu": "સારા સમાચાર! તમારા બેંક ખાતામાં {amt} રૂપિયા UPI દ્વારા જમા થયા છે.",
    "ml": "സന്തോഷവാർത്ത! നിങ്ങളുടെ ബാങ്ക് അക്കൗണ്ടിലേക്ക് {amt} രൂപ UPI വഴി ക്രെഡിറ്റ് ആയിട്ടുണ്ട്.",
    "en": "Good news! {amt} rupees have been credited to your bank account via UPI.",
}


def extract_amount(text: str) -> Optional[float]:
    cleaned = re.sub(r"(?<=\d),(?=\d)", "", text)
    m = re.search(r"(?:rs\.?|inr|₹)\s*(\d+(?:\.\d+)?)", cleaned, flags=re.IGNORECASE)
    if m:
        return float(m.group(1))
    m2 = re.search(r"(\d+(?:\.\d+)?)\s*(?:rs\.?|inr|rupaye)", cleaned, flags=re.IGNORECASE)
    if m2:
        return float(m2.group(1))
    nums = re.findall(r"\b(\d+(?:\.\d+)?)\b", cleaned)
    for n in nums:
        val = float(n)
        if val >= 10:
            return val
    return None


def _fmt_amt(val: Optional[float]) -> str:
    if val is None:
        return "0"
    if abs(val - round(val)) < 1e-6:
        return str(int(round(val)))
    return f"{val:.2f}".rstrip("0").rstrip(".")


def match_credit_to_due(
    sms_text: str,
    amount: Optional[float],
    dues: List[ClientDueSummary],
) -> Tuple[Optional[int], Optional[str], Optional[float]]:
    """Auto-match incoming UPI credit to an open client pending due."""
    if amount is None or amount <= 0:
        return None, None, None

    low = sms_text.lower()
    open_dues = [d for d in dues if d.net_pending > 0]

    # 1. Name + pending balance match
    for d in open_dues:
        tokens = [t for t in re.findall(r"[a-z0-9]+", d.client_name.lower()) if t not in ("ji", "flat")]
        if any(t in low for t in tokens):
            return d.card_id, d.client_name, d.net_pending

    # 2. Exact or near-exact amount match
    for d in open_dues:
        if abs(d.net_pending - amount) <= 5.0:
            return d.card_id, d.client_name, d.net_pending

    # 3. Single open due partial/full payment fallback if amount <= pending
    for d in open_dues:
        if abs(d.total_earnings - amount) <= 5.0:
            return d.card_id, d.client_name, d.net_pending

    return None, None, None


def analyze_bank_sms(
    sms_text: str,
    language: str,
    dues: List[ClientDueSummary],
    question: Optional[str] = None,
) -> Dict[str, object]:
    """
    Analyze Bank SMS/UPI notification:
    1) Detect UPI Collect Request / PIN scams immediately.
    2) Translate cryptic bank charges (MAB, NACH, SMS Chrg, IMPS).
    3) Detect incoming UPI credits and match against open client pending dues.
    """
    low = sms_text.lower()
    amount = extract_amount(sms_text)
    amt_str = _fmt_amt(amount)

    # 1. Scam Shield check (highest priority)
    is_scam = any(re.search(pat, low) for pat in SCAM_PATTERNS)
    if is_scam:
        warning = SCAM_WARNINGS.get(language, SCAM_WARNINGS["hinglish"])
        if amount:
            prefix = f"₹{amt_str} SCAM ALERT: "
        else:
            prefix = "SCAM ALERT: "
        return {
            "category": "scam",
            "amount": amount,
            "plain_summary": prefix + warning,
            "is_scam": True,
            "matched_card_id": None,
            "matched_client_name": None,
            "matched_pending_amount": None,
        }

    # 2. Cryptic Jargon Translation
    if any(k in low for k in ("mab", "min bal", "minimum balance", "amb chrg", "min. bal")):
        summary = MAB_EXPLANATIONS.get(language, MAB_EXPLANATIONS["hinglish"]).format(amt=amt_str)
        return {
            "category": "charge",
            "amount": amount,
            "plain_summary": summary,
            "is_scam": False,
            "matched_card_id": None,
            "matched_client_name": None,
            "matched_pending_amount": None,
        }

    if any(k in low for k in ("nach", "ecs", "auto-debit", "auto debit", "mandate debit")):
        summary = (
            f"Aapke khate se ₹{amt_str} automatic EMI/bill (NACH Auto-Debit) ke liye kate hain. Agar aapne koi loan ya SIP nahi lagaya, toh bank mein turant band karwayein."
            if language != "en"
            else f"₹{amt_str} was automatically debited via NACH/Auto-Debit (usually an EMI or recurring bill). Contact your bank if you did not authorize it."
        )
        return {
            "category": "charge",
            "amount": amount,
            "plain_summary": summary,
            "is_scam": False,
            "matched_card_id": None,
            "matched_client_name": None,
            "matched_pending_amount": None,
        }

    if any(k in low for k in ("sms chrg", "sms alert", "sms charge", "atm chrg", "excess atm")):
        summary = (
            f"Bank ne ₹{amt_str} SMS alert ya ATM charge kaata hai."
            if language != "en"
            else f"Your bank charged ₹{amt_str} for SMS alerts or extra ATM usage."
        )
        return {
            "category": "charge",
            "amount": amount,
            "plain_summary": summary,
            "is_scam": False,
            "matched_card_id": None,
            "matched_client_name": None,
            "matched_pending_amount": None,
        }

    # 3. Incoming Credit + Client Due Matching
    is_credit = any(re.search(pat, low) for pat in CREDIT_PATTERNS)
    if is_credit:
        card_id, client_name, pending = match_credit_to_due(sms_text, amount, dues)
        base_msg = CREDIT_EXPLANATIONS.get(language, CREDIT_EXPLANATIONS["hinglish"]).format(amt=amt_str)
        if client_name:
            match_note = (
                f" Yeh ₹{amt_str} {client_name} ke pending hisaab (₹{_fmt_amt(pending)}) se match karta hai!"
                if language != "en"
                else f" This matches {client_name}'s pending due (₹{_fmt_amt(pending)})!"
            )
            base_msg += match_note
        return {
            "category": "credit",
            "amount": amount,
            "plain_summary": base_msg,
            "is_scam": False,
            "matched_card_id": card_id,
            "matched_client_name": client_name,
            "matched_pending_amount": pending,
        }

    # 4. General Debit / Info
    if "debited" in low or "withdrawn" in low or "sent" in low:
        summary = (
            f"Aapke khate se ₹{amt_str} nikale/bheje gaye hain. Agar yeh aapne nahi kiya, toh bank helpline 1930 par call karein."
            if language != "en"
            else f"₹{amt_str} was debited from your account. If unauthorized, call cyber helpline 1930 immediately."
        )
        return {
            "category": "charge",
            "amount": amount,
            "plain_summary": summary,
            "is_scam": False,
            "matched_card_id": None,
            "matched_client_name": None,
            "matched_pending_amount": None,
        }

    summary = (
        f"Yeh ek bank soochna message hai (rakam: ₹{amt_str}). Ismein koi khatra nahi dikh raha."
        if language != "en"
        else f"This is an informational bank message (amount: ₹{amt_str}). No suspicious collect request detected."
    )
    if question:
        summary += f" (Sawaal: {question})"
    return {
        "category": "info",
        "amount": amount,
        "plain_summary": summary,
        "is_scam": False,
        "matched_card_id": None,
        "matched_client_name": None,
        "matched_pending_amount": None,
    }
