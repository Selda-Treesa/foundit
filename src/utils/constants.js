export const CATEGORIES = [
  'Electronics',
  'Accessories',
  'Books & Stationery',
  'Clothing',
  'ID Cards & Documents',
  'Personal Belongings',
  'Other',
];

export const ITEM_TYPES = {
  LOST: 'lost',
  FOUND: 'found',
};

export const ITEM_STATUSES = {
  OPEN: 'open',
  CLAIMED: 'claimed',
  RESOLVED: 'resolved',
};

export const STORAGE_BUCKET = 'item-images';
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const ALLOWED_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];

export const TITLE_MIN = 2;
export const TITLE_MAX = 120;
export const LOCATION_MIN = 2;
export const LOCATION_MAX = 120;
export const DESCRIPTION_MAX = 2000;
