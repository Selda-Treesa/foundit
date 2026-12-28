const MESSAGES = {
  ok: 'Saved.',
  invalid: 'That code does not match this listing.',
  rate_limited: 'Too many wrong codes. Try again in 15 minutes.',
  reason_required: 'Enter a reason to reject a claim.',
  closed: 'This claim or listing is already closed.',
  already_approved: 'Another claim is already approved for this item.',
};
export const reviewMessage = (result) => MESSAGES[result] || 'Something went wrong. Try again.';
