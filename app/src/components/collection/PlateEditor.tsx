"use client";

import { useRef } from "react";
import {
  clampFraming,
  MAX_ZOOM,
  MIN_ZOOM,
  PLATE_IDS,
  PLATE_NAMES,
  type PlateFraming,
  type PlateId,
} from "@/lib/plates";
import { DishOnPlate } from "./DishOnPlate";
import { PlateArt } from "./PlateArt";

interface PlateEditorProps {
  photoUrl: string | null;
  plate: PlateId;
  framing: PlateFraming;
  onPlateChange: (plate: PlateId) => void;
  onFramingChange: (framing: PlateFraming) => void;
}

// The food circle is 64% of the plate's width (see PlateArt).
const FOOD_SHARE = 0.64;

export function PlateEditor({ photoUrl, plate, framing, onPlateChange, onFramingChange }: PlateEditorProps) {
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  const spread = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  const handleMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous || !photoUrl) return;
    const food = event.currentTarget.clientWidth * FOOD_SHARE;
    const before = spread();
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const after = spread();
    // Two fingers move the photo together, so each contributes half.
    const share = pointers.current.size > 1 ? 0.5 : 1;
    onFramingChange(
      clampFraming({
        zoom: before > 0 && after > 0 ? framing.zoom * (after / before) : framing.zoom,
        offsetX: framing.offsetX + ((event.clientX - previous.x) / food) * share,
        offsetY: framing.offsetY + ((event.clientY - previous.y) / food) * share,
      })
    );
  };

  const release = (event: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
  };

  const handleKey = (event: React.KeyboardEvent) => {
    const step = 0.03;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    onFramingChange(
      clampFraming({ ...framing, offsetX: framing.offsetX + move[0], offsetY: framing.offsetY + move[1] })
    );
  };

  return (
    <div>
      <div
        className={
          "mx-auto w-full max-w-[17rem] rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-focus focus-visible:ring-offset-4 " +
          (photoUrl ? "cursor-grab touch-none active:cursor-grabbing" : "")
        }
        {...(photoUrl
          ? {
              tabIndex: 0,
              role: "group",
              "aria-label": "Dish photo. Drag, or use the arrow keys, to move it on the plate.",
              onKeyDown: handleKey,
            }
          : {})}
        onPointerDown={(event) => {
          if (!photoUrl) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        }}
        onPointerMove={handleMove}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <DishOnPlate plate={plate} photoUrl={photoUrl} framing={framing} />
      </div>

      {photoUrl && (
        <label className="mx-auto mt-4 flex max-w-[17rem] items-center gap-3 text-sm text-ui-muted">
          Zoom
          <input
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.02}
            value={framing.zoom}
            onChange={(event) => onFramingChange(clampFraming({ ...framing, zoom: Number(event.target.value) }))}
            className="h-11 min-w-0 flex-1 accent-ui-accent"
          />
        </label>
      )}

      <fieldset className="mt-4">
        <legend className="text-sm font-semibold text-ui-text">
          Plate: <span className="font-normal text-ui-muted">{PLATE_NAMES[plate]}</span>
        </legend>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {PLATE_IDS.map((id) => (
            <label key={id} className="relative block cursor-pointer">
              <input
                type="radio"
                name="plate"
                value={id}
                checked={plate === id}
                onChange={() => onPlateChange(id)}
                className="peer sr-only"
                aria-label={PLATE_NAMES[id]}
              />
              <span className="block rounded-xl border-2 border-transparent p-1.5 transition-colors duration-150 hover:bg-ui-surface-subtle peer-checked:border-ui-accent peer-focus-visible:ring-2 peer-focus-visible:ring-ui-focus">
                <PlateArt plate={id} className="block w-full" />
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
