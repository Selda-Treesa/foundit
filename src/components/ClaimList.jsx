import { useState } from 'react';

export default function ClaimList({ claims, onReview }) {
  const [reasons, setReasons] = useState({});
  if (!claims.length) return <p className="form-hint">No claims to show.</p>;
  return claims.map((c) => (
    <article key={c.id} className="report-form-card form-grid">
      <p><strong>{c.claimant_name}</strong> ({c.contact_email}): {c.status}</p>
      <p>{c.message}</p>
      {c.identifying_details ? <p>Identifying details: {c.identifying_details}</p> : null}
      {c.review_reason ? <p>Reason: {c.review_reason}</p> : null}
      {c.status === 'approved' ? <p>Next: email the claimant, meet in a public place, then mark the item returned.</p> : null}
      {c.status === 'pending' ? (
        <>
          <input className="text-input" maxLength={500} aria-label="Reason (required to reject)" placeholder="Reason (required to reject)"
            value={reasons[c.id] || ''} onChange={(e) => setReasons({ ...reasons, [c.id]: e.target.value })} />
          <div className="detail-actions">
            <button type="button" className="btn btn-primary" onClick={() => window.confirm('Approve this claim?') && onReview(c.id, 'approved', reasons[c.id])}>Approve</button>
            <button type="button" className="btn btn-outline" onClick={() => onReview(c.id, 'rejected', reasons[c.id])}>Reject</button>
          </div>
        </>
      ) : null}
    </article>
  ));
}
