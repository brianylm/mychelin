"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { clipPathFor, foodAreaFor, isSideView, type DishShape, type PlateFraming, type PlateId } from "@/lib/plates";
import { PlateArt } from "./PlateArt";

interface DishOnPlateProps {
  plate: PlateId;
  photoUrl?: string | null;
  framing: PlateFraming;
  shape?: DishShape | null;
  className?: string;
  // Load the vessel image straight away (editor preview, not long lists).
  eager?: boolean;
}

// A dish photo in the plate's food area: on top of a plate (cut to the chosen
// shape), or behind a side-view bowl or pot so it shows through the opening.
// With no photo (or one that fails to load) the vessel is simply empty.
export function DishOnPlate({ plate, photoUrl, framing, shape, className, eager = false }: DishOnPlateProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showPhoto = Boolean(photoUrl) && photoUrl !== failedUrl;
  const area = foodAreaFor(plate);
  const behind = isSideView(plate);
  return (
    <span className={cn("relative block aspect-square w-full", className)}>
      {!behind && <PlateArt plate={plate} eager={eager} className="absolute inset-0 h-full w-full" />}
      {showPhoto && (
        <span
          className="absolute block overflow-hidden"
          style={{
            left: `${area.left}%`,
            top: `${area.top}%`,
            width: `${area.width}%`,
            height: `${area.height}%`,
            clipPath: clipPathFor(plate, shape),
          }}
        >
          <img
            src={photoUrl ?? undefined}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => setFailedUrl(photoUrl ?? null)}
            className="h-full w-full select-none object-cover"
            style={{
              transform: `translate(${framing.offsetX * 100}%, ${framing.offsetY * 100}%) scale(${framing.zoom})`,
            }}
          />
        </span>
      )}
      {behind && <PlateArt plate={plate} eager={eager} empty={!showPhoto} className="pointer-events-none absolute inset-0 h-full w-full" />}
    </span>
  );
}
