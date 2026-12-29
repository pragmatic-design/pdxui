**From filters to totals.** Keep one DataSource for Filter Builder and
Data Grid. Share the FieldDefinition list with toColumnDefs. Use
`const report = createQueryReport(invoices, 'balance')` from @pdxui/core,
then `report.by('client', 'average')`. Show the source's loading and error
states, then render `report.rows()` using value, count and result.
Pass the original row to `report.drill(row)`. Keep the builder's bound
chips unchanged. Show Back while `report.detail()` is set and call
`report.back()`. A remote transport must return groups and aggregates
for all matching rows before paging. See Data for a two-invoice report.
