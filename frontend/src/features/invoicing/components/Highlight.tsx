import { highlightParts } from "../search";

/** Text with the searched-for part marked, so staff can see why a row matched. */
export default function Highlight({ text, term }: { text: string; term?: string }) {
  return (
    <>
      {highlightParts(text, term ?? "").map((part, i) =>
        part.match ? (
          <mark key={i} className="bg-warning-subtle text-foreground rounded-sm">
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
    </>
  );
}
