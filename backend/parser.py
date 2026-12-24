from __future__ import annotations

from datetime import datetime, timedelta
import os
import re
from typing import Any, Dict, List, Optional, Tuple

import dateparser
from indic_transliteration import sanscript
from indic_transliteration.sanscript import transliterate
from rapidfuzz import fuzz
from domain_lexicon import LEXICON_TERMS, normalize_domain_words

from models import (
    ClientDueSummary,
    DisambiguationCandidate,
    LedgerEntryOut,
    LedgerItemDraft,
    SelfCorrectionItem,
    VoiceParseResponse,
    WorkCardDraft,
    WorkCardOut,
)

# Digit normalization for Devanagari, Gurmukhi, Bengali, Gujarati, & South Indian numerals
INDIC_DIGITS = str.maketrans(
    "०१२३४५६७८९௦௧௨௩௪௫௬௭௮௯౦౧౨౩౪౫౬౭౮౯೦೧೨೩೪೫೬೭೮೯০১২৩৪৫৬৭৮৯૦૧૨૩૪૫૬૭૮૯൦൧൨൩൪൫൬൭൮൯੦੧੨੩੪੫੬੭੮੯",
    "0123456789" * 8,
)

# Longest-first Devanagari & regional phrase normalization for Chrome live-mic STT
INDIC_PHRASE_MAP: List[Tuple[str, str]] = [
    # Common native-script date and attendance phrases. Normalize these before
    # transliteration so regional ASR variants reach the same intent rules.
    ("அரை நாள்", "half day"),
    ("இன்று", "aaj"),
    ("సగం రోజు", "half day"),
    ("ఈరోజు", "aaj"),
    ("अर्धा दिवस", "half day"),
    ("ಅರ್ಧ ದಿನ", "half day"),
    ("ಇಂದು", "aaj"),
    ("অর্ধেক দিন", "half day"),
    ("আজ", "aaj"),
    ("અડધો દિવસ", "half day"),
    ("આજે", "aaj"),
    ("അര ദിവസം", "half day"),
    ("ഇന്ന്", "aaj"),
    ("शर्मा इलेक्ट्रॉनिक्स", "Sharma Electronics"),
    ("फ्लैट 302", "Flat 302"),
    ("रमेश जी", "Ramesh ji"),
    ("शर्मा जी", "Sharma ji"),
    ("वर्मा जी", "Verma ji"),
    ("गुप्ता जी", "Gupta ji"),
    ("सुनील जी", "Sunil ji"),
    ("के यहाँ", "ke yahan"),
    ("के यहां", "ke yahan"),
    ("के घर", "ke ghar"),
    ("के पास", "ke paas"),
    ("का काम", "ka kaam"),
    ("की साइट", "ki site"),
    ("पूरा दिन", "full day"),
    ("पुरा दिन", "full day"),
    ("आधा दिन", "half day"),
    ("आधे दिन", "half day"),
    ("आधी दिन", "half day"),
    ("फुल डे", "full day"),
    ("हाफ डे", "half day"),
    ("गलती से", "galti se"),
    ("अरे नहीं", "nahi"),
    ("पेमेंट मिला", "payment mila"),
    ("मिल गया", "mil gaya"),
    ("दे दिया", "de diya"),
    ("ले लिया", "le liya"),
    ("शनिवार पेमेंट", "saturday payment"),
    ("रविवार छुट्टी", "sunday chhutti"),
    ("छुट्टी नहीं", "chhutti nahi"),
    ("प्रति दिन", "per day"),
    ("दे दिए", "de diye"),
    ("दे दिया", "de diya"),
    ("नया काम", "naya kaam"),
    ("फुल", "full"),
    ("हाफ", "half"),
]

INDIC_WORD_MAP: Dict[str, str] = {
    # Client / honorifics
    "रमेश": "Ramesh",
    "शर्मा": "Sharma",
    "वर्मा": "Verma",
    "गुप्ता": "Gupta",
    "सुनील": "Sunil",
    "राजू": "Raju",
    "अमित": "Amit",
    "इलेक्ट्रॉनिक्स": "Electronics",
    "फ्लैट": "Flat",
    "जी": "ji",
    # Fractions & multipliers
    "सवा": "sawa",
    "साढ़े": "saade",
    "साढे": "saade",
    "पौने": "paune",
    "डेढ़": "dedh",
    "डेढ": "dedh",
    "ढाई": "dhai",
    "आधा": "aadha",
    "हाजिरी": "hajiri",
    "हाज़िरी": "hajiri",
    "हजेरी": "hajiri",
    "हाज़री": "hajiri",
    "हज़ार": "hazaar",
    "हजार": "hazaar",
    "सौ": "sau",
    # Spoken numbers 0-90
    "शून्य": "shunya",
    "एक": "ek",
    "दो": "do",
    "तीन": "teen",
    "चार": "chaar",
    "पाँच": "paanch",
    "पांच": "paanch",
    "छह": "cheh",
    "छे": "cheh",
    "सात": "saat",
    "आठ": "aath",
    "नौ": "nau",
    "दस": "das",
    "ग्यारह": "gyarah",
    "बारह": "barah",
    "तेरह": "terah",
    "चौदह": "chaudah",
    "पंद्रह": "pandrah",
    "सोलह": "solah",
    "सत्रह": "satrah",
    "अठारह": "atharah",
    "उन्नीस": "unnis",
    "बीस": "bees",
    "पच्चीस": "pachees",
    "तीस": "tees",
    "चालीस": "chalis",
    "पचास": "pachas",
    "साठ": "saath",
    "सत्तर": "sattar",
    "अस्सी": "assi",
    "नब्बे": "nabbe",
    # Corrections
    "नहीं": "nahi",
    "नही": "nahin",
    "सॉरी": "sorry",
    "मतलब": "matlab",
    "गलत": "galat",
    # Intents, trades & parts
    "प्लंबिंग": "plumbing",
    "प्लंबर": "plumber",
    "नल": "nal",
    "पाइप": "pipe",
    "पेंटिंग": "painting",
    "पेंट": "paint",
    "पेंटर": "painter",
    "पुट्टी": "putty",
    "प्राइमर": "primer",
    "रंग": "rang",
    "ब्रश": "brush",
    "बिजली": "bijli",
    "इलेक्ट्रिकल": "electrical",
    "इलेक्ट्रीशियन": "electrician",
    "वायरिंग": "wiring",
    "तार": "wire",
    "स्विच": "switch",
    "बढ़ई": "carpentry",
    "लकड़ी": "lakdi",
    "राजमिस्त्री": "masonry",
    "मिस्त्री": "mistri",
    "सीमेंट": "cement",
    "ड्राइविंग": "driving",
    "ड्राइवर": "driver",
    "कमाई": "kamaai",
    "खर्ची": "kharchi",
    "खर्चा": "kharchi",
    "खर्च": "kharch",
    "एडवांस": "advance",
    "अग्रिम": "advance",
    "उधार": "udhaar",
    "लिया": "liya",
    "सामान": "samaan",
    "समान": "samaan",
    "खरीदा": "kharida",
    "खरीद": "kharida",
    "पेट्रोल": "petrol",
    "पार्किंग": "parking",
    "रोलर": "roller",
    "रेगमाल": "sandpaper",
    "हिसाब": "hisaab",
    "बिल": "bill",
    "रिमाइंडर": "reminder",
    "भेजो": "bhejo",
    "बनाओ": "banao",
    "बाकी": "baaki",
    "बकाया": "baaki",
    "कितना": "kitna",
    "हुआ": "hua",
    "छुट्टी": "chhutti",
    "संडे": "sunday",
    "मंडे": "monday",
    "सैटरडे": "saturday",
    "रविवार": "sunday",
    "शनिवार": "saturday",
    "पेमेंट": "payment",
    "सैलरी": "salary",
    "मंथली": "monthly",
    "वीकली": "weekly",
    "कार्ड": "card",
    "वर्क": "work",
    "डे": "day",
    "पेड": "paid",
    "रिसीव्ड": "received",
    "नो": "no",
    "यस": "yes",
    "ओके": "ok",
    "अर्जेंट": "urgent",
    "बैलेंस": "balance",
    "टोटल": "total",
    "चेक": "check",
    "मज़दूरी": "majduri",
    "मजदूरी": "majduri",
    "खरीदे": "kharida",
    "दिया": "diya",
    "दिए": "diye",
    "मिला": "mila",
    "मिले": "mile",
    "आए": "aaye",
    "आया": "aaya",
    "भेजना": "bhejo",
    "चाय": "chai",
    "नाश्ता": "nashta",
    "किराया": "kiraya",
    "बताओ": "batao",
    "नया": "naya",
    "ने": "ne",
    "कल": "kal",
    "परसों": "parso",
    "परसो": "parso",
    "मासिक": "monthly",
    "महीने": "monthly",
    "हफ्ते": "weekly",
    "साप्ताहिक": "weekly",
    "रोज़": "roz",
    "रोज": "roz",
    "दिहाड़ी": "dihadi",
    "काम": "kaam",
    "दिन": "din",
    "घंटे": "ghante",
    "घंटा": "ghanta",
    "ओवरटाइम": "overtime",
    "और": "aur",
    "तथा": "aur",
    "फिर": "aur",
    "रुपये": "rupaye",
    "रुपए": "rupaye",
    "रूपए": "rupaye",
    "रुपया": "rupaye",
    "आज": "aaj",
    "का": "ka",
    "के": "ke",
    "की": "ki",
    "से": "se",
    "को": "ko",
    # Common native-script durations, dates and transaction cues.
    "लाख": "lakh", "कमाए": "kamaya", "कमाये": "kamaya", "कमाई": "earnings",
    "இரண்டு": "2", "அரை": "half", "நாட்கள்": "day", "நேற்று": "yesterday",
    "மற்றும்": "and", "கொடுத்தார்": "paid", "வாங்கினேன்": "bought",
    "రెండు": "2", "సగం": "half", "రోజులు": "day", "నిన్న": "yesterday",
    "మరియు": "and", "అడ్వాన్స్": "advance", "ఇచ్చారు": "paid",
    "दोन": "2", "अर्धा": "half", "काल": "yesterday", "आणि": "and", "दिले": "paid",
    "ಎರಡು": "2", "ಅರ್ಧ": "half", "ನಿನ್ನೆ": "yesterday", "ಮತ್ತು": "and",
    "ದಿನಗಳು": "day", "ಮುಂಗಡ": "advance", "ಕೊಟ್ಟರು": "paid",
    "দুই": "2", "আধা": "half", "দিন": "day", "গতকাল": "yesterday",
    "এবং": "and", "দিয়েছেন": "paid",
    "બે": "2", "અડધો": "half", "દિવસ": "day", "ગઈકાલે": "yesterday",
    "અને": "and", "આપ્યા": "paid",
    "രണ്ട്": "2", "അര": "half", "ഇന്നലെ": "yesterday", "കൂടാതെ": "and",
    "അഡ്വാൻസ്": "advance", "തന്നു": "paid",
    # High-frequency regional terms (Tamil, Telugu, Marathi, Kannada, Bengali, Gujarati, Malayalam)
    "முன்பணம்": "advance",
    "வேலை": "velai",
    "நாள்": "naal",
    "கணக்கு": "kanakku",
    "இல்லை": "illai",
    "రోజు": "roju",
    "పని": "pani",
    "లెక్క": "lekka",
    "కాదు": "kadu",
    "उचल": "uchal",
    "हिशोब": "hisaab",
    "दिवस": "divas",
    "ಕೆಲಸ": "kelsa",
    "ದಿನ": "din",
    "অ্যাডভান্স": "advance",
    "কাজ": "kaj",
    "ઉપાડ": "upad",
    "કામ": "kaam",
    "ദിവസം": "din",
    "ജോലി": "joli",
}

_DEVA_CONSONANTS: Dict[str, str] = {
    "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "च": "ch", "छ": "chh",
    "ज": "j", "झ": "jh", "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
    "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
    "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
    "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh", "ष": "sh", "स": "s", "ह": "h",
    "ड़": "d", "ढ़": "dh", "क़": "q", "ख़": "kh", "ग़": "g", "ज़": "z", "फ़": "f",
}
_DEVA_VOWELS: Dict[str, str] = {
    "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo",
    "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au",
}
_DEVA_MATRAS: Dict[str, str] = {
    "ा": "a", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo",
    "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "्": "", "ं": "n", "ँ": "n",
}


_INDIC_SCRIPT_BLOCKS: List[Tuple[re.Pattern[str], str]] = [
    (re.compile(r"[\u0900-\u097F]+"), sanscript.DEVANAGARI),
    (re.compile(r"[\u0B80-\u0BFF]+"), sanscript.TAMIL),
    (re.compile(r"[\u0C00-\u0C7F]+"), sanscript.TELUGU),
    (re.compile(r"[\u0C80-\u0CFF]+"), sanscript.KANNADA),
    (re.compile(r"[\u0980-\u09FF]+"), sanscript.BENGALI),
    (re.compile(r"[\u0A80-\u0AFF]+"), sanscript.GUJARATI),
    (re.compile(r"[\u0D00-\u0D7F]+"), sanscript.MALAYALAM),
]


_LONG_INDIC_MATRAS = set("ाीूेैोौாீூேைோௌાીૂેૈોૌಾೀೂೇೈೋೌാീൂേൈോൗ")


def _normalize_itrans_latin(latin: str, orig_indic: str = "") -> str:
    """Clean ITRANS markers (aa->a, ii->i, uu->u, .n/M/~n->n, trailing schwa) into natural phonetic Latin."""
    out = latin.replace("aa", "a").replace("ii", "i").replace("uu", "u")
    out = out.replace("ee", "e").replace("oo", "o")
    out = out.replace("~n", "n").replace("N^", "n").replace(".n", "n").replace(".m", "n")
    out = out.replace("ph", "f")
    out = re.sub(r"M\b", "n", out)
    out = re.sub(r"\.h", "", out)
    out = out.replace("A", "a").replace("I", "i").replace("U", "u").replace("Sh", "sh").replace("Ch", "ch")
    out = out.lower()
    out = re.sub(r"[^a-z0-9]", "", out)
    # Hindi/Indic schwa deletion: if original Indic word didn't end in an explicit vowel matra, strip trailing 'a'
    if orig_indic:
        last_ch = orig_indic[-1]
        if last_ch not in _LONG_INDIC_MATRAS and len(out) >= 4 and out.endswith("a"):
            out = out[:-1]
    else:
        out = re.sub(r"\b([a-z]{3,}sh)a\b", r"\1", out)
    return out


def transliterate_indic_to_latin(text: str) -> str:
    """
    Auto-detect Devanagari, Tamil, Telugu, Kannada, Bengali, Gujarati, and Malayalam spans
    and transliterate them into clean phonetic Latin while normalizing Indian numerals to ASCII 0-9.
    """
    if not text:
        return ""
    out = text.translate(INDIC_DIGITS)
    out = re.sub(r"(?<=\d),(?=\d)", "", out)
    for rx, script_name in _INDIC_SCRIPT_BLOCKS:
        def _repl(m: re.Match[str], sc: str = script_name) -> str:
            span = m.group(0).strip("।॥")
            if not span:
                return ""
            try:
                raw_lat = transliterate(span, sc, sanscript.ITRANS)
                return _normalize_itrans_latin(raw_lat, span)
            except Exception:
                return span
        out = rx.sub(_repl, out)
    return re.sub(r"\s+", " ", out).strip()


def normalize_indic_script_to_tokens(text: str) -> str:
    """Normalize Devanagari / regional Chrome STT transcripts into clean parser tokens before number/client/intent parsing."""
    if not text:
        return ""
    out = text.translate(INDIC_DIGITS)
    out = re.sub(r"(?<=\d),(?=\d)", "", out)
    # Apply longest-first multi-word phrase replacements cleanly
    for src, dst in INDIC_PHRASE_MAP:
        out = out.replace(src, f" {dst} ")

    # Map known regional words and transliterate ANY remaining Indic script tokens via indic-transliteration
    tokens = re.findall(r"(?:[^\s,.;:!?…]|(?<=\d)\.(?=\d))+|[,.;:!?…]+", out)
    mapped: List[str] = []
    for tok in tokens:
        clean_tok = tok.strip("।॥")
        if tok in INDIC_WORD_MAP:
            mapped.append(INDIC_WORD_MAP[tok])
        elif clean_tok in INDIC_WORD_MAP:
            mapped.append(INDIC_WORD_MAP[clean_tok])
        elif any(rx.search(tok) for rx, _ in _INDIC_SCRIPT_BLOCKS):
            if clean_tok:
                mapped.append(transliterate_indic_to_latin(clean_tok).capitalize())
        else:
            mapped.append(tok)

    rebuilt = ""
    for tok in mapped:
        if re.match(r"^[,.;:!?…]+$", tok):
            rebuilt += tok
        elif rebuilt == "":
            rebuilt = tok
        else:
            rebuilt += " " + tok
    return re.sub(r"\s+", " ", rebuilt).strip()

UNIT_WORDS: Dict[str, float] = {
    "zero": 0,
    "shunya": 0,
    "ek": 1,
    "one": 1,
    "ondu": 1,
    "onnu": 1,
    "oka": 1,
    "do": 2,
    "two": 2,
    "eradu": 2,
    "rendu": 2,
    "dui": 2,
    "teen": 3,
    "tin": 3,
    "three": 3,
    "muru": 3,
    "munru": 3,
    "chaar": 4,
    "char": 4,
    "four": 4,
    "nalku": 4,
    "naalu": 4,
    "paanch": 5,
    "panch": 5,
    "five": 5,
    "aidu": 5,
    "anju": 5,
    "cheh": 6,
    "chhe": 6,
    "che": 6,
    "six": 6,
    "aaru": 6,
    "saat": 7,
    "sat": 7,
    "seven": 7,
    "elu": 7,
    "ezhu": 7,
    "aath": 8,
    "ath": 8,
    "eight": 8,
    "entu": 8,
    "ettu": 8,
    "nau": 9,
    "nine": 9,
    "ombattu": 9,
    "onpathu": 9,
    "das": 10,
    "ten": 10,
    "hattu": 10,
    "pathu": 10,
    "gyarah": 11,
    "eleven": 11,
    "barah": 12,
    "twelve": 12,
    "terah": 13,
    "thirteen": 13,
    "chaudah": 14,
    "fourteen": 14,
    "pandrah": 15,
    "fifteen": 15,
    "solah": 16,
    "sixteen": 16,
    "satrah": 17,
    "seventeen": 17,
    "atharah": 18,
    "eighteen": 18,
    "unnis": 19,
    "nineteen": 19,
    "bees": 20,
    "twenty": 20,
    "pachees": 25,
    "pachis": 25,
    "tees": 30,
    "thirty": 30,
    "chalis": 40,
    "chaalis": 40,
    "forty": 40,
    "pachas": 50,
    "pachaas": 50,
    "fifty": 50,
    "saath": 60,
    "sixty": 60,
    "sattar": 70,
    "seventy": 70,
    "assi": 80,
    "eighty": 80,
    "nabbe": 90,
    "ninety": 90,
}

# Words like "do" and "saath" are ambiguous in Hindi ("bhej do", "mere saath")
AMBIGUOUS_UNIT_WORDS = {"do", "saath", "char"}

MULTIPLIER_WORDS: Dict[str, float] = {
    "sau": 100,
    "so": 100,
    "hundred": 100,
    "hazaar": 1000,
    "hajar": 1000,
    "hazar": 1000,
    "thousand": 1000,
    "lakh": 100000,
    "lac": 100000,
}

FRACTION_STANDALONES: Dict[str, float] = {
    "aadha": 0.5,
    "adha": 0.5,
    "half": 0.5,
    "ara": 0.5,
    "arai": 0.5,
    "dedh": 1.5,
    "deed": 1.5,
    "dhai": 2.5,
    "adhaai": 2.5,
}

CORRECTION_WORDS = (
    "nahi",
    "nahin",
    "sorry",
    "matlab",
    "galti se",
    "illai",
    "illa",
    "kadu",
    "kaadu",
    "no",
    "actually",
    "correction",
    "oops",
    "galat",
)

TRADE_KEYWORDS: List[Tuple[Tuple[str, ...], str]] = [
    (("plumbing", "plumber", "nal", "pipe", "taps", "bathroom", "tanki"), "Plumbing"),
    (("painting", "paint", "painter", "putty", "primer", "distemper", "rang", "brush"), "Painting"),
    (("electrical", "electric", "electrician", "wiring", "bijli", "mcb", "switch", "fan", "ac", "capacitor"), "Electrical"),
    (("carpentry", "carpenter", "lakdi", "wood", "door", "furniture", "ply"), "Carpentry"),
    (("masonry", "mistri", "mason", "cement", "brick", "wall", "plaster", "tiles"), "Masonry"),
    (("driving", "driver", "gaadi", "car", "tempo", "delivery"), "Driving"),
    (("cleaning", "domestic", "maid", "jhadoo", "pocha", "bartan"), "Domestic Help"),
]

PART_ITEM_KEYWORDS = (
    "brush",
    "pipe",
    "wire",
    "cable",
    "capacitor",
    "paint",
    "primer",
    "samaan",
    "saman",
    "parts",
    "part",
    "hardware",
    "petrol",
    "fuel",
    "parking",
    "auto",
    "kiraya",
    "tea",
    "chai",
    "lunch",
    "nashta",
    "tape",
    "screw",
    "switch",
    "mcb",
    "putty",
    "roller",
    "sandpaper",
    "oil",
    "cement",
    "material",
    "kharida",
    "kharid",
    "kharch",
    "bought",
    "spent",
    "expense",
    "saaman",
    "saamaan",
)

PAYMENT_KEYWORDS = (
    "paid me",
    "paid",
    "payment mila",
    "mil gaya",
    "de diya",
    "de diye",
    "diya",
    "diye",
    "mila",
    "mile",
    "received",
    "got",
    "vasool",
)

ADVANCE_KEYWORDS = (
    "kharchi",
    "advance",
    "udhaar",
    "udhar",
    "munpanam",
    "peshgi",
    "uchal",
    "upad",
    "cash liya",
    "le liya",
    "liya",
)

EARNING_KEYWORDS = (
    "kaam",
    "kam",
    "work",
    "worked",
    "earned",
    "earning",
    "din",
    "day",
    "days",
    "full day",
    "half day",
    "dihadi",
    "majduri",
    "overtime",
    "ghante",
    "ghanta",
    "hour",
    "hours",
    "hr",
    "hrs",
    "naal",
    "roju",
    "divas",
    "velai",
    "pani",
    "kelsa",
    "kaj",
    "joli",
    "काम",
    "दिन",
    "दिहाड़ी",
    "hajiri",
    "hazri",
    "haazri",
    "attendance",
)

SETTLEMENT_KEYWORDS = (
    "hisaab",
    "hisab",
    "bill",
    "reminder",
    "baaki bhejo",
    "baki bhejo",
    "baaki",
    "kanakku",
    "lekka",
    "kitna hua",
    "kitna baaki",
    "total due",
    "settlement",
    "whatsapp",
    "हिसाब",
    "बिल",
)

CREATE_CARD_KEYWORDS = (
    "roz",
    "per day",
    "daily rate",
    "daily",
    "chhutti",
    "chutti",
    "leave",
    "payment",
    "payout",
    "weekly",
    "monthly",
    "saturday",
    "sunday",
    "velai",
    "kelsa",
)

QUERY_TRIGGER_WORDS = (
    "kitna",
    "baaki",
    "hisaab",
    "total",
    "balance",
    "bacha",
    "kamaya",
    "aaj",
    "mahine",
    "due",
    "pending",
    "कितना",
    "बाकी",
    "हिसाब",
    "आज",
)

QUERY_QUESTION_WORDS = (
    "kitna",
    "baaki",
    "balance",
    "bacha",
    "kamaya",
    "due",
    "pending",
    "total",
    "mahine",
    "earned",
    "earn",
    "earnings",
    "dues",
    "hisaab hai",
    "hisaab bata",
    "hisaab batao",
    "कितना",
    "कितनी",
    "कमाई",
)

SETTLEMENT_ACTION_CUES = (
    "bill",
    "reminder",
    "bhejo",
    "dikhao",
    "banao",
    "whatsapp",
    "send",
    "receipt",
)

HONORIFICS = {"ji", "jee", "bhai", "sir", "madam", "uncle", "aunty", "anna", "garu", "gaaru", "dada"}


def _format_num(val: float) -> str:
    if abs(val - round(val)) < 1e-6:
        return str(int(round(val)))
    return f"{val:.2f}".rstrip("0").rstrip(".")


def normalize_indian_numbers(text: str) -> str:
    """
    Convert Indian spoken number words, fractions (aadha, dedh, dhai, saade, paune, sawa),
    and multipliers (sau, hazaar) into exact numeric tokens.
    """
    cleaned = normalize_domain_words(normalize_indic_script_to_tokens(text))
    # Remove commas inside numbers like 4,500 -> 4500 and currency slash suffix 600/- -> 600
    cleaned = re.sub(r"(?<=\d),(?=\d)", "", cleaned)
    cleaned = re.sub(r"(\d+(?:\.\d+)?)\s*/-", r"\1", cleaned)
    # Keep conjunctions between number words inside the price, but preserve intent boundaries.
    cleaned = re.sub(r"\b(\d+(?:\.\d+)?)k\b", r"\1 thousand", cleaned, flags=re.I)
    cleaned = re.sub(r"\b(hundred|thousand|lakh) and (?=one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)", r"\1 ", cleaned, flags=re.I)
    cleaned = re.sub(r"\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -](one|two|three|four|five|six|seven|eight|nine)\b",
                     lambda m: str(UNIT_WORDS[m[1].lower()] + UNIT_WORDS[m[2].lower()]), cleaned, flags=re.I)
    cleaned = re.sub(r"\b(one|two|three|four|five|six|seven|eight|nine|\d+) and (?:a )?half\b",
                     lambda m: f"{UNIT_WORDS.get(m[1].lower(), m[1])}.5", cleaned, flags=re.I)
    cleaned = re.sub(r"\b(?:an?|ek) (hundred|thousand|lakh)\b", r"1 \1", cleaned, flags=re.I)
    # English spoken fractions & shorthand prices ("one and a half" -> 1.5, "six fifty" -> 650)
    cleaned = re.sub(r"\bone\s+and\s+a\s+half\b", "1.5", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\btwo\s+and\s+a\s+half\b", "2.5", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\bhalf\s+a\s+day\b", "0.5 day", cleaned, flags=re.IGNORECASE)
    _EN_HUNDRED_SHORT = {
        "one": "1", "two": "2", "three": "3", "four": "4",
        "five": "5", "six": "6", "seven": "7", "eight": "8", "nine": "9",
    }
    for _w, _d in _EN_HUNDRED_SHORT.items():
        cleaned = re.sub(rf"\b{_w}\s+fifty\b", f"{_d}50", cleaned, flags=re.IGNORECASE)
    # Normalize Rs./₹ prefix spacing and spaced digits near rupee unit ("6 50 rupaye" -> "650 rupaye")
    cleaned = re.sub(r"[₹]\s*(\d+(?:\.\d+)?)", r"\1", cleaned)
    cleaned = re.sub(r"\b(?:rs\.?|inr)\s*(\d+(?:\.\d+)?)", r"\1", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(
        r"\b(\d)\s+(\d{2,3})\b(?=\s*(?:rupaye|rupee|rupees|rs|inr|रुपये))",
        r"\1\2",
        cleaned,
        flags=re.IGNORECASE,
    )

    # Tokenize keeping punctuation attached separately so positions stay clean
    tokens = re.findall(r"[A-Za-z0-9_.']+|[^\sA-Za-z0-9_.']+", cleaned)
    out: List[str] = []
    i = 0
    n = len(tokens)

    def is_word(idx: int) -> bool:
        return 0 <= idx < n and bool(re.match(r"^[A-Za-z0-9_.']+$", tokens[idx]))

    def low(idx: int) -> str:
        return tokens[idx].lower() if 0 <= idx < n else ""

    def parse_simple_num(tok: str) -> Optional[float]:
        tl = tok.lower()
        if re.match(r"^\d+(?:\.\d+)?$", tl):
            return float(tl)
        if tl in UNIT_WORDS:
            return float(UNIT_WORDS[tl])
        return None

    while i < n:
        w = low(i)

        # Case 1: saade / sadhe / sade + <num> [multiplier]
        if w in ("saade", "sadhe", "sade") and i + 1 < n:
            base = parse_simple_num(tokens[i + 1])
            if base is not None:
                val = base + 0.5
                consumed = 2
                if i + 2 < n and low(i + 2) in MULTIPLIER_WORDS:
                    val *= MULTIPLIER_WORDS[low(i + 2)]
                    consumed = 3
                    # Handle trailing tens/units e.g. "saade do hazaar pachas"
                    if i + 3 < n and low(i + 3) in UNIT_WORDS and low(i + 3) not in AMBIGUOUS_UNIT_WORDS:
                        val += UNIT_WORDS[low(i + 3)]
                        consumed = 4
                out.append(_format_num(val))
                i += consumed
                continue

        # Case 2: paune / pune + (<num> | sau | hazaar) [multiplier]
        if w in ("paune", "pune") and i + 1 < n:
            nxt = low(i + 1)
            if nxt in MULTIPLIER_WORDS:
                val = 0.75 * MULTIPLIER_WORDS[nxt]
                out.append(_format_num(val))
                i += 2
                continue
            base = parse_simple_num(tokens[i + 1])
            if base is not None:
                val = max(0.0, base - 0.25)
                consumed = 2
                if i + 2 < n and low(i + 2) in MULTIPLIER_WORDS:
                    val *= MULTIPLIER_WORDS[low(i + 2)]
                    consumed = 3
                out.append(_format_num(val))
                i += consumed
                continue

        # Case 3: sawa + (<num> | sau | hazaar) [multiplier]
        if w in ("sawa", "savva") and i + 1 < n:
            nxt = low(i + 1)
            if nxt in MULTIPLIER_WORDS:
                val = 1.25 * MULTIPLIER_WORDS[nxt]
                out.append(_format_num(val))
                i += 2
                continue
            base = parse_simple_num(tokens[i + 1])
            if base is not None:
                val = base + 0.25
                consumed = 2
                if i + 2 < n and low(i + 2) in MULTIPLIER_WORDS:
                    val *= MULTIPLIER_WORDS[low(i + 2)]
                    consumed = 3
                out.append(_format_num(val))
                i += consumed
                continue

        # Case 4: standalone fractions (aadha, dedh, dhai) + optional multiplier
        if w in FRACTION_STANDALONES:
            val = FRACTION_STANDALONES[w]
            consumed = 1
            if i + 1 < n and low(i + 1) in MULTIPLIER_WORDS:
                val *= MULTIPLIER_WORDS[low(i + 1)]
                consumed = 2
            out.append(_format_num(val))
            i += consumed
            continue

        # Case 5: number + multiplier chains (e.g., "paanch sau", "do sau assi", "ek hazaar do sau")
        base = parse_simple_num(tokens[i])
        if base is not None:
            # Guard ambiguous words like "do" / "saath" when used as verbs/prepositions
            if w in AMBIGUOUS_UNIT_WORDS:
                prev_w = low(i - 1)
                next_w = low(i + 1)
                verb_preceders = {"bhej", "kar", "de", "likh", "bana", "bata", "daal", "rakh", "mere", "unke", "iske"}
                numeric_followers = set(MULTIPLIER_WORDS.keys()) | {
                    "din",
                    "day",
                    "days",
                    "ghante",
                    "ghanta",
                    "hour",
                    "hours",
                    "rupaye",
                    "rupee",
                    "rupees",
                    "rs",
                    "ka",
                    "ke",
                }
                if prev_w in verb_preceders or next_w not in numeric_followers:
                    out.append(tokens[i])
                    i += 1
                    continue

            total = 0.0
            current = base
            j = i + 1
            used_multiplier = False
            while j < n:
                nw = low(j)
                if nw in MULTIPLIER_WORDS:
                    current *= MULTIPLIER_WORDS[nw]
                    total += current
                    current = 0.0
                    used_multiplier = True
                    j += 1
                    # Check if another number follows (e.g., "do sau assi" or "ek hazaar do sau")
                    if j < n:
                        next_num = parse_simple_num(tokens[j])
                        if next_num is not None and (
                            low(j) not in ("do", "saath") or low(j + 1) in MULTIPLIER_WORDS
                        ):
                            current = next_num
                            j += 1
                            continue
                    break
                else:
                    break

            if used_multiplier:
                total += current
                out.append(_format_num(total))
                i = j
                continue
            else:
                out.append(_format_num(base))
                i += 1
                continue

        out.append(tokens[i])
        i += 1

    # Reconstruct string cleanly without ugly space before punctuation
    rebuilt = ""
    for tok in out:
        if re.match(r"^[,.;:!?]+$", tok):
            rebuilt += tok
        elif rebuilt == "":
            rebuilt = tok
        else:
            rebuilt += " " + tok
    return rebuilt


def extract_self_corrections(text: str) -> Tuple[str, List[SelfCorrectionItem]]:
    """
    Detect mid-sentence corrections like '500... nahi 600' or '1.5... sorry 2.5'
    and return (corrected_text, list_of_correction_diffs).
    """
    corr_pattern = "|".join(re.escape(w) for w in CORRECTION_WORDS)
    pattern = re.compile(
        rf"(\d+(?:\.\d+)?)\s*(?:[.,;!?…]+|\s+(?:rupaye|rs|din|day|ka|ke)?)*\s*\b(?:{corr_pattern})\b(?:\s+(?:actually|matlab|nahi|sorry|sirf|only))*\s*(\d+(?:\.\d+)?)",
        flags=re.IGNORECASE,
    )
    corrections: List[SelfCorrectionItem] = []

    def _repl(match: re.Match[str]) -> str:
        orig = float(match.group(1))
        corr = float(match.group(2))
        corrections.append(SelfCorrectionItem(original=orig, corrected=corr))
        return match.group(2)

    prev = text
    for _ in range(4):
        updated = pattern.sub(_repl, prev)
        if updated == prev:
            break
        prev = updated
    return prev, corrections


def apply_self_corrections(text: str) -> str:
    """
    Detect mid-sentence corrections like '500... nahi 600' or '1.5... sorry 2.5'
    and replace the preceding number with the corrected number.
    """
    corrected, _ = extract_self_corrections(text)
    return corrected


def is_noise_or_empty(transcript: str) -> bool:
    stripped = re.sub(r"[\s.,!?;:\-…'\"]+", "", transcript)
    if len(stripped) < 4:
        return True
    # Repeated single character or pure filler words
    if len(set(stripped.lower())) <= 1:
        return True
    fillers = {"uhh", "uhhh", "umm", "ummm", "hmm", "hmmm", "aaa", "test", "hello", "helloo"}
    if stripped.lower() in fillers:
        return True
    return False


def _phonetic_key(token: str) -> str:
    """Normalize common Indian English / Hindi spelling variants for fuzzy phonetic matching."""
    t = token.lower().strip()
    t = t.replace("sh", "s").replace("ph", "f").replace("v", "w").replace("ee", "i").replace("oo", "u")
    # Collapse repeated adjacent consonants/vowels (rammeshh -> rames)
    t = re.sub(r"(.)\1+", r"\1", t)
    return t


def _clean_name_tokens(name: str) -> List[str]:
    tokens = re.findall(r"[a-z0-9]+", name.lower())
    return [t for t in tokens if t not in HONORIFICS and len(t) > 1]


def match_work_cards(text: str, cards: List[WorkCardOut]) -> List[WorkCardOut]:
    """
    Find all work cards matching the client name mentioned in the transcript.
    Uses exact/substring matching plus indic-transliteration + rapidfuzz fuzzy matching (>= 78).
    """
    latin_text = transliterate_indic_to_latin(text)
    lower = latin_text.lower()
    text_words = re.findall(r"[a-z0-9]+", lower)
    exact_matches: List[WorkCardOut] = []
    partial_matches: List[WorkCardOut] = []

    def _token_matches_text(card_tok: str) -> bool:
        if card_tok.isdigit():
            return card_tok in text_words
        if re.search(rf"\b{re.escape(card_tok)}\b", lower):
            return True
        if any(w == f"{card_tok}ji" or (w.startswith(card_tok) and len(card_tok) >= 4) for w in text_words):
            return True
        c_phon = _phonetic_key(card_tok)
        for w in text_words:
            if w in HONORIFICS or len(w) < 3:
                continue
            w_clean = w[:-2] if (len(w) > 4 and w.endswith("ji")) else w
            if _phonetic_key(w_clean) == c_phon and abs(len(w_clean) - len(card_tok)) <= 2:
                return True
            if len(card_tok) >= 5 and len(w_clean) >= 5:
                if (
                    fuzz.ratio(card_tok, w_clean) >= 80
                    or (c_phon and _phonetic_key(w_clean) and fuzz.ratio(c_phon, _phonetic_key(w_clean)) >= 84)
                ):
                    return True
        return False

    for card in cards:
        cname_low = transliterate_indic_to_latin(card.client_name).lower()
        if cname_low and re.search(rf"\b{re.escape(cname_low)}\b", lower):
            exact_matches.append(card)
            continue

        core_tokens = _clean_name_tokens(cname_low)
        matched_tokens = [tok for tok in core_tokens if _token_matches_text(tok)]
        if len(matched_tokens) == len(core_tokens) and len(core_tokens) > 0:
            exact_matches.append(card)
        elif any(not tok.isdigit() for tok in matched_tokens):
            partial_matches.append(card)

    if len(exact_matches) == 1 and not partial_matches:
        return exact_matches
    if len(exact_matches) == 1 and partial_matches:
        return exact_matches
    if len(exact_matches) > 1:
        return exact_matches
    return partial_matches


def _detect_trade(text: str) -> str:
    lower = text.lower()
    for keywords, trade in TRADE_KEYWORDS:
        if any(re.search(rf"\b{re.escape(k)}\b", lower) for k in keywords):
            return trade
    return "General Work"


def _extract_client_name_for_new_card(text: str) -> str:
    # Names are commonly spoken before or after "new card" language. Check
    # explicit name markers first, then the familiar client-location phrasing.
    stop_words = {
        "plumbing", "plumber", "electrical", "electrician", "painting", "painter",
        "masonry", "mason", "carpentry", "carpenter", "driver", "daily", "rate",
        "roz", "per", "day", "payment", "saturday", "sunday", "chhutti", "leave",
        "work", "card", "client", "kaam", "banao", "create", "new", "naya", "for", "with",
        "spent", "took", "today", "aaj", "worked", "earned", "bought", "paid",
        "petrol", "full", "day", "advance", "kharchi", "kharch", "liya", "diya",
    }
    patterns = (
        r"\b(?:for|client\s+(?:named|name)?)\s+([A-Za-z][A-Za-z0-9]*(?:\s+ji)?)\b",
        r"\b([A-Za-z][A-Za-z0-9]*(?:\s+ji)?)\s+(?:ke\s+ghar|ke\s+yahan|ke\s+paas|ka\s+(?:naya\s+)?kaam|ki\s+site|site|client)\b",
        r"\b(?:naya|new)\s+(?:(?:work|kaam)\s+card|card|client)\s+(?:(?:banao|create|add|for|ke\s+liye)\s+)?([A-Za-z][A-Za-z0-9]*(?:\s+ji)?)\b",
    )
    for pattern in patterns:
        match = re.search(pattern, text, flags=re.IGNORECASE)
        if match:
            raw = match.group(1).strip()
            if raw.split()[0].lower() in stop_words:
                continue
            return re.sub(
                r"\b([A-Za-z][A-Za-z0-9]*)\b",
                lambda m: "ji" if m.group(1).lower() == "ji" else m.group(1).capitalize(),
                raw,
            )

    # Handle compact commands such as "Ramesh ji new work card, plumbing,
    # 500 daily" where Chrome omits "ke ghar/yahan". Remove command fillers,
    # then take the first name-like token(s) before trade/rate details.
    fallback = re.sub(
        r"^(?:(?:aaj|new|naya|ek|add|create|make|banao|banaye|client|work|card|kaam|for|ke|liye|ka|ki)\s+)+",
        "",
        text.strip(),
        flags=re.IGNORECASE,
    )
    tokens = re.findall(r"[A-Za-z][A-Za-z0-9.]*", fallback)
    if tokens and tokens[0].lower() not in stop_words:
        name_tokens = [tokens[0]]
        if len(tokens) > 1 and tokens[1].lower() == "ji":
            name_tokens.append("ji")
        return " ".join(
            token if token == "ji" else token.capitalize() for token in name_tokens
        )
    return "New Client"


def _extract_leave_rule(text: str) -> str:
    lower = text.lower()
    days = ("sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "ravivar", "somvar")
    for d in days:
        if d in lower and ("chhutti" in lower or "chutti" in lower or "off" in lower or "leave" in lower):
            return f"{d.capitalize()} chhutti"
    if "no leave" in lower or "chhutti nahi" in lower:
        return "No leave"
    return "None"


def _extract_payout_cycle(text: str) -> str:
    lower = text.lower()
    if "saturday payment" in lower or "shanivar" in lower or "saturday" in lower and "payment" in lower:
        return "Saturday"
    if "sunday payment" in lower:
        return "Sunday"
    if "monthly" in lower or "mahina" in lower or "mahine" in lower:
        return "Monthly"
    if "daily" in lower and "payment" in lower:
        return "Daily"
    if "per job" in lower or "kaam ke baad" in lower:
        return "Per job"
    if "weekly" in lower or "hafte" in lower:
        return "Weekly"
    return "Weekly"


def _extract_daily_rate(text: str) -> Optional[float]:
    # Prefer number near rate keywords
    m = re.search(
        r"(\d+(?:\.\d+)?)\s*(?:rupaye|rs|inr)?\s*(?:roz|per\s*day|daily|rate|dihadi)",
        text,
        flags=re.IGNORECASE,
    )
    if m:
        return float(m.group(1))
    m2 = re.search(
        r"(?:rate|roz|daily)\s*(?:hai|is|at|@)?\s*(\d+(?:\.\d+)?)",
        text,
        flags=re.IGNORECASE,
    )
    if m2:
        return float(m2.group(1))
    nums = [float(x) for x in re.findall(r"\b(\d+(?:\.\d+)?)\b", text)]
    # Pick plausible daily rate (>= 100)
    for num in nums:
        if num >= 100:
            return num
    return nums[0] if nums else None


def _parse_daily_log_clauses(
    corrected_text: str,
    card_id: Optional[int],
    client_name: Optional[str],
    daily_rate: float,
) -> Tuple[List[LedgerItemDraft], Optional[str]]:
    """
    Split a multi-intent utterance into structured earning, advance, parts, and payment items.
    Handles both delimited clauses (commas/'aur'/'and') and comma-less multi-intent speech.
    Returns (items, uncertain_field).
    """
    # Client identifiers such as Flat 302 are not rupee values.
    corrected_text = re.sub(r"\b(?:flat|plot|site|block|room|shop|house)\s*(?:no\.?\s*)?\d+\b", "", corrected_text, flags=re.I)
    corrected_text = re.sub(r"\bday before yesterday\b", "", corrected_text, flags=re.I)
    corrected_text = re.sub(r"\b(?:at|@)\s*(\d+(?:\.\d+)?)\s*(?:rupees? )?(?:per|/|a)\s*(?:hour|hr)\b", r"hourly \1", corrected_text, flags=re.I)
    corrected_text = re.sub(r"\b(?:at\s+)?(\d+(?:\.\d+)?)\s*(?:rupees? )?(?:per day|roz|/ day)\b", r"rate \1", corrected_text, flags=re.I)
    raw_clauses = [
        c.strip()
        for c in re.split(r"[,;]+|\b(?:aur|and|plus|tatha|phir|then|also)\b", corrected_text, flags=re.IGNORECASE)
        if c.strip()
    ]

    clauses: List[str] = []
    for rc in raw_clauses:
        # Split comma-less multi-intent clauses e.g. "Ramesh ji full day 300 advance 280 brush"
        rc = re.sub(r"\b(day|days|din|hours?|kaam|worked|work)\s+(?=(?:took|got|received|spent|bought|advance|paid)\b)", r"\1 | ", rc, flags=re.I)
        sub = re.sub(
            r"\b(full day|half day|poora din|pura din|\d+(?:\.\d+)?\s*(?:din|day|days|ghante|ghanta|hours?))\s+(?=\d)",
            r"\1 | ",
            rc,
            flags=re.IGNORECASE,
        )
        sub = re.sub(
            r"(\b\d+(?:\.\d+)?\s+(?:ka\s+|ke\s+|ki\s+)?(?:advance|kharchi|udhaar|udhar|paid|received|mila|mile|diya|diye))\s+(?=\d)",
            r"\1 | ",
            sub,
            flags=re.IGNORECASE,
        )
        for part_seg in sub.split("|"):
            ps = part_seg.strip()
            if ps:
                clauses.append(ps)

    items: List[LedgerItemDraft] = []
    uncertain_field: Optional[str] = None

    for clause in clauses:
        low = clause.lower()
        nums = [float(x) for x in re.findall(r"\b(\d+(?:\.\d+)?)\b", clause)]

        has_part = any(re.search(rf"\b{re.escape(k)}\b", low) for k in PART_ITEM_KEYWORDS)
        has_advance = any(re.search(rf"\b{re.escape(k)}\b", low) for k in ADVANCE_KEYWORDS)
        has_earning = any(re.search(rf"\b{re.escape(k)}\b", low) for k in EARNING_KEYWORDS) or any(
            k in low for k in ("काम", "दिन", "दिहाड़ी", "velai", "pani", "kelsa", "naal", "roju")
        )
        has_payment = any(re.search(rf"\b{re.escape(k)}\b", low) for k in PAYMENT_KEYWORDS)

        if has_part and not re.search(r"\b(?:advance|kharchi|udhaar)\b", low):
            has_advance = False
            if re.search(r"\b(?:bought|spent|kharida|paid for|purchased)\b", low):
                has_payment = False
            # A quantity before an explicit cost is not the cost.
            cost = re.search(r"\b(?:for|cost|price|total|worth)\s+(\d+(?:\.\d+)?)\b", low)
            if cost:
                nums = [float(cost[1])]

        # Disambiguate "kharida" vs "liya"
        if has_part and not has_advance and not has_payment:
            item_name = "Parts / Samaan"
            for pk in PART_ITEM_KEYWORDS:
                if pk in low and pk not in ("kharida", "kharid", "kharch", "bought", "spent", "expense", "samaan", "saman"):
                    item_name = pk.capitalize()
                    break
            if nums:
                amt = nums[0]
                items.append(
                    LedgerItemDraft(
                        card_id=card_id,
                        client_name=client_name,
                        entry_type="parts",
                        amount=amt,
                        days=None,
                        note=item_name,
                        status="confirmed",
                    )
                )
            else:
                uncertain_field = "amount"
                items.append(
                    LedgerItemDraft(
                        card_id=card_id,
                        client_name=client_name,
                        entry_type="parts",
                        amount=0.0,
                        days=None,
                        note=item_name,
                        status="confirmed",
                        uncertain=True,
                    )
                )
            continue

        if has_payment and not has_advance:
            amt = nums[0] if nums else 0.0
            if amt == 0.0:
                uncertain_field = "amount"
            items.append(
                LedgerItemDraft(
                    card_id=card_id,
                    client_name=client_name,
                    entry_type="payment",
                    amount=amt,
                    days=None,
                    note="Payment received",
                    status="paid",
                    uncertain=(amt == 0.0),
                )
            )
            continue

        if has_advance and not has_part:
            if nums:
                amt = nums[0]
                items.append(
                    LedgerItemDraft(
                        card_id=card_id,
                        client_name=client_name,
                        entry_type="advance",
                        amount=amt,
                        days=None,
                        note="Advance / Kharchi",
                        status="confirmed",
                    )
                )
            else:
                uncertain_field = "amount"
                items.append(
                    LedgerItemDraft(
                        card_id=card_id,
                        client_name=client_name,
                        entry_type="advance",
                        amount=0.0,
                        days=None,
                        note="Advance / Kharchi",
                        status="confirmed",
                        uncertain=True,
                    )
                )
            continue

        if has_earning:
            days = 0.0
            overtime_hours = 0.0
            explicit_day_cue = False

            if "full day" in low or "poora din" in low or "pura din" in low:
                days = 1.0
                explicit_day_cue = True
            elif "half day" in low or re.search(r"\b(?:aadhe|aadhi|adha)\s+din\b", low):
                days = 0.5
                explicit_day_cue = True
            else:
                dm = re.search(
                    r"(\d+(?:\.\d+)?)\s*(?:din|day|days|naal|roju|divas|दिन)",
                    low,
                )
                if dm:
                    days = float(dm.group(1))
                    explicit_day_cue = True

            om = re.search(r"(\d+(?:\.\d+)?)\s*(?:ghante|ghanta|hour|hours|hr|hrs)", low)
            if om:
                overtime_hours = float(om.group(1))
            elif "overtime" in low and nums and days == 0.0:
                overtime_hours = nums[0]

            # Direct rupee earnings: e.g. "800 ka kaam kiya", "Earned 900 at Ramesh", "Ramesh 650 work"
            if not explicit_day_cue and overtime_hours == 0.0 and nums and nums[0] > 0:
                earning_amt = nums[0]
                calc_days = round(earning_amt / daily_rate, 2) if daily_rate > 0 else 1.0
                items.append(
                    LedgerItemDraft(
                        card_id=card_id,
                        client_name=client_name,
                        entry_type="earning",
                        amount=earning_amt,
                        days=calc_days,
                        note=f"Work logged (₹{_format_num(earning_amt)})",
                        status="confirmed",
                    )
                )
                continue

            if not explicit_day_cue and overtime_hours == 0.0:
                days = 1.0

            override = re.search(r"\brate (\d+(?:\.\d+)?)", low)
            rate = float(override[1]) if override else daily_rate
            hourly = re.search(r"\bhourly (\d+(?:\.\d+)?)", low)
            hourly_rate = float(hourly[1]) if hourly else rate / 8
            if rate > 0 or (hourly and overtime_hours):
                earning_amt = round(days * rate + overtime_hours * hourly_rate, 2)
                note_parts = []
                if days > 0:
                    note_parts.append(f"{_format_num(days)} day(s) work @ ₹{_format_num(rate)}/day")
                if overtime_hours > 0:
                    note_parts.append(f"+ {_format_num(overtime_hours)}h @ ₹{_format_num(hourly_rate)}/h")
                items.append(
                    LedgerItemDraft(
                        card_id=card_id,
                        client_name=client_name,
                        entry_type="earning",
                        amount=earning_amt,
                        days=round(days + overtime_hours / 8.0, 3),
                        note=" ".join(note_parts) or "Work logged",
                        status="confirmed",
                    )
                )
            else:
                uncertain_field = uncertain_field or "client"
                items.append(
                    LedgerItemDraft(
                        card_id=card_id,
                        client_name=client_name,
                        entry_type="earning",
                        amount=0.0,
                        days=days or 1.0,
                        note="Work logged (select client rate)",
                        status="confirmed",
                        uncertain=True,
                    )
                )

    return items, uncertain_field


def extract_spoken_relative_date(text: str) -> Optional[str]:
    """Resolve spoken relative dates (कल/kal, परसों/parso, yesterday, last Saturday) into YYYY-MM-DD."""
    low = (text or "").lower()
    if not low.strip():
        return None
    if re.search(r"\bparso\b|\bday before yesterday\b", low) or "परसों" in text or "परसो" in text:
        return (datetime.now() - timedelta(days=2)).strftime("%Y-%m-%d")
    if re.search(r"\bkal\b|\byesterday\b", low) or "कल" in text:
        # Handle "कल" safely as yesterday in work-log retrospection context
        return (datetime.now() - timedelta(days=1)).strftime("%Y-%m-%d")
    m_last = re.search(
        r"\b(last\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|yesterday)\b",
        low,
    )
    if m_last:
        parsed = dateparser.parse(m_last.group(1), settings={"PREFER_DATES_FROM": "past"})
        if parsed:
            return parsed.strftime("%Y-%m-%d")
    return None


def _compute_net_preview(items: List[LedgerItemDraft]) -> float:
    total = 0.0
    for it in items:
        if it.entry_type in ("earning", "parts"):
            total += it.amount
        elif it.entry_type in ("advance", "payment"):
            total -= it.amount
    return round(total, 2)


# Warm, polite, conversational readback templates across all 10 languages
READBACK_TEMPLATES: Dict[str, Dict[str, str]] = {
    "hinglish": {
        "noise": "Maaf kijiye ji, awaaz saaf nahi aayi. Kripya thoda paas se aaram se dobara bolein.",
        "disambiguate": "Ji, ek se zyada {name} mile hain. Sahi client chunein: {options}.",
        "work_card": "Ji bilkul! Naya kaam card taiyaar hai: {client} ke liye {trade}, {rate} rupaye roz, aur {payout} payment. Kya save kar doon? Haan boliye ya confirm dabaiye.",
        "daily_log": "Ji bilkul! {client} ka hisaab likh liya hai: {summary}. Total {net} rupaye bante hain. Kya save kar doon? Haan boliye ya confirm dabaiye.",
        "settlement": "{client} ji ka kul baaki {net} rupaye hai, jismein {days} din ka kaam, {parts} rupaye samaan, aur {adv} rupaye kharchi shamil hai. Aap WhatsApp bill bhej sakte hain.",
        "repair_amount": "Ji, {client} ki entry mein rakam saaf nahi hui. Kripya peele box mein sahi rakam daal dein.",
        "repair_client": "Ji, client ka naam samajh nahi aaya. Kripya peele box se sahi client card chunein.",
    },
    "hi": {
        "noise": "माफ़ कीजिएगा जी, आवाज़ साफ नहीं सुनाई दी। एक बार फिर से माइक दबाकर आराम से बोलिएगा।",
        "disambiguate": "जी, एक से ज़्यादा {name} मिले हैं। सही ग्राहक चुनें: {options}।",
        "work_card": "जी बिल्कुल! {client} के लिए नया काम कार्ड बन गया है — रोज़ाना {rate} रुपये की दिहाड़ी। क्या मैं इसे पक्का सेव कर दूँ? हाँ बोलिए या हरा बटन दबाइए।",
        "daily_log": "जी बिल्कुल! {client} का हिसाब लिख लिया है: {summary}। कुल {net} रुपये बनते हैं। क्या मैं इसे पक्का सेव कर दूँ? हाँ बोलिए या हरा बटन दबाइए।",
        "settlement": "{client} के कुल {net} रुपये बाकी हैं — {days} दिन का काम, {parts} रुपये का सामान, और {adv} रुपये की खर्ची घटाकर। आप अभी व्हाट्सएप पर बिल भेज सकते हैं।",
        "repair_amount": "जी, राशि साफ़ नहीं हो पाई। कृपया पीले बॉक्स में सही राशि भर दें।",
        "repair_client": "जी, ग्राहक का नाम स्पष्ट नहीं हुआ। कृपया पीले बॉक्स से सही ग्राहक चुनें।",
    },
    "ta": {
        "noise": "மன்னிக்கவும், குரல் தெளிவாக இல்லை. தயவுசெய்து மீண்டும் மெதுவாகப் பேசுங்கள்.",
        "disambiguate": "{name} பெயரில் ஒன்றுக்கு மேற்பட்ட வாடிக்கையாளர்கள் உள்ளனர்: {options}. சரியானவரை தேர்ந்தெடுக்கவும்.",
        "work_card": "சரிங்க! புதிய வேலை அட்டை தயார்: {client}, {trade}, நாள் கூலி {rate} ரூபாய். சேமிக்கட்டுமா? ஆமாம் சொல்லுங்கள்.",
        "daily_log": "சரிங்க! {client} கணக்கு எழுதிவிட்டேன்: {summary}. நிகர தொகை {net} ரூபாய். சேமிக்கட்டுமா?",
        "settlement": "{client} அவர்களின் நிலுவை தொகை {net} ரூபாய். வாட்ஸ்அப்பில் பில் அனுப்பலாம்.",
        "repair_amount": "தொகை தெளிவாக இல்லை. மஞ்சள் பெட்டியில் சரியான தொகையை உள்ளிடவும்.",
        "repair_client": "வாடிக்கையாளர் பெயர் தெளிவாக இல்லை. சரியான வாடிக்கையாளரைத் தேர்ந்தெடுக்கவும்.",
    },
    "te": {
        "noise": "క్షమించండి, వాయిస్ స్పష్టంగా వినిపించలేదు. దయచేసి మళ్లీ నెమ్మదిగా చెప్పండి.",
        "disambiguate": "{name} పేరుతో ఒకటి కంటే ఎక్కువ కార్డులు ఉన్నాయి: {options}. సరైనది ఎంచుకోండి.",
        "work_card": "సరే అండీ! కొత్త పని కార్డు సిద్ధం: {client}, {trade}, రోజుకు {rate} రూపాయలు. సేవ్ చేయమంటారా?",
        "daily_log": "సరే అండీ! {client} లెక్క రాశాను: {summary}. మొత్తం {net} రూపాయలు. సేవ్ చేయమంటారా?",
        "settlement": "{client} గారి బాకీ మొత్తం {net} రూపాయలు. వాట్సాప్ బిల్లు పంపవచ్చు.",
        "repair_amount": "మొత్తం స్పష్టంగా లేదు. పసుపు బాక్స్‌లో సరైన మొత్తం నమోదు చేయండి.",
        "repair_client": "క్లయింట్ పేరు స్పష్టంగా లేదు. దయచేసి సరైన కార్డును ఎంచుకోండి.",
    },
    "mr": {
        "noise": "माफ करा जी, आवाज स्पष्ट आला नाही. कृपया पुन्हा शांतपणे बोला.",
        "disambiguate": "{name} नावाचे एकापेक्षा जास्त ग्राहक आहेत: {options}. योग्य ग्राहक निवडा.",
        "work_card": "नक्की जी! नवीन काम कार्ड तयार आहे: {client}, {trade}, रोज {rate} रुपये. सेव्ह करू का? हो म्हणा किंवा बटण दाबा.",
        "daily_log": "नक्की जी! {client} यांचा हिशोब लिहिला आहे: {summary}. एकूण {net} रुपये होतात. सेव्ह करू का?",
        "settlement": "{client} यांची एकूण बाकी {net} रुपये आहे. तुम्ही व्हॉट्सॲपवर बिल पाठवू शकता.",
        "repair_amount": "रक्कम स्पष्ट झाली नाही. कृपया पिवळ्या बॉक्समध्ये योग्य रक्कम टाका.",
        "repair_client": "ग्राहकाचे नाव स्पष्ट झाले नाही. कृपया योग्य ग्राहक निवडा.",
    },
    "kn": {
        "noise": "ಕ್ಷಮಿಸಿ, ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ನಿಧಾನವಾಗಿ ಮಾತನಾಡಿ.",
        "disambiguate": "{name} ಹೆಸರಿನಲ್ಲಿ ಒಂದಕ್ಕಿಂತ ಹೆಚ್ಚು ಗ್ರಾಹಕರಿದ್ದಾರೆ: {options}. ಸರಿಯಾದವರನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
        "work_card": "ಸರಿ! ಹೊಸ ಕೆಲಸದ ಕಾರ್ಡ್ ಸಿದ್ಧವಾಗಿದೆ: {client}, {trade}, ದಿನಕ್ಕೆ {rate} ರೂಪಾಯಿ. ಸೇವ್ ಮಾಡಲೇ?",
        "daily_log": "ಸರಿ! {client} ಲೆಕ್ಕ ಬರೆದಿದ್ದೇನೆ: {summary}. ಒಟ್ಟು {net} ರೂಪಾಯಿ. ದೃಢೀಕರಿಸಿ.",
        "settlement": "{client} ಬಾಕಿ ಮೊತ್ತ {net} ರೂಪಾಯಿ. ವಾಟ್ಸಾಪ್ ಬಿಲ್ ಕಳುಹಿಸಬಹುದು.",
        "repair_amount": "ಮೊತ್ತ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ಹಳದಿ ಬಾಕ್ಸ್‌ನಲ್ಲಿ ಸರಿಯಾದ ಮೊತ್ತವನ್ನು ನಮೂದಿಸಿ.",
        "repair_client": "ಗ್ರಾಹಕರ ಹೆಸರು ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು ಗ್ರಾಹಕರನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
    },
    "bn": {
        "noise": "ক্ষমা করবেন, কথা স্পষ্ট শোনা যায়নি। অনুগ্রহ করে আবার ধীরে বলুন।",
        "disambiguate": "{name} নামে একাধিক ক্লায়েন্ট আছেন: {options}। সঠিক ক্লায়েন্ট বেছে নিন।",
        "work_card": "অবশ্যই! নতুন কাজের কার্ড তৈরি: {client}, {trade}, দৈনিক {rate} টাকা। সেভ করব কি?",
        "daily_log": "অবশ্যই! {client}-এর হিসাব লিখে নিয়েছি: {summary}। মোট {net} টাকা হয়েছে। সেভ করব কি?",
        "settlement": "{client}-এর মোট পাওনা {net} টাকা। হোয়াটসঅ্যাপে বিল পাঠাতে পারেন।",
        "repair_amount": "টাকার পরিমাণ স্পষ্ট নয়। অনুগ্রহ করে হলুদ ঘরে সঠিক পরিমাণ লিখুন।",
        "repair_client": "ক্লায়েন্টের নাম স্পষ্ট নয়। সঠিক কার্ড বেছে নিন।",
    },
    "gu": {
        "noise": "માફ કરજો, અવાજ સ્પષ્ટ આવ્યો નથી. કૃપા કરીને ફરીથી શાંતિથી બોલો.",
        "disambiguate": "{name} નામના એકથી વધુ ગ્રાહકો છે: {options}. સાચો ગ્રાહક પસંદ કરો.",
        "work_card": "ચોક્કસ! નવું કામ કાર્ડ તૈયાર છે: {client}, {trade}, રોજના {rate} રૂપિયા. સેવ કરું?",
        "daily_log": "ચોક્કસ! {client} નો હિસાબ લખી લીધો છે: {summary}. કુલ {net} રૂપિયા થાય છે. સેવ કરું?",
        "settlement": "{client} ની કુલ બાકી રકમ {net} રૂપિયા છે. વોટ્સએપ બિલ મોકલી શકો છો.",
        "repair_amount": "રકમ સ્પષ્ટ નથી. કૃપા કરીને પીળા બોક્સમાં સાચી રકમ લખો.",
        "repair_client": "ગ્રાહકનું નામ સ્પષ્ટ નથી. કૃપા કરીને યોગ્ય ગ્રાહક પસંદ કરો.",
    },
    "ml": {
        "noise": "ക്ഷമിക്കണം, ശബ്ദം വ്യക്തമായില്ല. ദയവായി വീണ്ടും സാവധാനം പറയുക.",
        "disambiguate": "{name} എന്ന പേരിൽ ഒന്നിലധികം ക്ലയന്റുകൾ ഉണ്ട്: {options}. ശരിയായ ആളെ തിരഞ്ഞെടുക്കുക.",
        "work_card": "തീർച്ചയായും! പുതിയ ജോലി കാർഡ് തയ്യാറാണ്: {client}, {trade}, ദിവസം {rate} രൂപ. സേവ് ചെയ്യട്ടെ?",
        "daily_log": "തീർച്ചയായും! {client} കണക്ക് എഴുതിയിട്ടുണ്ട്: {summary}. ആകെ {net} രൂപ. സേവ് ചെയ്യട്ടെ?",
        "settlement": "{client} ബാക്കി തുക {net} രൂപയാണ്. വാട്ട്സ്ആപ്പിൽ ബിൽ അയക്കാം.",
        "repair_amount": "തുക വ്യക്തമല്ല. ദയവായി മഞ്ഞ ബോക്സിൽ ശരിയായ തുക നൽകുക.",
        "repair_client": "ക്ലയന്റിന്റെ പേര് വ്യക്തമല്ല. ശരിയായ കാർഡ് തിരഞ്ഞെടുക്കുക.",
    },
    "en": {
        "noise": "Sorry, I didn't catch that clearly. Please speak a little closer and try again.",
        "disambiguate": "I found more than one {name}: {options}. Please tap the right client.",
        "work_card": "Got it! New Work Card ready for {client} ({trade}) at {rate} rupees per day, {payout} payout. Shall I save this? Say yes or tap Confirm.",
        "daily_log": "For {client}, {summary}. Balance change: {net} rupees. Say yes or tap Confirm to save.",
        "settlement": "{client} has a total pending balance of {net} rupees for {days} days of work, {parts} rupees in parts, minus {adv} rupees advance. Ready to share on WhatsApp.",
        "repair_amount": "The amount for {client} was unclear. Please tap the highlighted amber box to fix it.",
        "repair_client": "I couldn't catch the client's name. Please select a Work Card from the highlighted box.",
    },
}


def _get_templates(lang: str) -> Dict[str, str]:
    # Hinglish is a speech-recognition mode; confirmations stay in readable
    # Devanagari so numeric and Hindi phrases are easy to scan aloud.
    if lang == "hinglish":
        return READBACK_TEMPLATES["hi"]
    return READBACK_TEMPLATES.get(lang, READBACK_TEMPLATES["hinglish"])


_PART_HI_LABELS: Dict[str, str] = {
    "brush": "ब्रश",
    "wire": "तार",
    "pipe": "पाइप",
    "paint": "पेंट",
    "putty": "पुट्टी",
    "petrol": "पेट्रोल",
    "parking": "पार्किंग",
    "switch": "स्विच",
    "capacitor": "कैपेसिटर",
    "roller": "रोलर",
    "sandpaper": "रेगमाल",
    "cement": "सीमेंट",
    "tape": "टेप",
    "screw": "स्क्रू",
}


def _summarize_items_for_speech(items: List[LedgerItemDraft], language: str = "hinglish") -> str:
    parts_str: List[str] = []
    for it in items:
        amt = _format_num(it.amount)
        if language == "hi":
            if it.entry_type == "earning":
                parts_str.append(f"{amt} रुपये की कमाई जुड़ी है")
            elif it.entry_type == "advance":
                note_low = (it.note or "").lower()
                if "advance" in note_low and "kharchi" not in note_low:
                    parts_str.append(f"{amt} रुपये का एडवांस कटा है")
                else:
                    parts_str.append(f"{amt} रुपये की खर्ची कटी है")
            elif it.entry_type == "parts":
                raw_note = (it.note or "").strip().lower()
                hi_part = _PART_HI_LABELS.get(raw_note, "सामान" if raw_note in ("", "parts / samaan", "parts") else it.note)
                parts_str.append(f"{amt} रुपये का {hi_part} जुड़ा है")
            elif it.entry_type == "payment":
                parts_str.append(f"{amt} रुपये का भुगतान जमा हुआ है")
        elif language == "hinglish":
            if it.entry_type == "earning":
                parts_str.append(f"{amt} rupaye kamaai")
            elif it.entry_type == "advance":
                parts_str.append(f"{amt} rupaye kharchi")
            elif it.entry_type == "parts":
                parts_str.append(f"{amt} rupaye {it.note or 'samaan'}")
            elif it.entry_type == "payment":
                parts_str.append(f"{amt} rupaye jama")
        elif language == "en":
            if it.entry_type == "earning":
                parts_str.append(f"{amt} rupees earned")
            elif it.entry_type == "advance":
                parts_str.append(f"{amt} rupees advance")
            elif it.entry_type == "parts":
                parts_str.append(f"{amt} rupees for {it.note or 'parts'}")
            elif it.entry_type == "payment":
                parts_str.append(f"{amt} rupees paid")
        else:
            if it.entry_type == "earning":
                parts_str.append(f"{amt} earning")
            elif it.entry_type == "advance":
                parts_str.append(f"{amt} advance")
            elif it.entry_type == "parts":
                parts_str.append(f"{amt} {it.note or 'parts'}")
            elif it.entry_type == "payment":
                parts_str.append(f"{amt} paid")
    return ", ".join(parts_str)


ASR_DOMAIN_KEYWORDS = (
    "kharchi", "advance", "dihadi", "hisaab", "baaki", "samaan", "chhutti",
    "payment", "roz", "full day", "half day", "dedh", "dhai", "saade",
    "paune", "overtime", "brush", "pipe", "wire", "paint", "kaam",
    "hajiri", "hazri", "haazri", "hajri", "attendance",
    "खर्ची", "कमाई", "सामान", "हिसाब", "बकाया", "डेढ़", "साढ़े", "छुट्टी", "नहीं",
) + LEXICON_TERMS

ASR_MISHEARING_PENALTIES = (
    "catchy", "chutney", "diwali", "dead in", "is up", "salmon",
)


def repair_asr_confusions(text: str) -> str:
    """Context-aware repair for common Chrome Web Speech Indian accent mishearings."""
    if not text:
        return ""
    out = text

    # Common Hindi attendance words are transcribed with several Roman spellings.
    out = re.sub(
        r"\b(?:hazri|haazri|hajri|hajari|haziri|hajeri|hajaree)\b",
        "hajiri",
        out,
        flags=re.IGNORECASE,
    )

    # kharchi misheard near number or liya/diya
    if re.search(r"(?:\d|liya|diya|लिया|दिया)", out, flags=re.IGNORECASE):
        out = re.sub(
            r"\b(?:catchy|crunchy|karachi|karchi)\b",
            "kharchi",
            out,
            flags=re.IGNORECASE,
        )
        if re.search(r"(?:liya|diya|लिया|दिया)", out, flags=re.IGNORECASE):
            out = re.sub(r"\bkharch\b", "kharchi", out, flags=re.IGNORECASE)
            out = out.replace("खर्च", "खर्ची")

    # Fractional work/number prefixes
    out = re.sub(
        r"\b(?:dead|date|dhed)\s+(din|day|days|hazaar|hajar|sau|so)\b",
        r"dedh \1",
        out,
        flags=re.IGNORECASE,
    )
    out = re.sub(
        r"\b(?:die|dye|thai)\s+(din|day|days|hazaar|hajar|sau|so)\b",
        r"dhai \1",
        out,
        flags=re.IGNORECASE,
    )
    out = re.sub(
        r"\b(?:sade|saree|sad)\s+(teen|chaar|char|paanch|panch|cheh|chhe|saat|sat|aath|nau|das)\b",
        r"saade \1",
        out,
        flags=re.IGNORECASE,
    )
    out = re.sub(
        r"\b(?:pony|pone|pawne)\s+(do|teen|chaar|paanch|sau|hazaar)\b",
        r"paune \1",
        out,
        flags=re.IGNORECASE,
    )

    # chhutti near weekday name
    if re.search(r"\b(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday|ravivar|somvar)\b|रविवार", out, flags=re.IGNORECASE):
        out = re.sub(r"\b(?:chutney|chuti|chutiya|chutti)\b", "chhutti", out, flags=re.IGNORECASE)

    # hisaab near bill/client/query verbs
    if re.search(r"\b(?:ji|bill|bhejo|dikhao|banao|kitna|baaki|ka|ke)\b", out, flags=re.IGNORECASE):
        out = re.sub(r"\b(?:is\s+up|he\s+saab|hisab)\b", "hisaab", out, flags=re.IGNORECASE)

    # samaan near number / kharida / liya
    if re.search(r"(?:\d|kharida|liya|ka\b|खरीदा|लिया)", out, flags=re.IGNORECASE):
        out = re.sub(r"\b(?:salmon|samman|saman)\b", "samaan", out, flags=re.IGNORECASE)

    # dihadi near number / kaam / din
    if re.search(r"(?:\d|kaam|din|roz|काम|दिन)", out, flags=re.IGNORECASE):
        out = re.sub(r"\b(?:diwali|dahadi|dihari)\b", "dihadi", out, flags=re.IGNORECASE)

    # udhaar near number / liya / diya
    if re.search(r"(?:\d|liya|diya|लिया|दिया)", out, flags=re.IGNORECASE):
        out = re.sub(r"\b(?:aadhar|udhar)\b", "udhaar", out, flags=re.IGNORECASE)

    out = re.sub(r"\b(?:mystery|mistry)\b", "mistri", out, flags=re.IGNORECASE)

    if re.search(r"\b(?:paint|primer|wall|diwar|painting)\b", out, flags=re.IGNORECASE):
        out = re.sub(r"\b(?:potty|patti)\b", "putty", out, flags=re.IGNORECASE)

    return out


def select_best_transcript(
    primary: str,
    alternatives: Optional[List[str]],
    work_cards: List[Any],
) -> str:
    """
    Score primary transcript and up to 5 ranked ASR alternatives using domain confidence.
    Picks highest-scoring transcript (preferring primary cleanly on ties).
    """
    candidates: List[str] = []
    for raw in [primary, *(alternatives or [])]:
        cleaned = (raw or "").strip()
        if cleaned and cleaned not in candidates:
            candidates.append(cleaned)
    if not candidates:
        return primary
    if len(candidates) == 1:
        return candidates[0]

    cards_out: List[WorkCardOut] = []
    for c in work_cards:
        if isinstance(c, WorkCardOut):
            cards_out.append(c)
        elif isinstance(c, dict):
            cards_out.append(WorkCardOut(**c))

    def _score_candidate(cand: str) -> int:
        low_raw = cand.lower()
        norm = normalize_indian_numbers(repair_asr_confusions(cand))
        low_norm = norm.lower()
        score = 0

        if cards_out and match_work_cards(norm, cards_out):
            score += 4

        for kw in ASR_DOMAIN_KEYWORDS:
            if kw.isascii():
                if re.search(rf"\b{re.escape(kw)}\b", low_norm):
                    score += 3
            elif kw in low_norm:
                score += 3

        if re.search(r"\d+(?:\.\d+)?", norm):
            score += 2

        for bad in ASR_MISHEARING_PENALTIES:
            if re.search(rf"\b{re.escape(bad)}\b", low_raw):
                score -= 3

        return score

    best_cand = candidates[0]
    best_score = _score_candidate(best_cand)
    for cand in candidates[1:]:
        sc = _score_candidate(cand)
        if sc > best_score:
            best_score = sc
            best_cand = cand
    return best_cand


def parse_voice_command(
    transcript: str,
    language: str,
    cards: List[WorkCardOut],
    dues_by_card: Optional[Dict[int, ClientDueSummary]] = None,
    today_earnings: Optional[float] = None,
    voice_gender: str = "female",
    alternatives: Optional[List[str]] = None,
) -> VoiceParseResponse:
    """
    Deterministic offline Indian-language & code-mix voice parser.
    Supports N-Best ASR rescoring, ASR confusion repair, query intent, spoken numbers/fractions,
    self-corrections, multi-intent splitting, duplicate client disambiguation, and localized readback.
    """
    api_key_set = bool(os.environ.get("GEMINI_API_KEY", "").strip())
    engine = "gemini" if api_key_set else "local"
    tpl = _get_templates(language)

    selected_transcript = select_best_transcript(transcript, alternatives, cards)
    repaired_transcript = repair_asr_confusions(selected_transcript)

    negated = re.search(r"\b(?:didn't|did not|not paid|no work|no payment|unpaid|kaam nahi|nahi mila|nahi kiya)\b", repaired_transcript, re.I)
    normalized = normalize_indian_numbers(repaired_transcript)
    if negated or re.search(r"\b(?:kaam nahi|nahi mila|nahi kiya|payment nahi)\b", normalized, re.I) or is_noise_or_empty(repaired_transcript):
        return VoiceParseResponse(
            status="noise_retry",
            intent="unclear_noise",
            readback_text=tpl["noise"],
            speech_text=READBACK_TEMPLATES["hi"]["noise"] if language == "hinglish" else tpl["noise"],
            raw_transcript=selected_transcript.strip(),
            normalized_transcript="",
            engine=engine,
        )

    corrected, corrections = extract_self_corrections(normalized)
    lower = corrected.lower()

    matched_cards = match_work_cards(corrected, cards)

    # 0. Voice Query Intent check (e.g., "Sharma ji ka kitna baaki hai?", "Aaj kitna kamaya?")
    has_query_cue = any(
        re.search(rf"\b{re.escape(k)}\b", lower) if k.isascii() else (k in lower)
        for k in QUERY_QUESTION_WORDS
    )
    has_settlement_action = any(
        re.search(rf"\b{re.escape(k)}\b", lower) for k in SETTLEMENT_ACTION_CUES
    )
    has_log_or_card_cue = any(
        re.search(rf"\b{re.escape(k)}\b", lower)
        for k in (
            "kaam", "kam", "work", "worked", "earned", "kharchi", "advance",
            "kharida", "bought", "spent", "samaan", "paid", "received", "got",
            "roz", "chhutti", "overtime", "full day", "half day", "ghante",
            "hajiri", "hazri", "haazri", "attendance",
            "mil gaya", "de diya", "de diye", "diya", "diye", "mila", "mile",
        )
    ) or bool(re.search(r"\b\d+(?:\.\d+)?\b", corrected))

    earnings_question = bool(re.search(r"\b(?:how much|what|show|kitna|total|earnings)\b", lower) and re.search(r"\b(?:earn|earned|earnings|kamaya)\b", lower))
    if has_query_cue and not has_settlement_action and (not has_log_or_card_cue or earnings_question):
        # 0A. Client Due Query (with duplicate client disambiguation)
        if len(matched_cards) > 1:
            candidates = []
            for c in matched_cards:
                due = dues_by_card.get(c.id) if dues_by_card else None
                candidates.append(
                    DisambiguationCandidate(
                        card_id=c.id,
                        client_name=c.client_name,
                        trade=c.trade,
                        daily_rate=c.daily_rate,
                        items=[],
                        net_balance_preview=due.net_pending if due else 0.0,
                    )
                )
            opts = " ya ".join(c.client_name for c in matched_cards)
            rb_dis = tpl["disambiguate"].format(name="client", options=opts)
            sp_dis = (
                READBACK_TEMPLATES["hi"]["disambiguate"].format(name="ग्राहक", options=opts)
                if language == "hinglish"
                else rb_dis
            )
            return VoiceParseResponse(
                status="needs_disambiguation",
                intent="query",
                query_type="client_due",
                candidates=candidates,
                readback_text=rb_dis,
                speech_text=sp_dis,
                raw_transcript=transcript.strip(),
                normalized_transcript=corrected,
                engine=engine,
            )

        if len(matched_cards) == 1 and not earnings_question:
            target = matched_cards[0]
            due = dues_by_card.get(target.id) if dues_by_card else None
            amt = round(due.net_pending, 2) if due else 0.0
            amt_txt = _format_num(amt)
            if language == "en":
                summary_txt = f"{target.client_name} has ₹{amt_txt} pending."
                speech_txt = f"{target.client_name} has a pending balance of {amt_txt} rupees."
            elif language == "hinglish":
                summary_txt = f"{target.client_name} ka kul ₹{amt_txt} baaki hai."
                speech_txt = f"{target.client_name} का कुल {amt_txt} रुपये बाकी है।"
            else:
                summary_txt = f"{target.client_name} का कुल ₹{amt_txt} बाकी है।"
                speech_txt = f"{target.client_name} का कुल {amt_txt} रुपये बाकी है।"

            return VoiceParseResponse(
                status="query",
                intent="query",
                query_type="client_due",
                card_id=target.id,
                matched_card=target,
                query_amount=amt,
                net_balance_preview=amt,
                summary_text=summary_txt,
                readback_text=summary_txt,
                speech_text=speech_txt,
                raw_transcript=transcript.strip(),
                normalized_transcript=corrected,
                engine=engine,
            )

        # 0B. Global Earnings Summary or Total Pending Query
        asks_earnings = earnings_question or any(w in lower for w in ("kamaya", "earned", "earning", "mahine", "month", "aaj", "कमाई", "आज"))
        asks_dues = any(w in lower for w in ("baaki", "pending", "due", "bacha", "बाकी", "बकाया"))
        all_dues = list(dues_by_card.values()) if dues_by_card else []
        if asks_earnings and asks_dues:
            pending = round(sum(max(0.0, d.net_pending) for d in all_dues), 2)
            earned = round(float(today_earnings or 0.0), 2)
            pending_txt, earned_txt = _format_num(pending), _format_num(earned)
            if language == "en":
                summary_txt = f"Total pending dues: ₹{pending_txt}. Today's earnings: ₹{earned_txt}."
                speech_txt = f"Your total pending dues are {pending_txt} rupees, and today's earnings are {earned_txt} rupees."
            else:
                summary_txt = f"कुल बकाया {pending_txt} रुपये है। आज की कमाई {earned_txt} रुपये है।"
                speech_txt = f"आपका कुल बकाया {pending_txt} रुपये है और आज की कमाई {earned_txt} रुपये है।"
            amt = pending
        elif asks_earnings:
            date_key = extract_spoken_relative_date(corrected)
            if "mahine" in lower or "month" in lower:
                month = datetime.now().replace(day=1)
                if "last month" in lower:
                    month -= timedelta(days=1)
                date_key = month.strftime("%Y-%m")
            if matched_cards:
                all_dues = [d for d in all_dues if d.card_id == matched_cards[0].id]
                if not date_key and ("today" in lower or "aaj" in lower):
                    date_key = datetime.now().strftime("%Y-%m-%d")
            if date_key:
                amt = round(sum(e.amount for d in all_dues for e in d.entries
                                if e.entry_type == "earning" and e.created_at.startswith(date_key)), 2)
            elif today_earnings is not None and not matched_cards and "all time" not in lower:
                amt = round(float(today_earnings), 2)
            else:
                amt = round(sum(d.total_earnings for d in all_dues), 2)
            amt_txt = _format_num(amt)
            if language == "en":
                summary_txt = f"You have earned ₹{amt_txt}."
                speech_txt = f"You have earned {amt_txt} rupees."
            elif language == "hinglish":
                summary_txt = f"Aapne kul ₹{amt_txt} kamaya hai."
                speech_txt = f"आपने कुल {amt_txt} रुपये कमाया है।"
            else:
                summary_txt = f"आपने कुल ₹{amt_txt} कमाया है।"
                speech_txt = f"आपने कुल {amt_txt} रुपये कमाया है।"
        else:
            amt = round(sum(max(0.0, d.net_pending) for d in all_dues), 2)
            amt_txt = _format_num(amt)
            open_clients = [d for d in all_dues if d.net_pending > 0][:3]
            if language == "en":
                breakdown = ", ".join(
                    f"{d.client_name}: ₹{_format_num(d.net_pending)}" for d in open_clients
                )
                summary_txt = (
                    f"Total pending dues: ₹{amt_txt}" + (f" ({breakdown})." if breakdown else ".")
                )
                sp_break = ", ".join(
                    f"{d.client_name} {_format_num(d.net_pending)} rupees" for d in open_clients
                )
                speech_txt = (
                    f"Your total pending dues are {amt_txt} rupees"
                    + (f" — {sp_break}." if sp_break else ".")
                )
            else:
                breakdown = ", ".join(
                    f"{d.client_name} ₹{_format_num(d.net_pending)}" for d in open_clients
                )
                summary_txt = (
                    f"सभी ग्राहकों से कुल ₹{amt_txt} बाकी लेने हैं"
                    + (f" ({breakdown})।" if breakdown else "।")
                )
                sp_break = ", ".join(
                    f"{d.client_name} से {_format_num(d.net_pending)} रुपये" for d in open_clients
                )
                speech_txt = (
                    f"सभी ग्राहकों से कुल {amt_txt} रुपये बाकी लेने हैं"
                    + (f" — {sp_break}।" if sp_break else "।")
                )

        return VoiceParseResponse(
            status="query",
            intent="query",
            query_type="earnings_summary",
            card_id=None,
            query_amount=amt,
            net_balance_preview=amt,
            summary_text=summary_txt,
            readback_text=summary_txt,
            speech_text=speech_txt,
            raw_transcript=transcript.strip(),
            normalized_transcript=corrected,
            engine=engine,
        )

    # 1. Settlement request check
    is_settlement = any(
        re.search(rf"\b{re.escape(k)}\b", lower) if k.isascii() else (k in lower)
        for k in SETTLEMENT_KEYWORDS
    )
    if is_settlement:
        if len(matched_cards) != 1 and cards:
            matched_cards = matched_cards or cards
            candidates = []
            for c in matched_cards:
                due = dues_by_card.get(c.id) if dues_by_card else None
                candidates.append(
                    DisambiguationCandidate(
                        card_id=c.id,
                        client_name=c.client_name,
                        trade=c.trade,
                        daily_rate=c.daily_rate,
                        items=[],
                        net_balance_preview=due.net_pending if due else 0.0,
                    )
                )
            opts = ", ".join(c.client_name for c in matched_cards)
            return VoiceParseResponse(
                status="needs_disambiguation",
                intent="settlement_request",
                candidates=candidates,
                readback_text=tpl["disambiguate"].format(name="client", options=opts),
                speech_text=(
                    READBACK_TEMPLATES["hi"]["disambiguate"].format(name="ग्राहक", options=opts)
                    if language == "hinglish"
                    else tpl["disambiguate"].format(name="client", options=opts)
                ),
                normalized_transcript=corrected,
                engine=engine,
            )

        target_card = matched_cards[0] if matched_cards else (cards[0] if cards else None)
        if target_card and dues_by_card and target_card.id in dues_by_card:
            summary = dues_by_card[target_card.id]
            rb_text = tpl["settlement"].format(
                client=target_card.client_name,
                net=_format_num(summary.net_pending),
                days=_format_num(summary.total_days),
                parts=_format_num(summary.total_parts),
                adv=_format_num(summary.total_advances),
            )
            sp_text = (
                READBACK_TEMPLATES["hi"]["settlement"].format(
                    client=target_card.client_name,
                    net=_format_num(summary.net_pending),
                    days=_format_num(summary.total_days),
                    parts=_format_num(summary.total_parts),
                    adv=_format_num(summary.total_advances),
                )
                if language == "hinglish"
                else rb_text
            )
            return VoiceParseResponse(
                status="settlement",
                intent="settlement_request",
                matched_card=target_card,
                net_balance_preview=summary.net_pending,
                settlement_summary=summary,
                readback_text=rb_text,
                speech_text=sp_text,
                normalized_transcript=corrected,
                engine=engine,
            )

    # 2. Create Work Card check
    has_create_cue = any(re.search(rf"\b{re.escape(k)}\b", lower) for k in CREATE_CARD_KEYWORDS)
    has_payment_verb = any(re.search(rf"\b{re.escape(k)}\b", lower) for k in PAYMENT_KEYWORDS)
    has_daily_log_cue = any(
        re.search(rf"\b{re.escape(k)}\b", lower)
        for k in (
            "kharchi", "advance", "kharida", "bought", "spent", "full day", "half day",
            "din", "overtime", "ghante", "velai", "pani", "kelsa", "kaj", "joli",
        )
    ) or has_payment_verb
    if matched_cards and re.search(r"\bpayment\b", lower) and re.search(r"\d", lower) and not re.search(r"\b(?:weekly|monthly|daily|roz|payout)\b", lower):
        corrected = re.sub(r"\bpayment\b", "received", corrected, flags=re.I)
        has_daily_log_cue = True
    if matched_cards and re.search(r"\b(?:worked|work|kaam|\d+(?:\.\d+)? days?)\b", lower) and not re.search(r"\b(?:naya|new|chhutti|weekly|monthly|payout)\b", lower):
        has_daily_log_cue = True
    if has_create_cue and not has_daily_log_cue:
        client_name = _extract_client_name_for_new_card(corrected)
        trade = _detect_trade(corrected)
        rate = _extract_daily_rate(corrected)
        leave_rule = _extract_leave_rule(corrected)
        payout_cycle = _extract_payout_cycle(corrected)

        uncertain_field: Optional[str] = None
        confidence = 0.96
        if rate is None or rate <= 0:
            rate = 0.0
            confidence = 0.75
            uncertain_field = "amount"

        draft = WorkCardDraft(
            client_name=client_name,
            trade=trade,
            daily_rate=rate,
            leave_rule=leave_rule,
            payout_cycle=payout_cycle,
            phone="",
        )
        readback = (
            tpl["repair_amount"].format(client=client_name)
            if uncertain_field == "amount"
            else tpl["work_card"].format(
                client=client_name,
                trade=trade,
                rate=_format_num(rate),
                payout=payout_cycle,
            )
        )
        speech_txt = (
            (
                READBACK_TEMPLATES["hi"]["repair_amount"].format(client=client_name)
                if uncertain_field == "amount"
                else READBACK_TEMPLATES["hi"]["work_card"].format(
                    client=client_name,
                    trade=trade,
                    rate=_format_num(rate),
                    payout=payout_cycle,
                )
            )
            if language == "hinglish"
            else readback
        )
        return VoiceParseResponse(
            status="parsed",
            intent="create_work_card",
            work_card_draft=draft,
            net_balance_preview=rate,
            confidence=confidence,
            uncertain_field=uncertain_field,  # type: ignore[arg-type]
            readback_text=readback,
            speech_text=speech_txt,
            raw_transcript=transcript.strip(),
            normalized_transcript=corrected,
            engine=engine,
        )

    spoken_date = extract_spoken_relative_date(corrected)

    def candidate_items(card: WorkCardOut) -> List[LedgerItemDraft]:
        drafts, _ = _parse_daily_log_clauses(corrected, card.id, card.client_name, card.daily_rate)
        if not drafts and re.fullmatch(r"\d+(?:\.\d+)?", corrected.strip()):
            drafts = [LedgerItemDraft(card_id=card.id, client_name=card.client_name, entry_type="earning", amount=float(corrected))]
        for draft in drafts:
            draft.work_date = spoken_date
        return drafts

    # 3. Duplicate Client Disambiguation for daily_log
    if len(matched_cards) > 1:
        candidates: List[DisambiguationCandidate] = []
        for card in matched_cards:
            c_items = candidate_items(card)
            candidates.append(
                DisambiguationCandidate(
                    card_id=card.id,
                    client_name=card.client_name,
                    trade=card.trade,
                    daily_rate=card.daily_rate,
                    items=c_items,
                    net_balance_preview=_compute_net_preview(c_items),
                )
            )
        # Provisional items from first candidate
        opts = " ya ".join(c.client_name for c in matched_cards)
        rb_dis = tpl["disambiguate"].format(name="client", options=opts)
        sp_dis = (
            READBACK_TEMPLATES["hi"]["disambiguate"].format(
                name="ग्राहक", options=" या ".join(c.client_name for c in matched_cards)
            )
            if language == "hinglish"
            else rb_dis
        )
        return VoiceParseResponse(
            status="needs_disambiguation",
            intent="daily_log",
            items=candidates[0].items if candidates else [],
            candidates=candidates,
            net_balance_preview=candidates[0].net_balance_preview if candidates else 0.0,
            confidence=0.85,
            uncertain_field="client",
            readback_text=rb_dis,
            speech_text=sp_dis,
            raw_transcript=transcript.strip(),
            normalized_transcript=corrected,
            engine=engine,
        )

    # 4. Single client or unmatched client daily_log
    matched_card = matched_cards[0] if len(matched_cards) == 1 else None
    extracted_unmatched_name = (
        _extract_client_name_for_new_card(corrected) if matched_card is None else "New Client"
    )
    has_named_new_client = (
        matched_card is None and extracted_unmatched_name != "New Client"
    )
    card_id = matched_card.id if matched_card else None
    client_name = (
        matched_card.client_name
        if matched_card
        else (extracted_unmatched_name if has_named_new_client else "Unassigned Client")
    )
    rate = matched_card.daily_rate if matched_card else 0.0

    items, uncertain_field = _parse_daily_log_clauses(corrected, card_id, client_name, rate)

    # Fallback if no structured clauses matched (e.g. "Ramesh ji 500 advance" or plain number + client)
    if not items:
        nums = [float(x) for x in re.findall(r"\b(\d+(?:\.\d+)?)\b", corrected)]
        if (matched_card or has_named_new_client) and nums:
            items.append(
                LedgerItemDraft(
                    card_id=card_id,
                    client_name=client_name,
                    entry_type="earning",
                    amount=nums[0],
                    days=round(nums[0] / matched_card.daily_rate, 2)
                    if (matched_card and matched_card.daily_rate > 0)
                    else 1.0,
                    note="Work logged",
                    status="confirmed",
                )
            )
        elif nums and not matched_card:
            uncertain_field = "client"
            items.append(
                LedgerItemDraft(
                    card_id=None,
                    client_name=None,
                    entry_type="earning",
                    amount=nums[0],
                    days=1.0,
                    note="Select client card",
                    status="confirmed",
                    uncertain=True,
                )
            )
        else:
            return VoiceParseResponse(
                status="noise_retry",
                intent="unclear_noise",
                readback_text=tpl["noise"],
                speech_text=READBACK_TEMPLATES["hi"]["noise"] if language == "hinglish" else tpl["noise"],
                normalized_transcript=corrected,
                engine=engine,
            )

    new_card_draft: Optional[WorkCardDraft] = None
    if has_named_new_client and items:
        # Preserve named new client & prepare 1-tap new WorkCard + Ledger save draft
        inferred_rate = 0.0
        for it in items:
            if it.entry_type == "earning" and it.amount > 0:
                inferred_rate = round(it.amount / max(0.25, it.days or 1.0), 2)
                break

        new_card_draft = WorkCardDraft(
            client_name=client_name,
            trade=_detect_trade(corrected),
            daily_rate=inferred_rate,
            leave_rule="Sunday chhutti",
            payout_cycle="Weekly",
            phone="",
        )
        uncertain_field = None if inferred_rate else "amount"
        for it in items:
            it.client_name = client_name
            it.uncertain = not it.amount
    elif matched_card is None:
        if cards and items:
            candidates = []
            for card in cards:
                c_items = candidate_items(card)
                candidates.append(
                    DisambiguationCandidate(
                        card_id=card.id,
                        client_name=card.client_name,
                        trade=card.trade,
                        daily_rate=card.daily_rate,
                        items=c_items,
                        net_balance_preview=_compute_net_preview(c_items),
                    )
                )
            rb_client = tpl["repair_client"]
            sp_client = READBACK_TEMPLATES["hi"]["repair_client"] if language == "hinglish" else rb_client
            return VoiceParseResponse(
                status="needs_disambiguation",
                intent="daily_log",
                items=[],
                candidates=candidates,
                net_balance_preview=candidates[0].net_balance_preview if candidates else 0.0,
                confidence=0.82,
                uncertain_field="client",
                readback_text=rb_client,
                speech_text=sp_client,
                raw_transcript=transcript.strip(),
                normalized_transcript=corrected,
                corrections=corrections,
                engine=engine,
            )
        uncertain_field = "client"
        for it in items:
            it.uncertain = True

    confidence = 0.75 if uncertain_field else 0.96
    if spoken_date and items:
        for it in items:
            it.work_date = spoken_date
            if spoken_date not in (it.note or ""):
                it.note = f"{it.note} ({spoken_date})" if it.note else spoken_date
    net_preview = _compute_net_preview(items)

    if uncertain_field == "amount":
        readback = tpl["repair_amount"].format(client=client_name)
        speech_txt = (
            READBACK_TEMPLATES["hi"]["repair_amount"].format(client=client_name)
            if language == "hinglish"
            else readback
        )
    elif uncertain_field == "client":
        readback = tpl["repair_client"]
        speech_txt = (
            READBACK_TEMPLATES["hi"]["repair_client"]
            if language == "hinglish"
            else readback
        )
    else:
        readback = tpl["daily_log"].format(
            client=client_name,
            summary=_summarize_items_for_speech(items, language),
            net=_format_num(net_preview),
        )
        speech_txt = (
            READBACK_TEMPLATES["hi"]["daily_log"].format(
                client=client_name,
                summary=_summarize_items_for_speech(items, "hi"),
                net=_format_num(net_preview),
            )
            if language == "hinglish"
            else readback
        )

    return VoiceParseResponse(
        status="parsed",
        intent="daily_log",
        work_card_draft=new_card_draft,
        items=items,
        matched_card=matched_card,
        net_balance_preview=net_preview,
        confidence=confidence,
        uncertain_field=uncertain_field,  # type: ignore[arg-type]
        readback_text=readback,
        speech_text=speech_txt,
        raw_transcript=transcript.strip(),
        normalized_transcript=corrected,
        corrections=corrections,
        engine=engine,
    )
