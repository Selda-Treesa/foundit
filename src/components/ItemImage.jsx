import { useState } from 'react';
import {
  BookOpen,
  CreditCard,
  Package,
  Shirt,
  Smartphone,
  Watch,
  Briefcase,
  KeyRound,
  PenLine,
} from 'lucide-react';

function getCategoryIcon(category) {
  switch (category) {
    case 'Electronics':
      return Smartphone;
    case 'Accessories':
      return Watch;
    case 'Books and Notes':
      return BookOpen;
    case 'Keys':
      return KeyRound;
    case 'Stationery':
      return PenLine;
    case 'Clothing':
      return Shirt;
    case 'ID Cards':
      return CreditCard;
    case 'Bags':
      return Briefcase;
    default:
      return Package;
  }
}

export { getCategoryIcon };

export default function ItemImage({ src, alt, category, className = 'item-card-img' }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const Icon = getCategoryIcon(category);
    return (
      <div className="item-image-fallback" role="img" aria-label={alt || 'No photograph provided'}>
        <Icon size={28} strokeWidth={1.5} aria-hidden="true" />
        <span className="item-image-fallback-label">
          {src && failed ? 'Photograph unavailable' : 'No photograph provided'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}
