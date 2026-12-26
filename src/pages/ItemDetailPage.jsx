import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import ConfigNotice from '../components/ConfigNotice';
import ItemImage from '../components/ItemImage';
import { fetchItemById } from '../services/itemsService';
import { isSupabaseConfigured } from '../services/supabase';
import {
  formatDate,
  formatItemType,
  formatShortId,
  formatStatus,
  formatTimestamp,
} from '../utils/formatting';
import { toUserFriendlyError } from '../utils/errors';
import { isValidUuid } from '../utils/validation';

export default function ItemDetailPage() {
  const { id } = useParams();
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState('');

  const loadItem = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      setItem(null);
      setError('');
      return;
    }

    if (!isValidUuid(id)) {
      setLoading(false);
      setItem(null);
      setError('');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const record = await fetchItemById(id);
      setItem(record);
    } catch (err) {
      setError(toUserFriendlyError(err, 'Unable to load this listing.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadItem();
  }, [loadItem]);

  if (!isSupabaseConfigured) {
    return (
      <div className="container">
        <div className="breadcrumb">
          <Link to="/browse">Browse listings</Link>
          <span className="meta-sep" aria-hidden="true">
            /
          </span>
          <span>Listing</span>
        </div>
        <div className="home-notice-wrap">
          <ConfigNotice />
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="container">
        <div className="breadcrumb">
          <Link to="/browse">Browse listings</Link>
        </div>
        <div className="state-panel" style={{ marginTop: 28 }} aria-busy="true">
          <h1 className="state-panel-title">Loading listing…</h1>
          <p className="state-panel-body">Fetching details from the noticeboard.</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container">
        <div className="breadcrumb">
          <Link to="/browse">Browse listings</Link>
        </div>
        <div className="state-panel" style={{ marginTop: 28 }} role="alert">
          <h1 className="state-panel-title">Could not load listing</h1>
          <p className="state-panel-body">{error}</p>
          <div className="state-panel-actions">
            <button type="button" className="btn btn-outline" onClick={loadItem}>
              Try again
            </button>
            <Link to="/browse" className="btn btn-secondary">
              Back to Browse
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="container">
        <div className="breadcrumb">
          <Link to="/browse">Browse listings</Link>
        </div>
        <div className="state-panel" style={{ marginTop: 28 }}>
          <h1 className="state-panel-title">Listing not found</h1>
          <p className="state-panel-body">
            This notice does not exist or may have been removed by an administrator.
          </p>
          <div className="state-panel-actions">
            <Link to="/browse" className="btn btn-primary">
              Browse all listings
            </Link>
            <Link to="/" className="btn btn-outline">
              Return home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const typeText = formatItemType(item.type);
  const typeClass = item.type === 'found' ? 'type-label-found' : 'type-label-lost';

  return (
    <div className="container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span className="meta-sep" aria-hidden="true">
          /
        </span>
        <Link to="/browse">Browse</Link>
        <span className="meta-sep" aria-hidden="true">
          /
        </span>
        <span>{item.title}</span>
      </nav>

      <article className="detail-layout">
        <div className="detail-media-frame">
          <ItemImage
            src={item.image_url}
            alt={`${typeText} ${item.title}`}
            category={item.category}
            className="detail-media-img"
          />
        </div>

        <div>
          <div className="detail-kicker">
            <span className={`type-label ${typeClass}`}>{typeText}</span>
            <span className="meta-sep" aria-hidden="true">
              ·
            </span>
            <span>{item.category}</span>
            <span className="meta-sep" aria-hidden="true">
              ·
            </span>
            <span>{formatStatus(item.status)}</span>
          </div>

          <h1 className="detail-title">{item.title}</h1>

          {item.description ? (
            <p className="detail-description">{item.description}</p>
          ) : (
            <p className="detail-description detail-description-empty">
              No additional description was provided for this listing.
            </p>
          )}

          <dl className="detail-dl">
            <div className="detail-dl-row">
              <dt>Type</dt>
              <dd>{typeText}</dd>
            </div>
            <div className="detail-dl-row">
              <dt>Status</dt>
              <dd>{formatStatus(item.status)}</dd>
            </div>
            <div className="detail-dl-row">
              <dt>Category</dt>
              <dd>{item.category}</dd>
            </div>
            <div className="detail-dl-row">
              <dt>Location</dt>
              <dd>{item.location}</dd>
            </div>
            <div className="detail-dl-row">
              <dt>Date {item.type === 'found' ? 'found' : 'lost'}</dt>
              <dd className="tabular-nums">{formatDate(item.item_date)}</dd>
            </div>
            <div className="detail-dl-row">
              <dt>Posted</dt>
              <dd className="tabular-nums">{formatTimestamp(item.created_at)}</dd>
            </div>
            <div className="detail-dl-row">
              <dt>Reference</dt>
              <dd className="detail-mono tabular-nums">{formatShortId(item.id)}</dd>
            </div>
          </dl>

          <p className="detail-note">
            Direct online claiming is scheduled for the next phase of FoundIt. The
            database is already prepared with a private claims table so contact details
            are never exposed publicly.
          </p>

          <div className="detail-actions">
            <Link to="/browse" className="btn btn-outline">
              <ArrowLeft size={16} aria-hidden="true" />
              Back to Browse
            </Link>
            <Link
              to={item.type === 'lost' ? '/report/found' : '/report/lost'}
              className="btn btn-secondary"
            >
              {item.type === 'lost' ? 'Report Found Item' : 'Report Lost Item'}
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}
