import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { enforceAiLimit } from "@/lib/ai-rate-limit";
import { paidProviderKey } from "@/lib/ai-cost-policy";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rateLimit";
import { validateUpload } from "@/lib/upload-validation";
import { requestPath, trackUsageEvent } from "@/lib/usage-events";
import { parseSpeechLanguages, speechLanguageNames } from "@/lib/speech-languages";
import {
  buildTranscribeForm,
  DEFAULT_OPENAI_TRANSCRIBE_MODEL,
  transcribeWithOpenAi,
} from "@/lib/openai-transcribe";
import {
  buildTranscribePrompt,
  generationConfigFor,
  transcribeModelChain,
  transcribeWithModelChain,
  type ModelAttempt,
} from "@/lib/gemini-transcribe";

export const preferredRegion = "hnd1";
// A section is up to ~2.5 minutes of audio; give a slow provider and the
// fallback room to answer.
export const maxDuration = 120;

// Paid calls stop for the day once the whole app has used its allowance.
// Unlike the per-user limits this fails closed: no counter, no spend.
async function openAiAllowance(): Promise<boolean> {
  try {
    return (await checkRateLimit(RATE_LIMITS.openAiTranscribeDaily, "all")).allowed;
  } catch (error) {
    console.error("OpenAI daily allowance check failed (using fallback):", error);
    return false;
  }
}

// POST /api/capture/transcribe  multipart { audio, languages: "hokkien,english" }
// -> { text, provider }. One recorded section per call. OpenAI first, then
// free-tier Gemini, so a missing key or outage never loses the recording.
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const limited = await enforceAiLimit(user.id, "transcribe");
    if (limited) return limited;

    const body = await request.formData().catch(() => null);
    const audio = body?.get("audio");
    if (!(audio instanceof File)) {
      return NextResponse.json({ error: "audio file is required" }, { status: 400 });
    }
    const check = await validateUpload(audio, "audio");
    if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
    const languages = parseSpeechLanguages(body?.get("languages"));

    let text: string | null = null;
    let provider = "";
    let model = "";
    let quota = false;

    // Test builds can send the same recording to Gemini to compare engines.
    const forceGemini = process.env.VERCEL_ENV !== "production" && body?.get("engine") === "gemini";
    const openAiKey = forceGemini ? "" : paidProviderKey("OPENAI_API_KEY");
    if (openAiKey && (await openAiAllowance())) {
      model = process.env.OPENAI_TRANSCRIPTION_MODEL?.trim() || DEFAULT_OPENAI_TRANSCRIBE_MODEL;
      const result = await transcribeWithOpenAi(
        openAiKey,
        buildTranscribeForm({ audio, ext: check.ext, mime: check.mime, model, languages })
      );
      if (result.ok) {
        text = result.text;
        provider = "openai";
      } else {
        console.error("OpenAI transcribe failed:", model, result.status, result.detail);
      }
    }

    const geminiKey =
      process.env.GOOGLE_API_KEY || process.env.GOOGLE_AI_API_KEY || process.env.GEMINI_API_KEY;
    if (text === null && geminiKey) {
      const data = Buffer.from(await audio.arrayBuffer()).toString("base64");
      const spoken = speechLanguageNames(languages);
      const prompt =
        buildTranscribePrompt("auto") + (spoken ? `\n\nThe family says they will speak ${spoken}.` : "");
      const outcome = await transcribeWithModelChain(
        transcribeModelChain(process.env.GEMINI_TRANSCRIBE_MODELS),
        async (name): Promise<ModelAttempt> => {
          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${name}:generateContent`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
              signal: AbortSignal.timeout(45_000),
              body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: check.mime, data } }] }],
                generationConfig: { ...generationConfigFor(name), maxOutputTokens: 8192 },
              }),
            }
          ).catch((error: unknown) => {
            console.error("Gemini transcribe request failed:", name, error instanceof Error ? error.message : error);
            return null;
          });
          if (!response) return { kind: "http", status: 504, body: "" };
          if (!response.ok) return { kind: "http", status: response.status, body: await response.text() };
          return { kind: "ok", data: await response.json() };
        }
      );
      if (outcome.ok) {
        text = outcome.segments.map((segment) => segment.text).join("\n");
        provider = "gemini";
        model = outcome.model;
      } else {
        quota = outcome.reason === "quota";
        console.error("Gemini transcription failed on every model:", outcome.attempts.join("; "));
      }
    }

    if (text === null) {
      const configured = Boolean(openAiKey || geminiKey);
      return NextResponse.json(
        {
          error: !configured
            ? "Transcription is not set up yet."
            : quota
              ? "Transcription has hit its limit for now."
              : "Transcription failed.",
          code: !configured ? "not_configured" : quota ? "quota" : "unavailable",
        },
        { status: !configured ? 503 : quota ? 429 : 502 }
      );
    }

    // Sizes and languages only: never what was said.
    await trackUsageEvent({
      userId: user.id,
      eventName: "transcription_completed",
      source: "conversation",
      properties: {
        provider,
        model,
        languages: languages.join(","),
        empty: text.length === 0,
        audio_size_bucket_kb: Math.ceil(audio.size / 102400) * 100,
      },
      path: requestPath(request),
    });
    return NextResponse.json({ text, provider });
  } catch (error) {
    console.error("POST /api/capture/transcribe error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
