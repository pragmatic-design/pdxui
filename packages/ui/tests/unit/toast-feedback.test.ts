import { expect, it, vi } from 'vitest';
import { configureToasts, getToastQueue, toast } from '../../src/toast/toast-service';

it('queues each toast and delivers add and dismissal callbacks during asynchronous feedback', async () => {
    let enabled = false;
    const play = vi.fn(async () => { throw new Error('playback unavailable'); });
    const load = vi.fn(async () => play);
    const added: string[] = [];
    const dismissed: string[] = [];
    const failed = vi.fn();
    configureToasts({
        defaultDuration: 0,
        onAdd(item) {
            added.push(item.message);
            if (enabled && item.type === 'error') {
                void load().then(cue => { if (enabled) return cue(); }).catch(failed);
            }
        },
        onDismiss(item) { dismissed.push(item.id); },
    });
    toast.error('Offline');
    expect(load).not.toHaveBeenCalled();
    enabled = true;
    toast.info('Retrying');
    expect(load).not.toHaveBeenCalled();
    toast.error('Retry failed');
    enabled = false;
    await Promise.resolve();
    expect(play).not.toHaveBeenCalled();
    enabled = true;
    toast.error('Write refused', { id: 'save' });
    await vi.waitFor(() => expect(failed).toHaveBeenCalledOnce());
    expect(play).toHaveBeenCalledOnce();
    expect(added).toEqual(['Offline', 'Retrying', 'Retry failed', 'Write refused']);
    expect(getToastQueue().items().map(t => t.message)).toEqual(['Offline', 'Retrying', 'Retry failed', 'Write refused']);
    getToastQueue().dismiss('save');
    expect(dismissed).toEqual(['save']);
    toast.clear();
});
