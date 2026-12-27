import { useState } from 'react';
import { FaWhatsapp } from 'react-icons/fa6';
import { Mail } from 'lucide-react';
import { getListingContact } from '../services/itemsService';
import { buildWhatsAppUrl } from '../utils/phone';
import { toUserFriendlyError } from '../utils/errors';

const GONE = 'This contact option is no longer available. The listing may have been closed.';

export default function ContactPanel({ item }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [link, setLink] = useState(null);
  const person = item.type === 'found' ? 'Finder' : 'Owner';

  async function contact(channel) {
    setError('');
    setLink(null);
    setBusy(channel);
    // Open the tab during the click, or popup blockers stop it after the await.
    const tab = channel === 'whatsapp' ? window.open('', '_blank') : null;
    if (tab) tab.opener = null;
    try {
      const value = await getListingContact(item.id, channel);
      const href =
        channel === 'whatsapp'
          ? value && buildWhatsAppUrl(value, item)
          : value && `mailto:${value}?subject=${encodeURIComponent(`FoundIt: ${item.title}`)}`;
      if (!href) throw new Error(GONE);
      if (tab) tab.location.replace(href);
      else setLink({ href, channel });
    } catch (err) {
      tab?.close();
      setError(toUserFriendlyError(err));
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="contact-block">
      <div className="detail-actions">
        {item.allow_whatsapp ? (
          <button type="button" className="btn btn-whatsapp" disabled={Boolean(busy)} onClick={() => contact('whatsapp')}>
            <FaWhatsapp size={20} aria-hidden="true" />
            {busy === 'whatsapp' ? 'Opening WhatsApp…' : `Contact ${person} on WhatsApp`}
          </button>
        ) : null}
        {item.allow_email ? (
          <button type="button" className="btn btn-outline" disabled={Boolean(busy)} onClick={() => contact('email')}>
            <Mail size={18} aria-hidden="true" />
            {busy === 'email' ? 'Preparing email…' : `Email ${person.toLowerCase()}`}
          </button>
        ) : null}
      </div>
      {link ? (
        <p role="status">
          <a className="text-link" href={link.href} target="_blank" rel="noopener noreferrer">
            {link.channel === 'whatsapp' ? 'Open the WhatsApp chat' : 'Open your email app'}
          </a>
        </p>
      ) : null}
      {item.allow_whatsapp ? (
        <p className="form-hint">
          Opening a chat shares the {person.toLowerCase()}&apos;s WhatsApp number with you, and they will see yours when
          you send a message.
        </p>
      ) : null}
      {!item.allow_whatsapp && !item.allow_email ? (
        <p className="form-hint">
          The reporter did not enable direct contact.
          {item.type === 'found' ? ' You can still send a claim below.' : ''}
        </p>
      ) : null}
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </div>
  );
}
