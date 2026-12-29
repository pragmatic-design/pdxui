import { expect, it, vi } from 'vitest';
import { createForm, formIssues, required, validateFormGroup, createDraftSaver } from '../src/index';

it('validates just the selected subtree, deduplicating paths and recomputing the summary', async () => {
    const verify = vi.fn(async (value: string) => value === 'used' ? 'Already in use' : undefined);
    const form = createForm({
        initialValues: { contact: { email: 'used' }, contactName: '', address: '' },
        validators: { address: [required('Enter an address')], contactName: [required()] },
        asyncValidators: { 'contact.email': verify },
    });
    expect(await validateFormGroup(form, ['contact', 'contact.email'])).toBe(false);
    expect(verify).toHaveBeenCalledOnce();
    expect(form.address.touched()).toBe(false);
    expect(form.contactName.touched()).toBe(false);
    expect(formIssues(form)).toEqual([{ path: 'contact.email', message: 'Already in use' }]);
    form['contact.email'].onChange('valid');
    expect(await validateFormGroup(form, ['contact'])).toBe(true);
    expect(await form.validate()).toBe(false);
    expect(formIssues(form, ['contact'])).toEqual([]);
    expect(formIssues(form, ['address'])).toEqual([{ path: 'address', message: 'Enter an address' }]);
    form.dispose();
});

it('serializes whole records across fields and coalesces waiting edits including a revert', async () => {
    const requests: string[] = [];
    let release!: () => void;
    const saver = createDraftSaver('A', async (value: string) => {
        requests.push(value);
        if (value === 'B') await new Promise<void>(resolve => { release = resolve; });
    });
    const first = saver.save('B');
    const middle = saver.save('C');
    const last = saver.save('A');
    expect(saver.saving()).toBe(true);
    expect(requests).toEqual(['B']);
    release();
    expect(await Promise.all([first, middle, last])).toEqual([false, false, true]);
    expect(requests).toEqual(['B', 'A']);
    expect(saver.saved()).toBe('A');
    expect(saver.saving()).toBe(false);
    saver.dispose();
});

it('keeps the previous snapshot on failure and retries only on request', async () => {
    const denied = new Error('conflict');
    const write = vi.fn().mockRejectedValueOnce(denied).mockResolvedValue(undefined);
    const saver = createDraftSaver({ id: 1 }, write, (a, b) => a.id === b.id);
    expect(await saver.save({ id: 1 })).toBe(true);
    expect(write).not.toHaveBeenCalled();
    const conflict = saver.save({ id: 2 });
    const next = saver.save({ id: 3 });
    expect(await conflict).toBe(false);
    expect(await next).toBe(false);
    expect(saver.error()).toBe(denied);
    expect(saver.saved()).toEqual({ id: 1 });
    expect(write).toHaveBeenCalledOnce();
    expect(await saver.save({ id: 3 })).toBe(true);
    expect(saver.error()).toBeUndefined();
    expect(saver.saved()).toEqual({ id: 3 });
    saver.dispose();
});

it('aborts on dispose, releases waiters and ignores an uncooperative late response', async () => {
    let finish!: () => void;
    let request!: AbortSignal;
    const saver = createDraftSaver<string>('first', (_value: string, signal: AbortSignal) => {
        request = signal;
        return new Promise<void>(resolve => { finish = resolve; });
    });
    const pending = saver.save('second');
    const queued = saver.save('third');
    saver.dispose();
    expect(request.aborted).toBe(true);
    expect(saver.saving()).toBe(false);
    expect(await pending).toBe(false);
    expect(await queued).toBe(false);
    finish();
    await Promise.resolve();
    expect(saver.saved()).toBe('first');
    expect(await saver.save('again')).toBe(false);
});

it('orders issues by field registration even when the server answers in reverse order', async () => {
    const form = createForm({ initialValues: { contact: { name: 'Al', email: 'a@b.c' }, city: 'Rome' } });
    await form.handleSubmit(() => {
        throw { errors: { City: 'Unsupported', 'Contact.Email': 'Taken', 'Contact.Name': 'Too short' } };
    })(new Event('submit'));
    expect(formIssues(form).map(issue => issue.path)).toEqual(['contact.name', 'contact.email', 'city']);
    expect(formIssues(form, ['contact', 'contact.name']).map(issue => issue.path)).toEqual(['contact.name', 'contact.email']);
    form.dispose();
});

it('reads a large group once per check, including dotted descendants but not similar prefixes', async () => {
    const groups = Array.from({ length: 64 }, (_, i) => 'row' + i);
    const form = createForm({
        initialValues: Object.fromEntries([...groups, 'row123'].map(name => [name, { contact: { email: '' } }])),
        validators: Object.fromEntries([...groups, 'row123'].map(name => [name + '.contact.email', [required('Missing')]])),
    });
    let reads = 0;
    const names = new Proxy(groups, {
        get(target, prop, receiver) {
            if (typeof prop === 'string' && /^\d+$/.test(prop)) reads++;
            return Reflect.get(target, prop, receiver);
        },
    });
    expect(await validateFormGroup(form, names)).toBe(false);
    expect(formIssues(form)).toHaveLength(64);
    expect(reads).toBeLessThanOrEqual(groups.length * 2);
    reads = 0;
    await form.validate();
    expect(formIssues(form)).toHaveLength(65);
    expect(formIssues(form, names)).toHaveLength(64);
    expect(reads).toBeLessThanOrEqual(groups.length * 2);
    form.dispose();
});
