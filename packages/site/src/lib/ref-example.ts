import type { CemDecl, CemMember } from './manifest';

/** Compile-time type imports bring the library's tag augmentation into a standalone .pdx file. */
export function refExample(decl: CemDecl) {
    const tag = decl.tagName;
    const methods = (decl.members ?? []).filter(m => m.kind === 'method');
    const fields = (decl.members ?? []).filter(m => m.kind === 'field');
    const read = fields.find(m => m.readonly) ?? fields.find(m => /^(value|open|selected|checked|date)$/.test(m.name)) ?? fields[0];
    const activate = methods.find(m => m.name === 'click');
    // Declaration order often puts a destructive command first. Prefer a query
    // or a navigation example. A read of the current model is also useful.
    const method = activate
        ?? methods.find(m => /^(get[A-Z]|is[A-Z])/.test(m.name) && !m.parameters?.length)
        ?? methods.find(m => /^(focus|focusView|focusInput|focusEditor|selectStop|selectTask|reveal)$/.test(m.name))
        ?? methods.find(m => /^(show|fit|load|next|nextChange|toSvg|whenReady|source|expandAll|openCatalog|zoomIn)$/.test(m.name));
    const args = method && method.parameters?.length !== 0;
    const lines = [
        '<' + tag + ' :ref="control"' + (activate ? ' @click="handleClick($event)"' : '') + '></' + tag + '>',
        '',
        "import type {} from '" + decl.package + '/' + (tag === 'pdx-icon' ? 'icon/pdx-icon' : tag.slice(4)) + "';",
        "type Control = HTMLElementTagNameMap['" + tag + "'];",
        'let control = $signal<Control | null>(null);',
        '',
    ];
    if (method) {
        const name = method.name;
        lines.push('function run(' + (args ? "...args: Parameters<Control['" + name + "']>" : '') + ') {',
            '  return control?.' + name + '(' + (args ? '...args' : '') + ');', '}');
    } else {
        lines.push('function read() {', '  return control?.' + (read?.name ?? 'isConnected') + ';', '}');
    }
    if (activate) {
        lines.push('', 'function handleClick(event: MouseEvent) {', '  console.log(event.currentTarget);', '}',
            '', '// Alternative to @click. Assign one handler to the DOM property.',
            'function bindClick(element: Control) {', '  element.onclick = handleClick;',
            '  return () => { if (element.onclick === handleClick) element.onclick = null; };', '}',
            '', '// Alternatively, register an independent listener.',
            'function listen(element: Control) {', "  element.addEventListener('click', handleClick);",
            "  return () => element.removeEventListener('click', handleClick);", '}');
    }
    return lines.join('\n');
}

export function parameters(method: CemMember) {
    return method.parameters?.map(p => p.name + (p.optional ? '?' : '') + ': ' + (p.type?.text || 'unknown')).join(', ');
}
