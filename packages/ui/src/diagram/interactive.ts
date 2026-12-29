import { attachDiagramEditor, diagramConnect, diagramResize, diagramTouch, type DiagramEditor, type DiagramEditorOptions } from './editor';

/** Only the interactive element needs the controller and editing tools. */
export function mount(host: HTMLElement, editor: DiagramEditor, options: DiagramEditorOptions) {
    return attachDiagramEditor(host, editor, {
        ...options,
        tools: options.tools ?? [diagramTouch(), diagramConnect(), diagramResize()],
    });
}
