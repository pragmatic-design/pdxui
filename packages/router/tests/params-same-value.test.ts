// Route params notify their readers only when they change (#1957).
//
// The router published every navigation's params with a fresh object, so a reader of
// `currentParams()` ran again on `/orders/7` → `/orders/7/projects` and on a change of the query
// alone, where the params are the same. The query was already compared by content
// (`publishQuery`); the params now are too.
import { describe, it, expect, beforeAll } from 'vitest';
import { effect } from '@pdxui/core';
import { createRouter, navigate, currentParams, currentQuery, setQueryParam } from '../src/runtime';

const settle = () => new Promise((r) => setTimeout(r, 20));
let runs = 0;

beforeAll(async () => {
    history.replaceState(null, '', '/');
    createRouter([
        { path: '/', component: () => document.createElement('div') },
        { path: '/orders/:id', component: () => document.createElement('div') },
        { path: '/orders/:id/projects', component: () => document.createElement('div') },
        { path: '/orders/:id/notes', component: () => document.createElement('div') },
    ]);
    navigate('/orders/7');
    await settle();
    effect(() => { currentParams(); runs++; });
});

describe('a reader of currentParams()', () => {
    it('runs once to start', () => {
        expect(runs).toBe(1);
        expect(currentParams()).toEqual({ id: '7' });
    });

    it('does not run again for a route with the same params', async () => {
        navigate('/orders/7/projects');
        await settle();
        expect(currentParams()).toEqual({ id: '7' });
        expect(runs, 'the params did not change').toBe(1);
    });

    it('does not run again when only the query changes', async () => {
        setQueryParam('tab', 'open');
        await settle();
        expect(currentQuery()).toEqual({ tab: 'open' });
        expect(runs, 'the params did not change').toBe(1);
    });

    it('control: runs again when a param changes', async () => {
        navigate('/orders/8/notes');
        await settle();
        expect(currentParams()).toEqual({ id: '8' });
        expect(runs).toBe(2);
    });
});
