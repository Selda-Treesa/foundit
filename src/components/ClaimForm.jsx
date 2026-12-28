import { useRef, useState } from 'react';
import Field from './Field';
import { submitClaim } from '../services/claimsService';
import { validateClaim } from '../utils/validation';
import { toUserFriendlyError } from '../utils/errors';

const EMPTY = { name: '', email: '', message: '', details: '' };

export default function ClaimForm({ itemId }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const lock = useRef(false);

  const bind = (name) => ({
    value: values[name],
    disabled: busy,
    onChange: (e) => {
      setValues((v) => ({ ...v, [name]: e.target.value }));
      setErrors((v) => ({ ...v, [name]: undefined }));
    },
  });

  async function handleSubmit(event) {
    event.preventDefault();
    if (lock.current) return;
    const found = validateClaim(values);
    setErrors(found);
    setSubmitError('');
    if (Object.keys(found).length) return;
    lock.current = true;
    setBusy(true);
    try {
      await submitClaim(itemId, values);
      setSent(true);
    } catch (err) {
      setSubmitError(
        err.code === '42501'
          ? 'This listing is no longer accepting claims.'
          : err.code === '23505'
            ? 'You already have an active claim on this item.'
            : toUserFriendlyError(err)
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="banner banner-success" role="status">
        <p>
          <strong>Claim sent.</strong> The finder or an administrator can review it. No notification is sent; if approved, they will email you.
        </p>
      </div>
    );
  }

  return (
    <form className="report-form-card form-grid" onSubmit={handleSubmit} noValidate>
      <h2 className="panel-title">Claim this item</h2>
      <p className="form-hint">
        Your name, email and answers are shared privately with the finder and the site administrator. They are never shown publicly.
      </p>
      {submitError ? <div className="banner banner-error" role="alert">{submitError}</div> : null}
      <Field id="claim-name" label="Your name" required error={errors.name}>
        {(a) => <input {...a} {...bind('name')} className="text-input" autoComplete="name" autoFocus />}
      </Field>
      <Field id="claim-email" label="Contact email" required error={errors.email}>
        {(a) => <input {...a} {...bind('email')} type="email" className="text-input" autoComplete="email" />}
      </Field>
      <Field id="claim-message" label="Why do you think it is yours?" required error={errors.message}>
        {(a) => <textarea {...a} {...bind('message')} className="textarea-input" maxLength={1500} />}
      </Field>
      <Field
        id="claim-details"
        label="Identifying details (optional)"
        hint="Something not visible in the listing, such as a scratch, a sticker or what is inside."
        error={errors.details}
      >
        {(a) => <textarea {...a} {...bind('details')} className="textarea-input" maxLength={1000} />}
      </Field>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? 'Sending claim…' : 'Send claim'}
      </button>
    </form>
  );
}
