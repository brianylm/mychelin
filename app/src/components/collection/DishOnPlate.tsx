"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { PlateFraming, PlateId } from "@/lib/plates";
import { PlateArt } from "./PlateArt";

interface DishOnPlateProps {
  plate: PlateId;
  photoUrl?: string | null;
  framing: PlateFraming;
  className?: string;
}

// A dish photo inside the plate's food circle. With no photo (or one that
// fails to load) the plate is simply empty.
export function DishOnPlate({ plate, photoUrl, framing, className }: DishOnPlateProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showPhoto = Boolean(photoUrl) && photoUrl !== failedUrl;
  return (
    <span className={cn("relative block aspect-square w-full", className)}>
      <PlateArt plate={plate} className="absolute inset-0 h-full w-full" />
      {showPhoto && (
        <span className="absolute inset-[18%] block overflow-hidden rounded-full">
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
    </span>
  );
}
