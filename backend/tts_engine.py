from __future__ import annotations

import logging
import re
from collections import OrderedDict
from typing import Dict, Tuple

import edge_tts

logger = logging.getLogger("shramvani.tts")

VOICE_MAP: Dict[str, str] = {
    "hi": "hi-IN-SwaraNeural",
    "hinglish": "hi-IN-SwaraNeural",
    "en": "en-IN-NeerjaNeural",
    "ta": "ta-IN-PallaviNeural",
    "te": "te-IN-ShrutiNeural",
    "mr": "mr-IN-AarohiNeural",
    "kn": "kn-IN-SapnaNeural",
    "bn": "bn-IN-TanishaaNeural",
    "gu": "gu-IN-DhwaniNeural",
    "ml": "ml-IN-SobhnaNeural",
}

CURRENCY_WORD: Dict[str, str] = {
    "hinglish": "rupaye",
    "hi": "रुपये",
    "ta": "ரூபாய்",
    "te": "రూపాయలు",
    "mr": "रुपये",
    "kn": "ರೂಪಾಯಿ",
    "bn": "টাকা",
    "gu": "રૂપિયા",
    "ml": "രൂപ",
    "en": "rupees",
}

_TTS_CACHE: OrderedDict[Tuple[str, str, bool], bytes] = OrderedDict()
_MAX_CACHE_ITEMS = 64


def prepare_for_speech(text: str, language: str) -> str:
    """Clean UI artifacts and normalize currency/acronyms into warm spoken phrasing."""
    if not text:
        return ""

    # Remove emojis & visual symbols
    out = re.sub(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]+", " ", text)
    out = re.sub(r"[•|·*_#`~\[\]()✕✓→←]+", " ", out)

    cur_word = CURRENCY_WORD.get(language, "rupees")
    # Remove Indian commas inside digits e.g. 1,830 -> 1830
    out = re.sub(r"(?<=\d),(?=\d)", "", out)
    # Convert +₹1200 / -₹200 / ₹1200 into natural spoken currency with brief surrounding pauses
    out = re.sub(r"[+-]?\s*₹\s*(\d+(?:\.\d+)?)", rf", \1 {cur_word}, ", out)

    if language == "hi":
        out = re.sub(r"\b1\.5\s*(?:din|day|दिन)\b", "डेढ़ दिन", out, flags=re.IGNORECASE)
        out = re.sub(r"\b0\.5\s*(?:din|day|दिन)\b", "आधा दिन", out, flags=re.IGNORECASE)
        out = re.sub(r"\b2\.5\s*(?:din|day|दिन)\b", "ढाई दिन", out, flags=re.IGNORECASE)
        out = re.sub(r"/\s*(?:day|din|दिन)", " प्रति दिन", out, flags=re.IGNORECASE)
        out = re.sub(r"\bUPI\b", "यूपीआई", out, flags=re.IGNORECASE)
        out = re.sub(r"\bKYC\b", "केवाईसी", out, flags=re.IGNORECASE)
        out = re.sub(r"\bMAB\b", "मिनिमम बैलेंस", out, flags=re.IGNORECASE)
        out = re.sub(r"\bSMS\b", "एसएमएस", out, flags=re.IGNORECASE)
        out = re.sub(r"\bPIN\b", "पिन", out, flags=re.IGNORECASE)
    elif language == "hinglish":
        out = re.sub(r"\b1\.5\s*(?:din|day)\b", "dedh din", out, flags=re.IGNORECASE)
        out = re.sub(r"\b0\.5\s*(?:din|day)\b", "aadha din", out, flags=re.IGNORECASE)
        out = re.sub(r"\b2\.5\s*(?:din|day)\b", "dhai din", out, flags=re.IGNORECASE)
        out = re.sub(r"/\s*(?:day|din)", " roz", out, flags=re.IGNORECASE)
        out = re.sub(r"\bUPI\b", "U P I", out, flags=re.IGNORECASE)
        out = re.sub(r"\bKYC\b", "K Y C", out, flags=re.IGNORECASE)
        out = re.sub(r"\bMAB\b", "minimum balance", out, flags=re.IGNORECASE)
        out = re.sub(r"\bSMS\b", "S M S", out, flags=re.IGNORECASE)
    else:
        out = re.sub(r"\b1\.5\s*days?\b", "one and a half days", out, flags=re.IGNORECASE)
        out = re.sub(r"\b0\.5\s*days?\b", "half a day", out, flags=re.IGNORECASE)
        out = re.sub(r"/\s*(?:day|din)", " per day", out, flags=re.IGNORECASE)
        out = re.sub(r"\bUPI\b", "U P I", out, flags=re.IGNORECASE)
        out = re.sub(r"\bKYC\b", "K Y C", out, flags=re.IGNORECASE)
        out = re.sub(r"\bMAB\b", "minimum balance", out, flags=re.IGNORECASE)
        out = re.sub(r"\bSMS\b", "S M S", out, flags=re.IGNORECASE)

    # Clean duplicate commas/spaces and trim leading/trailing punctuation pauses
    out = re.sub(r"\s*,\s*(?:,\s*)+", ", ", out)
    out = re.sub(r"\s+", " ", out).strip(" ,")
    return out


async def _run_edge_tts(text: str, voice: str, rate: str, pitch: str) -> bytes:
    communicate = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
    chunks: list[bytes] = []
    async for chunk in communicate.stream():
        if chunk.get("type") == "audio" and chunk.get("data"):
            chunks.append(chunk["data"])
    audio = b"".join(chunks)
    if not audio:
        raise RuntimeError(f"Empty audio stream from voice {voice}")
    return audio


async def synthesize_speech(text: str, language: str = "hinglish", urgent: bool = False) -> bytes:
    """Synthesize warm neural MP3 bytes via edge-tts with an in-memory 64-item LRU cache."""
    cleaned = prepare_for_speech(text, language)
    if not cleaned:
        raise ValueError("Nothing to speak")

    cache_key = (cleaned, language, bool(urgent))
    if cache_key in _TTS_CACHE:
        _TTS_CACHE.move_to_end(cache_key)
        return _TTS_CACHE[cache_key]

    voice = VOICE_MAP.get(language, "hi-IN-SwaraNeural")
    rate = "-12%"
    pitch = "+0Hz"

    try:
        audio = await _run_edge_tts(cleaned, voice, rate, pitch)
    except Exception as exc:
        logger.warning("edge-tts synthesis failed for voice=%s lang=%s: %s", voice, language, exc)
        raise

    _TTS_CACHE[cache_key] = audio
    if len(_TTS_CACHE) > _MAX_CACHE_ITEMS:
        _TTS_CACHE.popitem(last=False)
    return audio


PREWARM_PHRASES: list[tuple[str, str]] = [
    ("hi", "नमस्ते जी, श्रमवाणी में स्वागत है। बोलकर काम और हिसाब लिखने के लिए माइक दबाएं।"),
    ("en", "Welcome to ShramVani. Tap the microphone and speak to log your work or check dues."),
    ("hi", "जी बिल्कुल! शर्मा जी का डेढ़ दिन काम और 600 रुपये तार का हिसाब लिख लिया है। क्या सेव कर दूँ?"),
    ("hi", "एक से ज़्यादा शर्मा मिले हैं। सही ग्राहक चुनें।"),
    ("hi", "शर्मा जी का कुल बाकी हिसाब तैयार है।"),
    ("hi", "वर्मा जी का आधा दिन काम और 350 रुपये पाइप सामान लिख लिया है। क्या सेव कर दूँ?"),
    ("en", "Got it! I have drafted today's entry. Shall I save it to your ledger?"),
    ("en", "I found more than one Sharma. Please tap the right client."),
]


async def prewarm_tts_cache() -> None:
    """Silently pre-warm core welcome & demo phrases in the background without blocking startup."""
    for lang, phrase in PREWARM_PHRASES:
        try:
            await synthesize_speech(phrase, language=lang, urgent=False)
        except Exception as exc:
            logger.debug("TTS prewarm skipped (%s): %s", lang, exc)
