// Includes the viewBox, zoom, nested groups, scrolling and CSS scaling.
export function svgPoint(root: SVGGraphicsElement, e: MouseEvent, inverse = root.getScreenCTM()?.inverse()) {
    if (!inverse) return;
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(inverse);
    if (Number.isFinite(point.x) && Number.isFinite(point.y)) return point;
}
