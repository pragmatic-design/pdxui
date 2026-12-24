// Plan a controlled application pilot. The upstream keyed benchmark keeps its own driver.
// node scripts/bench-jfb/pilot.mjs 42871 > pilot.json
import { pathToFileURL } from 'node:url';

const stacks = ['pdx', 'vanillajs', 'svelte', 'solid', 'vue', 'lit', 'react'];
const scenarios = ['form-search', 'overlays', 'grid-sort', 'session'];

export function pilot(seed) {
    if (!Number.isSafeInteger(seed) || seed < 1 || seed > 0xffffffff) throw new RangeError('Give a nonzero uint32 seed');
    let state = seed;
    function shuffle(items) {
        const a = [...items];
        for (let i = a.length - 1; i > 0; i--) {
            state ^= state << 13;
            state ^= state >>> 17;
            state ^= state << 5;
            const j = Math.floor(((state >>> 0) / 2 ** 32) * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    // Williams design for seven treatments. Reverse the seven rotations as well,
    // so each ordered pair occurs twice in adjacent positions within each stratum.
    const blocks = [];
    for (const scenario of scenarios) {
        for (const cache of ['cold', 'warm']) {
            const labels = shuffle(stacks);
            for (let i = 0; i < labels.length; i++) {
                const order = [0, 1, 6, 2, 5, 3, 4].map(n => labels[(n + i) % labels.length]);
                blocks.push({ scenario, cache, order }, { scenario, cache, order: [...order].reverse() });
            }
        }
    }
    return {
        stage: 'pilot', seed,
        sessions: shuffle(blocks).map((block, i) => ({ session: i + 1, ...block })),
    };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    console.log(JSON.stringify(pilot(Number(process.argv[2])), null, 2));
}
