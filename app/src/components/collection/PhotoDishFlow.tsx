"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, Link2, Mic2, PencilLine } from "lucide-react";
import { Button } from "@/components/ui";
import { WorkflowDialog } from "@/components/ui/WorkflowDialog";
import { findSimilarDishes } from "@/lib/dish-name";
import { DEFAULT_FRAMING, DEFAULT_PLATES, resolvePlate, type DishShape, type PlateFraming, type PlateId } from "@/lib/plates";
import { preparePhoto } from "@/lib/prepare-photo";
import type { CollectionDish } from "./DishCollection";
import { DishNameCheck } from "./DishNameCheck";
import { DishOnPlate } from "./DishOnPlate";
import { PlateEditor } from "./PlateEditor";

type Step = "photo" | "plate" | "name" | "saved";
export type RecipeRoute = "voice" | "write" | "url";

interface PhotoDishFlowProps {
  dishes: CollectionDish[];
  // Set to restyle a dish that already exists; the name step is skipped.
  existing?: CollectionDish | null;
  onClose: () => void;
  // The dish (or its photo) is saved; refresh lists.
  onSaved: (recipeId: number) => void;
  onAddRecipe: (recipeId: number, route: RecipeRoute) => void;
  // A photo already taken (the + camera sheet): start on the plate step.
  initialPhoto?: File | null;
}

// A little zoom from the start, so dragging moves the photo straight away.
const START_FRAMING: PlateFraming = { ...DEFAULT_FRAMING, zoom: 1.2 };

async function send<T>(url: string, init: RequestInit, fallback: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new Error("No connection. Your photo is still here, so try again.");
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || fallback);
  return body as T;
}

const json = (method: string, data: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});

export function PhotoDishFlow({ dishes, existing = null, onClose, onSaved, onAddRecipe, initialPhoto = null }: PhotoDishFlowProps) {
  const current = existing ? resolvePlate(existing) : null;
  const [step, setStep] = useState<Step>(existing?.imageUrl ? "plate" : "photo");
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(existing?.imageUrl ?? null);
  const [plate, setPlate] = useState<PlateId>(() => current?.plate ?? DEFAULT_PLATES[dishes.length % DEFAULT_PLATES.length]);
  const [shape, setShape] = useState<DishShape>(current?.shape ?? "circle");
  const [framing, setFraming] = useState<PlateFraming>(current?.framing ?? START_FRAMING);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);
  // A retry must continue where it failed, never create the dish twice.
  const createdRef = useRef<{ id: number; title: string } | null>(null);
  const uploadedRef = useRef<{ recipeId: number; photo: File } | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    },
    []
  );

  const choosePhoto = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const prepared = await preparePhoto(file);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = URL.createObjectURL(prepared);
      setPhoto(prepared);
      setPreviewUrl(objectUrlRef.current);
      setFraming(START_FRAMING);
      setStep("plate");
    } catch {
      setError("That photo couldn't be opened. Take a new one, or choose a JPEG or PNG.");
    } finally {
      setBusy(false);
    }
  };

  const startedWithPhoto = useRef(false);
  useEffect(() => {
    if (!initialPhoto || startedWithPhoto.current) return;
    startedWithPhoto.current = true;
    void choosePhoto(initialPhoto);
    // choosePhoto only uses setters and refs; run once for the handed-in photo.
  }, [initialPhoto]);

  const saveLook = async (recipeId: number) => {
    const alreadyUploaded =
      uploadedRef.current?.recipeId === recipeId && uploadedRef.current.photo === photo;
    if (photo && !alreadyUploaded) {
      const form = new FormData();
      form.set("file", photo);
      const saved = await send<{ blobUrl: string }>(
        `/api/recipes/${recipeId}/photos`,
        { method: "POST", body: form },
        "The photo didn't upload. Try again."
      );
      uploadedRef.current = { recipeId, photo };
      await send(
        `/api/recipes/${recipeId}/photos`,
        json("PATCH", { photoUrl: saved.blobUrl }),
        "The photo uploaded, but couldn't be set as the cover."
      );
    }
    await send(`/api/recipes/${recipeId}/plate`, json("PUT", { plate, shape, ...framing }), "The plate didn't save. Try again.");
  };

  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const title = name.trim().replace(/\s+/g, " ");
  const twin = findSimilarDishes(title, dishes, { excludeId: createdRef.current?.id, limit: 1 })[0];
  const sameDish = twin?.match === "same" ? twin.dish : null;

  const saveNew = () =>
    run(async () => {
      if (!createdRef.current) {
        const recipe = await send<{ id: number }>(
          "/api/recipes",
          json("POST", { title, status: "draft" }),
          "Couldn't save the dish. Try again."
        );
        createdRef.current = { id: recipe.id, title };
      } else if (createdRef.current.title !== title) {
        await send(`/api/recipes/${createdRef.current.id}`, json("PATCH", { title }), "Couldn't rename the dish.");
        createdRef.current.title = title;
      }
      const { id } = createdRef.current;
      await saveLook(id);
      onSaved(id);
      setSavedId(id);
      setStep("saved");
    });

  const saveOnto = (dish: CollectionDish) =>
    run(async () => {
      await saveLook(dish.id);
      onSaved(dish.id);
      onClose();
    });

  const titles: Record<Step, string> = {
    photo: existing ? "Add a photo" : "Start with a photo",
    plate: "Put it on a plate",
    name: "Name your dish",
    saved: "How is it made?",
  };

  const footer =
    step === "plate" ? (
      <div className="flex gap-2">
        <Button variant="secondary" size="lg" onClick={() => setStep("photo")} disabled={busy}>
          {previewUrl ? "Change photo" : "Add a photo"}
        </Button>
        {existing ? (
          <Button size="lg" className="flex-1" loading={busy} onClick={() => void saveOnto(existing)}>
            Save plate
          </Button>
        ) : (
          <Button size="lg" className="flex-1" onClick={() => setStep("name")}>
            Name this dish
          </Button>
        )}
      </div>
    ) : step === "name" ? (
      <div className="flex gap-2">
        <Button variant="secondary" size="lg" onClick={() => setStep("plate")} disabled={busy}>
          Back
        </Button>
        <Button size="lg" className="flex-1" loading={busy} disabled={!title} onClick={() => void saveNew()}>
          {sameDish ? "Save with the same name" : "Save dish"}
        </Button>
      </div>
    ) : step === "saved" ? (
      <Button variant="secondary" size="lg" className="w-full" onClick={onClose}>
        Later
      </Button>
    ) : undefined;

  return (
    <WorkflowDialog open onClose={onClose} title={titles[step]} footer={footer}>
      {step === "photo" && (
        <div className="flex flex-col gap-3">
          <DishOnPlate plate={plate} shape={shape} photoUrl={null} framing={DEFAULT_FRAMING} className="mx-auto mb-3 max-w-[13rem]" />
          <PhotoInput capture disabled={busy} onFile={choosePhoto} icon={<Camera className="h-5 w-5" aria-hidden="true" />}>
            {busy ? "Opening photo…" : "Take a photo"}
          </PhotoInput>
          <PhotoInput disabled={busy} onFile={choosePhoto} icon={<ImagePlus className="h-5 w-5" aria-hidden="true" />}>
            Choose from your photos
          </PhotoInput>
          <Button
            variant="tertiary"
            size="lg"
            onClick={() => {
              setError(null);
              setStep("plate");
            }}
          >
            {previewUrl ? "Keep this photo" : "I don't have a photo yet"}
          </Button>
        </div>
      )}

      {step === "plate" && (
        <>
          <p className="mb-4 text-center text-sm text-ui-muted">
            {previewUrl ? "Drag and zoom until the food fills the plate." : "Pick a plate now. Add the photo next time you cook it."}
          </p>
          <PlateEditor
            photoUrl={previewUrl}
            plate={plate}
            framing={framing}
            onPlateChange={setPlate}
            shape={shape}
            onShapeChange={setShape}
            onFramingChange={setFraming}
          />
        </>
      )}

      {step === "name" && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (title) void saveNew();
          }}
        >
          <DishOnPlate plate={plate} shape={shape} photoUrl={previewUrl} framing={framing} className="mx-auto max-w-[11rem]" />
          <label className="mt-5 block text-sm font-semibold text-ui-text" htmlFor="dish-name">
            What do you call it?
          </label>
          <input
            id="dish-name"
            type="text"
            autoComplete="off"
            enterKeyHint="done"
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Fried chicken"
            className="mt-2 h-12 w-full rounded-lg border border-ui-border-strong bg-ui-surface-raised px-3 text-base text-ui-text outline-none focus:border-ui-accent focus:ring-2 focus:ring-ui-focus-soft"
          />
          <DishNameCheck title={title} dishes={dishes} excludeId={createdRef.current?.id} onPickName={setName} />
          {sameDish && photo && !createdRef.current && (
            <Button
              variant="tertiary"
              size="lg"
              className="mt-3 h-auto min-h-12 whitespace-normal text-left"
              disabled={busy}
              onClick={() => void saveOnto(sameDish)}
            >
              It&rsquo;s the same dish. Use this photo for it.
            </Button>
          )}
        </form>
      )}

      {step === "saved" && savedId !== null && (
        <div className="flex flex-col gap-2">
          <DishOnPlate plate={plate} shape={shape} photoUrl={previewUrl} framing={framing} className="mx-auto max-w-[11rem]" />
          <p className="mb-4 mt-2 text-center text-sm text-ui-muted">
            <span className="font-semibold text-ui-text">{title}</span> is in your collection.
          </p>
          <Button size="lg" iconStart={<Mic2 className="h-5 w-5" aria-hidden="true" />} onClick={() => onAddRecipe(savedId, "voice")}>
            Talk it through
          </Button>
          <Button variant="secondary" size="lg" iconStart={<PencilLine className="h-5 w-5" aria-hidden="true" />} onClick={() => onAddRecipe(savedId, "write")}>
            Write or paste it
          </Button>
          <Button variant="secondary" size="lg" iconStart={<Link2 className="h-5 w-5" aria-hidden="true" />} onClick={() => onAddRecipe(savedId, "url")}>
            Import from a link
          </Button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm text-ui-danger">
          {error}
        </p>
      )}
    </WorkflowDialog>
  );
}

function PhotoInput({
  capture = false,
  disabled,
  icon,
  children,
  onFile,
}: {
  capture?: boolean;
  disabled: boolean;
  icon: React.ReactNode;
  children: React.ReactNode;
  onFile: (file: File | undefined) => void;
}) {
  return (
    <label
      className={
        "flex h-12 items-center justify-center gap-2.5 rounded-lg border px-5 text-base font-semibold transition-colors duration-150 focus-within:ring-2 focus-within:ring-ui-focus focus-within:ring-offset-2 " +
        (capture
          ? "border-ui-action bg-ui-action text-ui-action-text hover:bg-ui-action-hover "
          : "border-ui-border-strong bg-ui-surface-raised text-ui-text hover:bg-ui-surface-subtle ") +
        (disabled ? "pointer-events-none opacity-55" : "cursor-pointer")
      }
    >
      {icon}
      {children}
      <input
        type="file"
        accept="image/*"
        {...(capture ? { capture: "environment" as const } : {})}
        disabled={disabled}
        className="sr-only"
        onChange={(event) => {
          onFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
    </label>
  );
}
