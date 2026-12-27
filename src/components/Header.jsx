import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <header className="site-header">
      <div className="container site-header-inner">
        <Link to="/" className="brand-mark">
          FoundIt
        </Link>

        <nav className="site-nav" aria-label="Primary">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}
          >
            Home
          </NavLink>
          <NavLink
            to="/browse"
            className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}
          >
            Browse
          </NavLink>
          <NavLink
            to="/report/lost"
            className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}
          >
            Report Lost
          </NavLink>
          <NavLink
            to="/report/found"
            className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}
          >
            Report Found
          </NavLink>
        </nav>

        <button
          type="button"
          className="mobile-menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </div>

      <nav
        id="mobile-navigation"
        className={`mobile-nav-drawer${menuOpen ? ' is-open' : ''}`}
        aria-label="Mobile"
      >
        <Link to="/" className="mobile-nav-link">
          Home
        </Link>
        <Link to="/browse" className="mobile-nav-link">
          Browse Listings
        </Link>
        <Link to="/report/lost" className="mobile-nav-link">
          Report Lost Item
        </Link>
        <Link to="/report/found" className="mobile-nav-link">
          Report Found Item
        </Link>
      </nav>
    </header>
  );
}
