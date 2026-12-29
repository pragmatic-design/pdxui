Use an organization chart for reporting lines. Use Tree for a generic
outline and `createHierarchy` for validation without a view.

- Bind `::items` to an array of people with unique string IDs, names and
  optional role and manager ID. Omit manager for a root. A shared
  `:source` takes precedence. Load managers first in paged sources.
- Set `editable` for reassignment and add `creatable` to create reports.
  A `canMove(person, manager)` predicate also receives null for a new root.
  Keep the same constraints on the server. Listen for `pdx-reject`.
- Use `view="outline"` for narrow panels. Bind selection by ID.
  `reveal(id)` opens the path. Both search and CSV cover loaded people.
  Use `@snippet person(row)` for compact custom content.
