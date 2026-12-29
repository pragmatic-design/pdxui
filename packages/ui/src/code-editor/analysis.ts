import { effect } from '@pdxui/core';
import type { CodeDocument } from './document';

export interface CodeIssue {
    readonly from: number;
    readonly to: number;
    readonly message: string;
    readonly severity?: 'error' | 'warning' | 'info';
}

export interface CodeSnapshot {
    readonly text: string;
    readonly version: number;
}

/** Analysis is opt-in. No file content is sent anywhere by the component. */
export type CodeAnalyzer = (snapshot: CodeSnapshot, signal: AbortSignal) => readonly CodeIssue[] | Promise<readonly CodeIssue[]>;

/** Delay serialization until after a burst. Cancellation and the revision guard
 * are both needed because a language service might ignore the abort signal. */
export function watchCode(file: CodeDocument, analyze: CodeAnalyzer,
    publish: (issues: readonly CodeIssue[]) => void, fail: (error: unknown) => void) {
    return effect(() => {
        const version = file.version();
        const controller = new AbortController();
        const current = () => !controller.signal.aborted && version === file.version.peek();
        publish([]);
        const timer = setTimeout(async () => {
            try {
                const text = file.slice();
                const issues = await analyze({ text, version }, controller.signal);
                if (!current()) return;
                if (!Array.isArray(issues) || !issues.every(issue => issue && typeof issue.message === 'string' &&
                    Number.isInteger(issue.from) && Number.isInteger(issue.to) && issue.from >= 0 &&
                    issue.to >= issue.from && issue.to <= text.length)) throw new RangeError('code.issue');
                publish(issues);
            } catch (error) {
                if (current()) fail(error);
            }
        }, 180);
        return () => { clearTimeout(timer); controller.abort(); };
    });
}
