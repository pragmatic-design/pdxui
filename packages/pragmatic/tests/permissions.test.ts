// The backend's permission rule, on the client (#1711). Core's `setPermissions(string[])` matches a
// permission exactly, so a user granted `booking.*` saw nothing the backend lets them do.
//
// Every case below is one of the backend's own: `Pragmatic.Authorization.Tests/Unit/
// WildcardMatcherTests.cs`, named by its test, and the bare-node case is the rule written in
// `WildcardMatcher.cs:66-75` ("booking.*" matches "booking"). A case that disagrees with the
// backend is a permission the UI shows and the server refuses, or the other way round.

import { describe, it, expect } from 'vitest';
import { matchesPermission, pragmaticPermissions } from '../src/permissions';

/** [WildcardMatcherTests method, pattern, permission, expected]. */
const TABLE: Array<[string, string, string, boolean]> = [
    ['Matches_ExactMatch_ReturnsTrue', 'booking.guests.create', 'booking.guests.create', true],
    ['Matches_ExactMatch_CaseInsensitive', 'Booking.Guests.Create', 'booking.guests.create', true],
    ['Matches_Different_ReturnsFalse', 'booking.guests.create', 'booking.guests.delete', false],
    ['Matches_TopLevelWildcard_MatchesChild', 'booking.*', 'booking.guests.create', true],
    ['Matches_NestedWildcard_MatchesDirectChild', 'booking.guests.*', 'booking.guests.create', true],
    ['Matches_NestedWildcard_DoesNotMatchOtherBranch', 'booking.guests.*', 'booking.rooms.create', false],
    ['Matches_WildcardOnlyAtEnd', 'booking.*.create', 'booking.guests.create', true],
    ['Matches_MiddleWildcard_MatchesAnyEntity', 'booking.*.read', 'booking.reservation.read', true],
    ['Matches_MiddleWildcard_MatchesAnyEntity', 'booking.*.read', 'booking.guest.read', true],
    ['Matches_MiddleWildcard_DoesNotMatchDifferentOperation', 'booking.*.read', 'booking.reservation.create', false],
    ['Matches_LeadingWildcard_MatchesAnyBoundary', '*.reservation.read', 'booking.reservation.read', true],
    ['Matches_LeadingWildcard_MatchesAnyBoundary', '*.reservation.read', 'catalog.reservation.read', true],
    ['Matches_SuperAdmin_MatchesEverything', '*', 'booking.reservation.create', true],
    ['Matches_SuperAdmin_MatchesEverything', '*', 'anything', true],
    ['Matches_TrailingWildcard_MatchesAllDescendants', 'booking.*', 'booking.reservation.read', true],
    ['Matches_TrailingWildcard_MatchesAllDescendants', 'booking.*', 'booking.guest.create', true],
    // WildcardMatcher.cs:66-75: a trailing '*' grants the node itself and its subtree, at any depth.
    ['WildcardMatcher.cs:66-75, the bare node', 'booking.*', 'booking', true],
    ['WildcardMatcher.cs:66-75, any depth', 'booking.reservations.*', 'booking.reservations.a.b', true],
    // A '*' that is not the last segment matches exactly one: not none, not two.
    ['WildcardMatcher.cs:66-75, a middle * is one segment', 'booking.*.read', 'booking.read', false],
    ['WildcardMatcher.cs:66-75, a middle * is one segment', 'booking.*.read', 'booking.a.b.read', false],
];

describe('matchesPermission, the backend\'s WildcardMatcher.Matches', () => {
    for (const [source, pattern, permission, expected] of TABLE) {
        it(`${source}: ${pattern} ${expected ? 'grants' : 'does not grant'} ${permission}`, () => {
            expect(matchesPermission(pattern, permission)).toBe(expected);
        });
    }
});

describe('pragmaticPermissions, the checker setPermissions takes', () => {
    it('grants what any granted pattern matches, and nothing else', () => {
        const can = pragmaticPermissions(['booking.guests.*', 'billing.invoices.create']);
        expect(can('booking.guests.read')).toBe(true);
        expect(can('BILLING.INVOICES.CREATE')).toBe(true);
        expect(can('billing.invoices.delete')).toBe(false);
        expect(can('booking.rooms.read')).toBe(false);
    });

    it('grants nothing from an empty list', () => {
        expect(pragmaticPermissions([])('anything')).toBe(false);
    });
});
