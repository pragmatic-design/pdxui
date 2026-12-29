// Consume whole attributes so quoted examples inside a title cannot supply bindings.
export const QUOTED_ATTRIBUTE = /\s([^\s=<>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

export function attributeValue(tag: string, name: string): string | null {
    for (const attr of tag.matchAll(QUOTED_ATTRIBUTE)) {
        if (attr[1] === name) return attr[2] ?? attr[3];
    }
    return null;
}
