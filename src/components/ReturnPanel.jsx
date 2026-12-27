import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Field from './Field';
import { markReturned } from '../services/itemsService';
import { readManageCode } from '../utils/manageCodes';
import { toUserFriendlyError } from '../utils/errors';

export default function ReturnPanel({ itemId }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState(() => readManageCode(itemId));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    if (!code.trim()) {
      setError('Enter the management code for this listing.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (await markReturned(itemId, code)) {
        navigate('/browse', { replace: true, state: { removed: true } });
        return;
      }
      setError('That code does not match this listing.');
    } catch (err) {
      setError(toUserFriendlyError(err));
    }
    setBusy(false);
  }

  return (
    <div className="return-block">
      <button type="button" className="btn btn-outline" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        Mark as Returned
      </button>
      {open ? (
        <form className="form-grid return-form" onSubmit={handleSubmit} noValidate>
          <Field
            id="manage-code"
            label="Management code"
            hint="Shown to the reporter after posting. Marking as returned removes the listing from the site and cannot be undone here."
            error={error}
          >
            {(a) => (
              <input {...a} className="text-input detail-mono" value={code} autoComplete="off" disabled={busy}
                onChange={(e) => setCode(e.target.value)} />
            )}
          </Field>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Removing listing…' : 'Confirm returned'}
          </button>
        </form>
      ) : null}
    </div>
  );
}
