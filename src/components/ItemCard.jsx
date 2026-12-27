import { Link } from 'react-router-dom';
import ItemImage from './ItemImage';
import { formatDate, formatItemType } from '../utils/formatting';

export default function ItemCard({ item }) {
  const typeText = formatItemType(item.type);
  const typeClass = item.type === 'found' ? 'type-label-found' : 'type-label-lost';

  return (
    <Link to={`/items/${item.id}`} className={`item-card item-card-${item.type}`}>
      <div className="item-card-media">
        <ItemImage
          src={item.image_url}
          alt={`${typeText} ${item.title}`}
          category={item.category}
          className="item-card-img"
        />
      </div>

      <div className="item-card-body">
        <div className="item-card-kicker">
          <span className={`type-label ${typeClass}`}>{typeText}</span>
          <span className="meta-sep" aria-hidden="true">
            ·
          </span>
          <span>{item.category}</span>
        </div>

        <h3 className="item-card-title">{item.title}</h3>

        <div className="item-card-meta">
          <span className="item-card-location" title={item.location}>
            {item.location}
          </span>
          <span className="item-card-date">Reported {formatDate(item.created_at)}</span>
        </div>
      </div>
    </Link>
  );
}
