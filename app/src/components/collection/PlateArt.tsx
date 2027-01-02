import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { vesselImage, type PlateId } from "@/lib/plates";

// Original plate drawings, 200x200, flat colour. The food circle sits at
// radius 64, so all decoration stays on the rim between 66 and 97.

function around(count: number, draw: (index: number) => ReactNode, offset = 0): ReactNode {
  return Array.from({ length: count }, (_, i) => (
    <g key={i} transform={`rotate(${offset + (360 / count) * i} 100 100)`}>
      {draw(i)}
    </g>
  ));
}

function Base({ rim, well, edge }: { rim: string; well: string; edge: string }) {
  return (
    <>
      <circle cx="100" cy="100" r="97" fill={rim} stroke={edge} strokeWidth="1.5" />
      <circle cx="100" cy="100" r="68" fill={well} stroke={edge} strokeWidth="1" />
    </>
  );
}

const ART: Partial<Record<PlateId, ReactNode>> = {
  porcelain: (
    <>
      <Base rim="#ffffff" well="#fbf9f5" edge="#ddd5ca" />
      <circle cx="100" cy="100" r="91" fill="none" stroke="#c9a86a" strokeWidth="1.5" />
    </>
  ),
  enamel: (
    <>
      <Base rim="#fdfcf7" well="#faf8f1" edge="#d9d5ca" />
      <circle cx="100" cy="100" r="94" fill="none" stroke="#24508f" strokeWidth="6" />
      <path d="M12 72a92 92 0 0 1 5-12" fill="none" stroke="#1b2430" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  nyonya: (
    <>
      <Base rim="#f3b8c2" well="#fdf6f0" edge="#c97f8d" />
      <circle cx="100" cy="100" r="95" fill="none" stroke="#2f8f83" strokeWidth="3" />
      <circle cx="100" cy="100" r="70" fill="none" stroke="#2f8f83" strokeWidth="2.5" />
      {around(8, () => (
        <g>
          {[0, 72, 144, 216, 288].map((turn) => (
            <ellipse key={turn} cx="100" cy="12.5" rx="3.2" ry="5" fill="#b8325a" transform={`rotate(${turn} 100 17.5)`} />
          ))}
          <circle cx="100" cy="17.5" r="2.4" fill="#f6c94c" />
        </g>
      ))}
      {around(
        8,
        () => (
          <g fill="#2f8f83">
            <ellipse cx="95" cy="18" rx="5.5" ry="2.4" transform="rotate(24 95 18)" />
            <ellipse cx="105" cy="18" rx="5.5" ry="2.4" transform="rotate(-24 105 18)" />
          </g>
        ),
        22.5
      )}
    </>
  ),
  celadon: (
    <>
      <Base rim="#b9d1bf" well="#cbdecf" edge="#8fb09a" />
      {around(24, () => (
        <path d="M100 6q7 12 0 25q-7-13 0-25z" fill="none" stroke="#93b59e" strokeWidth="1.4" />
      ))}
    </>
  ),
  bluewave: (
    <>
      <Base rim="#f8fafb" well="#fdfdfb" edge="#c4cfda" />
      <circle cx="100" cy="100" r="95" fill="none" stroke="#2f5d9b" strokeWidth="2.5" />
      <circle cx="100" cy="100" r="70" fill="none" stroke="#2f5d9b" strokeWidth="1.5" />
      {around(18, () => (
        <g fill="none" stroke="#2f5d9b" strokeWidth="1.8" strokeLinecap="round">
          <path d="M87 24a13 13 0 0 1 26 0" />
          <path d="M91.5 24a8.5 8.5 0 0 1 17 0" />
          <path d="M96 24a4 4 0 0 1 8 0" />
        </g>
      ))}
    </>
  ),
  kopitiam: (
    <>
      <Base rim="#fbf7ea" well="#fdfaf1" edge="#d8cfb6" />
      <circle cx="100" cy="100" r="92" fill="none" stroke="#2f6b4a" strokeWidth="4" />
      <circle cx="100" cy="100" r="85" fill="none" stroke="#2f6b4a" strokeWidth="1.5" />
      {around(4, () => (
        <g>
          <path d="M82 22q18-11 36 0q-18 9-36 0z" fill="#2f6b4a" />
          <circle cx="100" cy="21" r="4.5" fill="#c8452f" />
        </g>
      ))}
    </>
  ),
  claypot: (
    <>
      <rect x="0" y="88" width="24" height="24" rx="8" fill="#8a4b30" />
      <rect x="176" y="88" width="24" height="24" rx="8" fill="#8a4b30" />
      <circle cx="100" cy="100" r="90" fill="#a85f3d" stroke="#7c4129" strokeWidth="1.5" />
      <circle cx="100" cy="100" r="80" fill="none" stroke="#c98560" strokeWidth="3" />
      <circle cx="100" cy="100" r="68" fill="#4a2c20" stroke="#7c4129" strokeWidth="1.5" />
    </>
  ),
  bananaleaf: (
    <>
      <circle cx="100" cy="100" r="97" fill="#4f8a4b" stroke="#386b38" strokeWidth="1.5" />
      <g stroke="#6da565" strokeWidth="1.6" fill="none">
        {[-78, -62, -46, -30, -14, 2, 18, 34, 50, 66, 82].map((shift) => {
          const y = 100 + shift;
          const half = Math.sqrt(Math.max(0, 94 * 94 - shift * shift));
          return <path key={shift} d={`M${100 - half} ${y + 7}Q${100 - half / 2} ${y} 100 ${y}Q${100 + half / 2} ${y} ${100 + half} ${y + 7}`} />;
        })}
      </g>
      <path d="M100 3v194" stroke="#a9cf8f" strokeWidth="4" />
    </>
  ),
};


// A drawn plate (SVG) or a photographic vessel (cut-out image).
export function PlateArt({ plate, className }: { plate: PlateId; className?: string }) {
  const src = vesselImage(plate);
  if (src) {
    return <img src={src} alt="" aria-hidden="true" draggable={false} loading="lazy" decoding="async" className={cn("select-none object-contain", className)} />;
  }
  const art = ART[plate];
  if (!art) return null;
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true" focusable="false">
      {art}
    </svg>
  );
}
