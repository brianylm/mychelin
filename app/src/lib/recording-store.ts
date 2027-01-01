// Keeps recorded sections on this device (IndexedDB) until the recipe is
// saved, so a crash, a reload or a failed upload never loses a family chat.
// Best-effort: with storage blocked, recording still works from memory.
import type { SpeechLanguage } from "@/lib/speech-languages";
import type { RecordedSection } from "@/lib/recording-sections";

export interface StoredSection extends RecordedSection {
  blob: Blob;
  seconds: number;
}

interface StoredRow extends StoredSection {
  key: string;
  owner: string;
  languages: SpeechLanguage[];
  savedAt: number;
}

const DB_NAME = "mychelin-recordings";
const STORE = "sections";
const KEEP_MS = 14 * 24 * 60 * 60 * 1000;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: "key" }).createIndex("owner", "owner");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  try {
    const db = await open();
    try {
      return await new Promise<T>((resolve, reject) => {
        const request = work(db.transaction(STORE, mode).objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  } catch (error) {
    console.warn("Recording store unavailable:", error);
    return null;
  }
}

// One owner per user and recipe: another account on this device never sees it.
export function recordingOwner(userId: number, recipeId: number): string {
  return `${userId}:${recipeId}`;
}

export async function storeSection(owner: string, languages: SpeechLanguage[], section: StoredSection): Promise<void> {
  const row: StoredRow = { ...section, key: `${owner}:${section.index}`, owner, languages, savedAt: Date.now() };
  await withStore("readwrite", (store) => store.put(row));
}

export async function loadRecording(
  owner: string
): Promise<{ sections: StoredSection[]; languages: SpeechLanguage[] } | null> {
  const all = await withStore<StoredRow[]>("readonly", (store) => store.getAll());
  if (!all) return null;
  for (const row of all) {
    if (Date.now() - row.savedAt > KEEP_MS) await withStore("readwrite", (store) => store.delete(row.key));
  }
  const rows = all
    .filter((row) => row.owner === owner && Date.now() - row.savedAt <= KEEP_MS)
    .sort((a, b) => a.index - b.index);
  if (rows.length === 0) return null;
  return {
    languages: rows[0].languages,
    sections: rows.map(({ index, status, text, blob, seconds }) => ({ index, status, text, blob, seconds })),
  };
}

export async function deleteRecording(owner: string): Promise<void> {
  const keys = await withStore<IDBValidKey[]>("readonly", (store) => store.index("owner").getAllKeys(owner));
  for (const key of keys ?? []) await withStore("readwrite", (store) => store.delete(key));
}
