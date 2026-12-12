// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseRoute, startRouter, type Route } from '../../src/core/router';

const ids = ['tic-tac-toe'] as const;

describe('parseRoute', () => {
  it.each(['', '#', '#/'])('%j is home', (hash) => {
    expect(parseRoute(hash, ids)).toEqual({ kind: 'home' });
  });

  it.each(['#/tic-tac-toe', '#/tic-tac-toe/'])('%j is the registered game', (hash) => {
    expect(parseRoute(hash, ids)).toEqual({ kind: 'game', id: 'tic-tac-toe' });
  });

  it.each(['#/nope', '#/tic-tac-toe/extra', '#tic-tac-toe', '#//tic-tac-toe'])('%j is notfound', (hash) => {
    expect(parseRoute(hash, ids)).toEqual({ kind: 'notfound' });
  });

  it('an unregistered id is notfound', () => {
    expect(parseRoute('#/tic-tac-toe', [])).toEqual({ kind: 'notfound' });
  });
});

/** Sets the hash and waits for its (async) hashchange event, so it cannot leak into a router started afterwards. */
async function setHash(hash: string): Promise<void> {
  if (location.hash === (hash === '#' ? '' : hash)) return; // no change, no event
  let fired = false;
  window.addEventListener('hashchange', () => (fired = true), { once: true });
  location.hash = hash;
  await vi.waitFor(() => expect(fired).toBe(true));
}

describe('startRouter', () => {
  let stop: (() => void) | undefined;
  afterEach(async () => {
    stop?.();
    stop = undefined;
    await setHash('');
  });

  it('fires once on start with the current route', async () => {
    await setHash('#/tic-tac-toe');
    const seen: Route[] = [];
    stop = startRouter(ids, (r) => seen.push(r));
    expect(seen).toEqual([{ kind: 'game', id: 'tic-tac-toe' }]);
  });

  it('on start, replaces a notfound entry with #/ and routes home synchronously', async () => {
    await setHash('#/nope');
    const historyLength = history.length;
    const seen: Route[] = [];
    stop = startRouter(ids, (r) => seen.push(r));
    expect(seen).toEqual([{ kind: 'home' }]);
    expect(location.hash).toBe('#/');
    expect(history.length).toBe(historyLength);
  });

  it('on a later hashchange to notfound, replaces it with #/ and routes home', async () => {
    await setHash('#/tic-tac-toe');
    const seen: Route[] = [];
    stop = startRouter(ids, (r) => seen.push(r));
    const historyLength = history.length;
    location.hash = '#/nope'; // the user's navigation adds one entry; the rewrite must not add another
    await vi.waitFor(() => expect(seen).toHaveLength(2));
    expect(seen).toEqual([{ kind: 'game', id: 'tic-tac-toe' }, { kind: 'home' }]);
    expect(location.hash).toBe('#/');
    expect(history.length).toBe(historyLength + 1);
  });

  it('follows hashchange until stopped', async () => {
    await setHash('#/');
    const seen: Route[] = [];
    stop = startRouter(ids, (r) => seen.push(r));
    location.hash = '#/tic-tac-toe';
    await vi.waitFor(() => expect(seen).toEqual([{ kind: 'home' }, { kind: 'game', id: 'tic-tac-toe' }]));
    stop();
    stop = undefined;
    await setHash('#/');
    expect(seen).toHaveLength(2);
  });
});
