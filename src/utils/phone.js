/**
 * Turns user input into the digits-only international form wa.me expects,
 * or null if it cannot be a real number. A bare 10-digit number is treated as Indian.
 */
export function normalizePhone(raw) {
  let value = String(raw || '').replace(/[\s\-().]/g, '');
  if (value.startsWith('00')) value = `+${value.slice(2)}`;
  if (!/^\+?\d+$/.test(value)) return null;

  if (!value.startsWith('+')) {
    value = value.replace(/^0/, '');
    if (value.length !== 10) return null;
    value = `+91${value}`;
  }

  let digits = value.slice(1);
  if (digits.startsWith('91')) {
    digits = digits.replace(/^910/, '91');
    return /^91[6-9]\d{9}$/.test(digits) ? digits : null;
  }
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

export function buildWhatsAppUrl(phone, item) {
  const digits = normalizePhone(`+${phone}`);
  if (!digits) return null;
  const message =
    item.type === 'lost'
      ? `Hi! I may have found the item in your FoundIt listing "${item.title}". I'd like to coordinate with you about it.`
      : `Hi! I saw your FoundIt listing for "${item.title}" and I think it may be mine. I'd like to coordinate with you about it.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
