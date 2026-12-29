// The signed-in user, read from the backend's JWT, and its permissions in core's checker.
//
// The claims are the ones Pragmatic.Identity's `JwtTokenGenerator` writes: `sub`, `name`,
// `tenant_id`, and one `role` and one `permission` claim per value. A JWT holds a claim written once
// as a string and one written several times as an array, so both forms are read.
//
// The token's `permission` claim is the source of the user's permissions: the backend has no
// self-service endpoint that answers them, and no token refresh (#1711, "Left out").

import { effect, setPermissions } from '@pdxui/core';
import type { AuthStore, PermissionScope, ReadonlySignal } from '@pdxui/core';
import { pragmaticPermissions } from './permissions.js';

/** The user a Pragmatic token describes. */
export interface PragmaticUser {
    /** The subject, `sub`. */
    id: string;
    /** The display name, `name`, when the token carries one. */
    name?: string;
    /** The tenant, `tenant_id`, when the token carries one. */
    tenantId?: string;
    /** Every `role` claim. */
    roles: string[];
    /** Every `permission` claim, wildcards as granted (`booking.*`). */
    permissions: string[];
    /** Every claim of the token, for what the app reads itself. */
    claims: Record<string, unknown>;
}

/** What {@link pragmaticAuth} returns: a `decodeUser` for `createAuthStore`, and the permission sync. */
export interface PragmaticAuth {
    /** Pass to `createAuthStore({ decodeUser })`. */
    decodeUser(claims: Record<string, unknown>): PragmaticUser;
    /**
     * Keep core's permission checker on the store's user: its permissions, by the backend's wildcard
     * rule, until expiry or sign-out. Pass a local scope for server rendering. Returns a stop function.
     */
    syncPermissions(store: {
        readonly user: ReadonlySignal<PragmaticUser | null>;
        readonly isAuthenticated?: ReadonlySignal<boolean>;
    }, scope?: PermissionScope): () => void;
}

/** A claim as the list of its values: absent → none, one → one. */
function values(claim: unknown): string[] {
    if (Array.isArray(claim)) return claim.filter((v): v is string => typeof v === 'string');
    return typeof claim === 'string' ? [claim] : [];
}

function text(claim: unknown): string | undefined {
    return typeof claim === 'string' && claim !== '' ? claim : undefined;
}

/**
 * The backend's JWT, as core's auth store reads it.
 *
 * ```ts
 * const auth = pragmaticAuth();
 * export const session = createAuthStore({ storageKey: 'session', decodeUser: auth.decodeUser });
 * auth.syncPermissions(session);
 * ```
 */
export function pragmaticAuth(): PragmaticAuth {
    return {
        decodeUser(claims) {
            return {
                id: text(claims.sub) ?? '',
                name: text(claims.name),
                tenantId: text(claims.tenant_id),
                roles: values(claims.role),
                permissions: values(claims.permission),
                claims,
            };
        },
        syncPermissions(store, scope) {
            return effect(() => {
                const user = store.isAuthenticated?.() === false ? null : store.user();
                const grants = pragmaticPermissions(user?.permissions ?? []);
                if (scope) scope.setPermissions(grants);
                else setPermissions(grants);
            });
        },
    };
}

/** The store type a Pragmatic app creates, for annotations. */
export type PragmaticAuthStore = AuthStore<PragmaticUser>;
