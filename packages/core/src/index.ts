// @pdxui/core — Reactive core for PDX UI
//
// Operator naming convention:
//   Standalone operators:  debounced(), throttled(), distinct(), scan(), etc.
//     → Wrap a source getter, return ReadonlySignal<T> & { dispose }
//     → Usage: const d = debounced(() => query(), 300);
//
//   Pipe operators:  debounce(), throttle(), map(), filter(), distinctOp(), etc.
//     → For use inside pipe(): pipe(source, debounce(300), map(x => x.trim()))
//     → distinctOp is the pipe-compatible version of distinct (alias to avoid name collision)

// Reactivity
export { signal, computed, effect, batch, batchHandler, onCleanup, onDispose, collectDisposers, ref, untracked, enableDevMode, pushErrorHandler, popErrorHandler } from './reactivity/signal';
export type { ComputedOptions, EffectOptions } from './reactivity/signal';
export { selector } from './reactivity/selector';
export { selectRow, rowSelections } from './renderer/row-selection';
export type { SelectionSite } from './renderer/row-selection';
export type { Selector } from './reactivity/selector';

// Streamed replies
export { createAssistant } from './reactivity/assistant';
export { assistantStream } from './reactivity/assistant-stream';
export type { AssistantRequest, AssistantStreamOptions } from './reactivity/assistant-stream';
export type { Assistant, AssistantProvider } from './reactivity/assistant';

// Deep Reactive Store
export { store, shallowStore } from './reactivity/store';

// Watcher
export { watch } from './reactivity/watch';
export type { WatchOptions } from './reactivity/watch';

// Standalone signal operators — wrap a getter, return a disposable signal
export { debounced, throttled, merged } from './reactivity/operators';

// Pipe operators — composable transforms for use with pipe()
// Note: distinctOp is the pipe-compatible version of distinct() (avoids name collision)
export { pipe, debounce, throttle, map, filter, distinct as distinctOp, skip, take, tap, catchError } from './reactivity/pipe';
export type { SignalOperator } from './reactivity/pipe';

// Standalone utility operators — wrap a getter, return a disposable signal
export { distinct, previous, scan, pairwise, sample, skipUntil, takeUntil } from './reactivity/utility-operators';

// Async signal operators (switchMap/exhaustMap/retry as signals)
export { switchSignal, exhaustSignal, retrySignal, concatSignal } from './reactivity/async-operators';
export type { AsyncSignal, AsyncStatus, RetryOptions } from './reactivity/async-operators';

// DOM event → Signal bridge
export { fromEvent, fromEvents } from './reactivity/from-event';
export type { FromEventOptions } from './reactivity/from-event';

// Browser Observer → Signal bridge
export { fromIntersection, fromResize, fromMutation } from './reactivity/from-observer';
export type { IntersectionState, ResizeState, MutationState } from './reactivity/from-observer';

// Promise ↔ Signal bridge
export { fromPromise, fromCallback, toPromise, toAsync } from './reactivity/from-promise';
export type { PromiseSignal } from './reactivity/from-promise';

// httpResource — HttpClient + resource() combined (Angular httpResource-like)
export { httpResource } from './reactivity/http-resource';
export type { HttpResourceOptions } from './reactivity/http-resource';

// useQuery — high-level data fetching (TanStack Query-like)
export { useQuery } from './reactivity/use-query';
export type { UseQueryOptions, QueryResult } from './reactivity/use-query';

// Resource (async data loading)
export { resource, resourceWhen } from './reactivity/resource';
export type { Resource, ResourceOptions, ResourceState, AsyncState, ResourceHandlers, ResourceFetcher } from './reactivity/resource';

// Mutation
export { mutation, ActionDisabledError } from './reactivity/mutation';
export type { Mutation, MutationOptions, MutationConcurrency } from './reactivity/mutation';

// Linked Signal (writable derived)
export { linkedSignal } from './reactivity/linked-signal';
export type { LinkedSignalOptions, LinkedSignalPrevious } from './reactivity/linked-signal';

// Cache & Invalidation
export { createCache, getDefaultCache, setDefaultCache, invalidate, invalidateAll } from './reactivity/cache';
export type { Cache, CacheEntry, CacheConfig, CacheSetOptions, InvalidationMatcher, CacheWriteListener } from './reactivity/cache';

// HTTP Client
export { createHttpClient, getDefaultClient, setDefaultClient, configureClient } from './http/client';
export type { HttpClient, HttpClientConfig, HttpRequest, HttpResponse, HttpMiddleware, HttpHandler, RequestOptions } from './http/types';
export { createChunkTransfer, readByteRange } from './http/chunk-transfer';
export type { ChunkTransfer, TransferRange } from './http/chunk-transfer';
export { uploadFile, downloadFile, saveBlob } from './http/upload';
export type { UploadOptions, DownloadOptions, TransferHandle, DownloadHandle, TransferStatus } from './http/upload';
export { HttpError, AbortError, HttpTimeoutError, OfflineError } from './http/types';

// HTTP Middleware (tree-shakeable)
export { authMiddleware, retryMiddleware, timeoutMiddleware, logMiddleware, csrfMiddleware } from './http/middleware';
export { createOutbox } from './http/outbox';
export type { Outbox, OutboxOptions, WriteReceipt } from './http/outbox';
export { offlineMiddleware } from './http/offline';
export type { OfflineMiddleware, OfflineMiddlewareOptions, OfflineQueueItem } from './http/offline';
export { createRevisionFeed } from './http/revision-feed';
export type { RevisionFeed } from './http/revision-feed';

// Responsive Value
export { responsiveCSS, responsiveValue } from './reactivity/responsive-value';
export type { ResponsiveValueOptions } from './reactivity/responsive-value';

// Forms
export { createForm, formField, formFieldNames, FORM_INTERNALS } from './form/form';
export { createDraftSaver } from './form/draft-saver';
export type { DraftSaver } from './form/draft-saver';
export { formIssues, validateFormGroup } from './form/validation-group';
export { guardUnsavedWork } from './form/confirm-leave';
export type { Form, FormMembers, FormField, FormFields, FormFieldName, FormValuesPatch, FormConfig, SaveMode, FieldSaveConfig, FormInternals } from './form/form';
export { flattenValues, unflattenValues, getNestedValue, setNestedValue, getFieldsByPrefix } from './form/form-path';
export { registerFormControl, registerFormFieldType, isFormControl, getFormControlConfig, getFieldTypeTag, getRegisteredFormControls } from './form/form-registry';
export type { FormControlConfig, CustomValidatorDef } from './form/form-registry';
export { createFieldArray } from './form/field-array';
export type { FieldArray, FieldArrayItem } from './form/field-array';
export {
    required, minLength, maxLength, email, pattern, url,
    min, max, integer, validateSchema, isStandardSchema, isRequiredValidator,
} from './form/validators';
export type { Validator, AsyncValidator, StandardSchema } from './form/validators';
export { setValidationLocale, clearValidationLocale, resolveValidationMessage, validationMessage, onLocaleChange, VALIDATION_KEYS } from './form/validation-i18n';
export type { ValidationMessage, ValidationResult } from './form/validation-i18n';

// Form Schema (JSON → Form factory)
export { createFormFromSchema, evaluateVisibility, formFieldValidators } from './form/form-schema';
export type { FormSchema, FormFieldSchema, FormSectionSchema, FormFieldType, FieldOptionsLoader, VisibilityCondition, ValidatorSchema, AsyncValidatorSchema } from './form/form-schema';

// Form-Associated Custom Elements (ElementInternals mixin)
export { useFormAssociated } from './form/form-associated';
// A `.pdx` model `{ form }` (#135): the compiler puts this in the model's entry, as `model(d, { form: true })` does.
export { wireFormModel } from './form/form-model';
export type { FormAssociatedOptions } from './form/form-associated';

// Form Context (provide/inject for <pdx-form>)
export { provideForm, useForm, tryUseForm, provideFormCoordinator, useFormCoordinator, provideFieldGroupPath, useFieldGroupPath } from './form/form-context';
export { inheritedForm } from './form/inherited-form';
export { createFormCoordinator } from './form/form-coordinator';
export type { FormCoordinator, CoordinatedValues } from './form/form-coordinator';

// Types
export type { Signal, ReadonlySignal, HistorySignal, SignalOptions, Dispose } from './utils/types';
/**
 * Is this a development build? A CONSTANT the bundler folds, so what it guards leaves the bundle.
 *
 * Exported because @pdxui/ui guards its own diagnostics with it and there is one definition of
 * what a dev build is, not two. An application may use it for the same purpose — `if (DEV)` around
 * a message that teaches, never around behaviour, because behaviour that only happens in dev is a
 * difference between what you tested and what you shipped.
 */
export { DEV } from './utils/env';

// Renderer
export { html, clearBoundProperty, assignBoundProperty, bindTwoWay, bindInterpolation, bindRef, interpolationText } from './renderer/template';
export { bindAttribute, bindNativeProperty, bindAttributeOrProperty, bindStyleText, bindUrl, bindComponentProp, bindGroup, bindText } from './renderer/bound-attribute';
export { classText } from './renderer/class-value';
export type { BindGroup } from './renderer/bound-attribute';
export { bindParts } from './renderer/bind-parts';
export { attach, autofocus, trapFocus, clickOutside } from './renderer/attach';
export type { Attachment } from './renderer/attach';
export { repeat } from './renderer/list';
export { repeatWithSlot } from './renderer/slot-repeat';
export { setProp, bindGesture, insert, remove, text, marker, staticBlock, __rowBlock, staticMarkup, __staticHTML } from './renderer/dom';
// What a .pdx compiled to hydrate calls (#160): a block takes over the server's markup it is handed.
export { hydrationRange, skipNode, checkNode, partText, adoptedRange, placePart, projectedNode, releaseProjected, offerPart } from './hydrate/compiled';
export { delegate } from './renderer/delegate';

// Error Boundary
export { errorBoundary } from './renderer/error-boundary';

// Typed snippets (#489): what `@render` compiles to, and what a component draws a parent's snippet with
export type { SlotFunction } from './renderer/slot';
export { declaredSnippet } from './renderer/snippet';
export { renderSnippet } from './renderer/render-snippet';

// Helpers
export { awaitBlock, awaitTimed, awaitReady, AwaitTimeoutError, type AwaitTiming } from './renderer/await';
export { listEmpty, type ListEmpty } from './renderer/list-empty';
export { when, whenBlock, each, eachDestructured, eachDestructuredSync, eachRow, eachRowSync, eachStatic, eachStaticSync, match, pipe as templatePipe, show, portal, dynamic } from './renderer/helpers';
export type { TransitionOptions, DynamicOptions, PortalOptions } from './renderer/helpers';
export { whenChain } from './renderer/when-chain';

// Pages (keep-alive page switching)
export { pages } from './renderer/pages';

// Transitions + FLIP
export { enter, exit, injectTransitionCSS, blockAnimation } from './renderer/transitions';
export type { BlockAnimation } from './renderer/transitions';
export { flipAnimate, recordPositions, listAnimation } from './renderer/list-animation';
export type { ListAnimation } from './renderer/list-animation';

// Keyframe Animations
export { animateContent, animateSequence, motion, applyParallax, parallax } from './renderer/motion';
export type { Motion, MotionClip, MotionSequence, ParallaxOptions } from './renderer/motion';
export { keyframes, playKeyframes } from './renderer/keyframes';
export type { AnimationConfig } from './renderer/keyframes';

// Spring Physics Easing
export { spring } from './renderer/spring';
export type { SpringConfig } from './renderer/spring';

// Tween Animation (JS runtime value animation)
export { tween, tweenMulti, easings } from './renderer/tween';
export type { TweenConfig, TweenSignal } from './renderer/tween';

// Defer (lazy loading)
export { defer } from './renderer/defer';
export { deferWhen } from './renderer/defer-when';
export { deferCode, type DeferCode } from './renderer/defer-code';
export type { DeferOptions, DeferState } from './renderer/defer';
export { hydrateOn, type HydrateOnOptions } from './renderer/hydrate-on';
// The one queue prefetches wait in (#250): the router queues route chunks here.
export { queuePrefetch, trackUrgentLoad, takePrefetch, cancelPrefetches } from './renderer/load-queue';
// A long loop over data in slices that yield to input (#240).
export { processInSlices } from './utils/slices';
export type { SliceOptions } from './utils/slices';
// The id a component makes up for its own elements; never a selector the outline gives (#391).
export { generatedId } from './utils/generated-id';

// Component
export { PdxElement, moveMounted, lightChildren } from './component/element';
export type { EmitOptions } from './component/element';
export { define, __pdx_hmr_swap, __pdx_hmr_rerender } from './component/define';
export { component, defineComponent, __view, __pdx_hmr_save, __pdx_hmr_restore } from './component/component';
export type { ComponentFeatures } from './component/component';
export type { ComponentOptions, ComponentOptionsWithSetup, ComponentContext, ComponentContextBase, TypedComponentContext, PropMap, ComponentDeclarations, EventMap, HostOf } from './component/component';
export { prop, event, model, slot } from './component/component-descriptor';
export type { PropType, PropSpec, PropOptions, EventSpec, ModelSpec, ModelOptions, SlotSpec, EventDetail, EmitOf } from './component/component-descriptor';

// Services (provide/inject)
export { context, provide, inject, clearProviders, installContextProtocol } from './component/context';
export type { Context, ContextValue } from './component/context';

// Global Error Interceptor
export { onGlobalError, dispatchGlobalError, clearGlobalErrorHandlers } from './component/global-error';
export { safeHandler, eventHandler } from './component/event-handler';
export type { ErrorSource, ErrorContext, GlobalErrorHandler } from './component/global-error';

// Composable Lifecycle
export {
    onMount, onDestroy, onUpdated, onError, onShow, onHide,
    onPropsChange, onBeforeLeave, onRouteChange,
    onVisible, onResize, onNextFrame, useEffect,
} from './component/lifecycle';
export type { ComponentScope, PropChange } from './component/lifecycle';

// Component Communication
export { exposeOnElement } from './component/channel';

// The features `defineComponent` is given (#1246), beside `exposeOnElement`: what a compiled `.pdx` names
// for `@host`, and for a model declared `{ form }`.
export { bindHost, bindHostAttributes } from './component/host';
export { hostClass, hostStyle } from './component/host-class-style';
export { FormPdxElement } from './component/form-element';
export { slotProjection } from './component/slots';
export type { SlotProjection } from './component/slots';
export { slotted } from './component/slot-blocks';

// Guided workflows
export { createTour } from './component/tour';
export type { Tour } from './component/tour';
export { createSpotlight } from './component/spotlight';
export type { Spotlight, SpotlightOptions } from './component/spotlight';

// Permissions
export { createPermissions, setPermissions, hasPermission, requirePermission } from './component/permissions';
export type { PermissionScope } from './component/permissions';

// Popover headless (foundation for tooltip, dropdown, combobox, menu, datepicker)
export { usePopover } from './component/popover';
export type { PopoverOptions, PopoverReturn, PopoverPlacement, PopoverTrigger } from './component/popover';

// Accessibility
export { announce, destroyAnnouncer } from './a11y/announcer';
export { focusFirst, focusLast, saveFocus, getFocusableElements } from './a11y/focus';
export { roving } from './a11y/roving';
export type { RovingOptions } from './a11y/roving';
export { focusTrap } from './a11y/focus-trap';
export type { FocusTrapOptions } from './a11y/focus-trap';
export { focusGroup } from './a11y/focus-group';
export type { FocusGroupOptions } from './a11y/focus-group';
export { focusRestore } from './a11y/focus-restore';
export type { FocusRestoreReturn } from './a11y/focus-restore';
export { manageFocusOrder } from './a11y/focus-order';
export type { FocusOrderOptions } from './a11y/focus-order';

// Overlay System (z-stack, portal, backdrop, dismiss coordination)
export { overlayStack, createPortal, createBackdrop, onClickOutsideStack, applySafeArea, swipeDownDismiss, createBottomSheet } from './component/overlay-stack';
export type { OverlayStack, OverlayOptions, OverlayEntry, PortalResult, BackdropOptions, BackdropResult, BottomSheetOptions, BottomSheetResult } from './component/overlay-stack';

// Positioning Engine (middleware-based floating element positioning)
export { computePosition as computeFloatingPosition, autoUpdate, offset, flip, shift, arrow, size as sizeMiddleware, hide as hideMiddleware } from './component/positioning';
export type { Placement as FloatingPlacement, Side, Alignment, VirtualElement, Middleware, MiddlewareState, MiddlewareResult, PositionOptions, PositionResult, FlipOptions, ShiftOptions, ArrowOptions, SizeOptions, OffsetValue, HideOptions } from './component/positioning';

// Icon Registry (agnostic icon set management)
export { registerIconSet, resolveIcon, getDefaultIconSet, setDefaultIconSet, hasIconSet, clearIconSets } from './component/icon-registry';
export type { IconResolver } from './component/icon-registry';

// Container Size (signal-based container awareness + measure utilities)
export { useContainerSize, measure, measureRelative, registerContainerQueries } from './component/container-size';
export type { ContainerSizeReturn, ContainerBreakpoints, MeasureResult, RelativeMeasureResult } from './component/container-size';

// Selection Model (key-based selection for lists, grids, trees)
export { createSelection } from './component/selection';
export type { Selection, SelectionOptions, SelectionMode, SelectionBehavior } from './component/selection';

// Virtualization (efficient large list/grid rendering)
export { createVirtualizer } from './renderer/virtualizer';
// What `@for … @virtual` compiles to (#283).
export { eachVirtual } from './renderer/virtual-list';
export type { VirtualListOptions } from './renderer/virtual-list';
export type { VirtualItem, VirtualizerOptions, VirtualizerReturn } from './renderer/virtualizer';

// Custom Scrollbar (cross-browser consistent, controllable)
export { useScrollbar } from './component/scrollbar';
export type { ScrollbarOptions, ScrollbarReturn } from './component/scrollbar';

// Drag and Drop (signal-based, PointerEvent unified)
export { useDrag, useDropZone } from './component/drag';
export type { DragOptions, DragReturn, DropZoneOptions, DropZoneReturn, DropPosition, DropEdge, DragA11yOptions, DragA11yMessages } from './component/drag';

// Sortable (drag-to-reorder, builds on useDrag)
export { useSortable } from './component/sortable';
export type { SortableOptions, SortableReturn, SortableFeedbackOptions, SortableA11yOptions, SortableA11yMessages } from './component/sortable';

// Clipboard (signal-based copy/paste/cut)
export { useClipboard, writeClipboard } from './component/clipboard';
export type { ClipboardOptions, ClipboardReturn } from './component/clipboard';

// Sharing a public link
export { canonicalShareUrl, shareHref, shareContent } from './component/share';
export type { ShareContent, ShareLinkChannel, ShareAction, ShareChannel, ShareResult } from './component/share';

// Resize Handle (drag to resize panels/columns)
export { useResizeHandle } from './component/resize-handle';
export type { ResizeHandleOptions, ResizeHandleReturn } from './component/resize-handle';

// Toast Queue (notification queue with auto-dismiss)
export { createToastQueue } from './component/toast-queue';
export type { ToastQueue, ToastData, Toast, ToastType, ToastPosition, ToastQueueOptions } from './component/toast-queue';

// Dialog Queue (programmatic dialog/confirm/alert queue)
export { createDialogQueue, getDialogQueue } from './component/dialog-queue';
export type { DialogQueue, DialogData, DialogInstance, DialogType } from './component/dialog-queue';

// ─── Tier 0B ──────────────────────────────────────────────────

// DataSource CRUD (pluggable transport, server sort/filter/page, change tracking)
export { createDataSource, isDataSource } from './data/data-source';
export type { DataSource, DataSourceOptions, ChangeType, FormBridge } from './data/data-source';
export { createQueryReport } from './data/query-report';
export type { QueryReport, QueryReportRow } from './data/query-report';
export { createHistory } from './data/history';
export type { History, HistoryEntry, HistoryOptions } from './data/history';
// CSV export — the rows a user filtered to, as a file they can open.
export { toCsv, csvCell } from './data/csv';
export type { CsvColumn } from './data/csv';
export { toXlsx } from './data/xlsx';
export type { XlsxColumn } from './data/xlsx';
export { scheduleTasks } from './data/task-schedule';
export type { ScheduleTask, ScheduledTask, TaskLink } from './data/task-schedule';
export { createTaskPlan } from './data/task-plan';
export type { TaskPlan, TaskPlanOptions } from './data/task-plan';
export { pivotTable } from './data/pivot';
export { createPivotUpdater, pivotMatrix } from './data/pivot-matrix';
export { pivotView } from './data/pivot-view';
export type { PivotState, PivotRequest, PivotRange, PivotSlice, PivotView, PivotViewOptions } from './data/pivot-view';
export type { PivotLayout, PivotMeasure, PivotBand, PivotMatrix } from './data/pivot-matrix';
export type { PivotOptions, PivotResult } from './data/pivot';
export { histogram, pareto } from './data/distributions';
export type { HistogramBin, ParetoRow } from './data/distributions';
export { createLookupSource } from './data/lookup-source';
export type { LookupProvider, LookupSource } from './data/lookup-source';
export { createOptionsSource, mapOptions } from './data/options-source';
export type { OptionsSource, SelectOption } from './data/options-source';
export { createAuthStore, refreshAuthSession } from './auth/auth-store';
export type { AuthStore, AuthStoreOptions, AuthTokens } from './auth/auth-store';
export { restTransport } from './data/transport';
export { readAllPages } from './data/read-all-pages';
export { arrayTransport } from './data/array-transport';
export type { ArrayTransportOptions } from './data/array-transport';
export { delayTransport } from './data/delay-transport';
export type { DelayTransportOptions } from './data/delay-transport';
export type { IDataTransport, DataRequest, DataResponse, SortDescriptor, FilterDescriptor, CompositeFilter, FilterOperator, ChangeSet, ParameterMap, RestTransportOptions } from './data/transport';
export { fakeTransport } from './data/fake-transport';
export type { FakeTransportOptions, FakeOperation } from './data/fake-transport';
export { matchesFilters, withSearchFilter, nextSort, clientSort, clientGroup, computeDiff, aggregateColumn } from './data/data-utils';
export type { GroupDescriptor, AggregateDescriptor, GroupResult, AggregateSpec } from './data/data-utils';
export { compareMetric } from './data/metric';
export type { MetricInput, MetricComparison } from './data/metric';
export { createHierarchy } from './data/hierarchy';
export type { Hierarchy, HierarchyOptions, HierarchyNode } from './data/hierarchy';
export { flattenTree } from './data/tree-rows';
export type { TreeShape, TreeView, TreeRow } from './data/tree-rows';

// Data Grid composable (headless grid logic)
export { useDataGrid } from './data/data-grid';
export type { DataGrid } from './data/data-grid';
export type {
    ColumnDef, ColumnType, ResolvedColumn, GridState,
    DataGridOptions, EditMode, AggregateType,
    CellSpec, CellBadgeSpec, CellStatusSpec, CellLinkSpec, CellCurrencySpec,
    CellDateSpec, CellBooleanIconSpec, CellActionsSpec, CellAction, CellRow,
    CellRowMenuSpec, RowMenuItem, ColumnChange,
} from './data/data-grid-types';
export {
    humanizeField, getFieldValue,
    badge, status, link, currency, dateCell, booleanIcon, actions, rowMenu,
} from './data/data-grid-types';
export { columnTypeToFormType, columnsToFormFields, createEditForm } from './data/data-grid-edit-bridge';
export { toColumnDefs, toFormFields, toFilterFields, opsForType, RELATIVE_DATE_OPS } from './data/field-definition';
export type { FieldDefinition, FieldType, FilterField, FilterOptionItem, FilterOptionsLoader } from './data/field-definition';
export { createGridFromConfig } from './data/data-grid-config';
export type { DataGridConfig, GridFromConfig } from './data/data-grid-config';

// Mobile: Bottom Sheet, Pull-to-Refresh, Safe Area
export { useBottomSheet } from './mobile/bottom-sheet';
export type { BottomSheetReturn, Detent } from './mobile/bottom-sheet';
export { usePullToRefresh } from './mobile/pull-to-refresh';
export type { PullToRefreshOptions, PullToRefreshReturn } from './mobile/pull-to-refresh';
export { useSafeArea, injectSafeAreaCSS } from './mobile/safe-area';
export type { SafeAreaInsets, SafeAreaReturn } from './mobile/safe-area';

// i18n: Component Strings, RTL
export { registerComponentStrings, setComponentStrings, getComponentString, getComponentStrings, setLocaleStrings, clearComponentStrings, componentStringsChanged, setLibraryLocale, componentStringDefaults } from './i18n/component-strings';
export type { ComponentStrings } from './i18n/component-strings';

// The breadcrumb's trail: core holds it, the router fills it, `<pdx-breadcrumb>` reads it, and
// neither half has to depend on the other.
export { routeTrail, setRouteTrail, clearRouteTrail } from './navigation/route-trail';
export { locationPath, setLocationSource, navigateTo, setNavigator } from './navigation/location-path';
export type { RouteCrumb } from './navigation/route-trail';
export { direction, isRTL, setDirection, inlineStart, inlineEnd, flipPlacement, rtlTransformX } from './i18n/rtl';

// Accessibility: Active Descendant, Live Region, Roving Tabindex
export { useActiveDescendant } from './a11y/active-descendant';
export type { ActiveDescendantOptions, ActiveDescendantReturn } from './a11y/active-descendant';
export { createLiveRegion } from './a11y/live-region';
export type { LiveRegion, LivePoliteness } from './a11y/live-region';
export { useRovingTabindex } from './a11y/roving-tabindex';
export type { RovingTabindexOptions, RovingTabindexReturn } from './a11y/roving-tabindex';

// ─── Tier 0C ──────────────────────────────────────────────────

// Compound Component (a parent that finds its children by selector)
export { discoverChildren } from './component/compound';
export type { ChildDiscoveryOptions } from './component/compound';

// Typed Slots (named slots, scoped slots, forwarding)
export { createSlotManager, forwardSlots } from './component/typed-slots';
export type { SlotDefinition, SlotManager } from './component/typed-slots';

// Adaptive Components (desktop↔mobile switch)
export { useAdaptive, adaptiveValue } from './component/adaptive';
export type { AdaptiveMode, AdaptiveOptions, AdaptiveReturn } from './component/adaptive';

// Form Engine (cross-field validation, dirty tracking)
export { createFormEngine } from './data/form-engine';
export type { FormEngine, FormState, FieldAPI, FieldOptions, FieldState, ValidationRule } from './data/form-engine';

// Auto-Skeleton (loading placeholder from structure)
export { showSkeleton, hideSkeleton } from './component/auto-skeleton';
export type { SkeletonOptions } from './component/auto-skeleton';

// Scroll Animation + Shared Element Transition
export { useScrollAnimation, captureRect, animateSharedElement } from './renderer/scroll-animation';
export type { ScrollAnimationOptions, ScrollAnimationReturn, SharedElementOptions } from './renderer/scroll-animation';

// TC39 Signals protocol compatibility (Stage 1 interop prep)
export { toTC39State, toTC39Computed, fromTC39State, fromTC39Computed } from './reactivity/tc39-compat';
export type { TC39State, TC39Computed } from './reactivity/tc39-compat';

// Debug & Telemetry
export { __pdx_debug, setTelemetryLevel, getTelemetryLevel } from './debug/inspector';
export type { TelemetryLevel, TraceEntry, ReconcileMetrics, PerfSummary } from './debug/inspector';
// __PDX_DEVTOOLS__: the router reports its route, navigations, route graph and loaders through these.
export { setDevtoolsRouteSource, recordDevtoolsNavigation, setDevtoolsMapSource, setDevtoolsLoaderSource } from './debug/devtools-api';
export type { DevtoolsRoute, DevtoolsNavigation, DevtoolsTreeNode, DevtoolsInspection, DevtoolsError, DevtoolsMapRoute, DevtoolsMapParam } from './debug/devtools-api';
export type { DevtoolsDelta, DevtoolsOutlineDelta, DevtoolsAction, DevtoolsRunResult, DevtoolsSource, DevtoolsForm, DevtoolsFormField, DevtoolsLoaderEntry, DevtoolsLoaderSource } from './debug/devtools-members';
// A compiled `@action` registers with the devtools in a development build (#298); the compiler emits it.
export { devAction } from './debug/devtools-registry';

// Responsive
export { responsive } from './component/responsive';

// Device Detection
export { device } from './component/device';
export type { DeviceType, Orientation } from './component/device';
export type { Breakpoint, BreakpointMap } from './component/responsive';

// Reactive Style Runtime
export { cssVar, createTokenBridge, createTheme, applyTheme, setTheme, setScheme, getTheme, getScheme, toggleDarkMode, currentTheme, currentScheme, __adoptStyles } from './component/style';
export type { TokenBridge } from './component/style';

// Viewport & Screen Signals (centralized)
export { viewport, screen, adaptive } from './component/viewport';
export type { ViewportSignals } from './component/viewport';

// Browser Composables
export { createCaptcha } from './browser/captcha';
export type { Captcha, CaptchaContext, CaptchaProvider, CaptchaState } from './browser/captcha';
export { createCodeReader } from './browser/code-reader';
export type { CodeDetector, CodeFallback, CodeReader, CodeScanError, CodeScanOptions, ScannedCode } from './browser/code-reader';
export { createDictation } from './browser/dictation';
export type { Dictation, DictationOptions, DictationProvider, DictationRequest } from './browser/dictation';
export { createAudioCue } from './browser/audio-cue';
export type { AudioCue } from './browser/audio-cue';
export { useStorage } from './browser/storage';
export { createLocalRecord } from './browser/local-record';
export type { LocalRecord, LocalRecordFailure } from './browser/local-record';
export { useOnline } from './browser/online';
// Inactivity — when the USER left, which is not when the token expires.
export { useIdle } from './browser/idle';
export type { IdleOptions, IdleHandle } from './browser/idle';
export { useTitle } from './browser/title';
export { useMediaQuery } from './browser/media-query';
export { useHead } from './browser/head';
export { splashReady, isSplashUp, SPLASH_ID } from './browser/splash';
export type { HeadConfig, MetaTag, LinkTag } from './browser/head';

// Scroll Composable
export { useScroll, scrollTo, saveScrollPosition, restoreScrollPosition } from './browser/scroll';
export type { ScrollState, ScrollRestoration } from './browser/scroll';

// Global Store (compiler-generated from @store rune)
export { createGlobalStore, getStore, clearStores, disposeStore, __pdx_store_hot } from './reactivity/global-store';
export type { GlobalStoreOptions, StoreLifecycle } from './reactivity/global-store';

export { matchesPrimaryShortcut, runCommandShortcut } from './component/shortcut';

// Gestures (touch + mouse + pen)
export { onSwipe, onLongpress, onPinch } from './component/gestures';
export type { SwipeDirection, SwipeConfig, LongpressConfig, PinchEvent } from './component/gestures';
// Select, move, resize and rotate items on a surface (#1708)
export { createTransformable } from './component/transformable';
export type { Transformable, TransformableOptions, TransformableA11yOptions, TransformChange, TransformRect, TransformBounds, TransformHandle, SnapOptions, SnapGuide } from './component/transformable';

// Security
export { sanitizeUrl, sanitizeMediaUrl, sanitizeBoundUrl } from './security/sanitize-url';

// i18n — Internationalization
export { $t, formatMessage, createFormatter, dateInputFormat, numberInputFormat, $n, $d, $r, getLocale, setLocale, getSupportedLocales, initI18n, loadTranslations, createI18nLoader, validateIcu, defineFormats, numberFormatOptions, dateFormatOptions } from './i18n/index';
export type { LocaleFormatter, DateInputFormat, NumberInputFormat, I18nConfig, LoaderConfig, I18nLoader, PdxMessages, PdxMessageKey, NamedFormats } from './i18n/index';

// Calendar Engine (pure math, zero DOM)
export {
    gregorianToJD, jdToGregorian, getDaysInMonth, addDays, addMonths, addYears,
    compareDates, isSameDay, isSameMonth, isInRange, isWeekend, today,
    isoWeekNumber, dayOfWeek, getFirstDayOfWeek, generateMonthGrid,
    getFiscalYear, getFiscalQuarter,
    getWeekRange, getMonthRange, getQuarterRange, getYearRange,
    getMonthNames, getDayNames, formatWithCalendar, getDateFormatOrder, is12HourClock,
    parseISO, toISO, clampDate,
} from './calendar/calendar-engine';
export type {
    CalendarDate, CalendarCell, CalendarGrid, MonthGridOptions, DateRange, CalendarSystem,
} from './calendar/calendar-engine';
