// The showcase sidebar's entries: the Design System section's and the Components section's.
//
// A leaf's key is its route, and it is given that route as its href (#1534): pdx-nav-menu draws an entry
// with an href as a link, so it opens in a new tab, copies as a link and is announced as the current page.
// Without one it drew a button, and the shell navigated on pdx-select. A group's key is only a name.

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
    { key: '/design/animations', label: 'Animations', icon: 'sparkles' },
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
      { key: '/components/label', label: 'Label' },
      { key: '/components/input', label: 'Input' },
      { key: '/components/textarea', label: 'Textarea' },
      { key: '/components/input-group', label: 'InputGroup' },
      { key: '/components/password', label: 'Password' },
      { key: '/components/search', label: 'Search' },
      { key: '/components/mention', label: 'Mention' },
    ]},
    { key: 'number-inputs', label: 'Number & Code', icon: 'hash', children: [
      { key: '/components/number-input', label: 'NumberInput' },
      { key: '/components/masked-input', label: 'MaskedInput' },
      { key: '/components/otp', label: 'OTP' },
      { key: '/components/slider', label: 'Slider' },
      { key: '/components/rating', label: 'Rating' },
      { key: '/components/signature-pad', label: 'Signature Pad' },
    ]},
    { key: 'selection-inputs', label: 'Selection', icon: 'check-square', children: [
      { key: '/components/checkbox', label: 'Checkbox' },
      { key: '/components/checkbox-group', label: 'Checkbox Group' },
      { key: '/components/radio', label: 'Radio' },
      { key: '/components/switch', label: 'Switch' },
      { key: '/components/toggle', label: 'Toggle' },
      { key: '/components/toggle-group', label: 'ToggleGroup' },
      { key: '/components/segmented', label: 'Segmented' },
      { key: '/components/listbox', label: 'Listbox' },
    ]},
    { key: 'pickers', label: 'Pickers', icon: 'list-filter', children: [
      { key: '/components/select', label: 'Select' },
      { key: '/components/autocomplete', label: 'Autocomplete' },
      { key: '/components/date-picker', label: 'DatePicker' },
      { key: '/components/time-picker', label: 'TimePicker' },
      { key: '/components/recurrence-editor', label: 'RecurrenceEditor' },
      { key: '/components/color-picker', label: 'ColorPicker' },
      { key: '/components/tag-input', label: 'TagInput' },
      { key: '/components/localized-input', label: 'LocalizedInput' },
      { key: '/components/cascader', label: 'Cascader' },
      { key: '/components/tree-select', label: 'TreeSelect' },
      { key: '/components/file-upload', label: 'FileUpload' },
    ]},
    { key: 'form-system', label: 'Form System', icon: 'file-text', children: [
      { key: '/components/form-field', label: 'FormField' },
      { key: '/components/fieldset', label: 'Fieldset' },
      { key: '/components/field-group', label: 'FieldGroup' },
      { key: '/components/field-list', label: 'FieldList' },
      { key: '/components/form', label: 'Basics' },
      { key: '/components/form-advanced', label: 'Advanced' },
      { key: '/components/form-composition', label: 'Composition' },
      { key: '/components/auto-form', label: 'Auto Form' },
    ]},
  ]},
  // ─── Data (3 sub-groups) ───
  { key: 'data', label: 'Data', icon: 'database', expanded: true, children: [
    { key: 'data-display', label: 'Display', icon: 'list', children: [
      { key: '/components/list', label: 'List' },
      { key: '/components/kanban', label: 'Kanban' },
      { key: '/components/scheduler', label: 'Scheduler' },
      { key: '/components/tree', label: 'Tree' },
      { key: '/components/description-list', label: 'DescriptionList' },
      { key: '/components/statistic', label: 'Statistic' },
      { key: '/components/empty-state', label: 'EmptyState' },
      { key: '/components/timeline', label: 'Timeline' },
      { key: '/components/infinite-scroll', label: 'InfiniteScroll' },
      { key: '/components/block-ui', label: 'BlockUI' },
      { key: '/components/progress', label: 'Progress' },
      { key: '/components/meter', label: 'Meter' },
    ]},
    { key: '/components/data-source', label: 'DataSource', icon: 'database' },
    { key: 'data-grid', label: 'DataGrid', icon: 'table', children: [
      { key: '/components/data-grid', label: 'Overview' },
      { key: '/components/data-grid-filtering', label: 'Filtering' },
      { key: '/components/data-grid-selection', label: 'Selection' },
      { key: '/components/data-grid-grouping', label: 'Grouping' },
      { key: '/components/data-grid-editing', label: 'Editing' },
      { key: '/components/data-grid-toolbar', label: 'Advanced' },
    ]},
    { key: 'crud', label: 'CRUD', icon: 'pencil', children: [
      { key: '/components/entity-grid', label: 'EntityGrid' },
      { key: '/components/edit-drawer', label: 'EditDrawer' },
      { key: '/components/bulk-actions', label: 'BulkActions' },
      { key: '/components/relation-picker', label: 'RelationPicker' },
    ]},
    { key: '/components/filter-builder', label: 'FilterBuilder', icon: 'filter' },
    { key: 'chart', label: 'Chart', icon: 'bar-chart-2', children: [
      { key: '/components/chart', label: 'Overview' },
      { key: '/components/chart-specialized', label: 'Specialized' },
      { key: '/components/chart-advanced', label: 'Advanced' },
    ]},
    { key: '/components/rich-text', label: 'Rich Text', icon: 'type' },
    { key: '/components/json-editor', label: 'JSON Editor', icon: 'braces' },
    { key: '/components/file-manager', label: 'File manager', icon: 'folder' },
    { key: '/components/pdf-viewer', label: 'PDF viewer', icon: 'file-text' },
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
      { key: '/components/menu', label: 'Menu' },
      { key: '/components/dropdown-menu', label: 'DropdownMenu' },
      { key: '/components/context-menu', label: 'ContextMenu' },
      { key: '/components/split-button', label: 'SplitButton' },
      { key: '/components/menubar', label: 'Menubar' },
      { key: '/components/nav-menu', label: 'NavMenu' },
      { key: '/components/navigation-menu', label: 'NavigationMenu' },
    ]},
    { key: 'nav-app', label: 'App Navigation', icon: 'compass', children: [
      { key: '/components/app-shell', label: 'AppShell' },
      { key: '/components/navbar', label: 'Navbar' },
      { key: '/components/sidebar', label: 'Sidebar' },
      { key: '/components/breadcrumb', label: 'Breadcrumb' },
      { key: '/components/page-header', label: 'PageHeader' },
      { key: '/components/bottom-nav', label: 'BottomNav' },
    ]},
    { key: 'nav-helpers', label: 'Helpers', icon: 'pin', children: [
      { key: '/components/pagination', label: 'Pagination' },
      { key: '/components/fab', label: 'FAB' },
      { key: '/components/affix', label: 'Affix' },
      { key: '/components/scroll-spy', label: 'ScrollSpy' },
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
  // HACK: Preferences and Records are hidden until their blocks are removed from packages/blocks
  // (their parts live in app-frame; attachments-panel repeats a component). Remove with them.
  ...blocksNav.map((group) => ({
    ...group,
    children: group.children?.filter((c) => c.key !== '/blocks/preferences' && c.key !== '/blocks/records'),
  })),
  // ─── Infrastructure (7) ───
  { key: 'infra', label: 'Infrastructure', icon: 'cpu', expanded: true, children: [
    { key: '/infra/overlay', label: 'Overlay System', icon: 'layers' },
    { key: '/infra/positioning', label: 'Positioning', icon: 'target' },
    { key: '/infra/focus', label: 'Focus Management', icon: 'eye' },
    { key: '/infra/selection', label: 'Selection Model', icon: 'check-square' },
    { key: '/infra/virtualizer', label: 'Virtualization', icon: 'rows-3' },
    { key: '/infra/drag', label: 'Drag & Drop', icon: 'grip-vertical' },
    { key: '/infra/container', label: 'Container Size', icon: 'maximize' },
  ]},
];

/** The entries with an href on every leaf whose key is a route. */
function linked(items: NavItem[]): NavItem[] {
  return items.map((item) => item.children
    ? { ...item, children: linked(item.children) }
    : item.key.startsWith('/') ? { ...item, href: item.key } : item);
}

export const designItems = linked(designList);
export const componentItems = linked(componentList);
