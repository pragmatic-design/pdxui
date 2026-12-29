// @vitest-environment node
import { expect, it } from 'vitest';
import {
    collectDisposers, context, createAudioCue, createHistory, createPermissions, createToastQueue,
    createBottomSheet, createPortal, effect, focusGroup, focusTrap, inject, mutation, onDispose,
    createDraftSaver, createForm, formIssues, required, validateFormGroup,
    onLongpress, onPinch, onSwipe, responsive, signal, viewport,
} from '../src/index';

it('two concurrent requests own their actions, subscriptions and undo stacks without a DOM', async () => {
    expect(typeof document).toBe('undefined');
    expect(responsive({ md: 'wide' }, 'compact')()).toBe('compact');
    expect([viewport.width(), viewport.height()]).toEqual([1024, 768]);
    const key = context<string>('workspace');
    expect(inject(key, undefined, 'guest')).toBe('guest');

    function request(roles: string[]) {
        return collectDisposers(() => {
            const access = createPermissions(roles);
            const history = createHistory();
            const value = signal(0);
            const seen: number[] = [];
            effect(() => { seen.push(value()); });
            onDispose(history.clear);
            const save = mutation({
                enabled: access.hasPermission('save'),
                fn: async () => {
                    value.set(1);
                    history.push({ undo: () => value.set(0), redo: () => value.set(1) });
                },
            });
            return { access, history, save, value, seen };
        });
    }

    const [editor, closeEditor] = request(['save']);
    const [guest, closeGuest] = request([]);
    await editor.save.execute();
    await expect(guest.save.execute()).rejects.toMatchObject({ name: 'ActionDisabledError' });
    expect(guest.history.canUndo()).toBe(false);
    expect(editor.history.undo()).toBe(true);
    expect(editor.history.redo()).toBe(true);
    closeEditor();
    editor.value.set(2);
    expect(editor.history.size()).toBe(0);
    expect(editor.seen).toEqual([0, 1, 0, 1]);
    guest.access.setPermissions(['save']);
    await guest.save.execute();
    expect(guest.seen).toEqual([0, 1]);
    closeGuest();
});

it('focus, gestures and portals have inert handles during server rendering', () => {
    const panel = new Proxy({} as HTMLElement, {
        get(_, key) { throw new Error('DOM read on the server: ' + String(key)); },
    });
    function unexpected() { throw new Error('unexpected gesture'); }
    const release = [
        focusGroup(panel), focusTrap(panel), createPortal(panel).dispose, createBottomSheet(panel).dispose,
        onSwipe(panel, 'left', unexpected), onLongpress(panel, unexpected), onPinch(panel, unexpected),
    ];
    for (const stop of release) stop();
});

it('enabled audio is silent without a browser and releases with its scope', async () => {
    expect(typeof Audio).toBe('undefined');
    const [cue, close] = collectDisposers(() => createAudioCue('/done.wav'));
    cue.setEnabled(true);
    expect(await cue.play()).toBe(false);
    cue.stop();
    close();
    expect(await cue.play()).toBe(false);
});

it('clears only the request’s own pending notifications', () => {
    const [queue, close] = collectDisposers(() => {
        const feed = createToastQueue({ defaultDuration: 0, maxVisible: 1 });
        onDispose(feed.clear);
        return feed;
    });
    const another = createToastQueue({ defaultDuration: 0 });
    another.info('Other account');
    queue.info('First');
    queue.info('Next');
    expect(queue.waiting()).toBe(1);
    close();
    expect([queue.count(), queue.waiting()]).toEqual([0, 0]);
    expect(another.items()[0].message).toBe('Other account');
    another.clear();
});

it('keeps form issues and confirmed snapshots private to each request', async () => {
    expect(typeof document).toBe('undefined');
    function request(name: string) {
        const form = createForm({ initialValues: { name }, validators: { name: [required('Enter a name')] } });
        const draft = createDraftSaver(name, async () => {});
        return { form, draft };
    }
    const a = request('');
    const b = request('Ada');
    expect(await Promise.all([a, b].map(r => validateFormGroup(r.form, ['name'])))).toEqual([false, true]);
    expect(formIssues(a.form)).toEqual([{ path: 'name', message: 'Enter a name' }]);
    expect(formIssues(b.form)).toEqual([]);
    expect(await b.draft.save('Grace')).toBe(true);
    expect(a.draft.saved()).toBe('');
    expect(b.draft.saved()).toBe('Grace');
    for (const { form, draft } of [a, b]) {
        form.dispose();
        draft.dispose();
    }
});
