import { Navigate, Route, Routes } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import BrowsePage from './pages/BrowsePage';
import ReportPage from './pages/ReportPage';
import ItemDetailPage from './pages/ItemDetailPage';
import NotFoundPage from './pages/NotFoundPage';
import { ITEM_TYPES } from './utils/constants';

export default function App() {
  return (
    <div className="app-shell">
      <Header />
      <main className="app-main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/browse" element={<BrowsePage />} />
          <Route path="/report" element={<Navigate to="/report/lost" replace />} />
          <Route
            path="/report/lost"
            element={<ReportPage defaultType={ITEM_TYPES.LOST} />}
          />
          <Route
            path="/report/found"
            element={<ReportPage defaultType={ITEM_TYPES.FOUND} />}
          />
          <Route path="/items/:id" element={<ItemDetailPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}
