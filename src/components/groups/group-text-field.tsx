/**
 * Every text box on the working groups' pages (docs/proposals/working-groups-studio.md, phase 1). What is typed stays in
 * the group: only its members read it, with who wrote it. A note, a title or a block's reason is never published. An
 * Upload's credit and its recipe are the exceptions, and the box says so: they go with the picture if a work using it is
 * ever published (the publishing rule the uploader agrees to; Nate, 2026-12-06: a recipe for every Upload). check:principles P1f allows this component
 * and checks this wording; it sends nothing itself (its page saves the text).
 */
export function GroupTextField({ id, label, value, onChange, maxLength, rows, placeholder, credit, recipe }: {
  id: string; label: string; value: string; onChange: (v: string) => void; maxLength: number; rows?: number; placeholder?: string;
  /** An Upload's credit or "how it was made": published with the picture if a work using it is published. */
  credit?: boolean;
  /** A field of an Upload's recipe: published with the picture, as its recipe, if a work using it is published. */
  recipe?: boolean;
}) {
  return (
    <div className="gr-field">
      <label htmlFor={id}>{label}</label>
      {rows ? (
        <textarea id={id} rows={rows} value={value} maxLength={maxLength} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} aria-describedby={`${id}-line`} />
      ) : (
        <input id={id} type="text" value={value} maxLength={maxLength} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} aria-describedby={`${id}-line`} />
      )}
      <p id={`${id}-line`} className="gr-line">
        {credit
          ? 'Private: only this group reads it. If a work using this picture is published, this is published with it, as its credit.'
          : recipe
            ? 'Private: only this group reads it. If a work using this picture is published, this is published with it, as part of its recipe.'
            : 'Private: only this group reads it, with who wrote it. Never published.'}
      </p>
    </div>
  );
}
