/** Label, control, hint and error, wired together for screen readers. */
export default function Field({ id, label, required, hint, error, children }) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div className="form-field">
      <label className="form-label" htmlFor={id}>
        {label}
        {required ? <span className="form-required" aria-hidden="true">*</span> : null}
      </label>
      {children({
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': describedBy || undefined,
        'aria-required': required || undefined,
      })}
      {hint ? <p id={`${id}-hint`} className="form-hint">{hint}</p> : null}
      {error ? <p id={`${id}-error`} className="form-error">{error}</p> : null}
    </div>
  );
}
