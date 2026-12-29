// A stand-in for two endpoints. Generate only the records the page needs.
// With a real directory, pass the supplied AbortSignal to each fetch.
export function customerDirectory() {
    const removed = new Set<number>();
    function name(id: number) {
        if (id === 9999) return 'Studio Alba';
        if (id === 5042) return 'Faro Foods';
        return 'Customer ' + String(id).padStart(5, '0');
    }
    function account(id: number) {
        return { id, name: name(id), terms: id % 2 ? 'Net 30' : 'Net 60' };
    }
    return {
        key: (entry: ReturnType<typeof account>) => entry.id,
        async search(query: string, signal: AbortSignal) {
            signal.throwIfAborted();
            const match = query.trim().toLowerCase();
            if (/^\d+$/.test(match)) {
                const id = Number(match);
                return id > 0 && id <= 10000 && !removed.has(id) ? [account(id)] : [];
            }
            const results = [];
            for (let id = 1; id <= 10000 && results.length < 8; id++) {
                if (!removed.has(id) && name(id).toLowerCase().includes(match)) results.push(account(id));
            }
            return results;
        },
        async byId(id: number, signal: AbortSignal) {
            signal.throwIfAborted();
            return removed.has(id) || id < 1 || id > 10000 ? null : account(id);
        },
        remove: (id: number) => removed.add(id),
        reset: () => removed.clear(),
    };
}
