export function formatDate(dateString) {
  if (!dateString) return 'Date not specified';

  // Parse YYYY-MM-DD in local time to avoid off-by-one day shifts
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString);
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(dateString);

  if (Number.isNaN(date.getTime())) return 'Date not specified';

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatTimestamp(timestamp) {
  if (!timestamp) return '—';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatItemType(type) {
  return type === 'found' ? 'Found' : 'Lost';
}

export function formatStatus(status) {
  switch (status) {
    case 'claimed':
      return 'Claimed';
    case 'resolved':
      return 'Resolved';
    default:
      return 'Open';
  }
}

export function formatShortId(id) {
  if (!id || typeof id !== 'string') return '—';
  return id.slice(0, 8).toUpperCase();
}
