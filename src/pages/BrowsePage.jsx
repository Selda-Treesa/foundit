import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import ConfigNotice from '../components/ConfigNotice';
import ItemCard from '../components/ItemCard';
import LoadingGrid from '../components/LoadingGrid';
import { fetchItems, fetchLocations } from '../services/itemsService';
import { isSupabaseConfigured } from '../services/supabase';
import { CATEGORIES } from '../utils/constants';
import { toUserFriendlyError } from '../utils/errors';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** The URL is the single source of truth, so filtered views can be shared and survive Back. */
function readFilters(params) {
  const pick = (name, allowed, fallback) => (allowed.includes(params.get(name)) ? params.get(name) : fallback);
  const date = (name) => (DATE_RE.test(params.get(name) || '') ? params.get(name) : '');
  return {
    q: params.get('q') || '',
    type: pick('type', ['lost', 'found'], 'all'),
    category: pick('category', CATEGORIES, 'all'),
    location: params.get('location') || 'all',
    from: date('from'),
    to: date('to'),
    sort: pick('sort', ['oldest'], 'newest'),
  };
}

export default function BrowsePage() {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const key = params.toString();
  const filters = readFilters(params);

  const [searchInput, setSearchInput] = useState(filters.q);
  const [locations, setLocations] = useState([]);
  const [result, setResult] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(0); // ignore responses that arrive after the filters changed

  useEffect(() => setSearchInput(params.get('q') || ''), [params]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    fetchLocations().then(setLocations).catch(() => {});
  }, []);

  const load = useCallback(
    async (offset = 0) => {
      if (!isSupabaseConfigured) return;
      const current = ++request.current;
      const active = readFilters(new URLSearchParams(key));
      offset ? setLoadingMore(true) : setLoading(true);
      setError('');
      try {
        const page = await fetchItems({ ...active, search: active.q, offset });
        if (current !== request.current) return;
        setResult((previous) => {
          if (!offset) return page;
          const seen = new Set(previous.items.map((i) => i.id));
          return { total: page.total, items: [...previous.items, ...page.items.filter((i) => !seen.has(i.id))] };
        });
      } catch (err) {
        if (current === request.current) setError(toUserFriendlyError(err, 'Unable to load listings.'));
      } finally {
        if (current === request.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [key]
  );

  useEffect(() => {
    load();
  }, [load]);

  function update(changes) {
    const next = new URLSearchParams();
    for (const [name, value] of Object.entries({ ...filters, q: searchInput.trim(), ...changes })) {
      if (value && value !== 'all' && value !== 'newest') next.set(name, value);
    }
    setParams(next, { replace: true });
  }

  function clearAll() {
    setSearchInput('');
    setParams({}, { replace: true });
  }

  const hasFilters = ['q', 'type', 'category', 'location', 'from', 'to'].some((n) => params.has(n));
  const { items, total } = result;

  const select = (name, label, options) => (
    <div className="filter-field filter-field-grow">
      <label className="filter-label" htmlFor={`filter-${name}`}>{label}</label>
      <select id={`filter-${name}`} className="select-input" value={filters[name]}
        onChange={(e) => update({ [name]: e.target.value })}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </div>
  );

  const locationOptions = [...locations];
  if (filters.location !== 'all' && !locationOptions.includes(filters.location)) locationOptions.push(filters.location);

  return (
    <div className="container">
      <section className="page-header">
        <h1 className="page-title">Browse listings</h1>
        <p className="page-lead">Search and filter active lost and found reports.</p>
      </section>

      <div className="home-notice-wrap"><ConfigNotice /></div>
      {state?.removed ? <div className="banner banner-success" role="status">Listing removed from the board.</div> : null}

      <section className="filters-bar" aria-label="Search and filter listings">
        <form className="search-form" role="search" onSubmit={(e) => { e.preventDefault(); update({}); }}>
          <div className="search-input-wrap">
            <Search size={18} className="search-icon" aria-hidden="true" />
            <input type="search" className="text-input search-input" aria-label="Search listings"
              placeholder="Search names and descriptions" value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary">Search</button>
        </form>

        <div className="filters-row">
          <div className="filter-field">
            <span className="filter-label">Listing type</span>
            <div className="segmented-control" role="group" aria-label="Filter by type">
              {[['all', 'All'], ['lost', 'Lost'], ['found', 'Found']].map(([value, text]) => (
                <button key={value} type="button" aria-pressed={filters.type === value}
                  className={`segmented-btn${filters.type === value ? ' is-active' : ''}`}
                  onClick={() => update({ type: value })}>{text}</button>
              ))}
            </div>
          </div>
          {select('category', 'Category', [['all', 'All categories'], ...CATEGORIES.map((c) => [c, c])])}
          {select('location', 'Location', [['all', 'All locations'], ...locationOptions.map((l) => [l, l])])}
        </div>
        <div className="filters-row">
          {['from', 'to'].map((name) => (
            <div className="filter-field" key={name}>
              <label className="filter-label" htmlFor={`filter-${name}`}>
                {name === 'from' ? 'Lost or found from' : 'Lost or found until'}
              </label>
              <input id={`filter-${name}`} type="date" className="text-input" value={filters[name]}
                onChange={(e) => update({ [name]: e.target.value })} />
            </div>
          ))}
          {select('sort', 'Sort by', [['newest', 'Newest first'], ['oldest', 'Oldest first']])}
        </div>
      </section>

      <div className="results-summary">
        <p className="tabular-nums" role="status">
          {loading ? 'Loading listings…' : error || !isSupabaseConfigured ? '' : `${total} matching ${total === 1 ? 'listing' : 'listings'}`}
        </p>
        {hasFilters ? <button type="button" className="btn btn-quiet" onClick={clearAll}>Clear all filters</button> : null}
      </div>

      {loading ? (
        <LoadingGrid count={6} />
      ) : error && !items.length ? (
        <div className="state-panel" role="alert">
          <h2 className="state-panel-title">Could not load listings</h2>
          <p className="state-panel-body">{error}</p>
          <button type="button" className="btn btn-outline" onClick={() => load()}>Try again</button>
        </div>
      ) : !isSupabaseConfigured ? null : items.length === 0 ? (
        <div className="state-panel">
          <h2 className="state-panel-title">{hasFilters ? 'No matching listings' : 'No listings yet'}</h2>
          <p className="state-panel-body">
            {hasFilters ? 'Remove a filter or try a broader word.' : 'Post the first lost or found report.'}
          </p>
          <div className="state-panel-actions">
            {hasFilters ? <button type="button" className="btn btn-outline" onClick={clearAll}>Clear all filters</button> : null}
            <Link to="/report/lost" className="btn btn-primary">Report Lost Item</Link>
            <Link to="/report/found" className="btn btn-secondary">Report Found Item</Link>
          </div>
        </div>
      ) : (
        <>
          <div className="items-grid">
            {items.map((item) => <ItemCard key={item.id} item={item} />)}
          </div>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          {items.length < total ? (
            <div className="load-more">
              <button type="button" className="btn btn-outline" disabled={loadingMore} onClick={() => load(items.length)}>
                {loadingMore ? 'Loading…' : `Load more (${total - items.length} left)`}
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
