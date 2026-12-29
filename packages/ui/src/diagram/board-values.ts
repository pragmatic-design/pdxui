export function validImage(src: unknown): src is string {
    return typeof src === 'string' && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(src);
}

export function inkPoints(data: unknown): string {
    if (typeof data !== 'string') throw new TypeError('ink.points.missing');
    const points: unknown = JSON.parse(data);
    if (!Array.isArray(points) || points.length < 4 || points.length % 2 || !points.every(Number.isFinite)) {
        throw new TypeError('ink.points.invalid');
    }
    return points.join(' ');
}
