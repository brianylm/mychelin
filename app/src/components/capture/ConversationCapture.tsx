"use client";

import { useEffect, useMemo, useState } from "react";
import { Mic2, Square } from "lucide-react";
import { Button } from "@/components/ui";
import { WorkflowDialog, WorkflowProcessing } from "@/components/ui/WorkflowDialog";
import { DishNameCheck } from "@/components/collection/DishNameCheck";
import { useAuth } from "@/context/AuthContext";
import { useConfirm } from "@/context/ConfirmContext";
import { useChatRecorder } from "@/hooks/useChatRecorder";
import { isPlaceholderTitle } from "@/lib/dish-name";
import { formatClock, joinTexts, transcriptFrom } from "@/lib/recording-sections";
import { recordingOwner } from "@/lib/recording-store";
import { SPEECH_LANGUAGES } from "@/lib/speech-languages";
import { useRecipeStore } from "@/store/RecipeStore";
import { RecipeCaptureReview, type CaptureReviewRecipe } from "./RecipeCaptureReview";

interface ConversationCaptureProps {
  recipeId: number;
  onClose: () => void;
  // Called after the recipe is PATCHed so the parent can refresh.
  onRecipeUpdated?: () => void;
}

type Step = "record" | "building" | "review" | "saving";

// v2: the notice now names the companies that turn audio into text.
const CONSENT_KEY = "mychelin:voice-consent-v2";

function readConsent(): boolean {
  try {
    return window.localStorage.getItem(CONSENT_KEY) === "1";
  } catch {
    return false;
  }
}

async function postJson<T>(url: string, method: string, data: unknown, fallback: string): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || fallback);
  return body as T;
}

export function ConversationCapture(props: ConversationCaptureProps) {
  const { user } = useAuth();
  if (!user) return null;
  return <ChatCapture key={props.recipeId} {...props} owner={recordingOwner(user.id, props.recipeId)} />;
}

function ChatCapture({ recipeId, owner, onClose, onRecipeUpdated }: ConversationCaptureProps & { owner: string }) {
  const confirm = useConfirm();
  const { recipes } = useRecipeStore();
  const recorder = useChatRecorder(owner);
  const { sections, phase } = recorder;
  const [step, setStep] = useState<Step>("record");
  const [askConsent, setAskConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Text the user has edited, plus the first section recorded after it.
  const [edited, setEdited] = useState<{ text: string; fromIndex: number } | null>(null);
  const [recipe, setRecipe] = useState<CaptureReviewRecipe | null>(null);
  const [questions, setQuestions] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [testBuild, setTestBuild] = useState(false);

  useEffect(() => {
    setTestBuild(window.location.hostname !== "mychelin-sg.vercel.app");
  }, []);

  // A dish named in the photo flow keeps its name; only an untitled draft
  // takes the one heard in the chat.
  const currentTitle = recipes.find((r) => r.id === recipeId)?.title ?? "";
  const needsName = isPlaceholderTitle(currentTitle);

  const recording = phase === "recording";
  const working = sections.filter((s) => s.status === "working").length;
  const failed = sections.filter((s) => s.status === "failed").length;
  const transcript = useMemo(
    () =>
      edited
        ? joinTexts([edited.text, transcriptFrom(sections, edited.fromIndex)])
        : transcriptFrom(sections),
    [edited, sections]
  );
  const hasRecording = sections.length > 0;
  const settled = phase === "idle" && working === 0;

  const editTranscript = (text: string) => {
    const last = sections[sections.length - 1];
    setEdited({ text, fromIndex: last ? last.index + 1 : 0 });
  };

  const beginRecording = () => {
    if (!readConsent()) {
      setAskConsent(true);
      return;
    }
    setAskConsent(false);
    void recorder.start();
  };

  const acceptConsent = () => {
    try {
      window.localStorage.setItem(CONSENT_KEY, "1");
    } catch {
      /* private mode: ask again next time */
    }
    setAskConsent(false);
    void recorder.start();
  };

  const startOver = async () => {
    const confirmed = await confirm({
      title: "Delete this recording?",
      message: "The audio and its text will be removed from this device.",
      confirmLabel: "Delete recording",
      cancelLabel: "Keep it",
      destructive: true,
    });
    if (!confirmed) return;
    await recorder.discard();
    setEdited(null);
    setRecipe(null);
    setError(null);
  };

  const buildRecipe = async () => {
    const text = transcript.trim();
    if (!text) return;
    setStep("building");
    setError(null);
    try {
      const turns = [{ speaker: "Family", text, language: "auto", timestamp: new Date().toISOString() }];
      const [extracted, helper] = await Promise.all([
        postJson<{ recipe?: CaptureReviewRecipe }>(
          "/api/capture/extract",
          "POST",
          { conversation: turns },
          "Couldn't build the recipe. Your recording is safe, so try again."
        ),
        // Questions are a bonus; the recipe is still useful without them.
        // The helper reads at most 900 characters per turn, 14 turns.
        postJson<{ suggestedQuestions?: string[] }>(
          "/api/capture/conversation-assist",
          "POST",
          { messages: (text.match(/[\s\S]{1,850}/g) ?? []).map((part) => ({ speaker: "Family", text: part })) },
          ""
        ).catch(() => null),
      ]);
      if (!extracted.recipe) throw new Error("No recipe was found in this chat. Check the text, or record a bit more.");
      setRecipe(extracted.recipe);
      setName(needsName ? extracted.recipe.title?.trim() ?? "" : currentTitle);
      setQuestions(helper?.suggestedQuestions ?? []);
      setStep("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't build the recipe. Try again.");
      setStep("record");
    }
  };

  const save = async () => {
    if (!recipe) return;
    setStep("saving");
    setError(null);
    try {
      await postJson(
        `/api/recipes/${recipeId}`,
        "PATCH",
        {
          title: name.trim() || undefined,
          description: recipe.description || undefined,
          cuisine: recipe.cuisine || undefined,
          yield: recipe.yield || undefined,
          prepTime: Number(recipe.prepTime) || undefined,
          cookTime: Number(recipe.cookTime) || undefined,
          story: recipe.story || undefined,
          origin: recipe.origin || undefined,
          dialect: recipe.dialect || undefined,
          occasion: recipe.occasion || undefined,
          familyMember: recipe.familyMember || undefined,
          ingredients: recipe.ingredients ?? [],
          instructions: recipe.instructions ?? [],
        },
        "Couldn't save the recipe. Try again."
      );
      await recorder.discard();
      onRecipeUpdated?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the recipe. Try again.");
      setStep("review");
    }
  };

  // Closing is safe: the recording stays on this device with the draft.
  const close = () => {
    if (step === "saving") return;
    onClose();
  };

  const subtitle =
    step === "review"
      ? "Check it before saving"
      : recording
        ? "Just chat. Mychelin listens and writes it down after."
        : hasRecording
          ? "Kept on this device until you save the recipe"
          : "Ask how the dish is made, and record the answer";

  const recordFooter = recording ? (
    <Button size="lg" variant="danger" className="w-full border-ui-danger" iconStart={<Square className="h-4 w-4" aria-hidden="true" />} onClick={() => void recorder.stop()}>
      Stop recording
    </Button>
  ) : askConsent ? (
    <div className="flex gap-2">
      <Button size="lg" variant="secondary" onClick={() => setAskConsent(false)}>
        Not now
      </Button>
      <Button size="lg" className="flex-1" onClick={acceptConsent}>
        Everyone agrees. Record
      </Button>
    </div>
  ) : hasRecording ? (
    <div className="flex gap-2">
      <Button size="lg" variant="secondary" onClick={beginRecording} loading={phase === "starting"} disabled={phase !== "idle"}>
        Keep talking
      </Button>
      <Button size="lg" className="flex-1" onClick={() => void buildRecipe()} disabled={!settled || !transcript.trim()}>
        {settled ? "Make the recipe" : "Writing it down…"}
      </Button>
    </div>
  ) : (
    <Button
      size="lg"
      className="w-full"
      loading={phase === "starting"}
      disabled={phase !== "idle"}
      iconStart={<Mic2 className="h-5 w-5" aria-hidden="true" />}
      onClick={beginRecording}
    >
      Start recording
    </Button>
  );

  return (
    <WorkflowDialog
      open
      onClose={close}
      title="Recipe conversation"
      subtitle={subtitle}
      footer={step === "record" ? recordFooter : undefined}
    >
      {step === "building" && <WorkflowProcessing label="Turning the chat into a recipe…" />}
      {step === "saving" && <WorkflowProcessing label="Saving the recipe…" />}

      {step === "record" && askConsent && (
        <div>
          <h3 className="text-base font-semibold text-ui-text">Before you record</h3>
          <p className="mt-2 text-sm leading-6 text-ui-muted">
            Check that everyone is happy to be recorded. The audio is sent to OpenAI, or Google if OpenAI is
            unavailable, to turn it into text. It stays on this device until you save the recipe, then it is deleted here.
          </p>
        </div>
      )}

      {step === "record" && !askConsent && !recording && !hasRecording && (
        <fieldset>
          <legend className="text-sm font-semibold text-ui-text">What will you speak?</legend>
          <p className="mt-1 text-sm text-ui-muted">Pick all that apply. This helps Mychelin hear the right words.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {SPEECH_LANGUAGES.map((language) => {
              const selected = recorder.languages.includes(language.id);
              return (
                <button
                  key={language.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    recorder.chooseLanguages(
                      selected
                        ? recorder.languages.filter((id) => id !== language.id)
                        : [...recorder.languages, language.id]
                    )
                  }
                  className={
                    "min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors duration-150 " +
                    (selected
                      ? "border-ui-action bg-ui-action text-ui-action-text"
                      : "border-ui-border-strong bg-ui-surface-raised text-ui-text hover:bg-ui-surface-subtle")
                  }
                >
                  {language.label}
                  {language.native !== language.label && <span className="ml-1.5 font-normal">{language.native}</span>}
                </button>
              );
            })}
          </div>
          {(recorder.languages.includes("hokkien") || recorder.languages.includes("teochew")) && (
            <p className="mt-4 text-sm leading-6 text-ui-muted">
              Hokkien and Teochew are still being tested. You can correct the text before it becomes a recipe.
            </p>
          )}
        </fieldset>
      )}

      {step === "record" && recording && (
        <div className="flex flex-col items-center py-8 text-center">
          <span className="relative flex h-28 w-28 items-center justify-center">
            <span
              className="absolute inset-0 rounded-full bg-ui-accent-muted transition-transform duration-100 motion-reduce:transition-none"
              style={{ transform: `scale(${1 + recorder.level * 0.35})` }}
              aria-hidden="true"
            />
            <Mic2 className="relative h-9 w-9 text-ui-accent" aria-hidden="true" />
          </span>
          <p className="mt-6 text-3xl font-semibold tabular-nums text-ui-text" role="timer" aria-label="Recording time">
            {formatClock(recorder.seconds)}
          </p>
          <p className="mt-3 max-w-xs text-sm leading-6 text-ui-muted">
            Ask what goes in, how much, how long, and how they know it&rsquo;s ready.
          </p>
        </div>
      )}

      {step === "record" && !recording && !askConsent && hasRecording && (
        <div>
          {working > 0 && (
            <p className="mb-3 text-sm text-ui-muted" role="status">
              Writing down the chat… {sections.length - working - failed} of {sections.length} parts done
            </p>
          )}
          {failed > 0 && working === 0 && (
            <div className="mb-4 rounded-lg bg-ui-warning-soft p-3 text-sm leading-6 text-ui-warning-text">
              <p>
                {failed === sections.length ? "The chat" : `${failed} of ${sections.length} parts`} couldn&rsquo;t be written
                down. The audio is safe on this device.
              </p>
              <Button variant="secondary" size="lg" className="mt-2" onClick={() => void recorder.retryFailed()}>
                Try again
              </Button>
            </div>
          )}
          {settled && (failed < sections.length || edited) && (
            <>
              <label htmlFor="chat-transcript" className="text-sm font-semibold text-ui-text">
                What Mychelin heard
              </label>
              <p className="mt-1 text-sm text-ui-muted">Fix any words that are wrong. {formatClock(recorder.seconds)} recorded.</p>
              <textarea
                id="chat-transcript"
                value={transcript}
                onChange={(event) => editTranscript(event.target.value)}
                rows={10}
                placeholder="No words were heard. Tap Keep talking, or type what was said."
                className="mt-3 w-full rounded-lg border border-ui-border-strong bg-ui-surface-raised p-3 text-base leading-7 text-ui-text outline-none focus:border-ui-accent focus:ring-2 focus:ring-ui-focus-soft"
              />
            </>
          )}
          {testBuild && settled && recorder.provider && (
            <div className="mt-3 text-sm text-ui-muted">
              <p>Test build: written down by {recorder.provider === "openai" ? "OpenAI" : "Gemini"}.</p>
              <div className="mt-1 flex flex-wrap">
                {(["default", "gemini"] as const).map((engine) => (
                  <Button
                    key={engine}
                    variant="tertiary"
                    size="lg"
                    onClick={() => {
                      setEdited(null);
                      void recorder.transcribeAgain(engine);
                    }}
                  >
                    {engine === "gemini" ? "Redo with Gemini" : "Redo with OpenAI"}
                  </Button>
                ))}
              </div>
            </div>
          )}
          {settled && (
            <Button variant="danger" size="lg" className="mt-2" onClick={() => void startOver()}>
              Delete recording
            </Button>
          )}
        </div>
      )}

      {step === "record" && (error || recorder.error) && (
        <p role="alert" className="mt-4 text-sm text-ui-danger">
          {error || recorder.error}
        </p>
      )}

      {step === "review" && recipe && (
        <RecipeCaptureReview
          recipe={{ ...recipe, title: name.trim() || recipe.title }}
          sourceLabel="Recorded conversation"
          saveLabel="Save recipe"
          backLabel="Back to the chat"
          onBack={() => setStep("record")}
          onSave={() => void save()}
        >
          {needsName && (
            <div className="mb-5">
              <label htmlFor="chat-dish-name" className="text-sm font-semibold text-ui-text">
                Dish name
              </label>
              <input
                id="chat-dish-name"
                type="text"
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-2 h-12 w-full rounded-lg border border-ui-border-strong bg-ui-surface-raised px-3 text-base text-ui-text outline-none focus:border-ui-accent focus:ring-2 focus:ring-ui-focus-soft"
              />
              <DishNameCheck
                title={name}
                dishes={recipes}
                excludeId={recipeId}
                familyMember={recipe.familyMember}
                onPickName={setName}
              />
            </div>
          )}
          {questions.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-ui-text">Still worth asking</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-ui-muted">
                {questions.map((question) => (
                  <li key={question}>{question}</li>
                ))}
              </ul>
              <Button variant="secondary" size="lg" className="mt-3" onClick={() => setStep("record")}>
                Ask and record more
              </Button>
            </div>
          )}
          {error && (
            <p role="alert" className="mt-4 text-sm text-ui-danger">
              {error}
            </p>
          )}
        </RecipeCaptureReview>
      )}
    </WorkflowDialog>
  );
}
