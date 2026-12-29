// Permission-aware rendering.
// Integrates with backend Pragmatic.Authorization permission strings.

import { signal, computed } from '../reactivity/signal';
import { whenBlock } from '../renderer/helpers';
import type { ReadonlySignal } from '../utils/types';

type PermissionChecker = (permission: string) => boolean;

/** A permission scope for one application subtree or server request. */
export interface PermissionScope {
    /** Replace the grants and update readers of this scope only. */
    setPermissions(grants: string[] | PermissionChecker): void;
    /** A reactive check that follows grant changes and signals read by the checker. */
    hasPermission(permission: string): ReadonlySignal<boolean>;
}

/**
 * Create an isolated set of UI permissions. Create one per request when rendering on
 * the server. Pass the scope to descendants by prop or context.
 */
export function createPermissions(initial: string[] | PermissionChecker = []): PermissionScope {
    const current = signal(permissionChecker(initial));
    return {
        setPermissions(grants) { current.setRaw(permissionChecker(grants)); },
        hasPermission(permission) { return computed(() => current()(permission)); },
    };
}

function permissionChecker(grants: string[] | PermissionChecker): PermissionChecker {
    // Reinstalling the same callback can indicate that its backing data changed.
    if (typeof grants === 'function') return permission => grants(permission);
    const set = new Set(grants);
    return permission => set.has(permission);
}

let app: PermissionScope | undefined;
function appPermissions(): PermissionScope { return app ??= createPermissions(); }

/**
 * Set the global permission checker. Call at app initialization.
 * Accepts a checker function OR a string array of granted permissions.
 * Re-evaluates all permission-gated UI reactively.
 *
 * Usage:
 *   setPermissions(['users.view', 'tasks.manage']);
 *   setPermissions((perm) => currentUser.permissions.includes(perm));
 */
export function setPermissions(newChecker: PermissionChecker | string[]): void {
    appPermissions().setPermissions(newChecker);
}

/**
 * Check if a permission is granted. Returns a reactive ReadonlySignal.
 *
 * Usage:
 *   const canDelete = hasPermission('booking.delete');
 *   effect(() => { if (canDelete()) enableButton(); });
 */
export function hasPermission(permission: string): ReadonlySignal<boolean> {
    return appPermissions().hasPermission(permission);
}

/**
 * Permission-gated rendering. Shows thenFn only if permission is granted.
 *
 * Usage:
 *   ${requirePermission('booking.delete', () => html`<button>Delete</button>`)}
 *   ${requirePermission('admin', () => html`<nav>Admin</nav>`, () => html`<span>No access</span>`)}
 */
export function requirePermission(
    permission: string,
    thenFn: () => Node | DocumentFragment,
    elseFn?: (() => Node | DocumentFragment | null) | null
): DocumentFragment {
    return whenBlock(
        hasPermission(permission),
        thenFn,
        elseFn
    );
}
