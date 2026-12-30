export const componentRequestUrl = 'https://github.com/pragmatic-design/pdxui/issues/new?template=feature_request.yml&package=new%20component';

/** Match a printed name, a tag pasted from a template or a CLI identifier. */
export function lookupKey(value: string): string {
    return value.toLowerCase().replace(/^\s*<?pdx-/, '').replace(/[^a-z0-9]/g, '');
}

const acronyms: Record<string, string> = { otp: 'OTP', qr: 'QR', pdf: 'PDF', json: 'JSON', '3d': '3D' };

export function componentLabel(tag: string): string {
    return tag.slice(4).split('-').map(word => acronyms[word] || word[0].toUpperCase() + word.slice(1)).join(' ');
}
