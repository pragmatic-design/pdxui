// A block a consumer writes among a component's children (#1957): `@if`, `@for`, `@switch`, `@await`,
// `@defer`… is two markers and what it draws between them. Projected node by node, its markers had no
// `slot=` and went to the default slot — or were dropped where there is none — while the elements it
// had drawn went each to the slot it names: the block drew its next branch next to its markers, in the
// wrong place or nowhere, and took away only what lay between them.
//
// The compiler hands such a block to `slotted()`, and the projection takes it as one unit: in the slot
// its first element names (none: the default slot); one that has drawn no element yet, or names a slot
// the component does not have, waits in a fragment of its own, drawn nowhere. When it draws,
// `placePartNode` asks `routeBlock` where to: a unit with nothing drawn moves first to the slot its new
// nodes name. A slot that received nodes is not removed from such a host but left as a comment, the
// place a unit drawn later goes. An app that writes no such block carries none of this.

import type { PdxElement } from './element';
import { setBlockProjection, type FoundBlock, type Unit } from './slots';
import { setBlockRouter, countRoutedBlocks, placePartNode } from '../renderer/part-nodes';

/** Where each host keeps its units' places: a slot's anchor by name ('' the default), and the waiting room. */
interface HostBlocks {
    units: Unit[];
    anchors: Map<string, Node>;
    waiting: DocumentFragment;
    /** The mount that held them is destroyed: nothing routes here any more, the light children go back. */
    done: boolean;
}

/** A block handed to `slotted()`, by its first node: its last. */
const endOf = new WeakMap<Node, Node>();
/** The last node of every block handed to `slotted()`, the nested ones included. */
const slottedEnds = new WeakSet<Node>();
/** A host's units, by their first node. */
const unitByStart = new WeakMap<Node, Unit>();
const hostBlocks = new WeakMap<PdxElement, HostBlocks>();

/**
 * The slot `nodes` are for: their first element's `slot=`, '' for the default — which text that is not
 * only white space is for too (`@if (busy) { Saving… }` in a button); undefined when they hold neither.
 */
function slotOf(nodes: Iterable<Node>): string | undefined {
    let text = false;
    for (const n of nodes) {
        if (n.nodeType === 1) return (n as Element).getAttribute('slot') ?? '';
        if (n.nodeType === 3 && (n as Text).data.trim() !== '') text = true;
    }
    return text ? '' : undefined;
}

/** The nodes from `start` to `end`, both included, as they stand now. */
function rangeOf(unit: Unit): Node[] {
    const out: Node[] = [unit.start];
    for (let n = unit.start; n !== unit.end && n.nextSibling; ) out.push(n = n.nextSibling);
    return out;
}

/**
 * The host's captured `children` in their order, each block handed to `slotted()` among them as one
 * unit with the nodes it holds, its `slot` the one its first element names (null: none drawn yet); the
 * other nodes are projected one by one.
 */
function takeBlocks(host: PdxElement, children: Node[]): (Node | FoundBlock)[] {
    const items: (Node | FoundBlock)[] = [];
    for (let i = 0; i < children.length; i++) {
        const end = endOf.get(children[i]);
        const j = end ? children.indexOf(end, i) : -1;
        if (!end || j < 0) { items.push(children[i]); continue; }
        const nodes = children.slice(i, j + 1);
        items.push({ unit: { host, start: children[i], end, slot: slotOf(nodes) ?? null }, nodes });
        i = j;
    }
    return items;
}

/** This host's places for its units, made the first time a mount of it has one. */
function blocksOf(host: PdxElement): HostBlocks {
    let blocks = hostBlocks.get(host);
    if (!blocks || blocks.done) {
        const made: HostBlocks = { units: [], anchors: new Map(), waiting: (host.ownerDocument ?? document).createDocumentFragment(), done: false };
        hostBlocks.set(host, made);
        // Kept past the dispose, which runs before a destroying disconnect puts the light children back.
        host._disposers.push(() => { made.done = true; countRoutedBlocks(-made.units.length); });
        blocks = made;
    }
    return blocks;
}

/**
 * Hold `found` for `host`, once the projection has placed in its slot each one whose `unit.slot` it set:
 * the others, with nothing drawn or for a slot the host does not have, wait. `anchors` are the host's
 * slots by name, each the slot itself while it is empty, or the comment left where it was.
 */
function holdBlocks(host: PdxElement, found: FoundBlock[], anchors: Map<string, Node>): void {
    const blocks = blocksOf(host);
    for (const [name, anchor] of anchors) blocks.anchors.set(name, anchor);
    for (const { unit, nodes } of found) {
        blocks.units.push(unit);
        unitByStart.set(unit.start, unit);
        countRoutedBlocks(1);
        if (unit.slot === null || !anchors.has(unit.slot)) moveUnit(blocks, unit, nodes, undefined);
    }
}

/** Move a unit's `nodes` to the slot `name`, or to the waiting room when there is no such slot. */
function moveUnit(blocks: HostBlocks, unit: Unit, nodes: readonly Node[], name: string | undefined): void {
    let anchor = name === undefined ? undefined : blocks.anchors.get(name);
    if (anchor && anchor.nodeType === 1) {
        // An empty <slot>, filled now: it gives way to the comment that marks its place, as a slot
        // filled at the mount does.
        const mark = (anchor.ownerDocument ?? document).createComment(name ? `slot:${name}` : 'slot');
        anchor.parentNode!.replaceChild(mark, anchor);
        blocks.anchors.set(name!, mark);
        anchor = mark;
    }
    if (anchor && anchor.parentNode) {
        for (const n of nodes) placePartNode(anchor.parentNode, n, anchor);
        unit.slot = name!;
    } else {
        for (const n of nodes) blocks.waiting.appendChild(n);
        unit.slot = null;
    }
}

/**
 * The unit `end` closes, or the one it lies in: a block nested in a unit (`@if (a) { @if (b) { … } }`),
 * drawn again each time the unit opens, has its markers among the unit's nodes.
 */
function unitOf(end: Node): Unit | undefined {
    for (let n: Node | null = end; n; n = n.previousSibling) {
        const unit = unitByStart.get(n);
        if (unit) return unit;
    }
    return undefined;
}

/**
 * The parent `nodes` go into before `before`, a block's end marker: the unit it is, or lies in, moved
 * first to the slot they name when it holds no element and is not there yet (part-nodes.ts asks).
 */
function routeBlock(parent: Node, nodes: readonly Node[], before: Node): Node {
    if (!slottedEnds.has(before)) return parent;
    const unit = unitOf(before);
    const blocks = unit && hostBlocks.get(unit.host);
    if (!unit || !blocks || blocks.done) return parent;
    const name = slotOf(nodes);
    if (name === undefined || name === unit.slot) return parent;
    const range = rangeOf(unit);
    // An element drawn is still there: the unit stays with it, its nodes go where it is. A block with
    // no start marker (`deferWhen`'s) cannot tell, and moves only from the waiting room.
    if (slotOf(range) !== undefined || (unit.start === unit.end && unit.slot !== null)) return parent;
    moveUnit(blocks, unit, range, name);
    return before.parentNode ?? parent;
}

/**
 * The nodes a destroying disconnect puts back as the host's children, in order: `kept`, the light
 * children still in it, with each unit's whole range in place of its start marker, and the units that
 * waited at the end. Its markers alone would leave what the block drew behind.
 */
function restoreBlocks(host: PdxElement, kept: Node[]): Node[] {
    const blocks = hostBlocks.get(host);
    if (!blocks) return kept;
    hostBlocks.delete(host);
    const ranges = new Map(blocks.units.map((u) => [u.start, rangeOf(u)] as const));
    const inUnits = new Set<Node>();
    for (const range of ranges.values()) for (const n of range) inUnits.add(n);
    const out: Node[] = [];
    for (const n of kept) {
        const range = ranges.get(n);
        if (range) out.push(...range);
        else if (!inUnits.has(n)) out.push(n);
    }
    for (const u of blocks.units) if (u.slot === null) out.push(...ranges.get(u.start)!);
    return out;
}

let installed = false;

/**
 * A block the compiler writes among a component's children: projected as one unit, into the slot its
 * elements name, and moved there when it draws later (#1957). Returns `block` as it is.
 */
export function slotted<T extends Node>(block: T): T {
    if (!installed) {
        installed = true;
        setBlockProjection({ take: takeBlocks, hold: holdBlocks, restore: restoreBlocks });
        setBlockRouter(routeBlock);
    }
    const first = block.firstChild;
    const last = block.lastChild;
    // A fragment from its start marker to its end one, or a block with an end marker only.
    if (block.nodeType === 11 && first && last && last.nodeType === 8 && (first.nodeType === 8 || first === last)) {
        endOf.set(first, last);
        slottedEnds.add(last);
    }
    return block;
}
