// The backend's permission rule, on the client.
//
// A port of `WildcardMatcher.Matches` (Pragmatic.Authorization, Evaluation/WildcardMatcher.cs), the
// rule the server checks a request against. Core's `setPermissions(string[])` matches exactly, so a
// user granted `booking.*` would see nothing the backend lets them do; a rule that differs from the
// server's is a button that answers 403, or a screen the user could have used and was not shown.

/**
 * Whether the granted `pattern` covers `permission`, as the backend decides it:
 * - case is ignored;
 * - `*` grants everything;
 * - a trailing `*` grants the node and its whole subtree (`booking.*` grants `booking` and
 *   `booking.reservations.read`);
 * - a `*` anywhere else matches exactly one segment (`booking.*.read`).
 */
export function matchesPermission(pattern: string, permission: string): boolean {
    if (pattern.toLowerCase() === permission.toLowerCase()) return true;
    if (pattern === '*') return true;
    if (!pattern.includes('*')) return false;
    return matchSegments(pattern.split('.'), permission.split('.'));
}

function matchSegments(pattern: string[], permission: string[]): boolean {
    const last = pattern.length - 1;
    if (pattern.length !== permission.length) {
        // A trailing `*` stands for the rest of the path, any length, none included.
        return pattern[last] === '*'
            && permission.length >= last
            && pattern.slice(0, last).every((part, i) => segmentMatches(part, permission[i]));
    }
    return pattern.every((part, i) => segmentMatches(part, permission[i]));
}

function segmentMatches(pattern: string, segment: string): boolean {
    return pattern === '*' || pattern.toLowerCase() === segment.toLowerCase();
}

/**
 * The checker core's `setPermissions` takes, granting what any of `granted` covers by the backend's
 * rule: `setPermissions(pragmaticPermissions(user.permissions))`.
 */
export function pragmaticPermissions(granted: readonly string[]): (permission: string) => boolean {
    const patterns = [...granted];
    return (permission) => patterns.some((pattern) => matchesPermission(pattern, permission));
}
