import { cn } from "@/lib/utils";
import { vesselImage, type PlateId } from "@/lib/plates";

// A photographic vessel (cut-out image from public/vessels).
export function PlateArt({
  plate,
  className,
  eager = false,
  empty = false,
}: {
  plate: PlateId;
  className?: string;
  eager?: boolean;
  // No dish photo: show the vessel whole (side views are otherwise cut open).
  empty?: boolean;
}) {
  return (
    <img
      src={vesselImage(plate, empty)}
      alt=""
      aria-hidden="true"
      draggable={false}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={cn("select-none object-contain", className)}
    />
  );
}
