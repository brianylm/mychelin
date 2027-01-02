import type { ReactNode } from "react";
import type { PlateId } from "@/lib/plates";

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


// ─── Side views ─────────────────────────────────────────────
// A bowl seen from slightly above: rim ellipse at cy 70 (rx 84, ry 28), food
// opening rx 76 ry 24 (see foodAreaFor). The front lip is drawn again over the
// photo so the food sits inside the bowl.

interface BowlColours {
  body: string;
  inner: string;
  edge: string;
  foot: string;
  lip: string;
}

const BOWL_BODY = "M16 70C18 122 56 158 100 158C144 158 182 122 184 70Z";
const BOWL_FOOT = "M68 150L72 170Q100 176 128 170L132 150Z";
const BOWL_LIP = "M16 70A84 28 0 0 0 184 70";

function Bowl({ c, children }: { c: BowlColours; children?: ReactNode }) {
  return (
    <>
      <path d={BOWL_FOOT} fill={c.foot} stroke={c.edge} strokeWidth="1.2" />
      <path d={BOWL_BODY} fill={c.body} stroke={c.edge} strokeWidth="1.5" />
      {children}
      <ellipse cx="100" cy="70" rx="84" ry="28" fill={c.inner} stroke={c.edge} strokeWidth="1.5" />
      <ellipse cx="100" cy="74" rx="76" ry="23" fill={c.edge} opacity="0.18" />
    </>
  );
}

function BowlLip({ c, accent }: { c: BowlColours; accent?: string }) {
  return (
    <>
      <path d={BOWL_LIP} fill="none" stroke={c.lip} strokeWidth="8" strokeLinecap="round" />
      <path d="M12 72A88 31 0 0 0 188 72" fill="none" stroke={accent ?? c.edge} strokeWidth={accent ? 2.5 : 1.2} />
    </>
  );
}

function Blossom({ x, y, petal, centre }: { x: number; y: number; petal: string; centre: string }) {
  return (
    <g>
      {[0, 72, 144, 216, 288].map((turn) => (
        <ellipse key={turn} cx={x} cy={y - 5} rx="3.4" ry="5.2" fill={petal} transform={`rotate(${turn} ${x} ${y})`} />
      ))}
      <circle cx={x} cy={y} r="2.6" fill={centre} />
    </g>
  );
}

const ROOSTER: BowlColours = { body: "#fbfaf5", inner: "#f6f3ea", edge: "#d8d2c4", foot: "#ece7db", lip: "#fbfaf5" };
const NYONYA: BowlColours = { body: "#f3b8c2", inner: "#fdf6f0", edge: "#c97f8d", foot: "#e7a3b0", lip: "#f3b8c2" };
const CELADON: BowlColours = { body: "#b9d1bf", inner: "#cbdecf", edge: "#8fb09a", foot: "#a9c4b0", lip: "#b9d1bf" };
const BLUEWAVE: BowlColours = { body: "#f8fafb", inner: "#fdfdfb", edge: "#c4cfda", foot: "#2f5d9b", lip: "#f8fafb" };

const SIDE_BACK: Partial<Record<PlateId, ReactNode>> = {
  "rooster-bowl": (
    <Bowl c={ROOSTER}>
      {/* Banana leaf */}
      <g transform="rotate(-28 136 118)">
        <ellipse cx="136" cy="118" rx="22" ry="8" fill="#4f8a4b" />
        <path d="M114 118h44" stroke="#a9cf8f" strokeWidth="1.6" />
      </g>
      {/* Rooster */}
      <g>
        <path d="M58 112q-14-10-10-26q6 10 14 14" fill="none" stroke="#1f2a2a" strokeWidth="3" strokeLinecap="round" />
        <path d="M60 114q-16-2-18-18" fill="none" stroke="#2f6b4a" strokeWidth="2.6" strokeLinecap="round" />
        <ellipse cx="72" cy="120" rx="15" ry="10" fill="#d2462f" />
        <circle cx="86" cy="106" r="6" fill="#d2462f" />
        <path d="M83 100l3-6l3 6z" fill="#b8322a" />
        <path d="M92 106l5 2l-5 2z" fill="#f2b134" />
        <path d="M68 129v9M76 129v9" stroke="#1f2a2a" strokeWidth="2" strokeLinecap="round" />
      </g>
    </Bowl>
  ),
  "nyonya-bowl": (
    <Bowl c={NYONYA}>
      <path d="M22 86A84 28 0 0 0 178 86" fill="none" stroke="#2f8f83" strokeWidth="4" />
      <Blossom x={62} y={122} petal="#b8325a" centre="#f6c94c" />
      <Blossom x={100} y={134} petal="#b8325a" centre="#f6c94c" />
      <Blossom x={138} y={122} petal="#b8325a" centre="#f6c94c" />
      <path d="M44 132q8-6 14 0M118 146q8-6 14 0" fill="none" stroke="#2f8f83" strokeWidth="2.2" strokeLinecap="round" />
    </Bowl>
  ),
  "celadon-bowl": (
    <Bowl c={CELADON}>
      {[40, 58, 76, 94, 112, 130, 148, 164].map((x) => (
        <path key={x} d={`M${x} 92q${(100 - x) * 0.08} 30 ${(100 - x) * 0.35} 58`} fill="none" stroke="#93b59e" strokeWidth="1.6" />
      ))}
    </Bowl>
  ),
  "bluewave-bowl": (
    <Bowl c={BLUEWAVE}>
      <g fill="none" stroke="#2f5d9b" strokeWidth="2" strokeLinecap="round">
        {[46, 70, 94, 118, 142].map((x) => (
          <g key={x}>
            <path d={`M${x} 138a12 12 0 0 1 24 0`} />
            <path d={`M${x + 5} 138a7 7 0 0 1 14 0`} />
          </g>
        ))}
      </g>
      <path d="M30 118A84 28 0 0 0 170 118" fill="none" stroke="#2f5d9b" strokeWidth="1.6" />
    </Bowl>
  ),
  "claypot-side": (
    <>
      <rect x="10" y="90" width="26" height="16" rx="8" fill="#8a4b30" />
      <rect x="164" y="90" width="26" height="16" rx="8" fill="#8a4b30" />
      <path d="M28 81C20 122 44 162 100 164C156 162 180 122 172 81Z" fill="#a85f3d" stroke="#7c4129" strokeWidth="1.5" />
      <path d="M34 122Q100 146 166 122" fill="none" stroke="#c98560" strokeWidth="2.5" />
      <ellipse cx="100" cy="81" rx="72" ry="25" fill="#4a2c20" stroke="#7c4129" strokeWidth="1.5" />
    </>
  ),
};

const SIDE_FRONT: Partial<Record<PlateId, ReactNode>> = {
  "rooster-bowl": <BowlLip c={ROOSTER} accent="#2f6b4a" />,
  "nyonya-bowl": <BowlLip c={NYONYA} />,
  "celadon-bowl": <BowlLip c={CELADON} />,
  "bluewave-bowl": <BowlLip c={BLUEWAVE} accent="#2f5d9b" />,
  "claypot-side": (
    <>
      <path d="M28 81A72 25 0 0 0 172 81" fill="none" stroke="#c98560" strokeWidth="7" strokeLinecap="round" />
      <path d="M24 84A76 28 0 0 0 176 84" fill="none" stroke="#7c4129" strokeWidth="1.2" />
    </>
  ),
};

// layer "back" is the whole drawing (photo goes on top); "front" is only the
// part of a side-view vessel that sits in front of the food.
export function PlateArt({ plate, className, layer = "back" }: { plate: PlateId; className?: string; layer?: "back" | "front" }) {
  const art = layer === "front" ? SIDE_FRONT[plate] : (SIDE_BACK[plate] ?? ART[plate as keyof typeof ART]);
  if (!art) return null;
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true" focusable="false">
      {art}
    </svg>
  );
}
