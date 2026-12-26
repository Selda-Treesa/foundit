import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container site-footer-inner">
        <div>
          <p className="footer-brand">FoundIt</p>
          <p className="footer-tagline">
            A little place for lost things to find their way home.
          </p>
        </div>

        <nav className="footer-links" aria-label="Footer">
          <Link to="/browse">Browse listings</Link>
          <Link to="/report/lost">Report lost</Link>
          <Link to="/report/found">Report found</Link>
        </nav>
      </div>
    </footer>
  );
}
