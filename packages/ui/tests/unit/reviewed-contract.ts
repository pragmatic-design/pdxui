import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Change = { add: number; value: unknown } | { replace: number; name: string; value: unknown };
type Updates = Record<string, Record<string, Change[]>>;

// The port fixtures are frozen. Review subsequent public changes in one small
// delta per component, without consulting the generated manifest as an oracle.
const updates: Updates = JSON.parse(readFileSync(join(__dirname, '../fixtures/public-api-changes.json'), 'utf8'));

export function reviewedContract(tag: string, baseline: Record<string, unknown>) {
    const expected = { ...baseline };
    for (const [field, changes] of Object.entries(updates[tag] ?? {})) {
        const entries: unknown[] = (expected[field] as unknown[] | undefined)?.slice() ?? [];
        for (const change of changes) {
            if ('add' in change) {
                if (change.add > entries.length) throw Error(`${tag}.${field}: missing insertion point`);
                entries.splice(change.add, 0, change.value);
            } else {
                const old = entries[change.replace] as { name?: string } | undefined;
                if (old?.name !== change.name) throw Error(`${tag}.${field}: missing ${change.name}`);
                entries[change.replace] = change.value;
            }
        }
        expected[field] = entries;
    }
    return expected;
}
