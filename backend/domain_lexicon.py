"""Conservative aliases for common Indian worker bookkeeping speech.

This is a small, editable domain lexicon, not an attempt to enumerate every
possible utterance. Aliases are normalized only when they have a clear
bookkeeping equivalent; client names and amounts are left untouched.
"""
from __future__ import annotations

import re

# Canonical spellings are terms already understood by parser.py. Keep entries
# grouped by intent so additions can be reviewed without changing parser rules.
ALIASES: dict[str, tuple[str, ...]] = {
    "hajiri": (
        "hazri", "haazri", "hajri", "hajari", "haziri", "hajeri", "hajaree",
        "hazaree", "hajare", "hajriya", "hajri lagao", "hajiri lagao",
        "hajiri laga do", "hajri laga do", "roj ki hajiri", "rojana hajiri",
        "attendance", "mark attendance", "present laga do", "upasthiti",
    ),
    "dihadi": (
        "dihari", "dihaadi", "dihadi", "majdoori", "mazdoori", "majuri",
        "mazduri", "rojgar", "rojgaar", "daily wage", "wage", "wages",
        "labour charge", "labor charge",
    ),
    "kharchi": (
        "kharch", "kharcha", "kharchaa", "peshgi",
    ),
    "samaan": (
        "saman", "saaman", "saamaan", "samagri", "samagree", "material",
        "materials", "parts", "supply", "supplies", "samagri", "samagree",
    ),
    "payment": (
        "paisa mila", "paise mile", "payment aaya", "payment aya", "jama hua",
        "bhugtan mila", "bhugtaan mila", "wasooli", "vasooli", "received payment",
    ),
    "hisaab": (
        "hisab", "hisaab kitab", "hisab kitab", "lekha", "lekha jokha",
        "total baki", "total baaki", "settle karo", "final hisaab",
    ),
    "chhutti": (
        "chutti", "chuttiyan", "chhuttiyan", " छुट्टी ", "leave day", "off day",
        "weekly off", "raja", "avkash",
    ),
    "full day": ("poora din", "pura din", "poore din", "pore din", "fulltime"),
    "half day": ("aadha din", "aadhha din", "aadhe din", "halfday", "half-time"),
}


def normalize_domain_words(text: str) -> str:
    """Normalize unambiguous phrase/word variants, longest aliases first."""
    out = text
    substitutions = sorted(
        ((alias.strip(), canonical) for canonical, aliases in ALIASES.items() for alias in aliases),
        key=lambda item: len(item[0]),
        reverse=True,
    )
    for alias, canonical in substitutions:
        # ASCII aliases are matched as whole phrases. Unicode aliases can also
        # use this boundary because Python's Unicode word class is supported.
        pattern = rf"(?<!\w){re.escape(alias)}(?!\w)"
        out = re.sub(pattern, canonical, out, flags=re.IGNORECASE)
    return re.sub(r"\s+", " ", out).strip()


LEXICON_TERMS = tuple(ALIASES.keys()) + tuple(
    alias.strip() for aliases in ALIASES.values() for alias in aliases
)
