import { assertSupabaseClient } from './supabase';
import {
  isAllowedImageUrl,
  isValidUuid,
  sanitizeSearchTerm,
} from '../utils/validation';

const PUBLIC_ITEM_COLUMNS =
  'id, title, description, category, type, location, item_date, image_url, status, created_at';

export async function fetchRecentItems(limit = 6) {
  const client = assertSupabaseClient();

  const { data, error } = await client
    .from('items')
    .select(PUBLIC_ITEM_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data || [];
}

export async function fetchItems({
  search = '',
  type = 'all',
  category = 'all',
  location = 'all',
} = {}) {
  const client = assertSupabaseClient();

  let query = client
    .from('items')
    .select(PUBLIC_ITEM_COLUMNS)
    .order('created_at', { ascending: false });

  if (type === 'lost' || type === 'found') {
    query = query.eq('type', type);
  }

  if (category && category !== 'all') {
    query = query.eq('category', category);
  }

  if (location && location !== 'all') {
    const cleanLoc = sanitizeSearchTerm(location);
    if (cleanLoc) {
      query = query.ilike('location', `%${cleanLoc}%`);
    }
  }

  const cleanSearch = sanitizeSearchTerm(search);
  if (cleanSearch) {
    query = query.or(
      `title.ilike.%${cleanSearch}%,description.ilike.%${cleanSearch}%`
    );
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function fetchLocations() {
  const client = assertSupabaseClient();

  const { data, error } = await client
    .from('items')
    .select('location')
    .order('location', { ascending: true })
    .limit(500);

  if (error) throw error;

  const seen = new Map();
  for (const row of data || []) {
    const value = (row.location || '').trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, value);
    }
  }
  return Array.from(seen.values());
}

export async function fetchItemById(id) {
  if (!isValidUuid(id)) {
    return null;
  }

  const client = assertSupabaseClient();

  const { data, error } = await client
    .from('items')
    .select(PUBLIC_ITEM_COLUMNS)
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

export async function createItem({
  title,
  description,
  category,
  type,
  location,
  itemDate,
  imageUrl,
}) {
  const client = assertSupabaseClient();

  const sanitizedImageUrl = imageUrl ? imageUrl.trim() : null;
  if (sanitizedImageUrl && !isAllowedImageUrl(sanitizedImageUrl)) {
    throw new Error('Image URL is not in the allowed item-images storage bucket.');
  }

  const payload = {
    title: title.trim(),
    description: description ? description.trim() || null : null,
    category: category.trim(),
    type: type.trim().toLowerCase(),
    location: location.trim(),
    item_date: itemDate ? itemDate.trim() || null : null,
    image_url: sanitizedImageUrl,
    status: 'open',
  };

  const { data, error } = await client
    .from('items')
    .insert(payload)
    .select(PUBLIC_ITEM_COLUMNS)
    .single();

  if (error) throw error;
  return data;
}
