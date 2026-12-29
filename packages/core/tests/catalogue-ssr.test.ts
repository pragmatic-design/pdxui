import { expect, it } from 'vitest';
import { createCache, html, store, useQuery } from '../src/index';
import { renderToString } from '../src/server/render-string';

it('concurrent catalogue renders never share state, results or pending requests across owners', async () => {
    const calls: string[] = [];
    async function render(owner: string) {
        const cache = createCache({ gcInterval: 0 });
        const state = store({ filter: 'lamps', owner });
        const options = { cache, key: () => state.filter };
        let ready!: () => void;
        const loaded = new Promise<void>(resolve => { ready = resolve; });
        const fetcher = async () => {
            calls.push(owner);
            await Promise.resolve();
            return ['product-' + owner];
        };
        const list = useQuery(fetcher, options);
        const detail = useQuery(fetcher, { ...options, onSuccess: ready });
        try {
            await loaded;
            return renderToString(() => html`<main><h1>${state.owner}</h1><p>${list.data()?.[0]}</p><strong>${detail.data()?.[0]}</strong></main>`);
        } finally {
            list.dispose();
            detail.dispose();
            cache.dispose();
        }
    }

    const [first, second] = await Promise.all([render('alice'), render('marco')]);
    expect(calls.sort()).toEqual(['alice', 'marco']);
    for (const [markup, owner, other] of [[first, 'alice', 'marco'], [second, 'marco', 'alice']]) {
        expect(markup.split('product-' + owner)).toHaveLength(3);
        expect(markup).not.toContain(other);
    }
});
