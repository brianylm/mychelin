import { describe, expect, it, vi } from "vitest";
import { buildTranscribeForm, languageHints, transcribePrompt, transcribeWithOpenAi } from "./openai-transcribe";
import { parseSpeechLanguages } from "./speech-languages";

describe("OpenAI transcription request", () => {
  it("only sends documented language codes", () => {
    expect(languageHints(["cantonese"])).toEqual(["yue", "en"]);
    expect(languageHints(["hokkien", "teochew", "mandarin"])).toEqual(["cmn", "en"]);
    expect(languageHints([])).toEqual([]);
  });

  it("names dialects in the prompt and forbids translation", () => {
    expect(transcribePrompt(["hokkien", "english"])).toContain("Hokkien and English");
    expect(transcribePrompt([])).toMatch(/Do not translate/);
  });

  it("repeats languages[] and never sends the old language field", () => {
    const form = buildTranscribeForm({
      audio: new Blob(["x"]), ext: "webm", mime: "audio/webm", model: "gpt-transcribe", languages: ["cantonese"],
    });
    expect(form.getAll("languages[]")).toEqual(["yue", "en"]);
    expect(form.has("language")).toBe(false);
    expect((form.get("file") as File).name).toBe("chat.webm");
  });

  it("reports failures instead of throwing", async () => {
    const reply = (body: string, status: number) => vi.fn(async () => new Response(body, { status })) as unknown as typeof fetch;
    expect(await transcribeWithOpenAi("k", new FormData(), reply('{"text":" 炒蒜 "}', 200))).toEqual({ ok: true, text: "炒蒜" });
    expect(await transcribeWithOpenAi("k", new FormData(), reply("no credit", 429))).toMatchObject({ ok: false, status: 429 });
    const broken = vi.fn(async () => { throw new Error("offline"); }) as unknown as typeof fetch;
    expect(await transcribeWithOpenAi("k", new FormData(), broken)).toMatchObject({ ok: false, status: 504 });
  });

  it("ignores unknown languages from the client", () => {
    expect(parseSpeechLanguages("hokkien,klingon,hokkien")).toEqual(["hokkien"]);
  });
});
