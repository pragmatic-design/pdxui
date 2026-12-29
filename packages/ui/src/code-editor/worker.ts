import type { CodeAnalyzer, CodeIssue, CodeSnapshot } from './analysis';

interface CodeWorker extends EventTarget {
    postMessage(request: CodeSnapshot): void;
    terminate(): void;
}

/** Run an isolated check after editing pauses. The worker receives a CodeSnapshot
 * and posts a CodeIssue array. It is never kept running between checks. */
export function codeWorker(create: () => CodeWorker): CodeAnalyzer {
    return (request, signal) => new Promise<readonly CodeIssue[]>((resolve, reject) => {
        signal.throwIfAborted();
        const worker = create();
        function close() {
            signal.removeEventListener('abort', abort);
            worker.removeEventListener('message', message);
            worker.removeEventListener('messageerror', failed);
            worker.removeEventListener('error', failed);
            worker.terminate();
        }
        function abort() { close(); reject(signal.reason); }
        function message(e: Event) { close(); resolve((e as MessageEvent<CodeIssue[]>).data); }
        function failed(e: Event) { close(); reject((e as ErrorEvent).error ?? new Error('code.worker')); }
        signal.addEventListener('abort', abort);
        worker.addEventListener('message', message);
        worker.addEventListener('messageerror', failed);
        worker.addEventListener('error', failed);
        if (signal.aborted) { abort(); return; }
        try { worker.postMessage(request); }
        catch (error) { close(); reject(error); }
    });
}
