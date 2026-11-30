import { LanguageCode } from "../types";

export interface RegionQuickPill {
  id: string;
  label: string;
  languages: LanguageCode[];
}

export const REGION_QUICK_PILLS: RegionQuickPill[] = [
  { id: "north", label: "North / Bihar-UP", languages: ["hi", "hinglish", "en"] },
  { id: "mh", label: "Maharashtra", languages: ["mr", "hi", "hinglish"] },
  { id: "south", label: "South", languages: ["ta", "te", "kn", "ml"] },
  { id: "bengal", label: "Bengal", languages: ["bn", "hi"] },
  { id: "gujarat", label: "Gujarat", languages: ["gu", "hi"] },
];

/** Spoken 2-second native-script preview strings for Screen 1 audio preview buttons */
export const LANGUAGE_PREVIEW_SPEECH: Record<LanguageCode, string> = {
  hinglish: "नमस्ते, आसान हिन्दी और इंग्लिश मिक्स चुनें।",
  hi: "नमस्ते, हिन्दी चुनें।",
  ta: "வணக்கம், தமிழ் தேர்வு செய்யுங்கள்.",
  te: "నమస్కారం, తెలుగు ఎంచుకోండి.",
  mr: "नमस्कार, मराठी निवडा.",
  kn: "ನಮಸ್ಕಾರ, ಕನ್ನಡ ಆಯ್ಕೆಮಾಡಿ.",
  bn: "নমস্কার, বাংলা বেছে নিন।",
  gu: "નમસ્તે, ગુજરાતી પસંદ કરો.",
  ml: "നമസ്കാരം, മലയാളം തിരഞ്ഞെടുക്കുക.",
  en: "Hello, choose English.",
};

/** Spoken language & major Indian city/state aliases across English, Romanized, and native scripts */
const KEYWORD_TO_LOCALE: { code: LanguageCode; terms: string[] }[] = [
  {
    code: "hinglish",
    terms: ["hinglish", "hindi english", "easy mix", "मिक्स", "हिंग्लिश"],
  },
  {
    code: "ta",
    terms: [
      "tamil",
      "tanglish",
      "chennai",
      "madras",
      "coimbatore",
      "madurai",
      "trichy",
      "salem",
      "tamil nadu",
      "tamilnadu",
      "தமிழ்",
      "சென்னை",
      "கோவை",
      "மதுரை",
      "तमिल",
      "चेन्नई",
    ],
  },
  {
    code: "te",
    terms: [
      "telugu",
      "hyderabad",
      "vijayawada",
      "visakhapatnam",
      "vizag",
      "warangal",
      "guntur",
      "tirupati",
      "andhra",
      "andhra pradesh",
      "telangana",
      "తెలుగు",
      "హైదరాబాద్",
      "విజయవాడ",
      "तेलुगु",
      "हैदराबाद",
    ],
  },
  {
    code: "mr",
    terms: [
      "marathi",
      "mumbai",
      "bombay",
      "pune",
      "poona",
      "nagpur",
      "nashik",
      "thane",
      "aurangabad",
      "maharashtra",
      "मराठी",
      "मुंबई",
      "पुणे",
      "नागपूर",
      "नागपुर",
      "महाराष्ट्र",
    ],
  },
  {
    code: "kn",
    terms: [
      "kannada",
      "bengaluru",
      "bangalore",
      "mysuru",
      "mysore",
      "mangalore",
      "hubli",
      "karnataka",
      "ಕನ್ನಡ",
      "ಬೆಂಗಳೂರು",
      "ಮೈಸೂರು",
      "कन्नड़",
      "बेंगलुरु",
      "बैंगलोर",
    ],
  },
  {
    code: "bn",
    terms: [
      "bengali",
      "bangla",
      "kolkata",
      "calcutta",
      "howrah",
      "siliguri",
      "asansol",
      "west bengal",
      "bengal",
      "বাংলা",
      "কলকাতা",
      "হাওড়া",
      "बंगाली",
      "बांग्ला",
      "कोलकाता",
    ],
  },
  {
    code: "gu",
    terms: [
      "gujarati",
      "ahmedabad",
      "surat",
      "vadodara",
      "baroda",
      "rajkot",
      "gujarat",
      "ગુજરાતી",
      "અમદાવાદ",
      "સુરત",
      "વડોદરા",
      "गुजराती",
      "अहमदाबाद",
      "सूरत",
    ],
  },
  {
    code: "ml",
    terms: [
      "malayalam",
      "kochi",
      "cochin",
      "trivandrum",
      "thiruvananthapuram",
      "kozhikode",
      "calicut",
      "thrissur",
      "kerala",
      "മലയാളം",
      "കൊച്ചി",
      "തിരുവനന്തപുരം",
      "मलयालम",
      "कोच्चि",
      "केरल",
    ],
  },
  {
    code: "hi",
    terms: [
      "hindi",
      "patna",
      "bihar",
      "gaya",
      "muzaffarpur",
      "ranchi",
      "jharkhand",
      "delhi",
      "new delhi",
      "noida",
      "gurgaon",
      "gurugram",
      "lucknow",
      "kanpur",
      "varanasi",
      "banaras",
      "agra",
      "prayagraj",
      "jaipur",
      "jodhpur",
      "udaipur",
      "bhopal",
      "indore",
      "raipur",
      "uttar pradesh",
      "up",
      "mp",
      "madhya pradesh",
      "rajasthan",
      "haryana",
      "uttarakhand",
      "himachal",
      "chandigarh",
      "हिन्दी",
      "हिंदी",
      "पटना",
      "बिहार",
      "दिल्ली",
      "लखनऊ",
      "जयपुर",
      "भोपाल",
      "इंदौर",
      "कानपुर",
      "बनारस",
      "रांची",
    ],
  },
  {
    code: "en",
    terms: ["english", "angrezi", "अंग्रेजी", "अंग्रेज़ी", "इंग्लिश"],
  },
];

export interface OnboardingVoiceDetails {
  language: LanguageCode | null;
  languageExplicit: boolean;
  name?: string;
  city?: string;
  state?: string;
}

const STATE_LOCALES: { state: string; language: LanguageCode; aliases: string[] }[] = [
  { state: "Bihar", language: "hi", aliases: ["bihar", "बिहार"] },
  { state: "Jharkhand", language: "hi", aliases: ["jharkhand", "झारखंड", "झारखण्ड"] },
  { state: "Uttar Pradesh", language: "hi", aliases: ["uttar pradesh", "up", "उत्तर प्रदेश"] },
  { state: "Madhya Pradesh", language: "hi", aliases: ["madhya pradesh", "mp", "मध्य प्रदेश"] },
  { state: "Rajasthan", language: "hi", aliases: ["rajasthan", "राजस्थान"] },
  { state: "Haryana", language: "hi", aliases: ["haryana", "हरियाणा"] },
  { state: "Uttarakhand", language: "hi", aliases: ["uttarakhand", "उत्तराखंड", "उत्तराखण्ड"] },
  { state: "Himachal Pradesh", language: "hi", aliases: ["himachal pradesh", "himachal", "हिमाचल प्रदेश"] },
  { state: "Chhattisgarh", language: "hi", aliases: ["chhattisgarh", "छत्तीसगढ़"] },
  { state: "Delhi", language: "hi", aliases: ["delhi", "new delhi", "दिल्ली"] },
  { state: "Maharashtra", language: "mr", aliases: ["maharashtra", "महाराष्ट्र"] },
  { state: "Goa", language: "mr", aliases: ["goa", "गोवा"] },
  { state: "Tamil Nadu", language: "ta", aliases: ["tamil nadu", "tamilnadu", "तमिलनाडु", "தமிழ்நாடு"] },
  { state: "Telangana", language: "te", aliases: ["telangana", "तेलंगाना", "తెలంగాణ"] },
  { state: "Andhra Pradesh", language: "te", aliases: ["andhra pradesh", "andhra", "आंध्र प्रदेश", "ఆంధ్రప్రదేశ్"] },
  { state: "Karnataka", language: "kn", aliases: ["karnataka", "ಕರ್ನಾಟಕ", "कर्नाटक"] },
  { state: "Kerala", language: "ml", aliases: ["kerala", "കേരളം", "केरल"] },
  { state: "West Bengal", language: "bn", aliases: ["west bengal", "bengal", "পশ্চিমবঙ্গ", "पश्चिम बंगाल"] },
  { state: "Tripura", language: "bn", aliases: ["tripura", "ত্রিপুরা", "त्रिपुरा"] },
  { state: "Gujarat", language: "gu", aliases: ["gujarat", "ગુજરાત", "ગુજરાતી રાજ્ય", "गुजरात"] },
  { state: "Punjab", language: "hi", aliases: ["punjab", "ਪੰਜਾਬ", "पंजाब"] },
  { state: "Odisha", language: "hi", aliases: ["odisha", "orissa", "ଓଡ଼ିଶା", "ओडिशा"] },
  { state: "Assam", language: "bn", aliases: ["assam", "অসম", "असम"] },
];

const CITY_DETAILS: { city: string; state: string; language: LanguageCode; aliases: string[] }[] = [
  { city: "Patna", state: "Bihar", language: "hi", aliases: ["patna", "पटना"] },
  { city: "Gaya", state: "Bihar", language: "hi", aliases: ["gaya", "गया"] },
  { city: "Muzaffarpur", state: "Bihar", language: "hi", aliases: ["muzaffarpur", "मुजफ्फरपुर"] },
  { city: "Bhagalpur", state: "Bihar", language: "hi", aliases: ["bhagalpur", "भागलपुर"] },
  { city: "Ranchi", state: "Jharkhand", language: "hi", aliases: ["ranchi", "रांची"] },
  { city: "Lucknow", state: "Uttar Pradesh", language: "hi", aliases: ["lucknow", "लखनऊ"] },
  { city: "Kanpur", state: "Uttar Pradesh", language: "hi", aliases: ["kanpur", "कानपुर"] },
  { city: "Varanasi", state: "Uttar Pradesh", language: "hi", aliases: ["varanasi", "banaras", "वाराणसी", "बनारस"] },
  { city: "Agra", state: "Uttar Pradesh", language: "hi", aliases: ["agra", "आगरा"] },
  { city: "Prayagraj", state: "Uttar Pradesh", language: "hi", aliases: ["prayagraj", "इलाहाबाद", "प्रयागराज"] },
  { city: "Bhopal", state: "Madhya Pradesh", language: "hi", aliases: ["bhopal", "भोपाल"] },
  { city: "Indore", state: "Madhya Pradesh", language: "hi", aliases: ["indore", "इंदौर"] },
  { city: "Jaipur", state: "Rajasthan", language: "hi", aliases: ["jaipur", "जयपुर"] },
  { city: "Jodhpur", state: "Rajasthan", language: "hi", aliases: ["jodhpur", "जोधपुर"] },
  { city: "Delhi", state: "Delhi", language: "hi", aliases: ["delhi", "दिल्ली"] },
  { city: "Mumbai", state: "Maharashtra", language: "mr", aliases: ["mumbai", "bombay", "मुंबई"] },
  { city: "Pune", state: "Maharashtra", language: "mr", aliases: ["pune", "पुणे"] },
  { city: "Nagpur", state: "Maharashtra", language: "mr", aliases: ["nagpur", "नागपुर", "नागपूर"] },
  { city: "Chennai", state: "Tamil Nadu", language: "ta", aliases: ["chennai", "madras", "चेन्नई"] },
  { city: "Coimbatore", state: "Tamil Nadu", language: "ta", aliases: ["coimbatore", "கோவை"] },
  { city: "Madurai", state: "Tamil Nadu", language: "ta", aliases: ["madurai", "மதுரை"] },
  { city: "Hyderabad", state: "Telangana", language: "te", aliases: ["hyderabad", "హైదరాబాద్", "हैदराबाद"] },
  { city: "Vijayawada", state: "Andhra Pradesh", language: "te", aliases: ["vijayawada", "విజయవాడ"] },
  { city: "Visakhapatnam", state: "Andhra Pradesh", language: "te", aliases: ["visakhapatnam", "vizag", "విశాఖపట్నం"] },
  { city: "Bengaluru", state: "Karnataka", language: "kn", aliases: ["bengaluru", "bangalore", "ಬೆಂಗಳೂರು", "बेंगलुरु"] },
  { city: "Mysuru", state: "Karnataka", language: "kn", aliases: ["mysuru", "mysore", "ಮೈಸೂರು"] },
  { city: "Kochi", state: "Kerala", language: "ml", aliases: ["kochi", "cochin", "കൊച്ചി"] },
  { city: "Thiruvananthapuram", state: "Kerala", language: "ml", aliases: ["thiruvananthapuram", "trivandrum", "തിരുവനന്തപുരം"] },
  { city: "Kolkata", state: "West Bengal", language: "bn", aliases: ["kolkata", "calcutta", "কলকাতা", "कोलकाता"] },
  { city: "Ahmedabad", state: "Gujarat", language: "gu", aliases: ["ahmedabad", "અમદાવાદ", "अहमदाबाद"] },
  { city: "Surat", state: "Gujarat", language: "gu", aliases: ["surat", "સુરત", "सूरत"] },
  { city: "Guwahati", state: "Assam", language: "bn", aliases: ["guwahati", "গुवাহাটি", "গুৱাহাটী"] },
  { city: "Bhubaneswar", state: "Odisha", language: "hi", aliases: ["bhubaneswar", "ଭୁବନେଶ୍ୱର"] },
];

const EXPLICIT_LANGUAGES: { code: LanguageCode; terms: string[] }[] = [
  { code: "hinglish", terms: ["hinglish", "hindi english", "हिंग्लिश"] },
  { code: "hi", terms: ["hindi", "हिन्दी", "हिंदी"] },
  { code: "ta", terms: ["tamil", "தமிழ்", "तमिल"] },
  { code: "te", terms: ["telugu", "తెలుగు", "तेलुगु"] },
  { code: "mr", terms: ["marathi", "मराठी"] },
  { code: "kn", terms: ["kannada", "ಕನ್ನಡ", "कन्नड़"] },
  { code: "bn", terms: ["bengali", "bangla", "বাংলা", "बंगाली", "बांग्ला"] },
  { code: "gu", terms: ["gujarati", "ગુજરાતી", "गुजराती"] },
  { code: "ml", terms: ["malayalam", "മലയാളം", "मलयालम"] },
  { code: "en", terms: ["english", "अंग्रेज़ी", "अंग्रेजी", "इंग्लिश"] },
];

function containsSpokenTerm(text: string, term: string): boolean {
  const normalizedTerm = term.toLocaleLowerCase();
  if (/^[\x00-\x7F]+$/.test(normalizedTerm)) {
    const escaped = normalizedTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`, "i").test(text);
  }
  return text.includes(normalizedTerm);
}

function extractWorkerName(text: string): string | undefined {
  const patterns = [
    /\bmy\s+name\s+is\s+(.+?)(?=\s+(?:and|i\s+am|i'm|i\s+live)\b|[,.;!?]|$)/i,
    /\bmera\s+naam\s+(?:hai\s+)?(.+?)(?=\s+(?:hai|aur|main|mai|hoon|hu)\b|[,.;!?]|$)/i,
    /मेरा\s+नाम\s+(?:है\s+)?(.+?)(?=\s+(?:है|और|मैं|मै|हूँ|हूं)|[,.!?।]|$)/u,
    /मैं\s+(.+?)\s+हूँ/u,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    const name = match?.[1]?.trim().replace(/^(श्री|श्रीमती|mr\.?|mrs\.?)\s+/i, "").trim();
    if (name && name.length <= 48) {
      return /^[a-z][a-z .'-]*$/i.test(name)
        ? name.toLocaleLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase())
        : name;
    }
  }
  return undefined;
}

export function parseOnboardingUtterance(transcript: string): OnboardingVoiceDetails {
  const text = transcript.toLocaleLowerCase().replace(/[।॥]/g, ".").trim();
  if (!text) return { language: null, languageExplicit: false };

  const stateMatch = [...STATE_LOCALES]
    .sort((a, b) => Math.max(...b.aliases.map((x) => x.length)) - Math.max(...a.aliases.map((x) => x.length)))
    .find((entry) => entry.aliases.some((alias) => containsSpokenTerm(text, alias)));
  const cityMatch = [...CITY_DETAILS]
    .sort((a, b) => Math.max(...b.aliases.map((x) => x.length)) - Math.max(...a.aliases.map((x) => x.length)))
    .find((entry) => entry.aliases.some((alias) => containsSpokenTerm(text, alias)));
  const explicitLanguage = EXPLICIT_LANGUAGES.find((entry) =>
    entry.terms.some((term) => containsSpokenTerm(text, term))
  )?.code;

  return {
    language: explicitLanguage || stateMatch?.language || cityMatch?.language || matchLanguageOrCity(text),
    languageExplicit: Boolean(explicitLanguage),
    name: extractWorkerName(transcript),
    city: cityMatch?.city,
    state: stateMatch?.state || cityMatch?.state,
  };
}

/**
 * Deterministic voice-to-locale matcher supporting spoken language names
 * and major Indian cities/states in English, Romanized, and native scripts.
 */
export function matchLanguageOrCity(transcript: string): LanguageCode | null {
  const clean = transcript.toLowerCase().trim();
  if (!clean) return null;

  for (const group of KEYWORD_TO_LOCALE) {
    for (const term of group.terms) {
      const lowerTerm = term.toLowerCase();
      // Short 2-letter state abbreviations ("up", "mp") require word boundary matching
      if (/^[a-z]{2}$/.test(lowerTerm)) {
        const rx = new RegExp(`(^|\\s|[,.;!?])${lowerTerm}($|\\s|[,.;!?])`, "i");
        if (rx.test(clean)) return group.code;
      } else if (clean.includes(lowerTerm)) {
        return group.code;
      }
    }
  }
  return null;
}

/**
 * Zero-key client-side lat/lng bounding-box lookup for Indian regions.
 * Never auto-called; returns 2-3 recommended local languages to bubble to top.
 */
export function detectLanguagesByCoords(lat: number, lng: number): LanguageCode[] {
  // Kerala
  if (lat >= 8.1 && lat <= 12.9 && lng >= 74.8 && lng <= 77.6) {
    return ["ml", "en", "ta"];
  }
  // Tamil Nadu & Puducherry
  if (lat >= 8.0 && lat <= 13.6 && lng >= 76.2 && lng <= 80.4) {
    return ["ta", "en", "hinglish"];
  }
  // Karnataka
  if (lat >= 11.5 && lat <= 18.5 && lng >= 74.0 && lng <= 78.6) {
    return ["kn", "hi", "en"];
  }
  // Andhra Pradesh & Telangana
  if (lat >= 12.6 && lat <= 19.9 && lng >= 77.2 && lng <= 84.8) {
    return ["te", "hi", "en"];
  }
  // West Bengal & Tripura
  if (lat >= 21.5 && lat <= 27.3 && lng >= 85.8 && lng <= 92.2) {
    return ["bn", "hi", "hinglish"];
  }
  // Gujarat
  if (lat >= 20.1 && lat <= 24.7 && lng >= 68.1 && lng <= 74.5) {
    return ["gu", "hi", "hinglish"];
  }
  // Maharashtra & Goa
  if (lat >= 15.6 && lat <= 22.1 && lng >= 72.6 && lng <= 80.9) {
    return ["mr", "hi", "hinglish"];
  }
  // North / Hindi belt default across India
  return ["hi", "hinglish", "en"];
}
