import { afterEach, expect, it, vi } from 'vitest';
import { attachStallRecord, type StallProbe } from '../../showcase/tests/stall-probe';

afterEach(() => { vi.unstubAllEnvs(); });

it('can report stalls on a passing run without copying URLs, invokers or page data', async () => {
    const stop = vi.fn();
    const read = vi.fn<StallProbe['read']>().mockResolvedValue({
        runner: { heartbeat: [] },
        page: {
            heartbeat: [{ at: 1, gap: 420 }],
            longTasks: [{ at: 1, duration: 311, name: 'private' }],
            longFrames: [{ at: 1, duration: 501, blockingDuration: 451, scripts: [{
                invoker: 'private', sourceURL: '/app.js?private', sourceFunctionName: 'private',
                sourceCharPosition: 73, duration: 390, forcedStyleAndLayoutDuration: 62, pauseDuration: 0,
            }] }],
        },
    });
    const attach = vi.fn();
    const info = { status: 'passed', expectedStatus: 'passed', attach } as const;
    vi.stubEnv('PDX_STALL_SUMMARY', undefined);
    await attachStallRecord(info, { stop, read });
    expect(stop).toHaveBeenCalledOnce();
    expect(read).not.toHaveBeenCalled();
    vi.stubEnv('PDX_STALL_SUMMARY', '1');
    await attachStallRecord(info, { stop, read });
    expect(attach).toHaveBeenCalledOnce();
    const [name, attachment] = attach.mock.calls[0];
    expect(name).toBe('stall-summary.json');
    expect(attachment.body).not.toContain('private');
    expect(JSON.parse(attachment.body)).toMatchObject({
        pageGapMs: 420, runnerGapMs: 0, longestTaskMs: 311, longestFrameMs: 501, blockingMs: 451,
    });
});
