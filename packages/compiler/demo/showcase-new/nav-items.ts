// The showcase sidebar's entries: the Design System section's and the Components section's.
//
// A leaf's key is its route, and it is given that route as its href (#1534): pdx-nav-menu draws an entry
// with an href as a link, so it opens in a new tab, copies as a link and is announced as the current page.
// Without one it drew a button, and the shell navigated on pdx-select. A group's key is only a name.

import topics from './service-topics.json';
import { blocksNav } from './blocks-nav.generated';

/** One entry: a group when it has children, else a link to the page its key names. */
export interface NavItem {
  key: string;
  label: string;
  icon?: string;
  expanded?: boolean;
  href?: string;
  children?: NavItem[];
}

const designList: NavItem[] = [
  { key: 'foundation', label: 'Foundation', icon: 'ruler', expanded: true, children: [
    { key: '/design/typography', label: 'Typography', icon: 'type' },
    { key: '/design/colors', label: 'Colors & Tokens', icon: 'palette' },
    { key: '/design/themes', label: 'Themes', icon: 'paintbrush' },
    { key: '/design/layout', label: 'Layout', icon: 'layout' },
    { key: '/design/spacing', label: 'Spacing & Sizing', icon: 'space' },
  ]},
  { key: 'surfaces', label: 'Surfaces', icon: 'square', expanded: true, children: [
    { key: '/design/buttons', label: 'Buttons', icon: 'mouse-pointer-click' },
    { key: '/design/inputs', label: 'Inputs', icon: 'text-cursor-input' },
    { key: '/design/forms', label: 'Forms', icon: 'file-text' },
    { key: '/design/tables', label: 'Tables', icon: 'table' },
    { key: '/design/surfaces', label: 'Surfaces & Cards', icon: 'credit-card' },
  ]},
  { key: 'design-comp', label: 'Components', icon: 'component', expanded: true, children: [
    { key: '/design/chips', label: 'Chips', icon: 'tag' },
    { key: '/design/feedback', label: 'Badges & Alerts', icon: 'circle-alert' },
    { key: '/design/kbd', label: 'Kbd', icon: 'keyboard' },
    { key: '/design/progress', label: 'Progress', icon: 'bar-chart' },
    { key: '/design/accordion', label: 'Accordion', icon: 'chevrons-up-down' },
    { key: '/design/tabs', label: 'Tabs', icon: 'folder-kanban' },
    { key: '/design/menu', label: 'Menu', icon: 'menu' },
    { key: '/design/pagination', label: 'Pagination', icon: 'hash' },
    { key: '/design/toolbar', label: 'Toolbar', icon: 'panel-top' },
    { key: '/design/dialog-css', label: 'Dialog', icon: 'message-square' },
    { key: '/design/drawer-css', label: 'Drawer', icon: 'panel-left' },
    { key: '/design/toast-css', label: 'Toast', icon: 'bell-ring' },
    { key: '/design/popover-css', label: 'Popover', icon: 'info' },
    { key: '/design/nav', label: 'Navigation', icon: 'compass' },
    { key: '/design/segmented', label: 'Segmented', icon: 'split' },
    { key: '/design/banner', label: 'Banners', icon: 'flag' },
    { key: '/design/animations', label: 'CSS animation presets', icon: 'sparkles' },
  ]},
];

const componentList: NavItem[] = [
  // ─── General (12) ───
  { key: 'general', label: 'General', icon: 'box', expanded: true, children: [
    { key: '/components/icon', label: 'Icon', icon: 'image' },
    { key: '/components/flag', label: 'Flag', icon: 'flag' },
    { key: '/components/button', label: 'Button', icon: 'rectangle-horizontal' },
    { key: '/components/button-group', label: 'ButtonGroup', icon: 'group' },
    { key: '/components/copy-button', label: 'CopyButton', icon: 'copy' },
    { key: '/components/share', label: 'Share', icon: 'share-2' },
    { key: '/components/badge', label: 'Badge', icon: 'circle-dot' },
    { key: '/components/chip', label: 'Chip', icon: 'tag' },
    { key: '/components/avatar', label: 'Avatar', icon: 'circle-user' },
    { key: '/components/avatar-group', label: 'AvatarGroup', icon: 'users' },
    { key: '/components/spinner', label: 'Spinner', icon: 'loader' },
    { key: '/components/skeleton', label: 'Skeleton', icon: 'scan-line' },
    { key: '/components/divider', label: 'Divider', icon: 'minus' },
    { key: '/components/kbd', label: 'Kbd', icon: 'keyboard' },
    { key: '/components/highlight', label: 'Highlight', icon: 'highlighter' },
  ]},
  // ─── Form Inputs (5 sub-groups) ───
  { key: 'form-inputs', label: 'Form Inputs', icon: 'text-cursor-input', expanded: true, children: [
    { key: 'text-inputs', label: 'Text', icon: 'type', children: [
      { key: '/components/label', label: 'Label', icon: 'tag' },
      { key: '/components/input', label: 'Input', icon: 'text-cursor-input' },
      { key: '/components/textarea', label: 'Textarea', icon: 'align-left' },
      { key: '/components/input-group', label: 'InputGroup', icon: 'group' },
      { key: '/components/password', label: 'Password', icon: 'lock-keyhole' },
      { key: '/components/search', label: 'Search', icon: 'search' },
      { key: '/components/password-search', label: 'Password & Search', icon: 'key-round' },
      { key: '/components/mention', label: 'Mention', icon: 'at-sign' },
    ]},
    { key: 'number-inputs', label: 'Number & Code', icon: 'hash', children: [
      { key: '/components/number-input', label: 'NumberInput', icon: 'hash' },
      { key: '/components/number-masked', label: 'Number & Mask', icon: 'calculator' },
      { key: '/components/masked-input', label: 'MaskedInput', icon: 'regex' },
      { key: '/components/otp', label: 'OTP', icon: 'fingerprint' },
      { key: '/components/otp-pin', label: 'OTP & PIN', icon: 'binary' },
      { key: '/components/slider', label: 'Slider', icon: 'sliders-horizontal' },
      { key: '/components/rating', label: 'Rating', icon: 'star' },
      { key: '/components/signature-pad', label: 'Signature Pad', icon: 'pen-line' },
    ]},
    { key: 'selection-inputs', label: 'Selection', icon: 'check-square', children: [
      { key: '/components/checkbox', label: 'Checkbox', icon: 'check-square' },
      { key: '/components/checkbox-group', label: 'Checkbox Group', icon: 'list-checks' },
      { key: '/components/radio', label: 'Radio', icon: 'radio' },
      { key: '/components/switch', label: 'Switch', icon: 'toggle-right' },
      { key: '/components/toggle', label: 'Toggle', icon: 'toggle-left' },
      { key: '/components/toggle-group', label: 'ToggleGroup', icon: 'group' },
      { key: '/components/segmented', label: 'Segmented', icon: 'columns' },
      { key: '/components/listbox', label: 'Listbox', icon: 'list' },
    ]},
    { key: 'pickers', label: 'Pickers', icon: 'list-filter', children: [
      { key: '/components/select', label: 'Select', icon: 'chevrons-up-down' },
      { key: '/components/autocomplete', label: 'Autocomplete', icon: 'list-filter' },
      { key: '/components/date-picker', label: 'DatePicker', icon: 'calendar' },
      { key: '/components/time-picker', label: 'TimePicker', icon: 'clock' },
      { key: '/components/recurrence-editor', label: 'RecurrenceEditor', icon: 'repeat' },
      { key: '/components/color-picker', label: 'ColorPicker', icon: 'palette' },
      { key: '/components/color-gradient', label: 'Color Gradient', icon: 'brush' },
      { key: '/components/tag-input', label: 'TagInput', icon: 'tags' },
      { key: '/components/localized-input', label: 'LocalizedInput', icon: 'globe' },
      { key: '/components/cascader', label: 'Cascader', icon: 'git-branch' },
      { key: '/components/tree-select', label: 'TreeSelect', icon: 'list-tree' },
      { key: '/components/file-upload', label: 'FileUpload', icon: 'cloud-upload' },
    ]},
    { key: 'form-system', label: 'Form System', icon: 'file-text', children: [
      { key: '/components/form-field', label: 'FormField', icon: 'form-input' },
      { key: '/components/fieldset', label: 'Fieldset', icon: 'square' },
      { key: '/components/captcha', label: 'CAPTCHA', icon: 'shield-check' },
      { key: '/components/field-group', label: 'FieldGroup', icon: 'group' },
      { key: '/components/field-list', label: 'FieldList', icon: 'list-plus' },
      { key: '/components/form', label: 'Basics', icon: 'file-text' },
      { key: '/components/form-advanced', label: 'Advanced', icon: 'sliders' },
      { key: '/components/form-composition', label: 'Composition', icon: 'layers' },
      { key: '/components/form-section', label: 'FormSection', icon: 'rows-3' },
      { key: '/components/form-template', label: 'FormTemplate', icon: 'layout' },
      { key: '/components/form-actions', label: 'FormActions', icon: 'save' },
      { key: '/components/auto-form', label: 'Auto Form', icon: 'wand-sparkles' },
    ]},
  ]},
  // ─── Data (3 sub-groups) ───
  { key: 'data', label: 'Data', icon: 'database', expanded: true, children: [
    { key: 'data-display', label: 'Display', icon: 'list', children: [
      { key: '/components/list', label: 'List', icon: 'list' },
      { key: '/components/sortable-list', label: 'SortableList', icon: 'grip-vertical' },
      { key: '/components/kanban', label: 'Kanban', icon: 'folder-kanban' },
      { key: '/components/scheduler', label: 'Scheduler', icon: 'calendar-clock' },
      { key: '/components/tree', label: 'Tree', icon: 'list-tree' },
      { key: '/components/description-list', label: 'DescriptionList', icon: 'list-ordered' },
      { key: '/components/statistic', label: 'Statistic', icon: 'trending-up' },
      { key: '/components/barcode', label: 'Barcode', icon: 'barcode' },
      { key: '/components/qr-code', label: 'QR Code', icon: 'qr-code' },
      { key: '/components/map', label: 'Map', icon: 'map' },
      { key: '/components/code-scanner', label: 'Code Scanner', icon: 'scan-barcode' },
      { key: '/components/empty-state', label: 'EmptyState', icon: 'inbox' },
      { key: '/components/timeline', label: 'Timeline', icon: 'git-commit' },
      { key: '/components/infinite-scroll', label: 'InfiniteScroll', icon: 'infinity' },
      { key: '/components/block-ui', label: 'BlockUI', icon: 'lock' },
      { key: '/components/progress', label: 'Progress', icon: 'loader' },
      { key: '/components/meter', label: 'Meter', icon: 'activity' },
    ]},
    { key: '/components/data-source', label: 'DataSource', icon: 'database' },
    { key: 'data-grid', label: 'DataGrid', icon: 'table', children: [
      { key: '/components/data-grid', label: 'Overview', icon: 'table' },
      { key: '/components/data-grid-filtering', label: 'Filtering', icon: 'filter' },
      { key: '/components/data-grid-selection', label: 'Selection', icon: 'check-square' },
      { key: '/components/data-grid-grouping', label: 'Grouping', icon: 'group' },
      { key: '/components/data-grid-editing', label: 'Editing', icon: 'pencil-line' },
      { key: '/components/data-grid-toolbar', label: 'Advanced', icon: 'settings' },
      { key: '/components/data-grid-virtual', label: 'Virtual scroll', icon: 'scroll' },
    ]},
    { key: '/components/pivot-grid', label: 'Pivot Grid', icon: 'table' },
    { key: '/components/diagram', label: 'Diagram', icon: 'git-branch' },
    { key: '/components/workflow', label: 'Workflow', icon: 'git-branch' },
    { key: '/components/knowledge-graph', label: 'Knowledge Graph', icon: 'git-branch' },
    { key: '/components/knowledge-graph-3d', label: 'Knowledge Graph 3D', icon: 'box' },
    { key: '/components/workflow-editor', label: 'Workflow Editor', icon: 'git-branch' },
    { key: '/components/whiteboard', label: 'Whiteboard', icon: 'pencil' },
    { key: '/components/org-chart', label: 'Organization chart', icon: 'users' },
    { key: '/components/gantt', label: 'Gantt', icon: 'calendar-days' },
    { key: 'crud', label: 'CRUD', icon: 'pencil', children: [
      { key: '/components/entity-grid', label: 'EntityGrid', icon: 'database' },
      { key: '/components/edit-drawer', label: 'EditDrawer', icon: 'panel-right' },
      { key: '/components/bulk-actions', label: 'BulkActions', icon: 'list-checks' },
      { key: '/components/relation-picker', label: 'RelationPicker', icon: 'link' },
    ]},
    { key: '/components/filter-builder', label: 'FilterBuilder', icon: 'filter' },
    { key: 'chart', label: 'Chart', icon: 'bar-chart-2', children: [
      { key: '/components/chart', label: 'Overview', icon: 'bar-chart' },
      { key: '/components/chart-specialized', label: 'Specialized', icon: 'chart-pie' },
      { key: '/components/chart-advanced', label: 'Advanced', icon: 'chart-area' },
      { key: '/components/sparkline', label: 'Sparkline', icon: 'chart-line' },
    ]},
    { key: '/components/rich-text', label: 'Rich Text', icon: 'type' },
    { key: '/components/code-editor', label: 'Code Editor', icon: 'braces' },
    { key: '/components/code-viewer', label: 'Code Viewer', icon: 'code' },
    { key: '/components/block-editor', label: 'Block Editor', icon: 'file-text' },
    { key: '/components/chat', label: 'Chat', icon: 'message-circle' },
    { key: '/components/speech-button', label: 'Speech Button', icon: 'mic' },
    { key: '/components/diff-viewer', label: 'Diff Viewer', icon: 'columns' },
    { key: '/components/json-editor', label: 'JSON Editor', icon: 'braces' },
    { key: '/components/file-manager', label: 'File manager', icon: 'folder' },
    { key: '/components/file-preview', label: 'File preview', icon: 'file-text' },
    { key: '/components/video-player', label: 'Video player', icon: 'circle-play' },
    { key: '/components/pdf-viewer', label: 'PDF viewer', icon: 'file-text' },
    { key: '/components/image-editor', label: 'Image editor', icon: 'image' },
  ]},
  // ─── Containers (7) ───
  { key: 'containers', label: 'Containers', icon: 'square', expanded: true, children: [
    { key: '/components/card', label: 'Card', icon: 'credit-card' },
    { key: '/components/tabs', label: 'Tabs', icon: 'folder-kanban' },
    { key: '/components/accordion', label: 'Accordion', icon: 'chevrons-up-down' },
    { key: '/components/wizard', label: 'Wizard', icon: 'wand-sparkles' },
    { key: '/components/inline-edit', label: 'InlineEdit', icon: 'pencil' },
    { key: '/components/splitter', label: 'Splitter', icon: 'columns' },
    { key: '/components/transfer', label: 'Transfer', icon: 'arrow-left-right' },
  ]},
  // ─── Feedback (9) ───
  { key: 'feedback', label: 'Feedback', icon: 'bell', expanded: true, children: [
    { key: '/components/dialog', label: 'Dialog', icon: 'message-square' },
    { key: '/components/alert-dialog', label: 'AlertDialog', icon: 'alert-triangle' },
    { key: '/components/drawer', label: 'Drawer', icon: 'panel-right' },
    { key: '/components/bottom-sheet', label: 'BottomSheet', icon: 'panel-bottom' },
    { key: '/components/toast', label: 'Toast', icon: 'bell-ring' },
    { key: '/components/notification-center', label: 'Notification center', icon: 'bell' },
    { key: '/components/banner', label: 'Banner', icon: 'flag' },
    { key: '/components/tooltip', label: 'Tooltip', icon: 'message-circle' },
    { key: '/components/popover', label: 'Popover', icon: 'info' },
    { key: '/components/popconfirm', label: 'Popconfirm', icon: 'circle-help' },
    { key: '/components/overlay-stack', label: 'OverlayStack', icon: 'layers' },
    { key: '/components/overlay-outlet', label: 'OverlayOutlet', icon: 'layers' },
  ]},
  // ─── Navigation (3 sub-groups) ───
  { key: 'navigation', label: 'Navigation', icon: 'compass', expanded: true, children: [
    { key: 'nav-menus', label: 'Menu', icon: 'menu', children: [
      { key: '/components/menu', label: 'Menu', icon: 'menu' },
      { key: '/components/dropdown-menu', label: 'DropdownMenu', icon: 'chevron-down' },
      { key: '/components/context-menu', label: 'ContextMenu', icon: 'mouse-pointer-click' },
      { key: '/components/command', label: 'Command', icon: 'terminal' },
      { key: '/components/split-button', label: 'SplitButton', icon: 'split' },
      { key: '/components/menubar', label: 'Menubar', icon: 'panel-top' },
      { key: '/components/nav-menu', label: 'NavMenu', icon: 'panel-left' },
      { key: '/components/navigation-menu', label: 'NavigationMenu', icon: 'compass' },
    ]},
    { key: 'nav-app', label: 'App Navigation', icon: 'compass', children: [
      { key: '/components/app-shell', label: 'AppShell', icon: 'layout-dashboard' },
      { key: '/components/navbar', label: 'Navbar', icon: 'navigation' },
      { key: '/components/sidebar', label: 'Sidebar', icon: 'sidebar' },
      { key: '/components/breadcrumb', label: 'Breadcrumb', icon: 'chevron-right' },
      { key: '/components/page-header', label: 'PageHeader', icon: 'heading-1' },
      { key: '/components/bottom-nav', label: 'BottomNav', icon: 'panel-bottom' },
    ]},
    { key: 'nav-helpers', label: 'Helpers', icon: 'pin', children: [
      { key: '/components/pagination', label: 'Pagination', icon: 'chevrons-right' },
      { key: '/components/fab', label: 'FAB', icon: 'plus-circle' },
      { key: '/components/affix', label: 'Affix', icon: 'pin' },
      { key: '/components/scroll-spy', label: 'ScrollSpy', icon: 'crosshair' },
    ]},
  ]},
  // ─── Layout (8) ───
  { key: 'layout', label: 'Layout', icon: 'layout', expanded: true, children: [
    { key: '/components/row-col', label: 'Row & Col', icon: 'columns' },
    { key: '/components/app-layout', label: 'AppLayout', icon: 'layout-dashboard' },
    { key: '/components/toolbar', label: 'Toolbar', icon: 'grip-horizontal' },
    { key: '/components/scroll-area', label: 'ScrollArea', icon: 'scroll' },
    { key: '/components/aspect-ratio', label: 'AspectRatio', icon: 'maximize' },
    { key: '/components/masonry', label: 'Masonry', icon: 'layout-grid' },
    { key: '/components/image', label: 'Image', icon: 'image' },
    { key: '/components/carousel', label: 'Carousel', icon: 'gallery-horizontal' },
    { key: '/components/relative-time', label: 'RelativeTime', icon: 'clock' },
  ]},
  // ─── Utility (2) ───
  { key: 'utility', label: 'Utility', icon: 'wrench', expanded: true, children: [
    { key: '/components/error-boundary', label: 'ErrorBoundary', icon: 'shield-check' },
    { key: '/components/provide', label: 'Provide', icon: 'share-2' },
  ]},
  // ─── Blocks: generated from packages/blocks (#1683) ───
  ...blocksNav,
  { key: 'infra', label: 'Services & Infrastructure', icon: 'cpu', expanded: true, children:
    topics.map(({ slug, label, icon }) => ({ key: '/infra/' + slug, label, icon }))},
];

/** The entries with an href on every leaf whose key is a route. */
function linked(items: NavItem[]): NavItem[] {
  return items.map((item) => item.children
    ? { ...item, children: linked(item.children) }
    : item.key.startsWith('/') ? { ...item, href: item.key } : item);
}

export const designItems = linked(designList);
export const componentItems = linked(componentList);
