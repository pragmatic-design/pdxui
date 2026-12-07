// PDX Language Server — LSP implementation for .pdx Single File Components.
// Provides: diagnostics, completion, go-to-definition, hover, document symbols,
// find-references (local + cross-file tags), rename, and quick-fix code actions.
// Uses @pdxui/compiler APIs for analysis and validation.
//
// This file is the connection: the document store, the lifecycle, the settings, and the registration
// of each handler. The project state is `workspace.ts`; each handler's body is beside its capability
// in `capabilities/`.

import {
    createConnection,
    TextDocuments,
    ProposedFeatures,
    InitializeParams,
    TextDocumentSyncKind,
    InitializeResult,
    CompletionParams,
    DefinitionParams,
    HoverParams,
    DocumentSymbolParams,
    ReferenceParams,
    RenameParams,
    PrepareRenameParams,
    CodeActionParams,
    DocumentFormattingParams,
    CodeActionKind,
} from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';

import { getAnalysis, removeDocument } from './document-manager';
import { Workspace } from './workspace';
import { diagnoseDocument } from './capabilities/publish-diagnostics';
import { completionsAt } from './capabilities/completion-request';
import { definitionAt } from './capabilities/definition-request';
import { hoverAt } from './capabilities/hover-request';
import { prepareRenameAt, renameAt } from './capabilities/rename-request';
import { getWordAtPosition } from './capabilities/definition';
import { getDocumentSymbols } from './capabilities/symbols';
import { getReferences } from './capabilities/references';
import { getCodeActions } from './capabilities/code-actions';
import { formatDocument } from './capabilities/format';
import { pathToUri } from './utils/uri';

// ─── Connection + Document Manager ──────────────────────────────────

const connection = createConnection(ProposedFeatures.all);
const documents = new TextDocuments(TextDocument);
const ws = new Workspace(documents);

// ─── Lifecycle ──────────────────────────────────────────────────────

connection.onInitialize(async (params: InitializeParams): Promise<InitializeResult> => {
    const opts = params.initializationOptions as { typeCheck?: boolean; typescriptLib?: string } | undefined;
    ws.typeCheckEnabled = opts?.typeCheck !== false;
    ws.tsLibHint = opts?.typescriptLib;
    ws.resetTsServices();
    if (params.rootUri) {
        // file:///C:/path → C:/path (Windows needs leading slash stripped)
        let p = new URL(params.rootUri).pathname;
        if (process.platform === 'win32' && p.startsWith('/')) p = p.slice(1);
        ws.root = decodeURIComponent(p);
    } else {
        ws.root = params.rootPath ?? '';
    }

    // Scan workspace for components and translations
    if (ws.root) {
        ws.registries.onLoadError = (root, error) => {
            connection.console.error(`[pdx-lsp] ${root}: cannot read where the project declares its components, src/ and pages/ assumed: ${error instanceof Error ? error.message : String(error)}`);
        };
        ws.rescan();
        connection.console.log(`[pdx-lsp] Workspace: ${ws.root}`);
        // The editor's folder reads where its build declares its components before the first request
        // (#1746): its documents, the common case, are then answered at once.
        await ws.registries.ready(ws.root);
        const top = ws.registries.forRoot(ws.root);
        connection.console.log(`[pdx-lsp] Found ${top.components.length} components, ${top.manifest.size} manifest components (in ${top.resolver.searched.join(', ') || 'nothing'})`);
        connection.console.log(`[pdx-lsp] Found ${ws.translations.length} translation files, ${ws.pdxFiles.length} .pdx files`);
    }

    return {
        capabilities: {
            textDocumentSync: TextDocumentSyncKind.Full,
            completionProvider: {
                triggerCharacters: ['@', '$', "'", '"', '<'],
                resolveProvider: false,
            },
            definitionProvider: true,
            hoverProvider: true,
            documentSymbolProvider: true,
            referencesProvider: true,
            renameProvider: { prepareProvider: true },
            codeActionProvider: { codeActionKinds: [CodeActionKind.QuickFix] },
            documentFormattingProvider: true,
        },
    };
});

// Files created/deleted/changed on disk after startup → rebuild the index so new
// components/translations become visible without an editor restart. A Vite config or a pdx.config that
// changed may move the component folders or the prefix: read them again, and diagnose again (#1746).
// Match: …/vite.config.ts, …/pdx.config.js — the file name alone, any extension.
const CONFIG_FILE = /(?:^|\/)(?:vite|pdx)\.config\.[^/]+$/;
connection.onDidChangeWatchedFiles((params) => {
    const configChanged = params.changes.some((c) => CONFIG_FILE.test(c.uri));
    if (configChanged) ws.registries.forgetConfigs();
    ws.rescan();
    if (configChanged) for (const doc of documents.all()) publishDiagnostics(doc);
});

// The `pdx.typeCheck` setting changed: apply it and re-diagnose the open documents, so turning it
// off clears the type squiggles at once.
connection.onDidChangeConfiguration((change) => {
    const pdx = (change.settings as { pdx?: { typeCheck?: boolean } } | undefined)?.pdx;
    if (typeof pdx?.typeCheck !== 'boolean' || pdx.typeCheck === ws.typeCheckEnabled) return;
    ws.typeCheckEnabled = pdx.typeCheck;
    for (const doc of documents.all()) publishDiagnostics(doc);
});

// Opening a .pdx not yet in the index (e.g. a freshly created file) → rescan so its
// tag is available to completion/definition immediately.
documents.onDidOpen(event => {
    const uri = event.document.uri;
    if (uri.endsWith('.pdx') && !ws.pdxFiles.some(f => pathToUri(f) === uri)) {
        ws.rescan();
    }
});

// ─── Diagnostics (on change) ────────────────────────────────────────

documents.onDidChangeContent(change => publishDiagnostics(change.document));

/**
 * `answer()` at once when the document's project knows where its build declares its components (#1746),
 * or once it does: before that, the registry knows only src/ and pages/ under the default prefix.
 */
function whenComponentsKnown<T>(uri: string, answer: () => T): T | Promise<T> {
    const pending = ws.componentsPending(uri);
    return pending ? pending.then(answer) : answer();
}

/** Diagnose a .pdx document and publish the result, once its project knows its components. */
function publishDiagnostics(document: TextDocument): void {
    const publish = (): void => {
        const diagnostics = diagnoseDocument(ws, document);
        if (diagnostics) connection.sendDiagnostics({ uri: document.uri, diagnostics });
    };
    const pending = ws.componentsPending(document.uri);
    if (!pending) return publish();
    // Waited on, so a failure is not thrown into the document store, which logs a listener's: logged here.
    pending.then(publish).catch((error: unknown) => {
        connection.console.error(`[pdx-lsp] ${document.uri}: diagnostics failed: ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
    });
}

documents.onDidClose(event => {
    removeDocument(event.document.uri);
    ws.forget(event.document.uri);
    connection.sendDiagnostics({ uri: event.document.uri, diagnostics: [] });
});

// ─── Requests ───────────────────────────────────────────────────────

// The handlers that answer about components wait, the first time, until the document's project has read
// where its build declares them (#1746).

connection.onCompletion((params: CompletionParams) => whenComponentsKnown(params.textDocument.uri, () => {
    const document = documents.get(params.textDocument.uri);
    return document ? completionsAt(ws, document, params) : [];
}));

connection.onDefinition((params: DefinitionParams) => whenComponentsKnown(params.textDocument.uri, () => {
    const document = documents.get(params.textDocument.uri);
    return document ? definitionAt(ws, document, params) : null;
}));

connection.onHover((params: HoverParams) => whenComponentsKnown(params.textDocument.uri, () => {
    const document = documents.get(params.textDocument.uri);
    return document ? hoverAt(ws, document, params) : null;
}));

// Document symbols (outline).
connection.onDocumentSymbol((params: DocumentSymbolParams) => {
    const document = documents.get(params.textDocument.uri);
    if (!document) return [];

    const { analysis, descriptor } = getAnalysis(document);
    if (!analysis || !descriptor?.script) return [];

    return getDocumentSymbols(analysis, document.getText(), descriptor.script);
});

connection.onReferences((params: ReferenceParams) => {
    const document = documents.get(params.textDocument.uri);
    if (!document) return [];

    const source = document.getText();
    const word = getWordAtPosition(source, params.position);
    if (!word) return [];

    const { analysis, descriptor } = getAnalysis(document);
    return getReferences({
        word,
        source,
        descriptor,
        analysis,
        uri: params.textDocument.uri,
        files: ws.buildWorkspaceFiles(),
        includeDeclaration: params.context?.includeDeclaration ?? true,
    });
});

connection.onPrepareRename((params: PrepareRenameParams) => whenComponentsKnown(params.textDocument.uri, () => {
    const document = documents.get(params.textDocument.uri);
    return document ? prepareRenameAt(ws, document, params) : null;
}));

connection.onRenameRequest((params: RenameParams) => whenComponentsKnown(params.textDocument.uri, () => {
    const document = documents.get(params.textDocument.uri);
    return document ? renameAt(ws, document, params) : null;
}));

// Code actions (quick-fixes).
connection.onCodeAction((params: CodeActionParams) => {
    const document = documents.get(params.textDocument.uri);
    if (!document) return [];

    const { warnings, descriptor } = getAnalysis(document);
    return getCodeActions({
        uri: params.textDocument.uri,
        source: document.getText(),
        descriptor,
        warnings,
        range: params.range,
    });
});

connection.onDocumentFormatting((params: DocumentFormattingParams) => {
    const document = documents.get(params.textDocument.uri);
    if (!document) return [];
    return formatDocument(document.getText());
});

// ─── Start ──────────────────────────────────────────────────────────

documents.listen(connection);
connection.listen();
