import type { VideoClip } from '../video-player/playback';

/** An application-owned encoder. A local file need never leave the browser. */
export type VideoExporter = (clip: VideoClip & { source: Blob | string }, signal: AbortSignal) => Promise<Blob>;
