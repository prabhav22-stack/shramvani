from __future__ import annotations

import re
from typing import Dict, List, Optional, Tuple

from models import ClientDueSummary

SCAM_PATTERNS = (
    # 1. UPI Collect / Enter-PIN to receive cashback (tolerant of minor OCR spacing/l-i confusions)
    r"collect\s*request",
    r"up[il1]\s*collect",
    r"request\s*from",
    r"enter\s*(?:your\s*)?(?:up[il1]\s*)?p[il1]n",
    r"p[il1]n\s*to\s*receive",
    r"approve\s*mandate",
    r"cashback\s*request",
    r"pay\s*to\s*receive",
    r"scan\s*(?:qr|code)\s*to\s*receive",
    r"p[il1]n\s*daal",
    r"p[il1]n\s*dalo",
)

WRONG_CREDIT_REFUND_PATTERNS = (
    r"(?:wrongly|mistakenly|by\s+mistake|galti\s+se)\b[\s\S]{0,25}\b(?:credited|sent|send|transferred|bhej|aa\s+gaya)",
    r"(?:refund|return|wapas)\b[\s\S]{0,20}\b(?:back|to|this|my|number|upi|account|money|bhej|kar|kijiye)",
)

KYC_LINK_URGENCY_PATTERNS = (
    r"(?:kyc[\s-]*verify|kyc\s+(?:update|pending|expired|suspend|block))",
    r"(?:sim\s+(?:will\s+be\s+)?blocked|electricity\s+(?:will\s+be\s+)?(?:cut|disconnected)|power\s+disconnect|account\s+(?:will\s+be\s+)?blocked(?:\s+(?:today|tonight|soon))?)",
    r"(?:bit\.ly|tinyurl\.com|rb\.gy|t\.co|cutt\.ly|\.[a-z0-9-]+\.(?:xyz|top|tk|click|link))\b",
)

REMOTE_APP_SCAM_PATTERNS = (
    r"\b(?:anydesk|teamviewer|quicksupport|rustdesk)\b",
)

GOVT_SCHEME_LOTTERY_FEE_PATTERNS = (
    r"(?:pm[\s-]*kisan|e[\s-]*shram|eshram|lottery|prize\s+money|kbc)",
)

CREDIT_PATTERNS = (
    r"credited",
    r"received\s+(?:from|rs|inr|₹|[rf]\s*\d)",
    r"received\s+from",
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


NOT_BANK_EXPLANATIONS: Dict[str, str] = {
    "hinglish": "Yeh bank SMS ya UPI payment ka screenshot nahi lag raha hai. Kripya bank message ya UPI alert ki saaf photo upload karein.",
    "hi": "यह बैंक SMS या UPI का स्क्रीनशॉट नहीं लग रहा है। कृपया बैंक मैसेज या UPI पेमेंट की साफ फोटो अपलोड करें।",
    "ta": "இது வங்கி SMS அல்லது UPI பரிவர்த்தனை ஸ்கிரீன்ஷாட் போல் தெரியவில்லை. தெளிவான வங்கி செய்தி படத்தை பதிவேற்றவும்.",
    "te": "ఇది బ్యాంక్ SMS లేదా UPI స్క్రీన్‌షాట్‌లా కనిపించడం లేదు. దయచేసి బ్యాంక్ సందేశం యొక్క స్పష్టమైన ఫోటోను అప్‌లోడ్ చేయండి.",
    "mr": "हा बँक SMS किंवा UPI चा स्क्रीनशॉट वाटत नाही. कृपया बँक मेसेज किंवा UPI अलर्टचा स्पष्ट फोटो अपलोड करा.",
    "kn": "ಇದು ಬ್ಯಾಂಕ್ SMS ಅಥವಾ UPI ಸ್ಕ್ರೀನ್‌ಶಾಟ್‌ನಂತೆ ಕಾಣುತ್ತಿಲ್ಲ. ದಯವಿಟ್ಟು ಸ್ಪಷ್ಟವಾದ ಬ್ಯಾಂಕ್ ಸಂದೇಶದ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.",
    "bn": "এটি ব্যাঙ্ক SMS বা UPI পেমেন্টের স্ক্রিনশট বলে মনে হচ্ছে না। অনুগ্রহ করে ব্যাঙ্ক মেসেজের স্পষ্ট ছবি আপলোড করুন।",
    "gu": "આ બેંક SMS અથવા UPI નો સ્ક્રીનશૉટ લાગતો નથી. કૃપા કરીને બેંક મેસેજનો સ્પષ્ટ ફોટો અપલોડ કરો.",
    "ml": "ഇത് ബാങ്ക് SMS അല്ലെങ്കിൽ UPI സ്ക്രീൻഷോട്ട് ആയി തോന്നുന്നില്ല. വ്യക്തമായ ബാങ്ക് സന്ദേശത്തിന്റെ ഫോട്ടോ അപ്‌ലോഡ് ചെയ്യുക.",
    "en": "This doesn't look like a bank SMS or UPI screenshot. Please upload a clear screenshot of a bank message or UPI alert.",
}

BANK_SIGNAL_TOKENS = (
    "bank", "a/c", "acct", "account", "upi", "gpay", "google pay", "phonepe", "paytm", "bhim",
    "credited", "debited", "received", "received from", "paid to", "paid you", "payment successful",
    "transaction successful", "banking name", "request from", "enter upi pin",
    "balance", "bal", "inr", "rs.", "rs ", "₹", "imps", "neft", "rtgs", "nach", "mandate",
    "collect", "pin", "kyc", "penalty", "charge", "chrg", "mab", "txn", "utr",
    "sbi", "hdfc", "icici", "axis", "kotak", "pnb", "canara", "rupees", "rupaye",
    "anydesk", "teamviewer", "quicksupport", "rustdesk", "sim", "electricity", "pm-kisan",
    "pm kisan", "e-shram", "eshram", "lottery", "refund", "bit.ly", "tinyurl", "galti se", "@ybl", "@oksbi", "@okicici", "@paytm", "@ibl",
    "बैंक", "खाता", "यूपीआई", "पैसे", "रुपये",
)


def is_bank_or_upi_message(text: str) -> bool:
    """Return True only when the text contains genuine banking, UPI, or payment signals."""
    if not text or len(text.strip()) < 6:
        return False
    low = text.lower()
    for tok in BANK_SIGNAL_TOKENS:
        if tok.startswith("@") or tok in ("₹", "rs.", "rs ", "galti se", "बैंक", "खाता", "यूपीआई", "पैसे", "रुपये"):
            if tok in low:
                return True
        elif tok == "pin":
            if re.search(r"\b(?:upi\s*)?pin\b", low):
                return True
        else:
            if re.search(rf"\b{re.escape(tok)}\b", low) or (tok == "a/c" and "a/c" in low):
                return True
    return False


def extract_amount(text: str) -> Optional[float]:
    """Extract only genuine rupee transaction amounts while ignoring dates, times, years, and account suffixes."""
    cleaned = re.sub(r"(?<=\d),(?=\d)", "", text)
    # Remove calendar dates (27-11-2026, 26/11/26), times (08:28, 17:32:04), and masked account tokens (XX1234, X4821, *4567)
    scrubbed = re.sub(r"\b\d{1,2}[-/]\d{1,2}(?:[-/]\d{2,4})?\b", " ", cleaned)
    scrubbed = re.sub(r"\b\d{1,2}:\d{2}(?::\d{2})?\b", " ", scrubbed)
    scrubbed = re.sub(r"\b(?:x+|\*+)\s*\d{2,6}\b", " ", scrubbed, flags=re.IGNORECASE)
    # Remove 10+ digit UTR/phone numbers and standalone years (2020-2035)
    scrubbed = re.sub(r"\b\d{9,}\b", " ", scrubbed)
    scrubbed = re.sub(r"\b20[2-3]\d\b", " ", scrubbed)

    m = re.search(r"(?:rs\.?|inr|₹)\s*(\d+(?:\.\d{1,2})?)", scrubbed, flags=re.IGNORECASE)
    if m:
        return float(m.group(1))
    m2 = re.search(
        r"(\d+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|rupees|rupaye)",
        scrubbed,
        flags=re.IGNORECASE,
    )
    if m2:
        return float(m2.group(1))
    # Handle ₹ OCR misreads ('R630', 'F630', 'R 1,200') or GPay/PhonePe UI amounts near payment phrases
    m_ocr_sym = re.search(
        r"(?:paid\s+to|received\s+from|payment\s+successful|transaction\s+successful|request\s+from|banking\s+name)[\s\S]{0,40}?\b(?:₹|rs\.?|inr|[RF])\s*(\d+(?:\.\d{1,2})?)",
        scrubbed,
        flags=re.IGNORECASE,
    )
    if m_ocr_sym:
        return float(m_ocr_sym.group(1))
    m3 = re.search(
        r"(?:credited|debited|received|paid|penalty|charge|chrg|collect\s+request|amount|avl\s*bal|balance)\s*(?:by|of|for|is|:|-)?\s*(?:[RF]\s*)?(\d+(?:\.\d{1,2})?)",
        scrubbed,
        flags=re.IGNORECASE,
    )
    if m3:
        return float(m3.group(1))
    # Standalone OCR misread 'R630' / 'F1200' anywhere inside a confirmed bank/UPI message
    m4 = re.search(r"\b[RF](\d{2,6}(?:\.\d{1,2})?)\b", scrubbed)
    if m4:
        return float(m4.group(1))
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
    0) Reject non-bank/non-UPI screenshots cleanly with amount=None.
    1) Detect UPI Collect Request / PIN scams immediately.
    2) Translate cryptic bank charges (MAB, NACH, SMS Chrg, IMPS).
    3) Detect incoming UPI credits and match against open client pending dues.
    """
    if not is_bank_or_upi_message(sms_text):
        msg = NOT_BANK_EXPLANATIONS.get(language, NOT_BANK_EXPLANATIONS["hinglish"])
        sp_msg = NOT_BANK_EXPLANATIONS["hi"] if language == "hinglish" else msg
        return {
            "category": "not_bank",
            "amount": None,
            "plain_summary": msg,
            "speech_text": sp_msg,
            "is_scam": False,
            "matched_card_id": None,
            "matched_client_name": None,
            "matched_pending_amount": None,
        }

    low = sms_text.lower()
    amount = extract_amount(sms_text)
    amt_str = _fmt_amt(amount)

    # 1. Comprehensive 5-Family Scam Shield check (highest priority)
    has_collect_pin = any(re.search(pat, low) for pat in SCAM_PATTERNS)
    has_wrong_refund = any(re.search(pat, low) for pat in WRONG_CREDIT_REFUND_PATTERNS) and any(
        k in low for k in ("credit", "sent", "upi", "rs", "₹", "galti", "wrongly", "mistakenly")
    )
    has_kyc_urgency = any(re.search(pat, low) for pat in KYC_LINK_URGENCY_PATTERNS) and any(
        k in low for k in ("kyc", "block", "disconnect", "cut", "verify", "update", "http", "bit.ly", "tinyurl", ".xyz", ".top")
    )
    has_remote_app = any(re.search(pat, low) for pat in REMOTE_APP_SCAM_PATTERNS)
    has_govt_lottery_fee = any(re.search(pat, low) for pat in GOVT_SCHEME_LOTTERY_FEE_PATTERNS) and any(
        k in low for k in ("fee", "pay", "claim", "register", "registration", "rs", "₹", "inr", "upi")
    )
    is_scam = has_collect_pin or has_wrong_refund or has_kyc_urgency or has_remote_app or has_govt_lottery_fee

    if is_scam:
        if has_collect_pin:
            hi_detail = (
                f"रुको जी! सावधान रहिए! यह पैसे आने का नहीं, बल्कि आपके खाते से {amt_str} रुपये कटने का फ्रॉड रिक्वेस्ट है। "
                "भूलकर भी अपना UPI PIN मत डालिएगा!"
                if amount
                else SCAM_WARNINGS["hi"]
            )
            en_detail = SCAM_WARNINGS["en"]
        elif has_wrong_refund:
            hi_detail = "सावधान! 'गलती से पैसे आ गए वापस भेजें' एक आम यूपीआई ठगी है। अनजान नंबर पर पैसे वापस मत भेजें, बैंक या 1930 पर पूछें!"
            en_detail = "Warning! 'Wrongly credited, please refund' is a common UPI scam. Do not transfer money back to unknown numbers—check your real bank balance first!"
        elif has_remote_app:
            hi_detail = "खतरा! AnyDesk या स्क्रीन शेयरिंग ऐप कभी डाउनलोड न करें — ठग आपका पूरा बैंक खाता खाली कर सकते हैं! तुरंत 1930 पर कॉल करें।"
            en_detail = "Danger! Never install AnyDesk/TeamViewer/QuickSupport for support calls—scammers can control your phone and drain your bank account!"
        elif has_kyc_urgency:
            hi_detail = "रुको जी! KYC या बिजली/SIM बंद होने के डर वाले अनजान लिंक पर कभी क्लिक न करें और न UPI PIN डालें। यह फिशिंग फ्रॉड है!"
            en_detail = "Stop! Fake KYC/SIM block/electricity disconnection alerts with suspicious links are phishing traps. Never click or share OTP/UPI PIN!"
        else:
            hi_detail = "सावधान! PM-Kisan, e-Shram या लॉटरी के नाम पर कोई भी रजिस्ट्रेशन फीस मांगना 100% फ्रॉड है। एक रुपया भी मत भेजें!"
            en_detail = "Scam alert! Genuine government schemes (PM-Kisan/e-Shram) never charge UPI registration fees or offer lottery cash. Do not pay!"

        warning = hi_detail if language in ("hi", "hinglish") else (en_detail if language == "en" else SCAM_WARNINGS.get(language, SCAM_WARNINGS["hinglish"]))
        sp_warning = hi_detail if language in ("hi", "hinglish") else warning
        prefix = f"₹{amt_str} SCAM ALERT: " if amount else "SCAM ALERT: "
        plain_out = prefix + warning if not warning.startswith("रुको") or amount else warning
        return {
            "category": "scam",
            "amount": amount,
            "plain_summary": plain_out,
            "speech_text": sp_warning,
            "is_scam": True,
            "matched_card_id": None,
            "matched_client_name": None,
            "matched_pending_amount": None,
        }

    # 2. Cryptic Jargon Translation
    if any(k in low for k in ("mab", "min bal", "minimum balance", "amb chrg", "min. bal")):
        summary = MAB_EXPLANATIONS.get(language, MAB_EXPLANATIONS["hinglish"]).format(amt=amt_str)
        sp = (
            MAB_EXPLANATIONS["hi"].format(amt=amt_str)
            if language == "hinglish"
            else summary
        )
        return {
            "category": "charge",
            "amount": amount,
            "plain_summary": summary,
            "speech_text": sp,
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
        sp = (
            f"आपके खाते से {amt_str} रुपये ऑटोमैटिक ईएमआई या बिल के लिए कटे हैं। अगर आपने यह चालू नहीं किया है तो तुरंत बैंक से बंद करवाएं।"
            if language in ("hinglish", "hi")
            else summary
        )
        return {
            "category": "charge",
            "amount": amount,
            "plain_summary": summary,
            "speech_text": sp,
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
        sp = (
            f"बैंक ने {amt_str} रुपये एसएमएस अलर्ट या एटीएम चार्ज काटा है।"
            if language in ("hinglish", "hi")
            else summary
        )
        return {
            "category": "charge",
            "amount": amount,
            "plain_summary": summary,
            "speech_text": sp,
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
        sp_msg = (
            CREDIT_EXPLANATIONS["hi"].format(amt=amt_str)
            if language == "hinglish"
            else base_msg
        )
        if client_name:
            match_note = (
                f" Yeh ₹{amt_str} {client_name} ke pending hisaab (₹{_fmt_amt(pending)}) se match karta hai!"
                if language != "en"
                else f" This matches {client_name}'s pending due (₹{_fmt_amt(pending)})!"
            )
            sp_note = (
                f" यह {amt_str} रुपये {client_name} के बाकी हिसाब {_fmt_amt(pending)} रुपये से मैच करता है।"
                if language == "hinglish"
                else match_note
            )
            base_msg += match_note
            sp_msg += sp_note
        return {
            "category": "credit",
            "amount": amount,
            "plain_summary": base_msg,
            "speech_text": sp_msg,
            "is_scam": False,
            "matched_card_id": card_id,
            "matched_client_name": client_name,
            "matched_pending_amount": pending,
        }

    # 4. General Debit / Info
    if "debited" in low or "withdrawn" in low or "sent" in low:
        summary = (
            f"Aapke khate se ₹{amt_str} nikale gaye hain. Agar aapne khud nahi bheje, toh turant 1930 par call karein."
            if language != "en"
            else f"₹{amt_str} was debited from your account. If unauthorized, call cyber helpline 1930 immediately."
        )
        sp = (
            f"आपके खाते से {amt_str} रुपये निकाले या भेजे गए हैं। अगर यह आपने नहीं किया है तो हेल्पलाइन 1930 पर कॉल करें।"
            if language in ("hinglish", "hi")
            else summary
        )
        return {
            "category": "charge",
            "amount": amount,
            "plain_summary": summary,
            "speech_text": sp,
            "is_scam": False,
            "matched_card_id": None,
            "matched_client_name": None,
            "matched_pending_amount": None,
        }

    amt_clause_hinglish = f" (rakam: ₹{amt_str})" if amount is not None else ""
    amt_clause_en = f" (amount: ₹{amt_str})" if amount is not None else ""
    summary = (
        f"Yeh ek bank soochna message hai{amt_clause_hinglish}. Ismein koi khatra nahi dikh raha."
        if language != "en"
        else f"This is an informational bank message{amt_clause_en}. No suspicious collect request detected."
    )
    sp_amt = f" राशि {amt_str} रुपये है।" if (language in ("hinglish", "hi") and amount is not None) else ""
    sp = (
        f"यह एक बैंक सूचना संदेश है।{sp_amt} इसमें कोई खतरा नहीं दिख रहा।"
        if language in ("hinglish", "hi")
        else summary
    )
    if question:
        summary += f" ({question})"
    return {
        "category": "info",
        "amount": amount,
        "plain_summary": summary,
        "speech_text": sp,
        "is_scam": False,
        "matched_card_id": None,
        "matched_client_name": None,
        "matched_pending_amount": None,
    }
