/**
 * Match Ctrl or Cmd and a key on a bubbling keydown, without taking ownership.
 * Check availability first, then preventDefault to claim the shortcut for the
 * nearest scope. Set insideEditor only for a shortcut owned by the active
 * editor or dialog, such as closing the palette from its own search field.
 */
export function matchesPrimaryShortcut(event: KeyboardEvent, key: string, insideEditor = false): boolean {
    return event.key === key && acceptsPrimaryShortcut(event, insideEditor);
}

function acceptsPrimaryShortcut(event: KeyboardEvent, insideEditor: boolean): boolean {
    if (event.defaultPrevented || event.repeat || event.isComposing || event.keyCode === 229
        || event.altKey || event.shiftKey || event.ctrlKey === event.metaKey) return false;
    return insideEditor || !event.composedPath().some(node => node instanceof HTMLElement &&
        (node.isContentEditable || node.matches('input:not([type=checkbox],[type=radio]), textarea, select, [role=textbox], [role=searchbox], [role=combobox], dialog[open], [aria-modal=true]')));
}

/**
 * Run the only enabled command matching Ctrl or Cmd and its `primaryKey`.
 * Call from a panel's bubbling keydown with its current commands. The key is
 * KeyboardEvent.key, e.g. 'Enter' or 'j'. Display labels never register keys.
 * Returns true after claiming the event. An ambiguous key stays unclaimed.
 */
export function runCommandShortcut(
    event: KeyboardEvent,
    commands: readonly { primaryKey?: string; disabled?: boolean; action?: () => void }[],
): boolean {
    if (!acceptsPrimaryShortcut(event, false)) return false;
    let match: typeof commands[number] | undefined;
    for (const command of commands) {
        if (command.primaryKey !== event.key || command.disabled || !command.action) continue;
        if (match) return false;
        match = command;
    }
    if (!match?.action) return false;
    event.preventDefault();
    match.action();
    return true;
}
