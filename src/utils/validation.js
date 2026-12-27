import {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_IMAGE_TYPES,
  CATEGORIES,
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  ITEM_TYPES,
  LOCATION_MAX,
  LOCATION_MIN,
  MAX_IMAGE_SIZE_BYTES,
  TITLE_MAX,
  TITLE_MIN,
} from './constants';
import { normalizePhone } from './phone';

const HOSTED_IMAGE_URL_RE =
  /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/item-images\/uploads\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\.(jpg|jpeg|png|webp)$/;

const LOCAL_IMAGE_URL_RE =
  /^http:\/\/(127\.0\.0\.1|localhost):54321\/storage\/v1\/object\/public\/item-images\/uploads\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\.(jpg|jpeg|png|webp)$/;

export function isAllowedImageUrl(url) {
  if (!url) return true;
  if (typeof url !== 'string') return false;
  return HOSTED_IMAGE_URL_RE.test(url) || LOCAL_IMAGE_URL_RE.test(url);
}

/**
 * Returns the maximum selectable date (YYYY-MM-DD): tomorrow in local time,
 * leaving room for timezone differences matching the database constraint.
 */
export function getMaxSelectableDate() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const year = tomorrow.getFullYear();
  const month = String(tomorrow.getMonth() + 1).padStart(2, '0');
  const day = String(tomorrow.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayDateInput() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function validateImageFile(file) {
  if (!file) return null;

  const mime = (file.type || '').toLowerCase();
  const extMatch = (file.name || '').toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = extMatch ? extMatch[1] : '';

  if (!ALLOWED_IMAGE_TYPES.includes(mime) || !ALLOWED_IMAGE_EXTENSIONS.includes(ext)) {
    return 'Please upload a JPG, JPEG, PNG, or WEBP photograph.';
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return 'Photographs must be 5 MB or smaller.';
  }

  if (file.size === 0) {
    return 'The selected file appears to be empty.';
  }

  return null;
}

export function validateItemForm(values) {
  const errors = {};
  const title = (values.title || '').trim();
  const category = (values.category || '').trim();
  const type = (values.type || '').trim().toLowerCase();
  const location = (values.location || '').trim();
  const description = values.description || '';
  const itemDate = (values.itemDate || '').trim();

  if (type !== ITEM_TYPES.LOST && type !== ITEM_TYPES.FOUND) {
    errors.type = 'Choose whether this item was lost or found.';
  }

  if (title.length < TITLE_MIN) {
    errors.title = `Enter an item name of at least ${TITLE_MIN} characters.`;
  } else if (title.length > TITLE_MAX) {
    errors.title = `Item name must be ${TITLE_MAX} characters or fewer.`;
  }

  if (!CATEGORIES.includes(category)) {
    errors.category = 'Select a category from the list.';
  }

  if (location.length < LOCATION_MIN) {
    errors.location = `Enter a location of at least ${LOCATION_MIN} characters.`;
  } else if (location.length > LOCATION_MAX) {
    errors.location = `Location must be ${LOCATION_MAX} characters or fewer.`;
  }

  if (description.trim().length < DESCRIPTION_MIN) {
    errors.description = `Describe the item in at least ${DESCRIPTION_MIN} characters.`;
  } else if (description.length > DESCRIPTION_MAX) {
    errors.description = `Description must be ${DESCRIPTION_MAX} characters or fewer.`;
  }

  if (!itemDate) {
    errors.itemDate = 'Enter the date.';
  } else {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(itemDate)) {
      errors.itemDate = 'Enter a valid date.';
    } else if (itemDate > getMaxSelectableDate()) {
      errors.itemDate = 'The date cannot be more than one day in the future.';
    }
  }

  if (values.imageFile) {
    const fileError = validateImageFile(values.imageFile);
    if (fileError) {
      errors.imageFile = fileError;
    }
  }

  const contactName = (values.contactName || '').trim();
  const email = (values.email || '').trim();
  if (contactName.length < 2 || contactName.length > 80) {
    errors.contactName = 'Enter your name (2 to 80 characters).';
  }
  if (values.whatsappConsent && !normalizePhone(values.whatsapp)) {
    errors.whatsapp = 'Enter a valid number with country code, for example +91 98765 43210.';
  }
  if (email && !isValidEmail(email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (values.emailConsent && !email) {
    errors.email = 'Enter the email address people should use.';
  }
  if (type === ITEM_TYPES.LOST && !values.whatsappConsent && !(values.emailConsent && email)) {
    errors.contactMethod =
      'Allow WhatsApp or email contact, so a finder has a way to reach you.';
  }

  return errors;
}

export function isValidEmail(value) {
  const email = (value || '').trim();
  return email.length <= 254 && /^[^@\s?&#]+@[^@\s?&#]+\.[^@\s?&#]+$/.test(email);
}

export function validateClaim({ name, email, message, details }) {
  const errors = {};
  const n = name.trim();
  const m = message.trim();
  if (n.length < 2 || n.length > 120) errors.name = 'Enter your name.';
  if (!isValidEmail(email)) errors.email = 'Enter a valid email address.';
  if (m.length < 20 || m.length > 1500) {
    errors.message = 'Explain why it is yours in 20 to 1500 characters.';
  }
  if (details.trim().length > 1000) errors.details = 'Keep this to 1000 characters.';
  return errors;
}

/**
 * Strips PostgREST filter syntax characters before passing search text
 * into `.or(...)` ilike queries.
 */
export function sanitizeSearchTerm(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/[,()*%_\\'"`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

export function isValidUuid(value) {
  return (
    typeof value === 'string' &&
    /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
      value.trim()
    )
  );
}

/** Escapes LIKE wildcards so a location matches itself exactly (case-insensitively). */
export function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}
