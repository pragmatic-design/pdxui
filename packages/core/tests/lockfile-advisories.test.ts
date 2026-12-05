// No package in the lockfile sits in a range a security advisory names.
//
// A transitive dependency is pinned by the lockfile until something moves it, and Dependabot cannot
// always move it: for alert #118 (minimatch >=11.0.6 <=11.0.9, reached through eslint) its security
// update failed with `security_update_not_possible`, and the failure is not a check on any pull
// request. The fix for such an alert is an entry in `pnpm.overrides`; this table holds each advisory
// the repository has answered, so a later lockfile change cannot bring the version back.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const LOCKFILE = join(__dirname, '..', '..', '..', 'pnpm-lock.yaml');

interface Advisory {
    pkg: string;
    /** Inclusive bounds of the vulnerable range. */
    from: string;
    to: string;
    alert: string;
}

const ADVISORIES: Advisory[] = [
    { pkg: 'minimatch', from: '11.0.6', to: '11.0.9', alert: 'Dependabot #118 (#1715)' },
];

function compare(a: string, b: string): number {
    const pa = a.split('.').map(Number);
    const pb = b.split('.').map(Number);
    for (let i = 0; i < 3; i++) {
        if (pa[i] !== pb[i]) return pa[i] - pb[i];
    }
    return 0;
}

/** Every version of `pkg` the lockfile resolves, from its `pkg@x.y.z:` package keys. */
function lockedVersions(lock: string, pkg: string): string[] {
    const key = new RegExp(`^ {2}'?${pkg.replace(/[/@.]/g, (c) => `\\${c}`)}@(\\d+\\.\\d+\\.\\d+)[(:']`, 'gm');
    return [...new Set([...lock.matchAll(key)].map((m) => m[1]))];
}

describe('the lockfile', () => {
    const lock = readFileSync(LOCKFILE, 'utf-8');

    for (const a of ADVISORIES) {
        it(`resolves no ${a.pkg} in ${a.from}–${a.to} (${a.alert})`, () => {
            const versions = lockedVersions(lock, a.pkg);
            expect(versions.length, `${a.pkg} is not in the lockfile: drop the row`).toBeGreaterThan(0);
            const vulnerable = versions.filter((v) => compare(v, a.from) >= 0 && compare(v, a.to) <= 0);
            expect(vulnerable, `pnpm-lock.yaml resolves ${a.pkg} ${vulnerable.join(', ')}: add or fix its pnpm.overrides entry`).toEqual([]);
        });
    }
});
