// Where a "late" $signal is declared in the setup body.
//
// A signal whose initial value reads a top-level local of the script cannot be declared before the
// body, where the other signals go: the local is declared there. Emitted after the WHOLE body, a
// top-level statement written after it, and reading it, would run in its temporal dead zone.
// The right place is just after the statement that declares the last local it reads: the earliest
// point its initializer can run, and never later than where the author wrote it.
//
// A late $derived is placed the same way: emitted after the whole body, a top-level `effect()` that
// read it would throw `Cannot access '<name>' before initialization`.

import ts from 'typescript';
import { parseTs } from './parse-ts';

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
    for (const s of signals) if (namesRead(s.initialExpr, bodyLocals).length > 0) late.add(s.name);
    let grew = true;
    while (grew) {
        grew = false;
        for (const s of signals) {
            if (late.has(s.name)) continue;
            if (namesRead(s.initialExpr, late).length > 0) { late.add(s.name); grew = true; }
        }
    }
    return late;
}

/**
 * `decls` in an order where each comes after the ones of `decls` it reads, otherwise as given: a late
 * signal reading a late store, or a store reading a signal, is placed from the offsets of those
 * before it (#1051). A cycle, which no initializer can satisfy, keeps the given order for its members.
 */
export function dependencyOrder<S extends LateSignal>(decls: S[]): S[] {
    const names = new Set(decls.map((d) => d.name));
    const placed = new Set<string>();
    const out: S[] = [];
    let rest = decls;
    while (rest.length > 0) {
        const ready = rest.filter((d) => namesRead(d.initialExpr, names).every((n) => n === d.name || placed.has(n)));
        const next = ready.length > 0 ? ready : rest;
        for (const d of next) { out.push(d); placed.add(d.name); }
        rest = rest.filter((d) => !placed.has(d.name));
    }
    return out;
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

/**
 * For each late signal, in source order, the offset in `body` after which it is declared: the end of
 * the top-level statement that declares the last local it reads, or of the late signal it reads, if
 * that comes later. A signal whose locals are declared only inside nested scopes keeps the end of the
 * body. `null` when the body does not parse: the caller keeps that placement.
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
    const offsets = new Map<string, number>();
    for (const s of signals) {
        let at = -1;
        for (const n of namesRead(s.initialExpr, declaredAt)) at = Math.max(at, declaredAt.get(n)!);
        for (const n of namesRead(s.initialExpr, offsets)) at = Math.max(at, offsets.get(n)!);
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
        .sort((a, b) => b.at - a.at || b.i - a.i);
    let out = body;
    for (const { at, i } of cuts) {
        // The rest of the statement's line — a trailing comment, in a script without semicolons —
        // goes on a line of its own, or the marker would not be one and would never be replaced.
        const restOfLine = out.slice(at, out.indexOf('\n', at) < 0 ? out.length : out.indexOf('\n', at));
        out = `${out.slice(0, at)}\n${MARKER(i)}${restOfLine.trim() ? '\n' : ''}${out.slice(at)}`;
    }
    return out;
}

/** Replaces each marker line with the declaration `declare(i)` emits for the i-th late signal. */
export function replaceLateSignalMarkers(code: string, declare: (i: number) => string): string {
    return code.replace(MARKER_LINE, (_line, i: string) => declare(Number(i)));
}
