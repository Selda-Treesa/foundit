import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import FinderClaims from './FinderClaims';
import Field from './Field';
import { manageListing } from '../services/itemsService';
import { readManageCode } from '../utils/manageCodes';
import { toUserFriendlyError } from '../utils/errors';

const ACTIONS = {
  return: { label: 'Mark as Returned', confirm: 'Confirm returned', done: 'Marked as returned.' },
  withdraw: { label: 'Remove Listing', confirm: 'Confirm removal', done: 'Listing removed.' },
};
const FAILURES = {
  invalid: 'That code does not match this listing, or the listing is already closed.',
  rate_limited: 'Too many wrong codes from this network. Try again in 15 minutes.',
};

export default function ManagePanel({ itemId }) {
  const navigate = useNavigate();
  const [action, setAction] = useState(null);
  const [code, setCode] = useState(() => readManageCode(itemId));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (lock.current) return;
    if (!code.trim()) {
      setError('Enter the management code for this listing.');
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await manageListing(itemId, code, action);
      if (result === 'ok') {
        navigate('/browse', { replace: true, state: { message: ACTIONS[action].done } });
        return;
      }
      setError(FAILURES[result] || FAILURES.invalid);
    } catch (err) {
      setError(toUserFriendlyError(err));
    }
    lock.current = false;
    setBusy(false);
  }

  return (
    <section className="return-block" aria-labelledby="manage-heading">
      <h2 id="manage-heading" className="panel-title">Posted this? Manage it</h2>
      <div className="detail-actions manage-actions">
        {Object.entries(ACTIONS).map(([name, { label }]) => (
          <button key={name} type="button" className="btn btn-outline" aria-pressed={action === name} disabled={busy}
            onClick={() => { setAction(action === name ? null : name); setError(''); }}>
            {label}
          </button>
        ))}
      </div>
      {action ? (
        <form className="form-grid return-form" onSubmit={handleSubmit} noValidate>
          <Field id="manage-code" label="Management code" error={error}
            hint="Shown after you posted. This takes the listing off the site and cannot be undone here.">
            {(a) => (
              <input {...a} className="text-input detail-mono" value={code} autoComplete="off" disabled={busy}
                onChange={(e) => setCode(e.target.value)} />
            )}
          </Field>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Working…' : ACTIONS[action].confirm}
          </button>
        </form>
      ) : null}
      {action === 'return' ? <FinderClaims itemId={itemId} code={code} /> : null}
    </section>
  );
}
