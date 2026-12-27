import { assertSupabaseClient } from './supabase';

export async function submitClaim(itemId, { name, email, message, details }) {
  // No .select() here: the public role cannot read claims, by design.
  const { error } = await assertSupabaseClient().from('claims').insert({
    item_id: itemId,
    claimant_name: name.trim(),
    contact_email: email.trim(),
    message: message.trim(),
    identifying_details: details.trim() || null,
  });
  if (error) throw error;
}
