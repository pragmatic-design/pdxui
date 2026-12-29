import { drawFrame, drawingScene, type DrawingLine, type DrawingLink, type DrawingNode, type DrawingScene } from './scene';

/** Bind existing groups with data-node and paths with data-link. Leave labels, shapes and markers to the caller. */
export function drawSvg(
    root: SVGGraphicsElement,
    nodes: readonly DrawingNode[],
    links: readonly DrawingLink[] = [],
    positionLabel?: (line: DrawingLine) => void,
): DrawingScene {
    const groups = new Map(Array.from(root.querySelectorAll<SVGGElement>('g[data-node]'), el => [el.dataset.node!, el]));
    const paths = new Map(Array.from(root.querySelectorAll<SVGPathElement>('path[data-link]'), el => [el.dataset.link!, el]));
    for (const { id } of nodes) if (!groups.has(id)) throw new RangeError('PDX_DRAWING_MISSING_SVG_NODE: ' + id);
    for (const { id } of links) if (!paths.has(id)) throw new RangeError('PDX_DRAWING_MISSING_SVG_LINK: ' + id);
    return svgScene(groups, paths, nodes, links, positionLabel, drawFrame);
}

function update(element: SVGElement, name: string, value: string) {
    if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

export function translate(element: SVGElement, x: number, y: number) {
    update(element, 'transform', 'translate(' + x + ' ' + y + ')');
}

export function drawLine(path: SVGPathElement, { start, end }: DrawingLine) {
    const route = path.getAttribute('data-route');
    const move = 'M' + start.x + ' ' + start.y;
    if (route === 'orthogonal') update(path, 'd', move + 'H' + (start.x + end.x) / 2 + 'V' + end.y + 'H' + end.x);
    else if (route === 'vertical') update(path, 'd', move + 'V' + (start.y + end.y) / 2 + 'H' + end.x + 'V' + end.y);
    else if (route === 'curve') {
        const x = (start.x + end.x) / 2;
        const y = (start.y + end.y) / 2;
        const controls = Math.abs(start.x - end.x) >= Math.abs(start.y - end.y)
            ? x + ' ' + start.y + ' ' + x + ' ' + end.y
            : start.x + ' ' + y + ' ' + end.x + ' ' + y;
        update(path, 'd', move + 'C' + controls + ' ' + end.x + ' ' + end.y);
    } else update(path, 'd', move + 'L' + end.x + ' ' + end.y);
}

/** Bind the already indexed SVG elements of a custom drawing or a generated diagram. */
export function svgScene(
    groups: Map<string, SVGGElement>,
    paths: Map<string, SVGPathElement>,
    nodes: readonly DrawingNode[],
    links: readonly DrawingLink[],
    positionLabel?: (line: DrawingLine) => void,
    create: typeof drawFrame = drawingScene,
): DrawingScene {
    function place({ id, x, y }: DrawingNode): void {
        translate(groups.get(id)!, x, y);
    }
    function connect(line: DrawingLine): void {
        drawLine(paths.get(line.id)!, line);
        positionLabel?.(line);
    }
    const scene = create(nodes, links, change => {
        change.nodes.forEach(place);
        change.links.forEach(connect);
    });
    for (const n of nodes) place(n);
    for (const l of links) connect(scene.link(l.id));
    return scene;
}
