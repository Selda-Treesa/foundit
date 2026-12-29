import { useCallback, useEffect, useRef, useState } from 'react';
import ClaimList from '../components/ClaimList';
import { supabase } from '../services/supabase';
import { reviewMessage } from '../utils/claims';
import { CATEGORIES } from '../utils/constants';

const START = { search: '', type: '', status: '', category: '', from: '', to: '', oldest: false, page: 0 };
const when = (v) => new Date(v).toLocaleString();

export default function AdminPage() {
  const [access, setAccess] = useState('checking');
  const [filters, setFilters] = useState(START);
  const [list, setList] = useState(null);
  const [detail, setDetail] = useState(null);
  const [note, setNote] = useState('');
  const latest = useRef(0);

  const check = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return setAccess('out');
    const { data: ok, error } = await supabase.rpc('is_admin');
    setAccess(!error && ok ? 'admin' : 'denied');
  }, []);
  useEffect(() => {
    if (!supabase) return setNote('Supabase is not configured.');
    check();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') { setAccess('out'); setList(null); setDetail(null); }
    });
    return () => data.subscription.unsubscribe();
  }, [check]);

  const load = useCallback(async () => {
    const ticket = ++latest.current;
    const args = Object.fromEntries(Object.entries(filters).map(([k, v]) => [`p_${k}`, v]));
    args.p_from ||= null;
    args.p_to ||= null;
    const { data, error } = await supabase.rpc('admin_list_items', args);
    if (ticket !== latest.current) return;
    if (error) { setNote('Could not load listings. Try again.'); return check(); }
    setList(data);
  }, [filters, check]);
  useEffect(() => { if (access === 'admin') load(); }, [access, load]);

  async function open(id) {
    const { data, error } = await supabase.rpc('admin_item_detail', { p_item_id: id });
    if (error || !data) return setNote('Could not open this listing.');
    setNote('');
    setDetail(data);
  }
  async function act(name, args) {
    const { data, error } = await supabase.rpc(name, args);
    setNote(error ? 'Could not save. Try again.' : typeof data === 'string' ? reviewMessage(data) : data ? 'Saved.' : 'The listing has already changed.');
    await open(detail.item.id);
    await load();
  }
  function setStatus(status) {
    const reason = status === 'removed' ? window.prompt('Reason for removal (required)')?.trim()
      : window.confirm(status === 'open' ? 'Restore this listing?' : 'Confirm the item was handed over?') && '';
    if (typeof reason === 'string' && (reason || status !== 'removed'))
      act('admin_set_item', { p_item_id: detail.item.id, p_status: status, p_reason: reason });
  }
  async function signIn(event) {
    event.preventDefault();
    const form = new FormData(event.target);
    const { error } = await supabase.auth.signInWithPassword({ email: form.get('email'), password: form.get('password') });
    if (error) return setNote('Sign-in failed. Check your email and password.');
    setNote('');
    check();
  }
  const set = (key) => (e) => setFilters({ ...filters, page: 0, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const select = (key, label, options) => (
    <select className="text-input" aria-label={label} value={filters[key]} onChange={set(key)}>
      <option value="">{label}</option>
      {options.map((o) => <option key={o}>{o}</option>)}
    </select>
  );
  const item = detail?.item;
  const contact = detail?.contact || {};

  return (
    <div className="container form-grid" style={{ paddingBlock: '2rem', overflowWrap: 'anywhere' }}>
      <h1>Admin</h1>
      {note && <p role="status">{note}</p>}
      {access === 'checking' && <p>Checking access…</p>}
      {access === 'out' && (
        <form className="report-form-card form-grid" onSubmit={signIn}>
          <label>Email<input className="text-input" name="email" type="email" required autoComplete="username" /></label>
          <label>Password<input className="text-input" name="password" type="password" required autoComplete="current-password" /></label>
          <button className="btn btn-primary">Sign in</button>
        </form>
      )}
      {(access === 'admin' || access === 'denied') && <button type="button" className="btn btn-outline" onClick={() => supabase.auth.signOut()}>Sign out</button>}
      {access === 'denied' && <p>Access denied. This account is not an administrator.</p>}
      {access === 'admin' && item && (
        <section className="report-form-card form-grid">
          <button type="button" className="btn btn-outline" onClick={() => setDetail(null)}>Back to listings</button>
          <h2>{item.title}</h2>
          <p>{item.type}, {item.status}, {item.category}, {item.location}</p>
          <p>ID {item.id}<br />Item date {item.item_date || 'Not provided'}. Submitted {when(item.created_at)}.</p>
          <p>{item.description}</p>
          {item.image_url && <img src={item.image_url} alt={item.title} style={{ maxWidth: '100%' }} />}
          <h3>Poster information</h3>
          <p>Name: {contact.contact_name || 'Not provided'}<br />
            WhatsApp: {contact.whatsapp_number || 'Not provided'} (public consent: {contact.whatsapp_consent ? 'yes' : 'no'})<br />
            Email: {contact.contact_email || 'Not provided'} (public consent: {contact.email_consent ? 'yes' : 'no'})</p>
          <div className="detail-actions">
            {item.status === 'open' && <><button type="button" className="btn btn-primary" onClick={() => setStatus('returned')}>Mark returned</button>
              <button type="button" className="btn btn-outline" onClick={() => setStatus('removed')}>Remove</button></>}
            {item.status === 'removed' && <button type="button" className="btn btn-outline" onClick={() => setStatus('open')}>Restore</button>}
          </div>
          <h3>Claims</h3>
          <ClaimList claims={detail.claims} onReview={(id, decision, reason) => act('review_claim', { p_claim_id: id, p_decision: decision, p_reason: reason || '' })} />
          <h3>History</h3>
          <ul>{detail.history.map((h) => <li key={h.id}>{when(h.created_at)}: {h.action} by {h.actor || 'listing owner'}{h.reason ? `. ${h.reason}` : ''}</li>)}</ul>
        </section>
      )}
      {access === 'admin' && !item && list && (
        <>
          <p>Listings: {Object.entries(list.items).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}<br />
            Claims: {Object.entries(list.claims).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}</p>
          <input className="text-input" aria-label="Search" placeholder="Search title, location or listing ID" value={filters.search} onChange={set('search')} />
          <div className="detail-actions">
            {select('type', 'Any type', ['lost', 'found'])}
            {select('status', 'Any status', ['open', 'claimed', 'returned', 'withdrawn', 'removed'])}
            {select('category', 'Any category', CATEGORIES)}
            <label>From<input className="text-input" type="date" value={filters.from} onChange={set('from')} /></label>
            <label>To<input className="text-input" type="date" value={filters.to} onChange={set('to')} /></label>
            <label><input type="checkbox" checked={filters.oldest} onChange={set('oldest')} /> Oldest first</label>
          </div>
          {list.rows.map((i) => (
            <button key={i.id} type="button" className="btn btn-outline" onClick={() => open(i.id)}>
              {i.title} ({i.type}, {i.status}, {i.location}, {when(i.created_at)})
            </button>
          ))}
          <p>{list.total} matching, page {filters.page + 1} of {Math.max(1, Math.ceil(list.total / 25))}</p>
          <div className="detail-actions">
            <button type="button" className="btn btn-outline" disabled={!filters.page} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>Previous</button>
            <button type="button" className="btn btn-outline" disabled={(filters.page + 1) * 25 >= list.total} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>Next</button>
          </div>
        </>
      )}
    </div>
  );
}
