// Where a "late" $signal is declared in the setup body.
//
// A signal whose initial value reads a top-level local of the script cannot be declared before the
// body, where the other signals go: the local is declared there. Emitted after the WHOLE body, a
// top-level statement written after it, and reading it, would run in its temporal dead zone.
// A snapshot must follow both the declarations it reads and the preceding
// statements in the script. Those statements can mutate an earlier local.
//
// A late $derived is placed the same way: emitted after the whole body, a top-level `effect()` that
// read it would throw `Cannot access '<name>' before initialization`.

import ts from 'typescript';
import { parseTs } from './parse-ts';
import { isRead, scopeOf } from './free-names';

interface LateSignal {
    name: string;
    initialExpr: string;
    /**
     * Where it goes when it reads nothing the body declares: the end of the body (a late signal, whose
     * locals are declared only in nested scopes) or its start (a derived after the before-body
     * prefix only because an EARLIER one reads a local).
     */
    unplaced?: 'end' | 'start';
    /**
     * The line of the body it was written before, for a derived (#1596): it is declared there, or after
     * the declarations it reads if one of them comes later.
     */
    line?: number;
    /** Body line before which a signal or store took its snapshot. */
    snapshotLine?: number;
}

// Match: an identifier-like run not preceded by an identifier character nor by a `.` that is a
// property access. The last dot of a spread, `...D`, is not one: it reads `D` (#1995). An expression
// reads a name when one of its runs IS that name.
const NAME_RUN = /(?<![\p{ID_Continue}$]|(?<!\.\.)\.)[\p{ID_Continue}$]+/gu;

/**
 * The names of `candidates` that `expr` reads, looked up from the runs of `expr`. Testing every
 * candidate against every expression — with a regex built per pair — made placement O(n²) in the
 * number of declarations: a 500-declaration component took half a second to compile.
 */
function namesRead(expr: string, candidates: { has(name: string): boolean }): string[] {
    return [...new Set(expr.match(NAME_RUN))].filter((n) => candidates.has(n));
}

/**
 * The signals that must wait for the body: those reading a body-local, and — transitively — those
 * reading such a signal. A signal reading a late one and declared before the body would read it in
 * its dead zone.
 */
export function lateSignals<S extends LateSignal>(signals: S[], bodyLocals: Set<string>): Set<string> {
    const late = new Set<string>();
    if (!signals.length || !bodyLocals.size) return late;
    const names = new Set(signals.map(s => s.name));
    const dependents = new Map<string, string[]>();
    const candidates = { has: (name: string) => names.has(name) || bodyLocals.has(name) };
    for (const s of signals) {
        for (const name of namesRead(s.initialExpr, candidates)) {
            if (bodyLocals.has(name)) late.add(s.name);
            else addDependent(dependents, name, s.name);
        }
    }
    // A Set iterator also visits names added during the walk, once each, even in a cycle.
    for (const name of late) {
        for (const child of dependents.get(name) ?? []) late.add(child);
    }
    return late;
}

function addDependent(dependents: Map<string, string[]>, name: string, child: string): void {
    const children = dependents.get(name);
    if (children) children.push(child);
    else dependents.set(name, [child]);
}

/**
 * `decls` in an order where each comes after the ones of `decls` it reads, otherwise as given: a late
 * signal reading a late store, or a store reading a signal, is placed from the offsets of those
 * before it (#1051). A cycle, which no initializer can satisfy, keeps the given order for its members.
 */
export function dependencyOrder<S extends LateSignal>(decls: S[]): S[] {
    if (decls.length < 2) return decls;
    const names = new Set(decls.map(d => d.name));
    const dependents = new Map<string, string[]>();
    const remaining = new Map<string, number>();
    const level = new Map<string, number>();
    for (const d of decls) {
        const deps = namesRead(d.initialExpr, names).filter(name => name !== d.name);
        if (!deps.length) level.set(d.name, 0);
        else remaining.set(d.name, deps.length);
        for (const dep of deps) addDependent(dependents, dep, d.name);
    }
    // Visit ready declarations breadth first. A dependent becomes ready on its last edge.
    for (const [name, depth] of level) {
        for (const child of dependents.get(name) ?? []) {
            const count = remaining.get(child)! - 1;
            remaining.set(child, count);
            if (!count) level.set(child, depth + 1);
        }
    }
    // Group in source order, independent of which dependency became ready first.
    const groups: S[][] = [];
    const blocked: S[] = [];
    for (const d of decls) {
        const depth = level.get(d.name);
        if (depth === undefined) blocked.push(d);
        else (groups[depth] ??= []).push(d);
    }
    return groups.flat().concat(blocked);
}

/** The names a top-level statement declares: variables (destructuring included), functions, classes. */
function declaredNames(stmt: ts.Statement): string[] {
    const out: string[] = [];
    const bind = (n: ts.BindingName): void => {
        if (ts.isIdentifier(n)) { out.push(n.text); return; }
        for (const el of n.elements) if (!ts.isOmittedExpression(el)) bind(el.name);
    };
    if (ts.isVariableStatement(stmt)) for (const d of stmt.declarationList.declarations) bind(d.name);
    else if ((ts.isFunctionDeclaration(stmt) || ts.isClassDeclaration(stmt)) && stmt.name) out.push(stmt.name.text);
    return out;
}

/** Bound a snapshot by the first setup statement that needs it. A helper
 * declaration is lazy, so follow its body only at a direct call site. */
function eagerReads(sf: ts.SourceFile, snapshots: Set<string>, until: number): Map<string, number> {
    const first = new Map<string, number>();
    const helpers = new Map<string, ts.FunctionDeclaration | ts.ArrowFunction | ts.FunctionExpression>();
    for (const stmt of sf.statements) {
        if (ts.isFunctionDeclaration(stmt) && stmt.name) helpers.set(stmt.name.text, stmt);
        if (ts.isVariableStatement(stmt)) for (const d of stmt.declarationList.declarations) {
            if (ts.isIdentifier(d.name) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))) {
                helpers.set(d.name.text, d.initializer);
            }
        }
    }
    const visited = new Set<ts.Node>();
    let before = 0;
    function run(fn: ts.Node) {
        if (visited.has(fn)) return;
        visited.add(fn);
        walk(fn, []);
    }
    function walk(node: ts.Node, scopes: Set<string>[]) {
        const scope = scopeOf(node);
        if (scope) scopes.push(scope);
        if (ts.isIdentifier(node) && snapshots.has(node.text) && !first.has(node.text)
            && isRead(node) && !scopes.some(s => s.has(node.text))) first.set(node.text, before);
        if (ts.isCallExpression(node)) {
            let callee: ts.Expression = node.expression;
            while (ts.isParenthesizedExpression(callee)) callee = callee.expression;
            if (ts.isIdentifier(callee) && !scopes.some(s => s.has(callee.text))) {
                const helper = helpers.get(callee.text);
                if (helper) run(helper);
                if (callee.text === 'effect' || callee.text === '$effect') {
                    const arg = node.arguments[0];
                    if (arg && ts.isIdentifier(arg)) {
                        const callback = helpers.get(arg.text);
                        if (callback) run(callback);
                    } else if (arg && (ts.isArrowFunction(arg) || ts.isFunctionExpression(arg))) walk(arg, scopes);
                }
            } else if (ts.isArrowFunction(callee) || ts.isFunctionExpression(callee)) walk(callee, scopes);
        }
        ts.forEachChild(node, child => {
            if (!ts.isFunctionLike(child) && !ts.isTypeNode(child)) walk(child, scopes);
        });
        if (scope) scopes.pop();
    }
    for (const stmt of sf.statements) {
        if (stmt.end > until || first.size === snapshots.size) break;
        if (!ts.isFunctionDeclaration(stmt)) walk(stmt, []);
        before = stmt.end;
    }
    return first;
}

/**
 * Place late declarations in dependency order. A snapshot follows the last
 * statement preceding its source line, or a later dependency if necessary.
 * Without a source position or any top-level dependency, use the fallback
 * requested by the caller. Return null if the body does not parse.
 */
export function lateSignalOffsets(body: string, signals: LateSignal[]): Map<string, number> | null {
    const sf = parseTs(body);
    const diags = (sf as unknown as { parseDiagnostics?: readonly ts.Diagnostic[] }).parseDiagnostics;
    if (diags && diags.length > 0) return null;
    const declaredAt = new Map<string, number>();
    for (const stmt of sf.statements) for (const n of declaredNames(stmt)) if (!declaredAt.has(n)) declaredAt.set(n, stmt.end);
    // Where each line of the body starts; one past the last is the body's end.
    const lineStarts = [0];
    for (let k = body.indexOf('\n'); k !== -1; k = body.indexOf('\n', k + 1)) lineStarts.push(k + 1);
    lineStarts.push(body.length);
    // Keep existing cuts at statement ends. Inserting at the line start instead
    // would move comments and add blank lines to the emitted module.
    let index = 0;
    const prior = lineStarts.map(start => {
        while (index < sf.statements.length && sf.statements[index].end <= start) index++;
        return index ? sf.statements[index - 1].end : -1;
    });
    const snapshots = new Set<string>();
    let until = -1;
    for (const s of signals) {
        if (s.snapshotLine === undefined) continue;
        const end = prior[Math.min(s.snapshotLine, prior.length - 1)];
        const occurrence = body.indexOf(s.name);
        if (occurrence < 0 || occurrence >= end) continue;
        snapshots.add(s.name);
        until = Math.max(until, end);
    }
    const first = snapshots.size ? eagerReads(sf, snapshots, until) : undefined;
    const offsets = new Map<string, number>();
    for (const s of signals) {
        let at = s.snapshotLine === undefined ? -1 : prior[Math.min(s.snapshotLine, prior.length - 1)];
        at = Math.min(at, first?.get(s.name) ?? at);
        for (const name of s.initialExpr.match(NAME_RUN) ?? []) {
            at = Math.max(at, declaredAt.get(name) ?? -1, offsets.get(name) ?? -1);
        }
        if (s.line !== undefined) at = Math.max(at, lineStarts[Math.min(s.line, lineStarts.length - 1)]);
        offsets.set(s.name, at !== -1 ? at : s.unplaced === 'start' ? 0 : body.length);
    }
    return offsets;
}

const MARKER = (i: number): string => `/*@pdx-late-signal:${i}*/`;
const MARKER_LINE = /^[ \t]*\/\*@pdx-late-signal:(\d+)\*\/[ \t]*$/gm;

/**
 * `body` with a marker comment on its own line where each late signal goes. Comments are trivia, so
 * the markers survive the signal rewrite; `replaceLateSignalMarkers` turns them into declarations.
 */
export function insertLateSignalMarkers(body: string, signals: LateSignal[], offsets: Map<string, number>): string {
    const cuts = signals.map((s, i) => ({ at: offsets.get(s.name)!, i }))
        .sort((a, b) => a.at - b.at || a.i - b.i);
    const parts: string[] = [];
    let cursor = 0;
    for (let k = 0; k < cuts.length; k++) {
        const { at, i } = cuts[k];
        parts.push(body.slice(cursor, at), '\n', MARKER(i));
        // A trailing comment needs its own line. The next marker already starts with
        // a newline, so inspect only the text before it, including coincident cuts.
        const rest = body.slice(at, cuts[k + 1]?.at).split('\n', 1)[0];
        if (rest.trim()) parts.push('\n');
        cursor = at;
    }
    parts.push(body.slice(cursor));
    return parts.join('');
}

/** Replaces each marker line with the declaration `declare(i)` emits for the i-th late signal. */
export function replaceLateSignalMarkers(code: string, declare: (i: number) => string): string {
    return code.replace(MARKER_LINE, (_line, i: string) => declare(Number(i)));
}
