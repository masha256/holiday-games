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

/** Sets the hash and lets its (async) hashchange event fire before the router starts listening. */
async function setHash(hash: string): Promise<void> {
  location.hash = hash;
  await new Promise((r) => setTimeout(r, 20));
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

  it('rewrites notfound to #/ instead of calling onRoute', async () => {
    await setHash('#/nope');
    const seen: Route[] = [];
    stop = startRouter(ids, (r) => seen.push(r));
    expect(location.hash).toBe('#/');
    expect(seen).toEqual([]);
    await vi.waitFor(() => expect(seen).toEqual([{ kind: 'home' }]));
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
