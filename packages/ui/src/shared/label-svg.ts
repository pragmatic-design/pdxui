/** Measure a vector label in millimetres without rounding the individual modules. */
export function labelWidth(units: number, mm: number, fallback: number): number {
    return Number((units * (Number.isFinite(mm) && mm > 0 ? mm : fallback)).toFixed(4));
}

/** Export without changing the responsive preview or retaining its print-only CSS. */
export function labelSvg(drawing: SVGSVGElement, width: number, height: number): string {
    const svg = drawing.cloneNode(true) as SVGSVGElement;
    svg.removeAttribute('style');
    svg.setAttribute('width', width + 'mm');
    svg.setAttribute('height', Number(height.toFixed(4)) + 'mm');
    svg.setAttribute('xml:space', 'preserve');
    return new XMLSerializer().serializeToString(svg);
}
