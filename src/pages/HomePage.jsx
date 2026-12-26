import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import ConfigNotice from '../components/ConfigNotice';
import ItemCard from '../components/ItemCard';
import LoadingGrid from '../components/LoadingGrid';
import { fetchRecentItems } from '../services/itemsService';
import { isSupabaseConfigured } from '../services/supabase';
import { toUserFriendlyError } from '../utils/errors';

export default function HomePage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState('');

  const loadRecent = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      setItems([]);
      setError('');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const data = await fetchRecentItems(6);
      setItems(data);
    } catch (err) {
      setError(toUserFriendlyError(err, 'Unable to load recent listings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecent();
  }, [loadRecent]);

  function handleSearchSubmit(event) {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      navigate(`/browse?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/browse');
    }
  }

  return (
    <div className="container">
      {!isSupabaseConfigured ? (
        <div className="home-notice-wrap">
          <ConfigNotice />
        </div>
      ) : null}

      <section className="hero-section">
        <p className="hero-eyebrow">Campus Noticeboard</p>
        <h1 className="hero-title">FoundIt</h1>
        <p className="hero-tagline">
          A little place for lost things to find their way home.
        </p>

        <div className="hero-actions">
          <Link to="/report/lost" className="btn btn-primary">
            Report Lost
          </Link>
          <Link to="/report/found" className="btn btn-secondary">
            Report Found
          </Link>
        </div>

        <form
          className="search-form hero-search"
          onSubmit={handleSearchSubmit}
          role="search"
          aria-label="Search lost and found listings"
        >
          <div className="search-input-wrap">
            <Search size={18} className="search-icon" aria-hidden="true" />
            <input
              type="search"
              className="text-input search-input"
              placeholder="Search by item name or description…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-outline">
            Search
          </button>
        </form>
      </section>

      <section className="home-section" aria-labelledby="recent-heading">
        <div className="section-header">
          <div>
            <h2 id="recent-heading" className="section-title">
              Recently reported
            </h2>
            <p className="section-subtitle">
              Latest open notices posted on campus without an account.
            </p>
          </div>
          <Link to="/browse" className="section-link">
            Browse all listings
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <LoadingGrid count={3} />
        ) : error ? (
          <div className="state-panel" role="alert">
            <h3 className="state-panel-title">Could not load listings</h3>
            <p className="state-panel-body">{error}</p>
            <div className="state-panel-actions">
              <button type="button" className="btn btn-outline" onClick={loadRecent}>
                Try again
              </button>
            </div>
          </div>
        ) : !isSupabaseConfigured ? (
          <div className="state-panel">
            <h3 className="state-panel-title">Waiting for database connection</h3>
            <p className="state-panel-body">
              Once Supabase is connected and the schema scripts are executed, live campus
              listings will appear here automatically.
            </p>
            <div className="state-panel-actions">
              <Link to="/report/lost" className="btn btn-outline">
                Preview Report Form
              </Link>
              <Link to="/browse" className="btn btn-secondary">
                Open Browse Page
              </Link>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="state-panel">
            <h3 className="state-panel-title">No items reported yet</h3>
            <p className="state-panel-body">
              The noticeboard is quiet right now. If you have lost or found something on
              campus, add the first listing.
            </p>
            <div className="state-panel-actions">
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
      </section>

      <section className="home-section" aria-labelledby="how-heading">
        <div className="section-header">
          <div>
            <h2 id="how-heading" className="section-title">
              How the board works
            </h2>
            <p className="section-subtitle">
              No login, signup, or profile required.
            </p>
          </div>
        </div>

        <div className="ledger-grid">
          <div className="ledger-item">
            <p className="ledger-index tabular-nums">01</p>
            <h3 className="ledger-title">Post a clear note</h3>
            <p className="ledger-text">
              Share where and when an item was lost or found, plus a photograph if you
              have one. Keep phone numbers and emails out of public descriptions.
            </p>
          </div>

          <div className="ledger-item">
            <p className="ledger-index tabular-nums">02</p>
            <h3 className="ledger-title">Search the archive</h3>
            <p className="ledger-text">
              Filter live database records by lost or found status, category, location,
              or keywords from titles and descriptions.
            </p>
          </div>

          <div className="ledger-item">
            <p className="ledger-index tabular-nums">03</p>
            <h3 className="ledger-title">Keep listings safe</h3>
            <p className="ledger-text">
              Visitors can read open listings and submit new reports, while edits,
              deletions, and future private claim records stay protected.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
