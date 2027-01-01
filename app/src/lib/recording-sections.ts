// Pure helpers for joining a chat that was recorded in overlapping sections.

export interface RecordedSection {
  index: number;
  status: "working" | "done" | "failed";
  text: string;
}

const MAX_OVERLAP = 60;
const MIN_OVERLAP = 4;

// Each section starts a moment before the last one ends, so no word is cut.
// Drop the repeated words when both sections heard them the same way.
export function joinTexts(texts: readonly string[]): string {
  let joined = "";
  for (const raw of texts) {
    const text = raw.trim();
    if (!text) continue;
    if (!joined) {
      joined = text;
      continue;
    }
    let overlap = 0;
    for (let size = Math.min(MAX_OVERLAP, joined.length, text.length); size >= MIN_OVERLAP; size -= 1) {
      if (joined.slice(-size).toLowerCase() === text.slice(0, size).toLowerCase()) {
        overlap = size;
        break;
      }
    }
    const rest = text.slice(overlap).trimStart();
    if (rest) joined += (overlap > 0 ? (/^[\p{L}\p{N}]/u.test(rest) && /[\p{Script=Latin}\p{N},.]$/u.test(joined) ? " " : "") : "\n") + rest;
  }
  return joined;
}

export function transcriptFrom(sections: readonly RecordedSection[], fromIndex = 0): string {
  return joinTexts(
    sections
      .filter((section) => section.index >= fromIndex && section.status === "done")
      .sort((a, b) => a.index - b.index)
      .map((section) => section.text)
  );
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}
