// The runes — every `@declaration` and `$function` a .pdx script can use — in ONE list.
//
// The analyzer reads it for its declaration shapes, and every other reader derives from it: the
// language server's completion and hover, the projection that blanks declarations before TypeScript
// sees the script, and the editor grammar (`packages/vscode-pdx/scripts/gen-grammar.mjs`). Copies
// outside the compiler drift from it and from each other: a rune missing from one has no
// highlighting, no completion, or reaches TypeScript as text.

/** One rune: a statement-leading `@declaration`, or a `$function` the compiler rewrites or imports. */
export interface RuneInfo {
    /** Without its sigil: `prop`, `signal`. */
    name: string;
    /** `decorator` = `@name …` at the start of a statement; `function` = `$name(…)`. */
    kind: 'decorator' | 'function';
    /** One line: what it declares or does. */
    doc: string;
    /** The form it is written in, as the analyzer's "Use:" hint shows it. */
    shape: string;
    /** An LSP snippet that writes it. */
    snippet: string;
}

const d = (name: string, doc: string, shape: string, snippet: string): RuneInfo => ({ name, kind: 'decorator', doc, shape, snippet });
const f = (name: string, doc: string, shape: string, snippet: string): RuneInfo => ({ name, kind: 'function', doc, shape, snippet });

/** Every rune, declarations first. */
export const RUNES: readonly RuneInfo[] = [
    d('prop', 'Declare a component prop: a signal synced with its attribute. `@prop(icon) name` is one whose value names an icon: the icon a consumer writes in it is imported.', '@prop name: Type = default;   // @prop(icon) emptyIcon: string = \'inbox\';', "@prop ${1:name}: ${2:string} = ${3:'default'};"),
    d('model', 'Declare a prop the component writes: assigning it dispatches `<name>-change` with `{ value }`, and the parent binds it with `::name`. `{ form }` makes it what a native form submits; `{ form: () => expr }` submits the expression instead. `{ attribute: string }` (or number, boolean, json) says how its attribute is read when the type alone cannot.', "@model name: Type = default;   // { form }, { form: () => value ?? '' }, { attribute: string }", "@model ${1:value}: ${2:string} = ${3:''};"),
    d('event', 'Declare an event; `name(payload)` dispatches it from the host, where it stays unless declared `@event(bubbles)`. `@event(cancelable)` lets a listener refuse it: `name(payload)` then returns false. A quoted name, `@event \'open-change\'`, is dispatched by its camelCase, `openChange(payload)`.', '@event name: PayloadType;   // @event(bubbles) name: … to bubble; @event(cancelable) name: … for one a listener can refuse; @event \'open-change\': … for a kebab-case name', '@event ${1:name}: ${2:void};'),
    d('slot', 'Declare a typed snippet the parent provides: its signature; `?` makes it optional.', '@slot row: (item: T, index: number);', '@slot ${1:row}: (${2:item: T});'),
    d('generic', 'Declare a type parameter, inferred from the props that use it (`T="User"` on the tag sets it).', '@generic T extends { id: string };', '@generic ${1:T};'),
    d('expose', 'Expose methods on the host element.', '@expose methodA, methodB;', '@expose ${1:method};'),
    d('part', 'Declare named, public parts: `data-part="name"` on the elements it names, and `name` is the element, or the array of them when the template renders more than one. `@part(external) name;` is one the script writes on elements the template does not draw.', '@part trigger, popup;', '@part ${1:name};'),
    d('host',"Attributes, bindings and listeners on the component's own element, with the template's attribute grammar. A name, `@host el`, binds the element itself for the script and the template.", '@host { role="combobox" :aria-expanded="open" @keydown="onKey" }   // @host el; names the element', '@host { ${1:role}="${2:value}" }'),
    d('variants', 'Declare the component\'s variants: each axis is a prop typed with its values, reflected on the host, and styled with `@variant axis(value) { … }`.', '@variants { variant: { primary, ghost } = primary; }', '@variants {\n  ${1:variant}: { ${2:primary}, ${3:ghost} } = ${2:primary};\n}'),
    d('state','A visual state of the host, kept in sync with a boolean; CSS matches it with `:state(name)`. With no expression, `@state name;` is set by the script\'s assignments, `name = on`; a hyphenated name by its camelCase, `@state name as other;` by `other = on`.', '@state name = booleanExpression;   // @state name; for one the script sets by assignment', '@state ${1:name} = ${2:condition};'),
    d('form', 'Declare a form with its fields and validation; `@form name: Schema from parent;` names the form of the `<pdx-form>` a section sits in.', '@form name: { field: string { required } };   // the colon is not optional', '@form ${1:name}: { ${2:field}: ${3:string} };'),
    d('action', 'Declare a write, compiled to mutation(): `name.execute(arg)` runs the body; `when` is `name.enabled()`, `with` passes the options.', "@action save(dto: Dto) when canSave with { invalidate: ['GET:/api/users'] } { await api.save(dto); }", '@action ${1:save}(${2:dto}: ${3:Dto}) {\n  $4\n}'),
    d('fetch', 'Declare a data fetch, a reactive resource().', "@fetch name: 'GET /api/path' as Type;   // the method is part of the string", "@fetch ${1:data}: 'GET ${2:/api/path}' as ${3:Type[]};"),
    // The file IS the store: `@store name;` names it, `$store({…})` holds its state. `@store name = {…}`
    // is not a form the compiler reads — it is PDX_UNKNOWN_DECLARATION — and completion offered it (#58).
    d('store', 'Make this file a global reactive store module, its state in $store({ … }).', "@store name;   // or @store name { persist: 'local' };", '@store ${1:name};'),
    // The one home of every route field (#277): further paths, and the options keepAlive, preload,
    // prefetch, label, transition and meta. `@route`, `@alias`, `@prefetch`, the script's `@transition`
    // and `@head` are removed forms, and not offered.
    d('page', 'Register the component as a route page, lazy-loaded: further paths are aliases, and the options carry every route field.', "@page '/users', '/people' { prefetch: 'hover', transition: 'fade', meta: { requiresAuth: true } };", "@page '${1:/path}';"),
    d('guard', 'Require a permission for the route.', "@guard 'users.read';", "@guard '${1:permission}';"),
    d('loader', 'Name a route loader; the page reads `user.data()`, `user.state()`. `{ staleTime }` keeps its result for a level entered again.', '@loader user: loadUser { staleTime: 30_000 };', '@loader ${1:user}: ${2:loadUser};'),
    d('layout', 'Render the page inside a layout; \'none\' opts out.', "@layout 'admin';", "@layout '${1:name}';"),
    d('title', 'Set document.title, static or reactive.', "@title 'Dashboard';   // or a backtick template for a reactive one", "@title '${1:Page Title}';"),
    d('meta', 'Add a meta tag to the document head.', "@meta description: 'text';   // or @meta property og:title: 'text';", "@meta ${1:description}: '${2:content}';"),
    d('scroll', 'The page\'s scroll behaviour on navigation.', "@scroll 'top';", "@scroll '${1|preserve,top|}';"),
    d('provide', 'Provide a value to the components below this one, under an imported context token.', '@provide Token = value;', '@provide ${1:Token} = ${2:value};'),
    d('inject', 'Read the value a component above provides under an imported context token.', '@inject name from Token;', '@inject ${1:name} from ${2:Token};'),
    d('hydrate', 'On a page generated by pdx build --ssg, take this component over when a trigger fires instead of at boot. The triggers are @defer\'s, without when (…).', '@hydrate viewport;', '@hydrate ${1:viewport};'),
    d('tag', 'Register the component under another tag than its file name. An application tag starts with its prefix, `app-` by default: `pdx-` is reserved for the @pdxui packages.', "@tag 'app-other-name';", "@tag '${1:app-name}';"),
    d('internal', 'A component only the components of its own folder render: another folder\'s template that uses its tag is an error, it is never auto-imported (the component that renders it imports it), and a library leaves it out of its public surface.', '@internal;', '@internal;'),
    d('lazy', 'Name tags this component loads itself: its template renders them as markup, on the server too, and the compiler does not import them with it. The script loads each one where it needs it, in an effect, so only in a browser.', "@lazy pdx-icon;   // the script: if (!customElements.get('pdx-icon')) void import('…');", '@lazy ${1:pdx-icon};'),
    d('params', 'Declare and type the route params.', '@params { id: number }', '@params { ${1:id}: ${2:number} }'),
    d('redirect', "Send this page's route to another path; `'/from' -> '/to'` redirects any path.", "@redirect '/new-path';", "@redirect '${1:/path}';"),
    d('outlet', 'Render a component into a named outlet beside this page.', "@outlet 'sidebar' -> 'pdx-nav';", "@outlet '${1:name}' -> '${2:pdx-component}';"),
    d('search', 'Declare and type the query-string params.', '@search { q?: string, page: number = 1 }', '@search { ${1:q}?: ${2:string} }'),
    d('snippet', 'Declare a template fragment the template renders with `@render name(args)`.', '@snippet name(arg) { <div>{{ arg }}</div> }', '@snippet ${1:name}(${2:arg}) {\n  $3\n}'),
    d('i18n', 'Configure internationalization for the app.', "@i18n { locales: ['en', 'it'], default: 'en' }", "@i18n {\n  locales: ['${1:en}', '${2:it}'],\n  default: '${3:en}',\n  translations: '${4:./translations}',\n}"),
    d('use', 'Use a Web Component from another package: imports the package that registers the tag.', "@use 'sl-button' from '@shoelace-style/shoelace';", "@use '${1:tag-name}' from '${2:package}';"),
    d('raw', 'Kept as written. In the script, no signal is rewritten inside the block; in the template, no binding, interpolation or directive is read inside it.', '@raw { … }', '@raw {\n  $1\n}'),

    f('signal', 'A reactive value; `count++` and `count = x` are rewritten into updates.', 'let count = $signal(0);', '\\$signal(${1:initial})'),
    f('derived', 'A value computed from others; recomputed when they change.', 'const total = $derived(price * quantity);', '\\$derived(${1:expression})'),
    f('effect', 'A side effect that re-runs when what it reads changes.', '$effect(() => { … });', '\\$effect(() => {\n  $1\n})'),
    f('store', 'A deep reactive object, through a Proxy.', 'let state = $store({ items: [] });', '\\$store(${1:{}})'),
    f('watch', 'Run a callback when one source changes.', '$watch(source, (value, previous) => { … });', '\\$watch(${1:source}, (${2:value}) => {\n  $3\n})'),
    f('t', 'Translate a key; reactive to the locale.', "$t('key', params?)", "\\$t('${1:key}')"),
    f('n', 'Format a number for the locale.', '$n(value, options?)', '\\$n(${1:value})'),
    f('d', 'Format a date for the locale.', '$d(value, options?)', '\\$d(${1:value})'),
    f('r', 'Format a relative time for the locale.', "$r(value, 'day')", "\\$r(${1:value}, '${2:day}')"),
];

/** The declaration runes, by name. */
export const DECORATOR_RUNES: ReadonlyMap<string, RuneInfo> = new Map(RUNES.filter(r => r.kind === 'decorator').map(r => [r.name, r]));
