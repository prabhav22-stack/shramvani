from __future__ import annotations

import os
import re
from typing import Any, Dict, List, Optional, Tuple

from models import (
    ClientDueSummary,
    DisambiguationCandidate,
    LedgerEntryOut,
    LedgerItemDraft,
    VoiceParseResponse,
    WorkCardCreate,
    WorkCardOut,
)

# Digit normalization for Devanagari & regional numerals
INDIC_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")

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
    "chaudah": 14,
    "pandrah": 15,
    "fifteen": 15,
    "solah": 16,
    "satrah": 17,
    "atharah": 18,
    "unnis": 19,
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
    "thousand": 1000,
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
    "capacitor",
    "paint",
    "samaan",
    "saman",
    "parts",
    "part",
    "petrol",
    "parking",
    "tape",
    "screw",
    "switch",
    "mcb",
    "putty",
    "roller",
    "sandpaper",
    "cement",
    "material",
    "kharida",
    "kharid",
    "kharch",
    "expense",
    "saaman",
    "saamaan",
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
    "din",
    "day",
    "days",
    "full day",
    "half day",
    "dihadi",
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
    cleaned = text.translate(INDIC_DIGITS)
    # Remove commas inside numbers like 4,500 -> 4500
    cleaned = re.sub(r"(?<=\d),(?=\d)", "", cleaned)
    # Normalize Rs./₹ prefix spacing
    cleaned = re.sub(r"[₹]\s*(\d+(?:\.\d+)?)", r"\1", cleaned)
    cleaned = re.sub(r"\b(?:rs\.?|inr)\s*(\d+(?:\.\d+)?)", r"\1", cleaned, flags=re.IGNORECASE)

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
                        if next_num is not None and low(j) not in ("do", "saath") or (
                            j + 1 < n and low(j + 1) in MULTIPLIER_WORDS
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


def apply_self_corrections(text: str) -> str:
    """
    Detect mid-sentence corrections like '500... nahi 600' or '1.5... sorry 2.5'
    and replace the preceding number with the corrected number.
    """
    corr_pattern = "|".join(re.escape(w) for w in CORRECTION_WORDS)
    # Match: <num1> <short filler/punct/units up to 18 chars> <correction_word> <optional filler> <num2>
    pattern = re.compile(
        rf"(\d+(?:\.\d+)?)\s*(?:[.,;!?…]+|\s+(?:rupaye|rs|din|day|ka|ke)?)*\s*\b(?:{corr_pattern})\b(?:\s+(?:actually|matlab|nahi|sorry|sirf|only))*\s*(\d+(?:\.\d+)?)",
        flags=re.IGNORECASE,
    )
    prev = text
    for _ in range(4):
        updated = pattern.sub(r"\2", prev)
        if updated == prev:
            break
        prev = updated
    return prev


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


def _clean_name_tokens(name: str) -> List[str]:
    tokens = re.findall(r"[a-z0-9]+", name.lower())
    return [t for t in tokens if t not in HONORIFICS and len(t) > 1]


def match_work_cards(text: str, cards: List[WorkCardOut]) -> List[WorkCardOut]:
    """
    Find all work cards matching the client name mentioned in the transcript.
    Returns >1 card when ambiguous (e.g., 'Sharma ji' matches both Sharma Electronics & Sharma ji (Flat 302)).
    """
    lower = text.lower()
    exact_matches: List[WorkCardOut] = []
    partial_matches: List[WorkCardOut] = []

    for card in cards:
        cname_low = card.client_name.lower()
        # Full name match (e.g. "sharma electronics" or "flat 302" or "ramesh ji")
        if cname_low in lower:
            exact_matches.append(card)
            continue

        # Check specific distinguishing tokens like "flat 302" or "electronics"
        core_tokens = _clean_name_tokens(card.client_name)
        matched_tokens = [tok for tok in core_tokens if re.search(rf"\b{re.escape(tok)}\b", lower)]
        if len(matched_tokens) == len(core_tokens) and len(core_tokens) > 0:
            exact_matches.append(card)
        elif len(matched_tokens) >= 1:
            partial_matches.append(card)

    if len(exact_matches) == 1 and not partial_matches:
        return exact_matches
    if len(exact_matches) == 1 and partial_matches:
        # e.g. "Sharma Electronics" matched exact; only return exact match if distinguishing token was spoken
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
    # Look for patterns like "Verma ji ke ghar", "Gupta ji ke yahan", "Suresh ka kaam", "for Verma ji"
    m = re.search(
        r"\b([A-Za-z][A-Za-z0-9.\s]{1,30}?)\s+(?:ke\s+ghar|ke\s+yahan|ke\s+paas|ka\s+kaam|ki\s+site|site|client)\b",
        text,
        flags=re.IGNORECASE,
    )
    if m:
        raw = m.group(1).strip()
        # Strip leading filler words like "aaj", "new", "naya"
        raw = re.sub(r"^(?:aaj|new|naya|ek|add)\s+", "", raw, flags=re.IGNORECASE).strip()
        words = raw.split()
        if len(words) > 3:
            words = words[-2:]
        return " ".join(w.capitalize() if w.lower() != "ji" else "ji" for w in words)

    m2 = re.search(r"\b(?:for|client)\s+([A-Za-z][A-Za-z0-9\s]{1,25})", text, flags=re.IGNORECASE)
    if m2:
        return m2.group(1).strip().title()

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
    Returns (items, uncertain_field).
    """
    clauses = [
        c.strip()
        for c in re.split(r"[,;]+|\b(?:aur|and|plus|tatha|phir|then|also)\b", corrected_text, flags=re.IGNORECASE)
        if c.strip()
    ]

    items: List[LedgerItemDraft] = []
    uncertain_field: Optional[str] = None

    for clause in clauses:
        low = clause.lower()
        nums = [float(x) for x in re.findall(r"\b(\d+(?:\.\d+)?)\b", clause)]

        # Check parts / out-of-pocket expenses first if explicit part keyword present
        has_part = any(re.search(rf"\b{re.escape(k)}\b", low) for k in PART_ITEM_KEYWORDS)
        has_advance = any(re.search(rf"\b{re.escape(k)}\b", low) for k in ADVANCE_KEYWORDS)
        has_earning = any(re.search(rf"\b{re.escape(k)}\b", low) for k in EARNING_KEYWORDS) or any(
            k in low for k in ("काम", "दिन", "दिहाड़ी", "velai", "pani", "kelsa", "naal", "roju")
        )
        has_payment = any(k in low for k in ("payment mila", "mil gaya", "de diya", "received", "paid me"))

        # Disambiguate "kharida" vs "liya"
        if has_part and not has_advance:
            item_name = "Parts / Samaan"
            for pk in PART_ITEM_KEYWORDS:
                if pk in low and pk not in ("kharida", "kharid", "kharch", "expense", "samaan", "saman"):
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

        if has_payment:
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

        if has_earning:
            days = 0.0
            overtime_hours = 0.0

            if "full day" in low or "poora din" in low or "pura din" in low:
                days = 1.0
            elif "half day" in low:
                days = 0.5
            else:
                # Look for "<num> din/day/naal/roju/divas"
                dm = re.search(
                    r"(\d+(?:\.\d+)?)\s*(?:din|day|days|naal|roju|divas|दिन)",
                    low,
                )
                if dm:
                    days = float(dm.group(1))
                elif re.search(r"\b(?:kaam|kam|velai|pani|kelsa|काम)\b", low) and not re.search(
                    r"(?:ghante|ghanta|hour|hours|hr|hrs|overtime)", low
                ):
                    days = 1.0

            om = re.search(r"(\d+(?:\.\d+)?)\s*(?:ghante|ghanta|hour|hours|hr|hrs)", low)
            if om:
                overtime_hours = float(om.group(1))
            elif "overtime" in low and nums and days == 0.0:
                overtime_hours = nums[0]

            if daily_rate > 0:
                earning_amt = round(days * daily_rate + overtime_hours * (daily_rate / 8.0), 2)
                note_parts = []
                if days > 0:
                    note_parts.append(f"{_format_num(days)} day(s) work @ ₹{_format_num(daily_rate)}/day")
                if overtime_hours > 0:
                    note_parts.append(f"+ {_format_num(overtime_hours)}h overtime")
                items.append(
                    LedgerItemDraft(
                        card_id=card_id,
                        client_name=client_name,
                        entry_type="earning",
                        amount=earning_amt,
                        days=days if days > 0 else round(overtime_hours / 8.0, 2),
                        note=" ".join(note_parts) or "Work logged",
                        status="confirmed",
                    )
                )
            else:
                # Missing client rate
                uncertain_field = uncertain_field or "client"
                items.append(
                    LedgerItemDraft(
                        card_id=card_id,
                        client_name=client_name,
                        entry_type="earning",
                        amount=nums[0] if nums else 0.0,
                        days=days or 1.0,
                        note="Work logged (select client rate)",
                        status="confirmed",
                        uncertain=True,
                    )
                )

    return items, uncertain_field


def _compute_net_preview(items: List[LedgerItemDraft]) -> float:
    total = 0.0
    for it in items:
        if it.entry_type in ("earning", "parts"):
            total += it.amount
        elif it.entry_type in ("advance", "payment"):
            total -= it.amount
    return round(total, 2)


# Localized readback templates for all 10 languages
READBACK_TEMPLATES: Dict[str, Dict[str, str]] = {
    "hinglish": {
        "noise": "Awaaz saaf nahi aayi. Kripya thoda dheere aur paas se dobara bolein.",
        "disambiguate": "Mujhe ek se zyada {name} mile hain. Sahi client chunein: {options}.",
        "work_card": "Naya kaam card taiyaar hai: {client} ({trade}), ₹{rate} roz, {payout} payment. Confirm karein?",
        "daily_log": "{client} ke liye entry taiyaar hai: {summary}. Net hisaab ₹{net}. Confirm karein?",
        "settlement": "{client} ka kul baaki ₹{net} hai ({days} din kaam, ₹{parts} samaan, ₹{adv} advance). WhatsApp bill bhej sakte hain.",
        "repair_amount": "{client} ki entry mein rakam clear nahi hai. Kripya amber box mein sahi rakam daalein.",
        "repair_client": "Client ka naam clear nahi hua. Kripya sahi client card chunein.",
    },
    "hi": {
        "noise": "आवाज़ साफ़ नहीं आई। कृपया थोड़ा धीरे और पास से दोबारा बोलें।",
        "disambiguate": "एक से ज़्यादा {name} मिले हैं। सही ग्राहक चुनें: {options}।",
        "work_card": "नया काम कार्ड तैयार है: {client} ({trade}), ₹{rate} रोज़। क्या सेव करें?",
        "daily_log": "{client} के लिए हिसाब तैयार है: {summary}। कुल नेट ₹{net}। पुष्टि करें?",
        "settlement": "{client} का कुल बकाया ₹{net} है। आप व्हाट्सएप बिल भेज सकते हैं।",
        "repair_amount": "राशि स्पष्ट नहीं है। कृपया पीले बॉक्स में सही राशि भरें।",
        "repair_client": "ग्राहक का नाम स्पष्ट नहीं है। कृपया सही ग्राहक चुनें।",
    },
    "ta": {
        "noise": "குரல் தெளிவாக இல்லை. தயவுசெய்து மீண்டும் தெளிவாக பேசவும்.",
        "disambiguate": "{name} பெயரில் ஒன்றுக்கு மேற்பட்ட வாடிக்கையாளர்கள் உள்ளனர்: {options}. சரியானவரை தேர்ந்தெடுக்கவும்.",
        "work_card": "புதிய வேலை அட்டை தயார்: {client} ({trade}), நாள் கூலி ₹{rate}. உறுதி செய்யவா?",
        "daily_log": "{client} கணக்கு தயார்: {summary}. நிகர தொகை ₹{net}. உறுதி செய்யவும்.",
        "settlement": "{client} நிலுவை தொகை ₹{net}. வாட்ஸ்அப் பில் அனுப்பலாம்.",
        "repair_amount": "தொகை தெளிவாக இல்லை. மஞ்சள் பெட்டியில் சரியான தொகையை உள்ளிடவும்.",
        "repair_client": "வாடிக்கையாளர் பெயர் தெளிவாக இல்லை. சரியான வாடிக்கையாளரைத் தேர்ந்தெடுக்கவும்.",
    },
    "te": {
        "noise": "వాయిస్ స్పష్టంగా లేదు. దయచేసి మళ్లీ స్పష్టంగా చెప్పండి.",
        "disambiguate": "{name} పేరుతో ఒకటి కంటే ఎక్కువ కార్డులు ఉన్నాయి: {options}. సరైనది ఎంచుకోండి.",
        "work_card": "కొత్త పని కార్డు సిద్ధంగా ఉంది: {client} ({trade}), రోజుకు ₹{rate}. నిర్ధారించాలా?",
        "daily_log": "{client} కోసం ఎంట్రీ సిద్ధం: {summary}. నికర మొత్తం ₹{net}. నిర్ధారించండి.",
        "settlement": "{client} బాకీ మొత్తం ₹{net}. వాట్సాప్ బిల్లు పంపవచ్చు.",
        "repair_amount": "మొత్తం స్పష్టంగా లేదు. దయచేసి పసుపు బాక్స్‌లో సరైన మొత్తం నమోదు చేయండి.",
        "repair_client": "క్లయింట్ పేరు స్పష్టంగా లేదు. దయచేసి సరైన కార్డును ఎంచుకోండి.",
    },
    "mr": {
        "noise": "आवाज स्पष्ट आला नाही. कृपया पुन्हा स्पष्ट बोला.",
        "disambiguate": "{name} नावाचे एकापेक्षा जास्त ग्राहक आहेत: {options}. योग्य ग्राहक निवडा.",
        "work_card": "नवीन काम कार्ड तयार आहे: {client} ({trade}), रोज ₹{rate}. सेव्ह करायचे का?",
        "daily_log": "{client} साठी नोंद तयार आहे: {summary}. एकूण नेट ₹{net}. पुष्टी करा.",
        "settlement": "{client} ची एकूण बाकी ₹{net} आहे. तुम्ही व्हॉट्सॲप बिल पाठवू शकता.",
        "repair_amount": "रक्कम स्पष्ट नाही. कृपया पिवळ्या बॉक्समध्ये योग्य रक्कम टाका.",
        "repair_client": "ग्राहकाचे नाव स्पष्ट नाही. कृपया योग्य ग्राहक निवडा.",
    },
    "kn": {
        "noise": "ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಸ್ಪಷ್ಟವಾಗಿ ಮಾತನಾಡಿ.",
        "disambiguate": "{name} ಹೆಸರಿನಲ್ಲಿ ಒಂದಕ್ಕಿಂತ ಹೆಚ್ಚು ಗ್ರಾಹಕರಿದ್ದಾರೆ: {options}. ಸರಿಯಾದವರನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
        "work_card": "ಹೊಸ ಕೆಲಸದ ಕಾರ್ಡ್ ಸಿದ್ಧವಾಗಿದೆ: {client} ({trade}), ದಿನಕ್ಕೆ ₹{rate}. ಖಚಿತಪಡಿಸಿ.",
        "daily_log": "{client} ಖಾತೆ ಸಿದ್ಧವಾಗಿದೆ: {summary}. ನಿವ್ವಳ ಮೊತ್ತ ₹{net}. ದೃಢೀಕರಿಸಿ.",
        "settlement": "{client} ಬಾಕಿ ಮೊತ್ತ ₹{net}. ವಾಟ್ಸಾಪ್ ಬಿಲ್ ಕಳುಹಿಸಬಹುದು.",
        "repair_amount": "ಮೊತ್ತ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ಹಳದಿ ಬಾಕ್ಸ್‌ನಲ್ಲಿ ಸರಿಯಾದ ಮೊತ್ತವನ್ನು ನಮೂದಿಸಿ.",
        "repair_client": "ಗ್ರಾಹಕರ ಹೆಸರು ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು ಗ್ರಾಹಕರನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
    },
    "bn": {
        "noise": "কথা স্পষ্ট শোনা যায়নি। অনুগ্রহ করে আবার স্পষ্ট করে বলুন।",
        "disambiguate": "{name} নামে একাধিক ক্লায়েন্ট আছেন: {options}। সঠিক ক্লায়েন্ট বেছে নিন।",
        "work_card": "নতুন কাজের কার্ড তৈরি: {client} ({trade}), দৈনিক ₹{rate}। কনফার্ম করবেন?",
        "daily_log": "{client}-এর হিসাব তৈরি: {summary}। মোট নিট ₹{net}। কনফার্ম করুন।",
        "settlement": "{client}-এর মোট পাওনা ₹{net}। হোয়াটসঅ্যাপ বিল পাঠাতে পারেন।",
        "repair_amount": "টাকার পরিমাণ স্পষ্ট নয়। অনুগ্রহ করে হলুদ ঘরে সঠিক পরিমাণ লিখুন।",
        "repair_client": "ক্লায়েন্টের নাম স্পষ্ট নয়। সঠিক কার্ড বেছে নিন।",
    },
    "gu": {
        "noise": "અવાજ સ્પષ્ટ આવ્યો નથી. કૃપા કરીને ફરીથી સ્પષ્ટ બોલો.",
        "disambiguate": "{name} નામના એકથી વધુ ગ્રાહકો છે: {options}. સાચો ગ્રાહક પસંદ કરો.",
        "work_card": "નવું કામ કાર્ડ તૈયાર છે: {client} ({trade}), રોજ ₹{rate}. કન્ફર્મ કરીએ?",
        "daily_log": "{client} માટે એન્ટ્રી તૈયાર છે: {summary}. કુલ નેટ ₹{net}. કન્ફર્મ કરો.",
        "settlement": "{client} ની કુલ બાકી રકમ ₹{net} છે. વોટ્સએપ બિલ મોકલી શકો છો.",
        "repair_amount": "રકમ સ્પષ્ટ નથી. કૃપા કરીને પીળા બોક્સમાં સાચી રકમ લખો.",
        "repair_client": "ગ્રાહકનું નામ સ્પષ્ટ નથી. કૃપા કરીને યોગ્ય ગ્રાહક પસંદ કરો.",
    },
    "ml": {
        "noise": "ശബ്ദം വ്യക്തമല്ല. ദയവായി വീണ്ടും വ്യക്തമായി പറയുക.",
        "disambiguate": "{name} എന്ന പേരിൽ ഒന്നിലധികം ക്ലയന്റുകൾ ഉണ്ട്: {options}. ശരിയായ ആളെ തിരഞ്ഞെടുക്കുക.",
        "work_card": "പുതിയ ജോലി കാർഡ് തയ്യാറാണ്: {client} ({trade}), ദിവസം ₹{rate}. സ്ഥിരീകരിക്കണോ?",
        "daily_log": "{client} എൻട്രി തയ്യാർ: {summary}. ആകെ തുക ₹{net}. സ്ഥിരീകരിക്കുക.",
        "settlement": "{client} ബാക്കി തുക ₹{net} ആണ്. വാട്ട്സ്ആപ്പ് ബിൽ അയക്കാം.",
        "repair_amount": "തുക വ്യക്തമല്ല. ദയവായി മഞ്ഞ ബോക്സിൽ ശരിയായ തുക നൽകുക.",
        "repair_client": "ക്ലയന്റിന്റെ പേര് വ്യക്തമല്ല. ശരിയായ കാർഡ് തിരഞ്ഞെടുക്കുക.",
    },
    "en": {
        "noise": "Sorry, I didn't catch that clearly. Please speak a little slower and try again.",
        "disambiguate": "I found multiple clients matching {name}: {options}. Tap the right one.",
        "work_card": "New Work Card ready: {client} ({trade}) at ₹{rate}/day, {payout} payout. Please confirm.",
        "daily_log": "Entry ready for {client}: {summary}. Net balance ₹{net}. Tap Confirm to save.",
        "settlement": "{client} owes ₹{net} ({days} days work, ₹{parts} parts, ₹{adv} advance). Ready to send on WhatsApp.",
        "repair_amount": "The amount for {client} was unclear. Please tap the amber field to fix it.",
        "repair_client": "Could not identify the client. Please pick a Work Card in the amber field.",
    },
}


def _get_templates(lang: str) -> Dict[str, str]:
    return READBACK_TEMPLATES.get(lang, READBACK_TEMPLATES["hinglish"])


def _summarize_items_for_speech(items: List[LedgerItemDraft]) -> str:
    parts_str: List[str] = []
    for it in items:
        if it.entry_type == "earning":
            parts_str.append(f"+₹{_format_num(it.amount)} earning")
        elif it.entry_type == "advance":
            parts_str.append(f"-₹{_format_num(it.amount)} advance")
        elif it.entry_type == "parts":
            parts_str.append(f"+₹{_format_num(it.amount)} {it.note or 'parts'}")
        elif it.entry_type == "payment":
            parts_str.append(f"-₹{_format_num(it.amount)} paid")
    return ", ".join(parts_str)


def parse_voice_command(
    transcript: str,
    language: str,
    cards: List[WorkCardOut],
    dues_by_card: Optional[Dict[int, ClientDueSummary]] = None,
) -> VoiceParseResponse:
    """
    Deterministic offline Indian-language & code-mix voice parser.
    Supports spoken numbers/fractions, self-corrections, multi-intent splitting,
    duplicate client disambiguation, noise gating, and localized spoken readback.
    """
    api_key_set = bool(os.environ.get("GEMINI_API_KEY", "").strip())
    engine = "gemini" if api_key_set else "local"
    tpl = _get_templates(language)

    if is_noise_or_empty(transcript):
        return VoiceParseResponse(
            status="noise_retry",
            intent="unclear_noise",
            readback_text=tpl["noise"],
            normalized_transcript="",
            engine=engine,
        )

    normalized = normalize_indian_numbers(transcript)
    corrected = apply_self_corrections(normalized)
    lower = corrected.lower()

    matched_cards = match_work_cards(corrected, cards)

    # 1. Settlement request check
    is_settlement = any(
        re.search(rf"\b{re.escape(k)}\b", lower) if k.isascii() else (k in lower)
        for k in SETTLEMENT_KEYWORDS
    )
    if is_settlement:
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
            opts = ", ".join(c.client_name for c in matched_cards)
            return VoiceParseResponse(
                status="needs_disambiguation",
                intent="settlement_request",
                candidates=candidates,
                readback_text=tpl["disambiguate"].format(name="client", options=opts),
                normalized_transcript=corrected,
                engine=engine,
            )

        target_card = matched_cards[0] if matched_cards else (cards[0] if cards else None)
        if target_card and dues_by_card and target_card.id in dues_by_card:
            summary = dues_by_card[target_card.id]
            return VoiceParseResponse(
                status="settlement",
                intent="settlement_request",
                matched_card=target_card,
                net_balance_preview=summary.net_pending,
                settlement_summary=summary,
                readback_text=tpl["settlement"].format(
                    client=target_card.client_name,
                    net=_format_num(summary.net_pending),
                    days=_format_num(summary.total_days),
                    parts=_format_num(summary.total_parts),
                    adv=_format_num(summary.total_advances),
                ),
                normalized_transcript=corrected,
                engine=engine,
            )

    # 2. Create Work Card check
    has_create_cue = any(re.search(rf"\b{re.escape(k)}\b", lower) for k in CREATE_CARD_KEYWORDS)
    has_daily_log_cue = any(
        re.search(rf"\b{re.escape(k)}\b", lower)
        for k in ("kharchi", "advance", "kharida", "full day", "half day", "din", "overtime", "ghante")
    )
    if has_create_cue and not has_daily_log_cue:
        client_name = _extract_client_name_for_new_card(corrected)
        trade = _detect_trade(corrected)
        rate = _extract_daily_rate(corrected)
        leave_rule = _extract_leave_rule(corrected)
        payout_cycle = _extract_payout_cycle(corrected)

        uncertain_field: Optional[str] = None
        confidence = 0.96
        if rate is None or rate <= 0:
            rate = 500.0
            confidence = 0.75
            uncertain_field = "amount"

        draft = WorkCardCreate(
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
        return VoiceParseResponse(
            status="parsed",
            intent="create_work_card",
            work_card_draft=draft,
            net_balance_preview=rate,
            confidence=confidence,
            uncertain_field=uncertain_field,  # type: ignore[arg-type]
            readback_text=readback,
            normalized_transcript=corrected,
            engine=engine,
        )

    # 3. Duplicate Client Disambiguation for daily_log
    if len(matched_cards) > 1:
        candidates: List[DisambiguationCandidate] = []
        for card in matched_cards:
            c_items, _ = _parse_daily_log_clauses(corrected, card.id, card.client_name, card.daily_rate)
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
        return VoiceParseResponse(
            status="needs_disambiguation",
            intent="daily_log",
            items=candidates[0].items if candidates else [],
            candidates=candidates,
            net_balance_preview=candidates[0].net_balance_preview if candidates else 0.0,
            confidence=0.85,
            uncertain_field="client",
            readback_text=tpl["disambiguate"].format(name="client", options=opts),
            normalized_transcript=corrected,
            engine=engine,
        )

    # 4. Single client or unmatched client daily_log
    matched_card = matched_cards[0] if len(matched_cards) == 1 else None
    card_id = matched_card.id if matched_card else None
    client_name = matched_card.client_name if matched_card else "Unassigned Client"
    rate = matched_card.daily_rate if matched_card else 0.0

    items, uncertain_field = _parse_daily_log_clauses(corrected, card_id, client_name, rate)

    # Fallback if no structured clauses matched (e.g. "Ramesh ji 500 advance" or plain number + client)
    if not items:
        nums = [float(x) for x in re.findall(r"\b(\d+(?:\.\d+)?)\b", corrected)]
        if matched_card and nums:
            items.append(
                LedgerItemDraft(
                    card_id=card_id,
                    client_name=client_name,
                    entry_type="earning",
                    amount=nums[0],
                    days=round(nums[0] / matched_card.daily_rate, 2) if matched_card.daily_rate > 0 else 1.0,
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
                normalized_transcript=corrected,
                engine=engine,
            )

    if matched_card is None:
        uncertain_field = "client"
        for it in items:
            it.uncertain = True

    confidence = 0.75 if uncertain_field else 0.96
    net_preview = _compute_net_preview(items)

    if uncertain_field == "amount":
        readback = tpl["repair_amount"].format(client=client_name)
    elif uncertain_field == "client":
        readback = tpl["repair_client"]
    else:
        readback = tpl["daily_log"].format(
            client=client_name,
            summary=_summarize_items_for_speech(items),
            net=_format_num(net_preview),
        )

    return VoiceParseResponse(
        status="parsed",
        intent="daily_log",
        items=items,
        matched_card=matched_card,
        net_balance_preview=net_preview,
        confidence=confidence,
        uncertain_field=uncertain_field,  # type: ignore[arg-type]
        readback_text=readback,
        normalized_transcript=corrected,
        engine=engine,
    )
