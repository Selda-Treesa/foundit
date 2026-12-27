import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import ConfigNotice from '../components/ConfigNotice';
import ItemImage from '../components/ItemImage';
import ContactPanel from '../components/ContactPanel';
import ClaimForm from '../components/ClaimForm';
import ReturnPanel from '../components/ReturnPanel';
import MatchList from '../components/MatchList';
import { fetchItemById } from '../services/itemsService';
import { isSupabaseConfigured } from '../services/supabase';
import {
  formatDate,
  formatItemType,
  formatShortId,
  formatTimestamp,
} from '../utils/formatting';
import { toUserFriendlyError } from '../utils/errors';
import { isValidUuid } from '../utils/validation';

export default function ItemDetailPage() {
  const { id } = useParams();
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState('');
  const [action, setAction] = useState(false);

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
    setAction(false);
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

  // item.id !== id: never render the previous listing while the next one loads
  if (loading || (item && item.id !== id)) {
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
            This listing does not exist or is no longer active.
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
              <dt>Reported</dt>
              <dd className="tabular-nums">{formatTimestamp(item.created_at)}</dd>
            </div>
            <div className="detail-dl-row">
              <dt>Reference</dt>
              <dd className="detail-mono tabular-nums">{formatShortId(item.id)}</dd>
            </div>
          </dl>

          <div className="action-block">
            <ContactPanel key={item.id} item={item} />
            {!action ? (
              <button type="button" className="btn btn-primary" onClick={() => setAction(true)}>
                {item.type === 'lost' ? 'I Have Found This Item' : 'I Think This Is Mine'}
              </button>
            ) : item.type === 'found' ? (
              <ClaimForm key={item.id} itemId={item.id} />
            ) : (
              <div className="banner" role="status">
                <p>
                  <strong>Thank you for picking it up.</strong>{' '}
                  {item.allow_whatsapp || item.allow_email
                    ? 'Use the contact button above to arrange a handover. Meet somewhere public and ask them to describe a detail that is not in the listing.'
                    : 'This owner has no contact option. Post a found report so they can spot it.'}
                </p>
                <div className="banner-actions">
                  <Link to="/report/found" className="btn btn-outline btn-sm">Post a found report</Link>
                </div>
              </div>
            )}
          </div>

          <ReturnPanel key={item.id} itemId={item.id} />

          <div className="detail-actions">
            <Link to="/browse" className="btn btn-quiet">
              <ArrowLeft size={16} aria-hidden="true" />
              Back to Browse
            </Link>
          </div>
        </div>
      </article>

      {item.type === 'lost' ? <MatchList lostItem={item} /> : null}
    </div>
  );
}
