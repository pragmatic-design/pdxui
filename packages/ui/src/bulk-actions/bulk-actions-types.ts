// The action pdx-bulk-actions offers, beside the component, which re-exports it (#1352): the
// `@pdxui/ui/bulk-actions` entry gives the type as it did before the move to .pdx (#1210).

export interface BulkAction {
    /** Identifier emitted in pdx-action. */
    key: string;
    label: string;
    /** Optional pdx-icon name. */
    icon?: string;
    /** Semantic tone → .pdx-{tone} button class (danger/primary/…). Default ghost. */
    tone?: string;
    /**
     * The action exists and this caller may not perform it. The button renders, marked
     * `aria-disabled`, and clicking it emits nothing.
     *
     * The third case a bulk bar needs: without it, an application with permissions could only
     * drop the action from the array, so the visitor would never learn it existed and the
     * explanation would have to be a paragraph the page invents beside the bar.
     */
    disabled?: boolean;
    /** Why, read out with the button. Optional — `disabled` alone is legitimate. */
    disabledReason?: string;
    /**
     * Run the action on the selected ids (the bar's `ids`), as well as emitting `pdx-action` (#1917).
     * Returned, or resolved, one outcome per item, the bar reports it: how many succeeded, the failed
     * items with their reason, and «Retry failed», which runs it again on the failed ids only.
     * Returning nothing keeps the bar as it was, with no result.
     */
    run?: (ids: unknown[]) => BulkOutcome[] | void | Promise<BulkOutcome[] | void>;
}

/** What an action did to one item: done, or not, and why not. */
export interface BulkOutcome {
    id: unknown;
    ok: boolean;
    /** Why it failed, shown beside the item. */
    reason?: string;
}
