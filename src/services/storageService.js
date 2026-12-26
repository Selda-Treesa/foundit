import { assertSupabaseClient } from './supabase';
import { STORAGE_BUCKET } from '../utils/constants';
import { isAllowedImageUrl, validateImageFile } from '../utils/validation';

const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function generateUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const rand = Math.floor(Math.random() * 16);
    const value = char === 'x' ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

export async function uploadItemImage(file) {
  if (!file) return null;

  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const client = assertSupabaseClient();
  const ext = MIME_TO_EXT[(file.type || '').toLowerCase()] || 'jpg';
  const filePath = `uploads/${generateUuid()}.${ext}`;

  const { error: uploadError } = await client.storage
    .from(STORAGE_BUCKET)
    .upload(filePath, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    throw uploadError;
  }

  const { data } = client.storage.from(STORAGE_BUCKET).getPublicUrl(filePath);
  const publicUrl = data?.publicUrl || null;

  if (!publicUrl || !isAllowedImageUrl(publicUrl)) {
    throw new Error(
      'Image uploaded, but the returned URL did not match the allowed item-images storage path.'
    );
  }

  return publicUrl;
}
