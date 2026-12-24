// Only event callbacks need batching and local boundaries. The global reporter
// must load independently so it can run during signal initialization.
import { getTopErrorHandler, batchHandler } from '../reactivity/signal';
import { DEV } from '../utils/env';
import { devRecordError } from '../debug/devtools-api';
import { componentFile, dispatchGlobalError, DEVTOOLS_SOURCE, type ErrorContext } from './global-error';

/**
 * Route an error through the error handling chain:
 * 1. Local error boundary (errorHandlerStack) — if active
 * 2. Global error handlers (onGlobalError) — fallback
 */
function routeError(err: unknown, context: ErrorContext): void {
    const localHandler = getTopErrorHandler();
    if (localHandler) {
        // A boundary takes it, and the devtools still list it.
        if (DEV) devRecordError(err, DEVTOOLS_SOURCE[context.source], context.component, context.component ? componentFile(context.component) : undefined);
        localHandler(err);
    } else {
        dispatchGlobalError(err, context);
    }
}

/**
 * Wrap an event handler function so errors are caught and routed.
 * Tries the local error boundary first, then falls back to global handler.
 * Used by the compiler to wrap @click, @input, etc.
 */
// `any` is required: this wraps arbitrary user event handlers of any signature
// (the compiler passes (e: Event) => void, () => Promise<void>, etc.) — a precise
// type would reject valid callers under strictFunctionTypes.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function safeHandler(fn: (...args: any[]) => any, component?: string, event?: string): (...args: any[]) => any {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return function(this: any, ...args: any[]) {
        try {
            const result = fn.apply(this, args);
            // Handle async handlers (async function or returned Promise)
            if (result && typeof result.catch === 'function') {
                result.catch((err: unknown) => {
                    routeError(err, { source: 'event', component, event });
                });
            }
            return result;
        } catch (err) {
            routeError(err, { source: 'event', component, event });
        }
    };
}

/**
 * A template's `@event` handler, as the compiler emits it (#1207): `fn` run inside `batch()`
 * (`batchHandler`, #114) and its errors routed (`safeHandler`), naming the component `host` and the
 * event. One call where each handler spelled out both wrappers and the host's tag name.
 */
export function eventHandler(fn: Parameters<typeof safeHandler>[0], host: Element | undefined, event: string): ReturnType<typeof safeHandler> {
    return safeHandler(batchHandler(fn), host?.tagName?.toLowerCase(), event);
}
