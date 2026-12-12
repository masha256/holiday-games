export type Route = { kind: 'home' } | { kind: 'game'; id: string } | { kind: 'notfound' };

/** Pure: maps a location hash to a route. `#/<id>` (optional trailing slash) is a game when `id` is registered. */
export function parseRoute(hash: string, gameIds: readonly string[]): Route {
  if (hash === '' || hash === '#' || hash === '#/') return { kind: 'home' };
  const m = /^#\/([^/]+)\/?$/.exec(hash);
  const id = m?.[1];
  if (id !== undefined && gameIds.includes(id)) return { kind: 'game', id };
  return { kind: 'notfound' };
}

/**
 * Calls `onRoute` now and on every `hashchange`. An unknown route replaces its history entry
 * with `#/` (no new entry, so Back still leaves the page; replaceState fires no hashchange)
 * and is reported as home. Returns a stop function.
 */
export function startRouter(gameIds: readonly string[], onRoute: (r: Route) => void): () => void {
  const handle = (): void => {
    const route = parseRoute(location.hash, gameIds);
    if (route.kind === 'notfound') {
      history.replaceState(null, '', '#/');
      onRoute({ kind: 'home' });
    } else onRoute(route);
  };
  window.addEventListener('hashchange', handle);
  handle();
  return () => window.removeEventListener('hashchange', handle);
}
