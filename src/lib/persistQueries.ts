import { dehydrate, hydrate, type DehydratedState, type QueryClient } from '@tanstack/react-query';
import type { Profile } from '@/types/domain';

// Keep the small queries (catalog, categories, signed-in profile and favorites) in localStorage
// for offline use. Catalogs are signed-in account/plan scoped and revalidated online. Generator HTML is never stored here (too large; it has
// its own device cache). Signing out wipes it. Kept for a month so the catalog still browses
// offline after a long gap (it's replaced by fresh data whenever there's a connection).
const KEY = 'radiology:query-cache';
const VERSION = 1;
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;
const PERSISTED = new Set(['apps', 'categories', 'profile', 'favorites']);

export function restoreQueries(client: QueryClient) {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    const saved = JSON.parse(raw) as { v: number; at: number; state: DehydratedState };
    if (saved.v !== VERSION || Date.now() - saved.at > MAX_AGE) {
      localStorage.removeItem(KEY);
      return;
    }
    // Catalog entries from older builds were shared across plans. Never restore them.
    const profiles = new Map(
      saved.state.queries
        .filter((q) => q.queryKey[0] === 'profile')
        .map((q) => [q.queryKey[1], q.state.data as Profile | null]),
    );
    saved.state.queries = saved.state.queries.filter((q) => {
      if (q.queryKey[0] !== 'apps') return true;
      if (q.queryKey.length !== 3) return false;
      const profile = profiles.get(q.queryKey[1]);
      return (
        !!profile &&
        q.queryKey[2] === (profile.role === 'admin' || profile.plan === 'pro' ? 'pro' : 'free')
      );
    });
    hydrate(client, saved.state);
  } catch {
    /* a broken entry just means a normal cold start */
  }
}

export function persistQueries(client: QueryClient) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const save = () => {
    try {
      const state = dehydrate(client, {
        shouldDehydrateQuery: (q) => {
          if (q.state.status !== 'success' || !PERSISTED.has(String(q.queryKey[0]))) return false;
          if (q.queryKey[0] !== 'apps') return true;
          if (q.queryKey.length !== 3) return false;
          const profile = client.getQueryData<Profile | null>(['profile', q.queryKey[1]]);
          return (
            !!profile &&
            q.queryKey[2] === (profile.role === 'admin' || profile.plan === 'pro' ? 'pro' : 'free')
          );
        },
      });
      localStorage.setItem(KEY, JSON.stringify({ v: VERSION, at: Date.now(), state }));
    } catch {
      /* storage full or unavailable: the next visit loads from the network */
    }
  };
  return client.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' && event.type !== 'removed') return;
    clearTimeout(timer);
    timer = setTimeout(save, 600);
  });
}

export function clearPersistedQueries() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing stored */
  }
}
