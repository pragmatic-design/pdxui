import { createKnowledgeGraph } from '@pdxui/ui/knowledge-graph/model';

// Use exactly the same topology for the planar and spatial views.
export function createArchive() {
  const size = 10000;
  const jumps = [1, 3, 7, 23, 37, 97, 217, 541, 907, 2713];
  const next = createKnowledgeGraph({
    nodes: Array.from({ length: size }, (_, i) => ({ id: String(i), label: 'Memory ' + i, group: 'Session ' + (i % 41) })),
    links: Array.from({ length: size * jumps.length }, (_, i) => ({
      id: 'r' + i, from: String(i % size), to: String((i + jumps[Math.floor(i / size)]) % size),
      kind: i < size ? 'provenance' : 'link',
    })),
  });
  next.select('0');
  return next;
}
