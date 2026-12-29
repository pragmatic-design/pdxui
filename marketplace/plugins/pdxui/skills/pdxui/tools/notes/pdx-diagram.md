Pass an object or a function to `diagramConnect({ appearance })`. A function
can read your toolbar settings for the next connection. Choose a `route` of
`straight`, `orthogonal`, `vertical` or `curve`, a `stroke` of `solid`, `dashed`
or `dotted`, and an `arrow` of `none`, `start`, `end` or `both`. A curved link
uses a cubic Bézier. The same renderer keeps the label centred during drag,
undo and restore. Use the same tool on a whiteboard or workflow editor.

Use `:graph` with a versioned document or JSON for read-only rendering. Pass `:editor` from `createDiagramEditor` in `@pdxui/ui/diagram/editor` for editing. It takes precedence over `graph`. Retain the editor when toggling preview so undo survives. The default tools enable touch, resizing and ports. Choose `pdx-org-chart` for automatic layout of reporting lines.

For an approval history, import `compileWorkflow` and `replayWorkflow` from `@pdxui/ui/diagram/workflow`. Compile the saved diagram once, check `plan.issues`, then call `replayWorkflow(plan, events, count)` to inspect the first `count` events. Keep the original link IDs in `via` and a unique ID per event. Re-importing Mermaid generates fresh link IDs. A native review loop needs an exit. Replay reads observations only. Authorize and execute actions in the application.

Pass a `FlowchartTranslate` callback to `readMermaidFlowchart(text, translate)` or `writeMermaidFlowchart(document, direction, translate)` from `@pdxui/ui/diagram/mermaid`. Return `undefined` for the default message. Use `FlowchartError.line` and `.column` for import locations and `WorkflowTraceError.code` and `.index` for replay. Translate the four `diagram-resize` handle keys (`nw`, `ne`, `se`, `sw`) with `{name}`.

Name the ports on a node with fractional coordinates, for example
`{ id: 'south', x: 0.5, y: 1 }`. Put a port on each tip of a diamond or
on the boundary of an ellipse. Set `fromPort` and `toPort` on links.
`diagramConnect({ appearance: { route: 'vertical', stroke: 'dashed', arrow: 'end', label: 'Retry' } })`
sets defaults for new links. The default route is straight. Orthogonal
routes start horizontally, vertical routes start vertically. They bend
at the midpoint and follow live edits. They do not avoid intervening nodes.
Use solid, dotted or dashed strokes. The same document works with Diagram,
Whiteboard and Workflow. A workflow expects forward arrows. Round-trip
styles through `writeDiagram` and `readDiagram`. The Mermaid subset rejects
unsupported styles instead of dropping them. Gantt keeps its own date-based
dependency connectors and does not import the diagram editor.


