// What the family will speak in a recorded recipe chat. Shared by the
// recorder (chips) and the transcription route (hints for the AI).

export const SPEECH_LANGUAGES = [
  { id: "mandarin", label: "Mandarin", native: "华语" },
  { id: "cantonese", label: "Cantonese", native: "廣東話" },
  { id: "hokkien", label: "Hokkien", native: "福建話" },
  { id: "teochew", label: "Teochew", native: "潮州話" },
  { id: "english", label: "English", native: "English" },
] as const;

export type SpeechLanguage = (typeof SPEECH_LANGUAGES)[number]["id"];

const IDS = new Set<string>(SPEECH_LANGUAGES.map((language) => language.id));

export function parseSpeechLanguages(value: unknown): SpeechLanguage[] {
  const parts = Array.isArray(value) ? value : String(value ?? "").split(",");
  const ids = parts.map((part) => String(part).trim()).filter((part) => IDS.has(part));
  return [...new Set(ids)] as SpeechLanguage[];
}

export function speechLanguageNames(languages: readonly SpeechLanguage[]): string {
  const names = SPEECH_LANGUAGES.filter((l) => languages.includes(l.id)).map((l) => l.label);
  if (names.length < 2) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
