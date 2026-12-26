import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="container">
      <div className="state-panel" style={{ marginTop: 64 }}>
        <h1 className="state-panel-title">Page not found</h1>
        <p className="state-panel-body">
          The page you are looking for does not exist on the FoundIt noticeboard.
        </p>
        <div className="state-panel-actions">
          <Link to="/" className="btn btn-primary">
            Return Home
          </Link>
          <Link to="/browse" className="btn btn-outline">
            Browse Listings
          </Link>
        </div>
      </div>
    </div>
  );
}
