// The lightbox images on the page, for the gallery a `lightboxGroup` makes (#1612).
//
// A gallery spans instances: the image clicked pages through the others of its group. Each image with
// a lightbox joins this set while it is mounted, and the one clicked reads its group from here, in
// document order — not by querying the document, which finds nothing for an element in a shadow root
// and anything that happens to match.

const images = new Set<HTMLElement>();

/** Join the set; the return leaves it. */
export function joinLightboxImages(host: HTMLElement): () => void {
    images.add(host);
    return () => { images.delete(host); };
}

/**
 * The rendered images `keep` accepts, in document order. An image the reader cannot see — in a hidden
 * tab, a closed panel, a `hidden` section — is not one to page to.
 */
export function lightboxImages<T extends HTMLElement>(keep: (host: T) => boolean): T[] {
    return ([...images] as T[])
        .filter((h) => h.isConnected && h.checkVisibility() && keep(h))
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
}
