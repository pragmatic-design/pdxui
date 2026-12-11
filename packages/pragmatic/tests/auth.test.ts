// pragmaticAuth (#1711): the user from the backend's JWT, and its permissions in core's checker.
//
// The claims are JwtTokenGenerator.cs's: `sub`, `name`, `tenant_id`, and one `role` and one
// `permission` claim per value — which a JWT serializes as a string for one value and an array for
// several, so both are read.

import { describe, it, expect, afterEach } from 'vitest';
import { createAuthStore, hasPermission, setPermissions } from '@pdxui/core';
import { pragmaticAuth } from '../src/auth';

/** An unsigned JWT carrying `claims`: the store decodes it and checks nothing else. */
function jwt(claims: Record<string, unknown>): string {
    const part = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
    return `${part({ alg: 'none' })}.${part(claims)}.`;
}

afterEach(() => setPermissions(() => false));

describe('decodeUser reads the backend\'s claims', () => {
    it('many values as arrays', () => {
        const user = pragmaticAuth().decodeUser({
            sub: 'u-1', name: 'Ada', tenant_id: 'acme',
            role: ['admin', 'clerk'], permission: ['booking.*', 'billing.invoices.read'],
        });
        expect(user).toMatchObject({
            id: 'u-1', name: 'Ada', tenantId: 'acme',
            roles: ['admin', 'clerk'], permissions: ['booking.*', 'billing.invoices.read'],
        });
    });

    it('one value as a string, and an absent one as nothing', () => {
        const user = pragmaticAuth().decodeUser({ sub: 'u-2', role: 'clerk', permission: 'booking.reservations.read' });
        expect(user.roles).toEqual(['clerk']);
        expect(user.permissions).toEqual(['booking.reservations.read']);
        expect(user.name).toBeUndefined();
        expect(user.tenantId).toBeUndefined();
    });

    it('keeps every claim for what the app reads itself', () => {
        expect(pragmaticAuth().decodeUser({ sub: 'u-3', timezone: 'Europe/Rome' }).claims.timezone).toBe('Europe/Rome');
    });
});

describe('the permissions follow the signed-in user', () => {
    it('a wildcard grant reaches hasPermission, and signing out takes it away', () => {
        const auth = pragmaticAuth();
        const store = createAuthStore({ decodeUser: auth.decodeUser });
        const stop = auth.syncPermissions(store);
        const canRead = hasPermission('booking.reservations.read');
        expect(canRead()).toBe(false);

        store.setTokens({ access: jwt({ sub: 'u-1', permission: ['booking.*'] }) });
        expect(canRead(), 'a user granted booking.* cannot read a reservation').toBe(true);
        expect(hasPermission('billing.invoices.read')()).toBe(false);

        store.clear();
        expect(canRead(), 'signing out left the grant in place').toBe(false);
        stop();
    });
});
