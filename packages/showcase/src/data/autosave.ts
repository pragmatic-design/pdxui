// A form that saves itself, field by field.
//
// The form is the page: no Save, each field written after the pause the form gives it
// (`save: onChange`), and what is still pending written on the way out. The queue, the save state
// and the flush live here, not in the page — a whole concern with state and no markup (CD-L1). The page
// keeps what is the entity's own: what a change writes besides the field (`extra`), and what
// follows it (`after`).
//
// The record pages — asset, service, site — use the same queue, and the load before it. They leave
// without asking, which is `saveChanged`; the employee asks, which is `flush`.
import { signal, computed, formField, $t, $d } from '@pdxui/core';
import type { Form, ReadonlySignal } from '@pdxui/core';

type Values = Record<string, unknown>;

/**
 * `R` is the record the page keeps — `Asset`, `Service`, `Employee` — so `read` and `write` take the
 * store's own functions as they are typed. The composable reads it field by field, by name.
 */
export interface AutosaveOptions<R extends object = Values> {
    form: Form<Values>;
    messages: 'assets' | 'services' | 'sites' | 'employees.personal';
    /** Every field the form edits: what leaving compares. */
    fields: string[];
    /** The record as the store holds it now, or undefined when there is none. */
    read(): R | undefined;
    /** Write the whole record, patched. A rejection is a failed save: the state says so. */
    write(record: R): Promise<unknown>;
    /** What a change of `name` writes besides itself — the entity's own rule. Empty by default. */
    extra?(name: string, value: unknown): Values;
    /** What follows a written change, once the store has it. */
    after?(name: string, value: unknown): void;
    /** The form's value as the store keeps it — a number field hands over what its control holds. */
    value?(name: string, raw: unknown): unknown;
}

export type SaveState = 'saving' | 'refused' | 'saved' | '';

export interface Autosave {
    /** Saving…, a value refused (by the rules or the store), saved, or nothing yet. */
    state: ReadonlySignal<SaveState>;
    /** When the last write landed, or null. */
    savedAt: ReadonlySignal<Date | null>;
    statusText(): string;
    savedTitle(): string | null;
    /**
     * The record into the form, when the page opens on it — never after a save, or it would
     * overwrite what is being typed. A list is copied: the form's edits are not the store's.
     */
    load(): void;
    /** Queue one field's write. Never rejects: a failure is the state's to say. */
    saveField(name: string): Promise<void>;
    /**
     * On the way out, without asking: every changed field the rules accept is written, and a refused
     * one stays refused. A transport failure or a newer edit blocks navigation.
     */
    saveChanged(): Promise<boolean>;
    /**
     * On the way out: every changed field is written, and true comes back. When a changed value is
     * one the rules refuse, nothing is written and false comes back — the page asks.
     */
    flush(): Promise<boolean>;
}

/** Whether the form's value is the one the record holds. A list compares by its items. */
function same(stored: unknown, value: unknown): boolean {
    return Array.isArray(stored) ? JSON.stringify(stored) === JSON.stringify(value) : (stored ?? '') === (value ?? '');
}

export function createAutosave<R extends object = Values>(options: AutosaveOptions<R>): Autosave {
    const { form } = options;
    /** The record by field name: the form's fields are the record's own. */
    const byName = (record: R): Values => record as Values;
    const stored = (name: string, raw: unknown): unknown => options.value ? options.value(name, raw) : raw;
    const inflight = signal(0);
    const savedAt = signal<Date | null>(null);
    const failures = new Set<string>();
    const failed = signal(false);
    let revision = 0;

    function clearFailure(name: string) {
        if (failures.delete(name)) failed.set(failures.size > 0);
    }

    /** A value the rules refused, on a field the user has been at: «Not saved» while there is one. */
    const refused = computed(() => Object.keys(form.errors()).some(name => formField(form, name)?.touched()));
    const state = computed<SaveState>(() =>
        inflight() > 0 ? 'saving' : (refused() || failed()) ? 'refused' : savedAt() ? 'saved' : '');

    /**
     * One write at a time, in the order they were asked: each reads the record as the one before it
     * left it. Two in flight would each carry the other's field as it was before, and the second
     * would undo the first.
     */
    let queue: Promise<void> = Promise.resolve();
    function saveField(name: string): Promise<void> {
        const owner = revision;
        queue = queue.then(() => owner === revision ? writeField(name, owner) : undefined);
        return queue;
    }

    /** One field to the store, if the rules accept it and it changed. */
    async function writeField(name: string, owner: number): Promise<void> {
        const field = formField(form, name);
        if (!field) return;
        // Touched, so a refusal shows on the field now rather than at the next blur.
        field.onBlur();
        if (field.error()) return;
        const current = options.read();
        const value = stored(name, form.getValues()[name]);
        if (!current || same(byName(current)[name], value)) return clearFailure(name);

        const patch = { [name]: value, ...(options.extra?.(name, value) ?? {}) };
        inflight.set(n => n + 1);
        try {
            // The record with its own fields replaced: the same shape it was read in.
            await options.write({ ...current, ...patch } as R);
            if (owner !== revision) return;
            clearFailure(name);
            savedAt.set(new Date());
        } catch {
            if (owner === revision) {
                failures.add(name);
                failed.set(true);
            }
            return;
        } finally {
            if (owner === revision) inflight.set(n => n - 1);
        }
        options.after?.(name, value);
    }

    // The save's promise goes back to the form, which keeps one save per field in flight and sends
    // the newest value next (#279); the queue above still orders writes across fields.
    form.onFieldSave(name => saveField(name));

    function load(): void {
        revision++;
        failures.clear();
        failed.set(false);
        inflight.set(0);
        savedAt.set(null);
        const read = options.read();
        if (!read) return;
        const record = byName(read);
        const values: Values = {};
        for (const name of options.fields) {
            const v = record[name];
            values[name] = Array.isArray(v) ? [...v] : v;
        }
        form.reset(values);
    }

    /** The fields whose value in the form is not the one the record holds. */
    function changedFields(read: R): string[] {
        const record = byName(read);
        const values = form.getValues();
        return options.fields.filter(name => !same(record[name], stored(name, values[name])));
    }

    async function drain(strict: boolean): Promise<boolean> {
        const owner = revision;
        // A pending write can make a revert dirty. Compare against its result.
        await queue;
        if (owner !== revision) return false;
        const record = options.read();
        if (!record) return true;
        const changed = changedFields(record);
        for (const name of failures) if (!changed.includes(name)) clearFailure(name);
        const invalid = (name: string) => !!formField(form, name)?.error();
        if (strict) {
            for (const name of changed) formField(form, name)?.onBlur();
            if (changed.some(invalid)) return false;
        }
        for (const name of changed) {
            await saveField(name);
            if (owner !== revision) return false;
        }
        const latest = options.read();
        return !!latest && !failed() && changedFields(latest).every(name => !strict && invalid(name));
    }

    const prefix = options.messages + '.';
    return {
        state, savedAt, load, saveField,
        saveChanged: () => drain(false),
        flush: () => drain(true),
        statusText() {
            const status = state();
            return status ? $t(prefix + (status === 'refused' ? 'notSaved' : status)) : '';
        },
        savedTitle() {
            const date = savedAt();
            return date ? $t(prefix + 'savedAt', { time: $d(date, { timeStyle: 'medium' }) }) : null;
        },
    };
}
