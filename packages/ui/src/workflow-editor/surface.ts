import { message } from './workflow-editor-strings';
import { attachDiagramEditor, diagramConnect, diagramResize, diagramTouch, type DiagramEditorOptions, type DiagramTool } from '../diagram/editor';
import { revealDiagramNode } from '../diagram/camera';
import type { WorkflowEditor } from '../diagram/authoring';

export function mount(canvas: HTMLElement, editor: WorkflowEditor, options: DiagramEditorOptions) {
    const tools = options.tools ?? [diagramTouch(), diagramConnect({
        role: (node, port) => node.shape === 'frame' ? false : port.id === 'in' ? 'input' : port.id === 'out' ? 'output' : 'both',
        label: (node, port, role) => node.label + ' · ' + (port.label || (node.ports?.length ? port.id : message(role))),
    }), diagramResize()];
    // The surface already tracks edits, selection and history. Rebuilding it loses the camera.
    let reveal: (id: string) => void;
    const remember: DiagramTool = ({ view }) => {
        reveal = id => revealDiagramNode(view, id);
        return () => { reveal = () => undefined; };
    };
    const surface = attachDiagramEditor(canvas, editor.diagram, { ...options, tools: [...tools, remember] });
    return Object.assign(surface, { reveal: (id: string) => reveal(id) });
}
