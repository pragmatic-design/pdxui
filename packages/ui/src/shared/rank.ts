/** A rank strictly between two neighbours, or undefined when a tie needs rebalancing. */
export function rankBetween(before?: number, after?: number) {
    const value = before === undefined ? (after === undefined ? 0 : after - 1)
        : after === undefined ? before + 1 : before / 2 + after / 2;
    if ((before ?? -Infinity) < value && value < (after ?? Infinity)) return value;
}
