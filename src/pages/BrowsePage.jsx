import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import ConfigNotice from '../components/ConfigNotice';
import ItemCard from '../components/ItemCard';
import LoadingGrid from '../components/LoadingGrid';
import { fetchItems, fetchLocations } from '../services/itemsService';
import { isSupabaseConfigured } from '../services/supabase';
import { CATEGORIES } from '../utils/constants';
import { toUserFriendlyError } from '../utils/errors';

export default function BrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQuery = searchParams.get('q') || '';
  const initialType = ['lost', 'found'].includes(searchParams.get('type'))
    ? searchParams.get('type')
    : 'all';
  const initialCategory = CATEGORIES.includes(searchParams.get('category'))
    ? searchParams.get('category')
    : 'all';
  const initialLocation = searchParams.get('location') || 'all';

  const [searchInput, setSearchInput] = useState(initialQuery);
  const [appliedSearch, setAppliedSearch] = useState(initialQuery);
  const [typeFilter, setTypeFilter] = useState(initialType);
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [locationFilter, setLocationFilter] = useState(initialLocation);

  const [locations, setLocations] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState('');

  // Keep state synced when navigating with query params (e.g. from homepage search)
  useEffect(() => {
    const q = searchParams.get('q') || '';
    const t = ['lost', 'found'].includes(searchParams.get('type'))
      ? searchParams.get('type')
      : 'all';
    const c = CATEGORIES.includes(searchParams.get('category'))
      ? searchParams.get('category')
      : 'all';
    const l = searchParams.get('location') || 'all';

    setSearchInput(q);
    setAppliedSearch(q);
    setTypeFilter(t);
    setCategoryFilter(c);
    setLocationFilter(l);
  }, [searchParams]);

  const updateParams = useCallback(
    (next) => {
      const params = new URLSearchParams();
      if (next.q && next.q.trim()) params.set('q', next.q.trim());
      if (next.type && next.type !== 'all') params.set('type', next.type);
      if (next.category && next.category !== 'all') params.set('category', next.category);
      if (next.location && next.location !== 'all') params.set('location', next.location);
      setSearchParams(params, { replace: true });
    },
    [setSearchParams]
  );

  const loadLocations = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    try {
      const list = await fetchLocations();
      setLocations(list);
    } catch {
      // Non-fatal: location dropdown simply keeps "All locations"
    }
  }, []);

  const loadItems = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      setItems([]);
      setError('');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const data = await fetchItems({
        search: appliedSearch,
        type: typeFilter,
        category: categoryFilter,
        location: locationFilter,
      });
      setItems(data);
    } catch (err) {
      setError(toUserFriendlyError(err, 'Unable to load listings from Supabase.'));
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, typeFilter, categoryFilter, locationFilter]);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  function handleSearchSubmit(event) {
    event.preventDefault();
    const q = searchInput.trim();
    setAppliedSearch(q);
    updateParams({
      q,
      type: typeFilter,
      category: categoryFilter,
      location: locationFilter,
    });
  }

  function handleTypeChange(nextType) {
    setTypeFilter(nextType);
    updateParams({
      q: appliedSearch,
      type: nextType,
      category: categoryFilter,
      location: locationFilter,
    });
  }

  function handleCategoryChange(event) {
    const nextCategory = event.target.value;
    setCategoryFilter(nextCategory);
    updateParams({
      q: appliedSearch,
      type: typeFilter,
      category: nextCategory,
      location: locationFilter,
    });
  }

  function handleLocationChange(event) {
    const nextLocation = event.target.value;
    setLocationFilter(nextLocation);
    updateParams({
      q: appliedSearch,
      type: typeFilter,
      category: categoryFilter,
      location: nextLocation,
    });
  }

  function handleClearFilters() {
    setSearchInput('');
    setAppliedSearch('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setLocationFilter('all');
    setSearchParams({}, { replace: true });
  }

  const hasActiveFilters =
    Boolean(appliedSearch) ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    locationFilter !== 'all';

  return (
    <div className="container">
      <section className="page-header">
        <h1 className="page-title">Browse listings</h1>
        <p className="page-lead">
          Search and filter live lost and found reports across campus.
        </p>
      </section>

      {!isSupabaseConfigured ? (
        <div className="home-notice-wrap">
          <ConfigNotice />
        </div>
      ) : null}

      <section className="filters-bar" aria-label="Search and filter listings">
        <form className="search-form" onSubmit={handleSearchSubmit} role="search">
          <div className="search-input-wrap">
            <Search size={18} className="search-icon" aria-hidden="true" />
            <input
              type="search"
              className="text-input search-input"
              placeholder="Search titles and descriptions…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Search
          </button>
        </form>

        <div className="filters-row">
          <div className="filter-field">
            <span className="filter-label">Listing type</span>
            <div className="segmented-control" role="group" aria-label="Filter by type">
              <button
                type="button"
                className={`segmented-btn${typeFilter === 'all' ? ' is-active' : ''}`}
                onClick={() => handleTypeChange('all')}
              >
                All
              </button>
              <button
                type="button"
                className={`segmented-btn${typeFilter === 'lost' ? ' is-active' : ''}`}
                onClick={() => handleTypeChange('lost')}
              >
                Lost
              </button>
              <button
                type="button"
                className={`segmented-btn${typeFilter === 'found' ? ' is-active' : ''}`}
                onClick={() => handleTypeChange('found')}
              >
                Found
              </button>
            </div>
          </div>

          <div className="filter-field filter-field-grow">
            <label className="filter-label" htmlFor="filter-category">
              Category
            </label>
            <select
              id="filter-category"
              className="select-input"
              value={categoryFilter}
              onChange={handleCategoryChange}
            >
              <option value="all">All categories</option>
              {CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-field filter-field-grow">
            <label className="filter-label" htmlFor="filter-location">
              Location
            </label>
            <select
              id="filter-location"
              className="select-input"
              value={locationFilter}
              onChange={handleLocationChange}
            >
              <option value="all">All locations</option>
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
              {locationFilter !== 'all' &&
              !locations.some((loc) => loc.toLowerCase() === locationFilter.toLowerCase()) ? (
                <option value={locationFilter}>{locationFilter}</option>
              ) : null}
            </select>
          </div>
        </div>
      </section>

      <div className="results-summary">
        <p className="tabular-nums">
          {!isSupabaseConfigured
            ? 'Supabase connection required to load records'
            : loading
              ? 'Loading listings…'
              : `${items.length} ${items.length === 1 ? 'listing' : 'listings'} found`}
        </p>

        {hasActiveFilters ? (
          <button type="button" className="btn btn-quiet" onClick={handleClearFilters}>
            Clear filters
          </button>
        ) : null}
      </div>

      {loading ? (
        <LoadingGrid count={6} />
      ) : error ? (
        <div className="state-panel" role="alert">
          <h2 className="state-panel-title">Could not load listings</h2>
          <p className="state-panel-body">{error}</p>
          <div className="state-panel-actions">
            <button type="button" className="btn btn-outline" onClick={loadItems}>
              Try again
            </button>
          </div>
        </div>
      ) : !isSupabaseConfigured ? (
        <div className="state-panel">
          <h2 className="state-panel-title">No database connected</h2>
          <p className="state-panel-body">
            FoundIt displays real PostgreSQL records from Supabase. Configure your .env
            file and run the migration scripts to start browsing live listings.
          </p>
        </div>
      ) : items.length === 0 ? (
        <div className="state-panel">
          <h2 className="state-panel-title">
            {hasActiveFilters ? 'No matching listings' : 'No listings posted yet'}
          </h2>
          <p className="state-panel-body">
            {hasActiveFilters
              ? 'Try clearing one of your filters or searching with a broader word.'
              : 'Be the first to report a lost or found item on campus.'}
          </p>
          <div className="state-panel-actions">
            {hasActiveFilters ? (
              <button type="button" className="btn btn-outline" onClick={handleClearFilters}>
                Clear filters
              </button>
            ) : null}
            <Link to="/report/lost" className="btn btn-primary">
              Report Lost
            </Link>
            <Link to="/report/found" className="btn btn-secondary">
              Report Found
            </Link>
          </div>
        </div>
      ) : (
        <div className="items-grid">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
