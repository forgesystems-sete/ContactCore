import type { Contact } from '../types/contact';

function storageKeyForScope(scopeKey: string): string {
  return `contactcore_contacts_v1_${scopeKey}`;
}

export function loadContactsFromStorage(scopeKey: string): Contact[] {
  try {
    const raw = window.localStorage.getItem(storageKeyForScope(scopeKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as Contact[];
  } catch {
    return [];
  }
}

export function saveContactsToStorage(scopeKey: string, contacts: Contact[]): boolean {
  try {
    window.localStorage.setItem(storageKeyForScope(scopeKey), JSON.stringify(contacts));
    return true;
  } catch {
    return false;
  }
}

export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
