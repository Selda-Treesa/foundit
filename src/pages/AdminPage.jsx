import { useState } from 'react';
import ClaimList from '../components/ClaimList';
import { assertSupabaseClient } from '../services/supabase';
import { reviewMessage } from '../utils/claims';

export default function AdminPage() {
  const [data, setData] = useState(null);
  const [note, setNote] = useState('');
  const [filter, setFilter] = useState('');

  async function load() {
    const db = assertSupabaseClient();
    const count = (table, col, val) => db.from(table).select('*', { count: 'exact', head: true }).eq(col, val);
    const results = await Promise.all([
      db.from('items').select('id,title,type,status,location').order('created_at', { ascending: false }).limit(200),
      db.from('claims').select('*').eq('status', 'pending').order('created_at').limit(100),
      count('items', 'type', 'lost'), count('items', 'type', 'found'), count('items', 'status', 'returned'), count('claims', 'status', 'pending'),
    ]);
    if (results.some((r) => r.error)) return setNote('Could not load the dashboard. Try again.');
    const [items, claims, lost, found, returned, open] = results;
    setData({ items: items.data, claims: claims.data, stats: { Total: lost.count + found.count, Lost: lost.count, Found: found.count, 'Open claims': open.count, Returned: returned.count } });
  }
  async function signIn(event) {
    event.preventDefault();
    const form = new FormData(event.target);
    const db = assertSupabaseClient();
    const { error } = await db.auth.signInWithPassword({ email: form.get('email'), password: form.get('password') });
    if (error) return setNote('Sign-in failed. Check your email and password.');
    const { data: admin } = await db.rpc('is_admin');
    if (!admin) { await db.auth.signOut(); return setNote('This account is not an administrator.'); }
    setNote('');
    await load();
  }
  async function act(name, args) {
    const { data: result, error } = await assertSupabaseClient().rpc(name, args);
    setNote(error ? 'Could not save. Try again.' : typeof result === 'string' ? reviewMessage(result) : result ? 'Saved.' : 'Listing is already closed.');
    await load();
  }
  const setStatus = (item, status) => window.confirm(`Mark "${item.title}" as ${status}?`) && act('admin_set_item', { p_item_id: item.id, p_status: status });

  return (
    <div className="container form-grid" style={{ paddingBlock: '2rem' }}>
      <h1>Admin</h1>
      {note ? <p role="status">{note}</p> : null}
      {!data ? (
        <form className="report-form-card form-grid" onSubmit={signIn}>
          <label>Email<input className="text-input" name="email" type="email" required autoComplete="username" /></label>
          <label>Password<input className="text-input" name="password" type="password" required autoComplete="current-password" /></label>
          <button className="btn btn-primary">Sign in</button>
        </form>
      ) : (
        <>
          <p>{Object.entries(data.stats).map(([k, v]) => `${k}: ${v}`).join(', ')}</p>
          <h2>Pending claims</h2>
          <ClaimList claims={data.claims.map((c) => ({ ...c, message: `For: ${data.items.find((i) => i.id === c.item_id)?.title || c.item_id}. ${c.message}` }))}
            onReview={(id, decision, reason) => act('review_claim', { p_claim_id: id, p_decision: decision, p_reason: reason || '' })} />
          <h2>Listings (latest 200)</h2>
          <input className="text-input" aria-label="Filter listings" placeholder="Filter by title, location, type or status" value={filter} onChange={(e) => setFilter(e.target.value)} />
          {data.items.filter((i) => Object.values(i).join(' ').toLowerCase().includes(filter.toLowerCase())).map((i) => (
            <div key={i.id} className="detail-actions">
              <span>{i.title} ({i.type}, {i.location}): {i.status}</span>
              {i.status === 'open' ? (
                <>
                  <button type="button" className="btn btn-outline" onClick={() => setStatus(i, 'returned')}>Returned</button>
                  <button type="button" className="btn btn-outline" onClick={() => setStatus(i, 'removed')}>Remove</button>
                </>
              ) : null}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
