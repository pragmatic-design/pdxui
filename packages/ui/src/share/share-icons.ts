import type { ShareChannel } from '@pdxui/core';
import copy from '../icon/pragmatic/copy';
import email from '../icon/pragmatic/mail';
import native from '../icon/pragmatic/share-2';
import whatsapp from '../icon/pragmatic/message-circle';

// Fixed local artwork only. No user text or external image URL enters the SVG.
export const mark = (path: string) => '<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path d="' + path + '"/></svg>';

export const shareIcons: Record<ShareChannel, { name?: string; svg: string }> = {
    native: { svg: native },
    copy: { svg: copy },
    email: { svg: email },
    whatsapp: { name: 'WhatsApp', svg: whatsapp },
    telegram: { name: 'Telegram', svg: mark('M2 11 22 3l-4 18-7-5-3 3v-5l10-8-12 7z') },
    bluesky: { name: 'Bluesky', svg: mark('M12 11C8 3 2 1 2 5l1 7 5 1c-8 1 1 15 4 4 3 11 12-3 4-4l5-1 1-7c0-4-6-2-10 6') },
    mastodon: { name: 'Mastodon', svg: mark('M3 19V5l3-2h12l3 2v13h-4V8l-4 8h-2L7 8v11l6 1v2H7z') },
    threads: { name: 'Threads', svg: mark('M20 9h-2C16 1 5 2 5 12c0 11 14 10 14 4 0-5-9-5-9-2 0 2 4 2 4-2 0-3-3-4-5-2L8 9c4-5 8-1 8 2 8 2 6 11-4 11C0 22 0 2 12 2q7 0 8 7') },
    reddit: { name: 'Reddit', svg: mark('M11 8l2-6 6 1v3h-3V5l-2-1-1 4 6 2c5-3 5 4 2 4 0 9-18 9-18 0-3 0-3-7 2-4zm-4 5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0m7 0a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0m-6 3q4 5 8 0-4 2-8 0') },
    pinterest: { name: 'Pinterest', svg: mark('M8 22l2-10c-2-5 5-7 3-1-3 8 6 5 5-2C17 1 3 5 7 13l-2 1C-2 3 19-4 21 9c0 7-5 11-10 8l-2 5z') },
    tumblr: { name: 'Tumblr', svg: mark('M10 2h4v5h5v4h-5v5q0 3 5 1v4Q9 24 9 16v-5H6V8q4-1 4-6') },
    line: { name: 'LINE', svg: mark('M12 3C0 3-2 16 10 18v4C29 13 23 3 12 3M6 9v4h3v-1H7V9zm4 0v4h1V9zm2 0v4h1v-2l2 2V9h-1v2zm4 0v4h3v-1h-2v-2h2V9z') },
    hackernews: { name: 'Hacker News', svg: mark('M3 3v18h18V3zm3 3h3l3 5 3-5h3l-5 8v4h-2v-4z') },
    linkedin: { name: 'LinkedIn', svg: mark('M3 9h4v12H3zm2-6a2 2 0 1 1 0 4 2 2 0 1 1 0-4zm5 6h3.8v1.7c2.5-3.4 8.2-2.5 8.2 3.2V21h-4v-6.3c0-3.8-4-3.7-4 .2V21h-4z') },
    facebook: { name: 'Facebook', svg: mark('M14 22V13h3l.6-4H14V7c0-1.1.4-1.6 1.8-1.6H18V2.2L15.1 2C11.6 2 10 3.8 10 7v2H7v4h3v9z') },
    x: { name: 'X', svg: mark('M2 3h6.2l5.2 7 6.1-7h2.3l-7.3 8.4L22 21h-6.2l-5.7-7.5L3.7 21H1.5l7.5-9L2 3zm3.3 1.6L16.6 19.4h2.1L7.4 4.6z') },
};
