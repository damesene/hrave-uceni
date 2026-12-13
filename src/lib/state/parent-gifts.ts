/**
 * "Rodiče ti poslali 10 žaludů" (A19): the acorns the parent added, told to the
 * child once per device on "Můj pokrok". The additions are in the wallet
 * (`parentGifts`, synced); this keeps only the newest one shown here
 * (`hrave-uceni:parent-gifts-seen`, with the login, so another child on the
 * same device starts afresh). Removals and notes are never shown.
 */
import { unseenGifts } from '#lib/economy/parent-acorns.js';
import { account } from './account.svelte.js';
import { appStorage } from './storage.js';

export const GIFTS_SEEN_KEY = 'hrave-uceni:parent-gifts-seen';

function seenAt(login: string): string | null {
  try {
    const raw = JSON.parse(appStorage.get(GIFTS_SEEN_KEY) ?? 'null') as unknown;
    if (typeof raw === 'object' && raw !== null) {
      const { login: who, at } = raw as Record<string, unknown>;
      if (who === login && typeof at === 'string') return at;
    }
  } catch {
    // Unreadable: as on a new device.
  }
  return null;
}

/**
 * The acorns sent since this device last told the child (0: none, or the
 * wallet has not come from the API yet); notes them as told.
 */
export function giftNews(now = Date.now()): number {
  const login = account.profile?.login;
  const wallet = account.wallet;
  if (!login || !wallet || !account.walletLoaded) return 0;
  const news = unseenGifts(wallet, seenAt(login), now);
  if (news.newest) appStorage.set(GIFTS_SEEN_KEY, JSON.stringify({ login, at: news.newest }));
  return news.acorns;
}
