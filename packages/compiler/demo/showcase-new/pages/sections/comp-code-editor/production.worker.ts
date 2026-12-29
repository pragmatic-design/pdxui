import type { CodeIssue, CodeSnapshot } from '@pdxui/ui/code-editor/document';

self.onmessage = ({ data }: MessageEvent<CodeSnapshot>) => {
    const issues: CodeIssue[] = [];
    const source = data.text;
    function report(key: string, message: string) {
        const name = source.indexOf('"' + key + '"');
        const colon = name < 0 ? -1 : source.indexOf(':', name);
        const start = colon < 0 ? 0 : colon + 1;
        const value = source.slice(start).trimStart();
        const from = source.length - value.length;
        const length = name < 0 ? 0 : value.split(/[,}\s]/, 1)[0].length;
        issues.push({ from, to: from + length, message });
    }
    try {
        const config = JSON.parse(source);
        if (!Number.isInteger(config?.replicas) || config.replicas < 2) report('replicas', 'Use at least two replicas.');
        if (config?.debug !== false) report('debug', 'Disable debug mode in production.');
    } catch {
        issues.push({ from: 0, to: 0, message: 'Complete the JSON to check this configuration.' });
    }
    self.postMessage(issues);
};
