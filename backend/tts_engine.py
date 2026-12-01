from __future__ import annotations

import asyncio
import logging
import re
from collections import OrderedDict
from typing import Dict, Literal, Tuple

import edge_tts

logger = logging.getLogger("shramvani.tts")

VoiceGender = Literal["female", "male"]
VoiceSpeed = Literal["slow", "normal", "fast"]
TTS_TIMEOUT_SECONDS = 10

VOICE_PERSONAS: Dict[str, Dict[VoiceGender, str]] = {
    "hi": {"female": "hi-IN-SwaraNeural", "male": "hi-IN-MadhurNeural"},
    "hinglish": {"female": "hi-IN-SwaraNeural", "male": "hi-IN-MadhurNeural"},
    "en": {"female": "en-IN-NeerjaNeural", "male": "en-IN-PrabhatNeural"},
    "ta": {"female": "ta-IN-PallaviNeural", "male": "ta-IN-ValluvarNeural"},
    "te": {"female": "te-IN-ShrutiNeural", "male": "te-IN-MohanNeural"},
    "mr": {"female": "mr-IN-AarohiNeural", "male": "mr-IN-ManoharNeural"},
    "kn": {"female": "kn-IN-SapnaNeural", "male": "kn-IN-GaganNeural"},
    "bn": {"female": "bn-IN-TanishaaNeural", "male": "bn-IN-BashkarNeural"},
    "gu": {"female": "gu-IN-DhwaniNeural", "male": "gu-IN-NiranjanNeural"},
    "ml": {"female": "ml-IN-SobhanaNeural", "male": "ml-IN-MidhunNeural"},
}

SPEED_RATE_MAP: Dict[str, str] = {
    "slow": "-12%",
    "normal": "-2%",
    "fast": "+8%",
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

_TTS_CACHE: OrderedDict[Tuple[str, str, str, str, bool], Tuple[bytes, str]] = OrderedDict()
_MAX_CACHE_ITEMS = 80


def get_neural_voice_id(language: str, voice_gender: str = "female") -> str:
    gender: VoiceGender = "male" if voice_gender == "male" else "female"
    lang_map = VOICE_PERSONAS.get(language, VOICE_PERSONAS["hinglish"])
    return lang_map[gender]


def prepare_for_speech(text: str, language: str) -> str:
    """Clean UI artifacts and normalize currency/acronyms into warm spoken phrasing."""
    if not text:
        return ""

    # Remove emojis & visual symbols
    out = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", text)
    conjunction = "और" if language in ("hi", "hinglish") else "and"
    out = out.replace("&", f" {conjunction} ")
    # Keep user supplied markup and quote characters out of the SSML text node.
    out = re.sub(r"[<>\"“”‘’]", " ", out)
    out = re.sub(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]+", " ", out)
    out = re.sub(r"[•|·*_#`~\[\]()✕✓→←]+", " ", out)

    # For Hinglish or Hindi, always speak currency cleanly in Devanagari/native word
    cur_word = "रुपये" if language == "hi" else CURRENCY_WORD.get(language, "rupees")
    # Remove Indian commas inside digits e.g. 1,830 -> 1830
    out = re.sub(r"(?<=\d),(?=\d)", "", out)
    # Convert +₹1200 / -₹200 / ₹1200 into natural spoken currency with gentle pause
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
        out = re.sub(r"\bUPI\b", "यूपीआई", out, flags=re.IGNORECASE)
        out = re.sub(r"\bKYC\b", "केवाईसी", out, flags=re.IGNORECASE)
        out = re.sub(r"\bMAB\b", "मिनिमम बैलेंस", out, flags=re.IGNORECASE)
        out = re.sub(r"\bSMS\b", "एसएमएस", out, flags=re.IGNORECASE)
        out = re.sub(r"\bPIN\b", "पिन", out, flags=re.IGNORECASE)
    else:
        out = re.sub(r"\b1\.5\s*days?\b", "one and a half days", out, flags=re.IGNORECASE)
        out = re.sub(r"\b0\.5\s*days?\b", "half a day", out, flags=re.IGNORECASE)
        out = re.sub(r"/\s*(?:day|din)", " per day", out, flags=re.IGNORECASE)
        out = re.sub(r"\bUPI\b", "U P I", out, flags=re.IGNORECASE)
        out = re.sub(r"\bKYC\b", "K Y C", out, flags=re.IGNORECASE)
        out = re.sub(r"\bMAB\b", "minimum balance", out, flags=re.IGNORECASE)
        out = re.sub(r"\bSMS\b", "S M S", out, flags=re.IGNORECASE)

    out = re.sub(r"\s*,\s*(?:,\s*)+", ", ", out)
    out = re.sub(r"\s+", " ", out).strip(" ,")
    return out


async def _run_edge_tts(text: str, voice: str, rate: str, pitch: str = "+0Hz") -> bytes:
    communicate = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
    chunks: list[bytes] = []
    async for chunk in communicate.stream():
        if chunk.get("type") == "audio" and chunk.get("data"):
            chunks.append(chunk["data"])
    audio = b"".join(chunks)
    if not audio:
        raise RuntimeError(f"Empty audio stream from voice {voice}")
    return audio


async def synthesize_speech(
    text: str,
    language: str = "hinglish",
    voice_gender: str = "female",
    speed: str = "normal",
    urgent: bool = False,
) -> Tuple[bytes, str]:
    """
    Synthesize warm continuous neural MP3 bytes via edge-tts with an 80-item LRU cache.
    Returns (mp3_bytes, voice_id). Never artificially alters pitch (+0Hz always).
    """
    if not isinstance(text, str) or not text.strip():
        raise ValueError("Nothing to speak")

    gender = "male" if voice_gender == "male" else "female"
    spd = speed if speed in SPEED_RATE_MAP else "normal"
    # Always normalize Hinglish through Hindi rules when Devanagari text is passed
    prep_lang = "hi" if (language == "hinglish" and re.search(r"[\u0900-\u097F]", text)) else language
    cleaned = prepare_for_speech(text, prep_lang)
    if not cleaned:
        raise ValueError("Nothing to speak")

    voice = get_neural_voice_id(language, gender)
    rate = SPEED_RATE_MAP.get(spd, "-2%")
    pitch = "+0Hz"

    cache_key = (cleaned, language, gender, spd, bool(urgent))
    if cache_key in _TTS_CACHE:
        _TTS_CACHE.move_to_end(cache_key)
        return _TTS_CACHE[cache_key]

    try:
        audio = await asyncio.wait_for(
            _run_edge_tts(cleaned, voice, rate, pitch),
            timeout=TTS_TIMEOUT_SECONDS,
        )
    except Exception as exc:
        logger.error(
            "edge-tts synthesis failed for voice=%s lang=%s gender=%s speed=%s: %s",
            voice,
            language,
            gender,
            spd,
            exc,
        )
        raise

    _TTS_CACHE[cache_key] = (audio, voice)
    if len(_TTS_CACHE) > _MAX_CACHE_ITEMS:
        _TTS_CACHE.popitem(last=False)
    return audio, voice


PREWARM_PHRASES: list[tuple[str, str, str]] = [
    (
        "hi",
        "female",
        "नमस्ते जी! श्रमवाणी में आपका स्वागत है। मैं श्रमवाणी की साथी हूँ। नीचे वाला माइक दबाकर बोलिए, आपका सारा हिसाब मैं संभाल लूँगी।",
    ),
    (
        "hi",
        "male",
        "नमस्ते जी! श्रमवाणी में आपका स्वागत है। मैं श्रमवाणी की साथी हूँ। नीचे वाला माइक दबाकर बोलिए, आपका सारा हिसाब मैं संभाल लूँगी।",
    ),
    (
        "en",
        "female",
        "Namaste! Welcome to ShramVani. Just tap the mic and speak naturally—I will take care of your work log and calculations.",
    ),
    (
        "hi",
        "female",
        "माफ़ कीजिएगा जी, आवाज़ साफ नहीं सुनाई दी। एक बार फिर से माइक दबाकर आराम से बोलिएगा।",
    ),
]


async def prewarm_tts_cache() -> None:
    """Silently pre-warm core welcome & demo phrases in the background without blocking startup."""
    for lang, gender, phrase in PREWARM_PHRASES:
        try:
            await synthesize_speech(phrase, language=lang, voice_gender=gender, speed="normal")
        except Exception as exc:
            logger.debug("TTS prewarm skipped (%s/%s): %s", lang, gender, exc)
