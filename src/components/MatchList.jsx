import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ItemCard from './ItemCard';
import { fetchFoundCandidates } from '../services/itemsService';
import { findMatches, matchLabel } from '../utils/matching';
import { toUserFriendlyError } from '../utils/errors';

export default function MatchList({ lostItem }) {
  const [matches, setMatches] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    setMatches(null);
    try {
      setMatches(findMatches(lostItem, await fetchFoundCandidates()));
    } catch (err) {
      setError(toUserFriendlyError(err, 'Could not check for matches.'));
    }
  }, [lostItem]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section className="home-section" aria-labelledby="matches-heading">
      <div className="section-header">
        <div>
          <h2 id="matches-heading" className="section-title">Possible matches</h2>
          <p className="section-subtitle">
            Found listings compared by category, name, description, place and date. Check the details yourself.
          </p>
        </div>
      </div>
      {error ? (
        <div className="state-panel" role="alert">
          <p className="state-panel-body">{error}</p>
          <button type="button" className="btn btn-outline" onClick={load}>Try again</button>
        </div>
      ) : !matches ? (
        <p role="status">Checking found listings…</p>
      ) : matches.length === 0 ? (
        <div className="state-panel">
          <h3 className="state-panel-title">No likely matches yet</h3>
          <p className="state-panel-body">
            Nothing reported as found looks similar. New reports appear over time, so check back or browse found items.
          </p>
          <Link to="/browse?type=found" className="btn btn-outline">Browse found items</Link>
        </div>
      ) : (
        <ul className="items-grid match-grid">
          {matches.map(({ item, score, reasons }) => (
            <li key={item.id} className="match-cell">
              <p className="match-score">
                <strong>{matchLabel(score)}</strong> <span className="tabular-nums">{score}%</span>
                <span className="match-reasons">{reasons.join(', ')}</span>
              </p>
              <ItemCard item={item} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
