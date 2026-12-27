// Convenience only: remembers the management code on the device that posted the listing.
const key = (id) => `foundit:manage:${id}`;

export function saveManageCode(id, code) {
  try {
    localStorage.setItem(key(id), code);
  } catch {
    // Storage can be blocked. The code is still shown on screen.
  }
}

export function readManageCode(id) {
  try {
    return localStorage.getItem(key(id)) || '';
  } catch {
    return '';
  }
}
