import { useState } from 'react';
import {
  BookOpen,
  CreditCard,
  Package,
  Shirt,
  Smartphone,
  Watch,
  Briefcase,
} from 'lucide-react';

function getCategoryIcon(category) {
  switch (category) {
    case 'Electronics':
      return Smartphone;
    case 'Accessories':
      return Watch;
    case 'Books & Stationery':
      return BookOpen;
    case 'Clothing':
      return Shirt;
    case 'ID Cards & Documents':
      return CreditCard;
    case 'Personal Belongings':
      return Briefcase;
    default:
      return Package;
  }
}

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
