// OpenAI transcription for recorded recipe chats.
//
// gpt-transcribe replaces whisper-1 and gpt-4o-transcribe, which OpenAI
// shuts down on 2027-02-26. It takes language hints for Mandarin ("cmn")
// and Cantonese ("yue"). Hokkien and Teochew have no documented code (an
// unsupported code is rejected), so they are described in the prompt and
// hinted as Chinese. Treat their accuracy as unproven until tested.
import type { SpeechLanguage } from "@/lib/speech-languages";
import { speechLanguageNames } from "@/lib/speech-languages";

export const OPENAI_TRANSCRIBE_URL = "https://api.openai.com/v1/audio/transcriptions";
export const DEFAULT_OPENAI_TRANSCRIBE_MODEL = "gpt-transcribe";

const CODES: Record<SpeechLanguage, string[]> = {
  mandarin: ["cmn"],
  cantonese: ["yue"],
  hokkien: ["cmn"],
  teochew: ["cmn"],
  english: ["en"],
};

// English is always expected: families here switch mid-sentence.
export function languageHints(languages: readonly SpeechLanguage[]): string[] {
  if (languages.length === 0) return [];
  return [...new Set([...languages.flatMap((language) => CODES[language]), "en"])];
}

export function transcribePrompt(languages: readonly SpeechLanguage[]): string {
  const spoken = speechLanguageNames(languages);
  return [
    "A Singapore family talks about how to cook a home recipe.",
    spoken
      ? `They speak ${spoken}, and may mix in English and Malay words.`
      : "They may mix English, Mandarin, Hokkien, Teochew, Cantonese and Malay.",
    "Write down what is said in the language it is said in. Do not translate.",
    "Keep dish names, ingredients and amounts exactly as spoken.",
  ].join(" ");
}

export function buildTranscribeForm(input: {
  audio: Blob;
  ext: string;
  mime: string;
  model: string;
  languages: readonly SpeechLanguage[];
}): FormData {
  const form = new FormData();
  form.set("file", new File([input.audio], `chat.${input.ext}`, { type: input.mime }));
  form.set("model", input.model);
  form.set("response_format", "json");
  form.set("prompt", transcribePrompt(input.languages));
  for (const code of languageHints(input.languages)) form.append("languages[]", code);
  return form;
}

export type OpenAiTranscript =
  | { ok: true; text: string }
  | { ok: false; status: number; detail: string };

export async function transcribeWithOpenAi(
  apiKey: string,
  form: FormData,
  fetchImpl: typeof fetch = fetch
): Promise<OpenAiTranscript> {
  try {
    const response = await fetchImpl(OPENAI_TRANSCRIBE_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: AbortSignal.timeout(45_000),
    });
    if (!response.ok) {
      return { ok: false, status: response.status, detail: (await response.text()).slice(0, 300) };
    }
    const data = (await response.json()) as { text?: unknown };
    if (typeof data.text !== "string") return { ok: false, status: 502, detail: "no text in response" };
    return { ok: true, text: data.text.trim() };
  } catch (error) {
    return { ok: false, status: 504, detail: error instanceof Error ? error.message : "request failed" };
  }
}
