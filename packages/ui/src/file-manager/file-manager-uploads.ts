import { prefetchModule } from '../shared/lazy-tags';

// Warm the batch module only on intent. The actual operation also awaits the
// import, so a drop before idle time works and a load failure reaches the store.
export const loadBatch = () => import('./file-manager-batch');
export const prepareUpload = () => prefetchModule(loadBatch);

/** The files chosen in the system's picker; the input is emptied, so the same file chosen again is a change too. */
export function takeFiles(e: Event): File[] {
    const input = e.target as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = '';
    return files;
}

/** The files a drag carries, or none: a drag of text or of a link is not an upload. */
export const carriesFiles = (e: DragEvent): boolean => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');

export interface FileDropHost {
    /** The files' area: anywhere on it takes a drop. */
    area: HTMLElement;
    /** Whether the folder shown takes files now. */
    accepts: () => boolean;
    /** Files are over the area, and the folder takes them; false when they leave or drop. */
    marking: (over: boolean) => void;
    upload: (files: File[]) => void;
}

/** Files dragged from the system onto `host.area` are uploaded; the returned function takes the listeners off. */
export function dropFiles(host: FileDropHost): () => void {
    const { area } = host;
    function onDragOver(e: DragEvent): void {
        if (!carriesFiles(e) || !host.accepts()) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
        if (e.type === 'dragenter') prepareUpload();
        host.marking(true);
    }
    function onDragLeave(e: DragEvent): void {
        if (!area.contains(e.relatedTarget as Node | null)) host.marking(false);
    }
    function onDrop(e: DragEvent): void {
        host.marking(false);
        if (!carriesFiles(e) || !host.accepts()) return;
        e.preventDefault();
        host.upload([...(e.dataTransfer?.files ?? [])]);
    }
    area.addEventListener('dragenter', onDragOver);
    area.addEventListener('dragover', onDragOver);
    area.addEventListener('dragleave', onDragLeave);
    area.addEventListener('drop', onDrop);
    return () => {
        area.removeEventListener('dragenter', onDragOver);
        area.removeEventListener('dragover', onDragOver);
        area.removeEventListener('dragleave', onDragLeave);
        area.removeEventListener('drop', onDrop);
    };
}
