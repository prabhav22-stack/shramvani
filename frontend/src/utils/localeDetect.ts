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
