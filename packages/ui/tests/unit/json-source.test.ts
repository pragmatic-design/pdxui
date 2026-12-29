import { afterEach, expect, it, vi } from 'vitest';
import '../../src/json-editor/json-editor-strings';
import { sourceView } from '../../src/json-editor/json-source';

afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
});

it('reads line and column when an engine supplies no offset', () => {
    vi.useFakeTimers();
    const [editor, state] = sourceView({ label: 'Data' }, '{}', vi.fn());
    vi.spyOn(JSON, 'parse').mockImplementationOnce(() => { throw new SyntaxError('at line 2 column 3 of the JSON data'); });
    editor.dispatchEvent(new CustomEvent('value-change', { detail: { value: '{\n  =\n}' } }));
    vi.runOnlyPendingTimers();
    expect(state.textContent).toContain('line 2, column 3');
});

it('coalesces invalid drafts while committing valid data without delay', () => {
    vi.useFakeTimers();
    const update = vi.fn();
    const [editor, state] = sourceView({ label: 'Data' }, '{}', update);
    const change = (value: string) => editor.dispatchEvent(new CustomEvent('value-change', { detail: { value } }));
    change('{');
    change('{\n');
    expect(update).toHaveBeenLastCalledWith('{\n');
    expect(state.textContent).toBe('');
    vi.runOnlyPendingTimers();
    expect(state.textContent).toContain('line 2');
    change('{');
    change('{}');
    expect(update).toHaveBeenLastCalledWith('{}', {});
    vi.runOnlyPendingTimers();
    expect(state.textContent).toBe('');
});
