import ConfigNotice from '../components/ConfigNotice';
import ReportForm from '../components/ReportForm';
import { isSupabaseConfigured } from '../services/supabase';
import { ITEM_TYPES } from '../utils/constants';

export default function ReportPage({ defaultType = ITEM_TYPES.LOST }) {
  const isFound = defaultType === ITEM_TYPES.FOUND;

  return (
    <div className="container">
      <section className="page-header">
        <h1 className="page-title">
          {isFound ? 'Report a found item' : 'Report a lost item'}
        </h1>
        <p className="page-lead">
          {isFound
            ? 'Share a few details about what you picked up so its owner can recognize it on the board.'
            : 'Describe what went missing and where you last saw it. No account is needed to post.'}
        </p>
      </section>

      {!isSupabaseConfigured ? (
        <div className="home-notice-wrap">
          <ConfigNotice />
        </div>
      ) : null}

      <div className="report-layout">
        <ReportForm type={defaultType} />

        <aside className="report-aside" aria-label="Posting guidelines">
          <h2 className="report-aside-title">Before you post</h2>
          <ul className="report-aside-list">
            <li>
              Include distinctive details like color, case, stickers, or the exact room or
              bench where the item was seen.
            </li>
            <li>
              Do not enter phone numbers, email addresses, or student ID numbers in the
              public description.
            </li>
            <li>Photographs are optional: JPG, PNG or WEBP up to 5 MB.</li>
            <li>Listings cannot be edited after posting, so check your details first.</li>
            <li>Keep the management code you receive. You need it to mark the item as returned.</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
