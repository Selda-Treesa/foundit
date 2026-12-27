import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ConfigNotice from '../components/ConfigNotice';
import ReportForm from '../components/ReportForm';

export default function PostPage() {
  const [params] = useSearchParams();
  // ?type=found only presets the choice. Switching afterwards stays on the same URL.
  const [type, setType] = useState(params.get('type') === 'found' ? 'found' : 'lost');
  const found = type === 'found';

  return (
    <div className="container">
      <section className="page-header">
        <h1 className="page-title">Post an item</h1>
        <p className="page-lead">
          {found
            ? 'Describe what you picked up so its owner can recognise it.'
            : 'Describe what went missing and where you last saw it.'}
        </p>
      </section>

      <div className="home-notice-wrap"><ConfigNotice /></div>

      <div className="report-layout">
        <ReportForm type={type} onTypeChange={setType} />
        <aside className="report-aside" aria-label="Posting guidelines">
          <h2 className="report-aside-title">Before you post</h2>
          <ul className="report-aside-list">
            <li>
              {found
                ? 'Hold back one identifying detail, so you can check that a claim is genuine.'
                : 'Include colour, brand, stickers and the last place you remember having it.'}
            </li>
            <li>Keep phone numbers, email addresses and ID numbers out of the description and photo.</li>
            <li>Save the management code. You need it to remove the listing or mark it returned.</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
