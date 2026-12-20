import { babyPortionShape, type BabyVersion } from "@/lib/baby-version";

export function splitBabyNote(note: string): { label: string | null; text: string } {
  const separator = note.indexOf(": ");
  return separator < 0
    ? { label: null, text: note }
    : { label: note.slice(0, separator), text: note.slice(separator + 2) };
}

function NoteLine({ note, large = false }: { note: string; large?: boolean }) {
  const { label, text } = splitBabyNote(note);
  const labelTone = label === "Check" ? "text-ui-danger" : "text-ui-accent";
  return <p className={`${large ? "text-base" : "text-sm"} leading-6`}>{label && <span className={`font-semibold ${labelTone}`}>{label}: </span>}{text}</p>;
}

export function BabyVersionPanel({ version, ageMonths }: { version: BabyVersion; ageMonths: number }) {
  return (
    <section data-testid="baby-version" className="space-y-3 text-sm leading-6">
      <div>
        <h3 className="font-semibold">Baby version</h3>
        <p>{version.headline}</p>
      </div>
      {version.swaps.length > 0 && <div>
        <p className="font-semibold">Before you start</p>
        <ul className="list-disc pl-5">{version.swaps.map((swap, index) => <li key={`${index}-${swap}`}>{swap}</li>)}</ul>
      </div>}
      {version.mode !== "not_suitable" && <ol className="list-decimal space-y-2 pl-5">
        {version.steps.map((step, index) => <li key={`${index}-${step.content}`}>
          <p className="text-ui-muted">{step.content}</p>
          {step.notes.map((note, noteIndex) => <NoteLine key={`${noteIndex}-${note}`} note={note} />)}
        </li>)}
      </ol>}
      {version.finalNotes.length > 0 && <div>
        <p className="text-xs font-semibold text-ui-muted">At the end</p>
        {version.finalNotes.map((note, index) => <NoteLine key={`${index}-${note}`} note={note} />)}
      </div>}
      {version.mode !== "not_suitable" && version.mode !== "check" && <p>{babyPortionShape(ageMonths)}</p>}
      <p className="text-xs leading-5 text-ui-muted">General guidance, not medical advice.</p>
    </section>
  );
}
