/** Both file controls take the same positive whole number of parallel sends. */
export function uploadLimit(value: number): number {
    return Number.isSafeInteger(value) && value > 0 ? value : 3;
}
