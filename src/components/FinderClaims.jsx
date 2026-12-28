import { useState } from 'react';
import ClaimList from './ClaimList';
import { assertSupabaseClient } from '../services/supabase';
import { reviewMessage } from '../utils/claims';

export default function FinderClaims({ itemId, code }) {
  const [claims, setClaims] = useState(null);
  const [note, setNote] = useState('');
  async function load() {
    const { data, error } = await assertSupabaseClient().rpc('finder_claims', { p_item_id: itemId, p_code: code });
    if (error || data.error) return setNote(error ? 'Could not load claims. Try again.' : reviewMessage(data.error));
    setClaims(data.claims);
  }
  async function review(id, decision, reason) {
    const { data, error } = await assertSupabaseClient().rpc('review_claim', { p_claim_id: id, p_decision: decision, p_reason: reason || '', p_code: code });
    setNote(error ? 'Could not save. Try again.' : reviewMessage(data));
    if (!error) await load();
  }
  return (
    <div className="form-grid">
      <button type="button" className="btn btn-outline" disabled={!code.trim()} onClick={() => { setNote(''); load(); }}>View claims (needs your code)</button>
      {note ? <p role="status">{note}</p> : null}
      {claims ? <ClaimList claims={claims} onReview={review} /> : null}
    </div>
  );
}
