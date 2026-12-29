import type { ShareLinkChannel } from '@pdxui/core';
import { mark, shareIcons } from './share-icons';

const extra = {
    instagram: { name: 'Instagram', svg: mark('M8 2h8q6 0 6 6v8q0 6-6 6H8q-6 0-6-6V8q0-6 6-6m0 2q-4 0-4 4v8q0 4 4 4h8q4 0 4-4V8q0-4-4-4zm4 3a5 5 0 1 1 0 10 5 5 0 1 1 0-10m0 2a3 3 0 1 0 0 6 3 3 0 1 0 0-6m5-4a1.4 1.4 0 1 1 0 2.8A1.4 1.4 0 1 1 17 5') },
    youtube: { name: 'YouTube', svg: mark('M5 5h14q4 0 4 4v6q0 4-4 4H5q-4 0-4-4V9q0-4 4-4m5 3v8l7-4z') },
    tiktok: { name: 'TikTok', svg: mark('M13 2h4a5 5 0 0 0 5 5v4a9 9 0 0 1-5-2v6a7 7 0 1 1-7-7v4a3 3 0 1 0 3 3z') },
    github: { name: 'GitHub', svg: mark('M12 2a10 10 0 0 0-3 19.5V19c-3 1-3-1-4-2l1-1q1 2 3 1l1-1Q3 14 6 9L5 5l4 2h6l4-2-1 4q3 5-4 7l1 2v3.5A10 10 0 0 0 12 2') },
};

export type ProfileNetwork = Exclude<ShareLinkChannel, 'email'> | keyof typeof extra;
export interface SocialProfile {
    network: ProfileNetwork;
    url: string;
    /** Localized accessible name, useful for multiple accounts on the same network. */
    label?: string;
}

/** Profile URLs are public addresses supplied by the publisher, never share intents or login endpoints. */
export function socialProfiles(profiles: readonly SocialProfile[]) {
    const seen = new Set<string>();
    return profiles.flatMap(({ network, url, label }) => {
        const icon = Object.hasOwn(extra, network) ? extra[network as keyof typeof extra]
            : Object.hasOwn(shareIcons, network) ? shareIcons[network as ShareLinkChannel] : undefined;
        if (!icon?.name || typeof url !== 'string' || !/^https:\/\/[^/\\]/i.test(url) || /[\r\n\t\\]/.test(url)) return [];
        let address: URL;
        try {
            address = new URL(url);
        } catch {
            // Skip an incomplete CMS link without hiding the other profiles.
            return [];
        }
        if (address.username || address.password || seen.has(address.href)) return [];
        seen.add(address.href);
        return [{ url: address.href, name: icon.name, label: label || icon.name, svg: icon.svg }];
    });
}
