const LANGUAGE_PATTERNS = {
  HINDI: /[\u0900-\u097F]/,
  TAMIL: /[\u0B80-\u0BFF]/,
};

const HINGLISH_KEYWORDS = [
  "haan",
  "han",
  "nahi",
  "nhi",
  "kal",
  "parso",
  "parson",
  "aaj",
  "subah",
  "dopahar",
  "dophar",
  "shaam",
  "sham",
  "bhej",
  "dena",
  "karna",
  "karo",
  "kardo",
  "kar",
  "hai",
  "hain",
  "mera",
  "meri",
  "mere",
  "ghar",
  "paas",
  "samne",
  "galat",
  "nahin",
  "tha",
  "thi",
  "theek",
  "thik",
  "sahi",
  "abhi",
  "chahiye",
  "nahi",
  "kyun",
  "kya",
  "baar",
  "log",
  "pagal",
  "maine",
  "wapas",
  "le",
  "lunga",
  "lungi",
  "toh",
  "chhoot",
  "kitne",
  "paise",
  "jeeta",
  "kaun",
  "baje",
  "mein",
  "ko",
  "se",
  "pe",
  "hi",
  "aap",
  "mat",
  "mujhe",
  "dijiye",
  "batao",
];

export function detectScriptLanguage(text) {
  const s = String(text || "");
  if (LANGUAGE_PATTERNS.TAMIL.test(s)) return "TAMIL";
  if (LANGUAGE_PATTERNS.HINDI.test(s)) return "HINDI";
  return null;
}

export function detectLanguage(text, fallbackLanguage = "ENGLISH") {
  const script = detectScriptLanguage(text);
  if (script) return script;

  const s = String(text || "").toLowerCase().trim();
  if (!s) return normalizeLanguage(fallbackLanguage) ?? "ENGLISH";

  // Check for Hinglish Roman tokens (word-boundary match)
  const words = s.replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean);
  let hinglishHits = 0;
  for (const w of words) {
    if (HINGLISH_KEYWORDS.includes(w)) {
      hinglishHits += 1;
    }
  }
  if (hinglishHits >= 1) {
    return "HINGLISH";
  }

  return "ENGLISH";
}

export function normalizeLanguage(language) {
  const value = String(language || "").toUpperCase().trim();
  if (value === "EN" || value === "ENGLISH") return "ENGLISH";
  if (value === "HI" || value === "HINDI") return "HINDI";
  if (value === "HINGLISH") return "HINGLISH";
  if (value === "TA" || value === "TAMIL") return "TAMIL";
  return null;
}
