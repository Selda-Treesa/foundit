import { assertSupabaseClient } from './supabase';
import {
  escapeLike,
  isAllowedImageUrl,
  isValidUuid,
  sanitizeSearchTerm,
} from '../utils/validation';
import { PAGE_SIZE } from '../utils/constants';
import { normalizePhone } from '../utils/phone';

// Never add contact data here: these are the only columns listing pages receive.
const PUBLIC_ITEM_COLUMNS =
  'id, title, description, category, type, location, item_date, image_url, status, created_at, allow_whatsapp, allow_email';

/** Every public listing read starts here, so returned items are always excluded. */
function openItems(client, options) {
  return client.from('items').select(PUBLIC_ITEM_COLUMNS, options).eq('status', 'open');
}

export async function fetchRecentItems(limit = 6) {
  const { data, error } = await openItems(assertSupabaseClient())
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

/** All filtering happens in the database, so results are complete across pages. */
export async function fetchItems({
  search = '',
  type = 'all',
  category = 'all',
  location = 'all',
  from = '',
  to = '',
  sort = 'newest',
  offset = 0,
} = {}) {
  let query = openItems(assertSupabaseClient(), { count: 'exact' });

  if (type === 'lost' || type === 'found') query = query.eq('type', type);
  if (category !== 'all') query = query.eq('category', category);
  if (location !== 'all') query = query.ilike('location', escapeLike(location));
  if (from) query = query.gte('item_date', from);
  if (to) query = query.lte('item_date', to);

  // Every word must appear in the name or the description, in any order.
  for (const word of sanitizeSearchTerm(search).split(' ').filter(Boolean)) {
    query = query.or(`title.ilike."%${word}%",description.ilike."%${word}%"`);
  }

  const ascending = sort === 'oldest';
  const { data, error, count } = await query
    .order('created_at', { ascending })
    .order('id', { ascending })
    .range(offset, offset + PAGE_SIZE - 1);
  if (error) throw error;
  return { items: data || [], total: count || 0 };
}

export async function fetchLocations() {
  const { data, error } = await assertSupabaseClient().rpc('list_open_locations');
  if (error) throw error;
  return data || [];
}

export async function fetchFoundCandidates() {
  const client = assertSupabaseClient();
  const all = [];
  // Scored in the browser. Two batches is plenty for one campus.
  for (let start = 0; start < 2000; start += 1000) {
    const { data, error } = await openItems(client)
      .eq('type', 'found')
      .order('created_at', { ascending: false })
      .range(start, start + 999);
    if (error) throw error;
    all.push(...data);
    if (data.length < 1000) break;
  }
  return all;
}

export async function fetchItemById(id) {
  if (!isValidUuid(id)) return null;
  const { data, error } = await openItems(assertSupabaseClient()).eq('id', id).maybeSingle();
  if (error) throw error;
  return data || null;
}

/** Returns { id, manage_code }. The code is shown once and only its hash is stored. */
export async function createListing(values) {
  if (values.imageUrl && !isAllowedImageUrl(values.imageUrl)) {
    throw new Error('Image URL is not in the allowed item-images storage bucket.');
  }
  const { data, error } = await assertSupabaseClient().rpc('create_listing', {
    p_type: values.type,
    p_title: values.title.trim(),
    p_category: values.category,
    p_description: values.description.trim(),
    p_location: values.location.trim(),
    p_item_date: values.itemDate,
    p_image_url: values.imageUrl || null,
    p_contact_name: values.contactName.trim(),
    p_whatsapp: values.whatsappConsent ? normalizePhone(values.whatsapp) : null,
    p_whatsapp_consent: values.whatsappConsent,
    p_email: values.email.trim() || null,
    p_email_consent: values.emailConsent,
  });
  if (error) throw error;
  return data;
}

export async function getListingContact(itemId, channel) {
  const { data, error } = await assertSupabaseClient().rpc('get_listing_contact', {
    p_item_id: itemId,
    p_channel: channel,
  });
  if (error) throw error;
  return data;
}

/** action is 'return' or 'withdraw'. Resolves to 'ok', 'invalid' or 'rate_limited'. */
export async function manageListing(itemId, code, action) {
  const { data, error } = await assertSupabaseClient().rpc('manage_listing', {
    p_item_id: itemId,
    p_code: code,
    p_action: action,
  });
  if (error) throw error;
  return data;
}
