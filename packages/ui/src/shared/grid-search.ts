/** Bound by an effect. A new search from another view replaces any unfinished local draft. */
export function gridSearch(input: HTMLInputElement, term: string, commit: (term: string) => void) {
    input.value = term;
    let timer: ReturnType<typeof setTimeout>;
    let composing = false;
    const flush = () => {
        clearTimeout(timer);
        commit(input.value.trim());
    };
    const schedule = () => {
        clearTimeout(timer);
        if (!composing) timer = setTimeout(flush, 300);
    };
    const controller = new AbortController();
    const options = { signal: controller.signal };
    input.addEventListener('compositionstart', () => {
        composing = true;
        clearTimeout(timer);
    }, options);
    input.addEventListener('compositionend', () => {
        composing = false;
        schedule();
    }, options);
    input.addEventListener('input', schedule, options);
    input.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !composing && !event.isComposing) {
            event.preventDefault();
            flush();
        }
    }, options);
    return () => {
        clearTimeout(timer);
        controller.abort();
    };
}
