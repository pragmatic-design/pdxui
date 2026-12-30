// @pdxui/ui — Web Components for Pragmatic Design
// Side-effect imports register custom elements.

// Tier 1A: Atoms
// The barrel is every component, for a page with no compiler. It does not put the «pragmatic» icon set
// on the page: an icon is loaded by name when it is drawn, as everywhere else (#47, #1566). An app that
// wants the whole set up front calls `registerPragmaticIcons()` from `@pdxui/ui/icon/pragmatic-icons`.
import './icon/pdx-icon.pdx';
import './button/pdx-button.pdx';
import './button-group/pdx-button-group.pdx';
import './copy-button/pdx-copy-button.pdx';
import './progress/pdx-progress.pdx';
import './meter/pdx-meter.pdx';
import './badge/pdx-badge.pdx';
import './chip/pdx-chip.pdx';
import './avatar/pdx-avatar.pdx';
import './avatar-group/pdx-avatar-group.pdx';
import './spinner/pdx-spinner.pdx';
import './divider/pdx-divider.pdx';
import './kbd/pdx-kbd.pdx';
import './highlight/pdx-highlight.pdx';
import './label/pdx-label.pdx';
import './input/pdx-input.pdx';
import './checkbox/pdx-checkbox.pdx';
import './radio/pdx-radio.pdx';
import './switch-toggle/pdx-switch.pdx';
import './flag/pdx-flag.pdx';

// Tier 1B: Specialized Inputs
import './password-input/pdx-password-input.pdx';
import './search-input/pdx-search-input.pdx';
import './number-input/pdx-number-input.pdx';
import './textarea/pdx-textarea.pdx';
import './input-group/pdx-input-group.pdx';
import './masked-input/pdx-masked-input.pdx';
import './otp-input/pdx-otp-input.pdx';
import './radio-group/pdx-radio-group.pdx';
import './checkbox-group/pdx-checkbox-group.pdx';
import './tag-input/pdx-tag-input.pdx';
import './localized-input/pdx-localized-input.pdx';
import './color-picker/pdx-color-picker.pdx';
import './file-upload/pdx-file-upload.pdx';
import './slider/pdx-slider.pdx';
import './rating/pdx-rating.pdx';
import './signature-pad/pdx-signature-pad.pdx';
import './segmented/pdx-segmented.pdx';
import './toggle/pdx-toggle.pdx';
import './toggle-group/pdx-toggle-group.pdx';
import './calendar/pdx-calendar.pdx';
import './time-picker/pdx-time-picker.pdx';
import './date-picker/pdx-date-picker.pdx';
import './recurrence-editor/pdx-recurrence-editor.pdx';
import './transfer/pdx-transfer.pdx';
import './mention/pdx-mention.pdx';
import './cascader/pdx-cascader.pdx';
import './tree/pdx-tree.pdx';
import './tree-select/pdx-tree-select.pdx';
import './inline-edit/pdx-inline-edit.pdx';

// Tier 1C: Forms
import './form/pdx-form.pdx';
import './form-template/pdx-form-template.pdx';
import './form-section/pdx-form-section.pdx';
import './form-actions/pdx-form-actions.pdx';
import './form-field/pdx-form-field.pdx';
import './fieldset/pdx-fieldset.pdx';
import './field-group/pdx-field-group.pdx';
import './field-list/pdx-field-list.pdx';
import './wizard/pdx-wizard.pdx';

// Tier 1D: Navigation
import './navbar/pdx-navbar.pdx';
import './sidebar/pdx-sidebar.pdx';
import './bottom-nav/pdx-bottom-nav.pdx';
import './nav-menu/pdx-nav-menu.pdx';
import './menubar/pdx-menubar.pdx';
import './navigation-menu/pdx-navigation-menu.pdx';
import './navigation-menu/pdx-navigation-menu-item.pdx';
import './menu/pdx-menu.pdx';
import './dropdown-menu/pdx-dropdown-menu.pdx';
import './context-menu/pdx-context-menu.pdx';
import './breadcrumb/pdx-breadcrumb.pdx';
import './page-header/pdx-page-header.pdx';
import './toolbar/pdx-toolbar.pdx';
import './pagination/pdx-pagination.pdx';
import './fab/pdx-fab.pdx';
import './split-button/pdx-split-button.pdx';

// Tier 1E: Layout
import './app-layout/pdx-app-layout.pdx';
import './app-shell/pdx-app-shell.pdx';
import './row/pdx-row.pdx';
import './col/pdx-col.pdx';
import './masonry/pdx-masonry.pdx';
import './splitter/pdx-splitter.pdx';
import './scroll-area/pdx-scroll-area.pdx';
import './scroll-spy/pdx-scroll-spy.pdx';
import './affix/pdx-affix.pdx';
import './aspect-ratio/pdx-aspect-ratio.pdx';
import './block-ui/pdx-block-ui.pdx';

// Tier 1F: Data Display
import './list/pdx-list.pdx';
import './listbox/pdx-listbox.pdx';
import './sortable-list/pdx-sortable-list.pdx';
import './kanban/pdx-kanban.pdx';
import './scheduler/pdx-scheduler.pdx';
import './description-list/pdx-description-list.pdx';
import './timeline/pdx-timeline.pdx';
import './statistic/pdx-statistic.pdx';
import './empty-state/pdx-empty-state.pdx';
import './image/pdx-image.pdx';
import './carousel/pdx-carousel.pdx';
import './infinite-scroll/pdx-infinite-scroll.pdx';
import './relative-time/pdx-relative-time.pdx';
// Tier 2: Overlay + Containers
import './tooltip/pdx-tooltip.pdx';
import './popover/pdx-popover.pdx';
import './popconfirm/pdx-popconfirm.pdx';
import './dialog/pdx-dialog.pdx';
import './alert-dialog/pdx-alert-dialog.pdx';
import './drawer/pdx-drawer.pdx';
import './toast/pdx-toast.pdx';
import './notification-center/pdx-notification-center.pdx';
import './file-manager/pdx-file-manager.pdx';
import './pdf-viewer/pdx-pdf-viewer.pdx';
import './image-editor/pdx-image-editor.pdx';
import './tabs/pdx-tabs.pdx';
import './accordion/pdx-accordion.pdx';
import './card/pdx-card.pdx';
import './banner/pdx-banner.pdx';
import './bottom-sheet/pdx-bottom-sheet.pdx';
import './command/pdx-command.pdx';

// Tier 3A: Data-bound
import './select/pdx-select.pdx';
import './autocomplete/pdx-autocomplete.pdx';
import './data-source/pdx-data-source.pdx';
import './data-grid/pdx-data-grid.pdx';
import './filter-builder/pdx-filter-builder.pdx';
import './auto-form/pdx-auto-form.pdx';
// CRUD primitives (compose data-grid + form-template + drawer)
import './bulk-actions/pdx-bulk-actions.pdx';
import './edit-drawer/pdx-edit-drawer.pdx';
import './entity-grid/pdx-entity-grid.pdx';
import './json-editor/pdx-json-editor.pdx';
import './relation-picker/pdx-relation-picker.pdx';
import './chart/pdx-chart.pdx';
import './chart/pdx-sparkline.pdx';
import './rich-text/pdx-rich-text.pdx';

// Infrastructure components (non-rendering / utility)
import './provide/pdx-provide.pdx';
import './error-boundary/pdx-error-boundary.pdx';
import './overlay/pdx-overlay-outlet.pdx';

// Tier 3A: Data-bound
import './gantt/pdx-gantt.pdx';
export type { GanttTask } from './gantt/gantt-model';
import './org-chart/pdx-org-chart.pdx';
import './diagram/pdx-diagram.pdx';
import './workflow/pdx-workflow.pdx';
import './workflow-editor/pdx-workflow-editor.pdx';
import './knowledge-graph/pdx-knowledge-graph.pdx';
import './knowledge-graph-3d/pdx-knowledge-graph-3d.pdx';
import './code-editor/pdx-code-editor.pdx';
import './code-viewer/pdx-code-viewer.pdx';
import './block-editor/pdx-block-editor.pdx';
import './diff-viewer/pdx-diff-viewer.pdx';
import './chat/pdx-chat.pdx';
import './speech-button/pdx-speech-button.pdx';
import './whiteboard/pdx-whiteboard.pdx';
export type { OrgPerson } from './org-chart/org-model';

// Tier 1B: Specialized Inputs
// Append new registrations to keep the manifest order of existing tags stable.
import './file-preview/pdx-file-preview.pdx';
import './video-player/pdx-video-player.pdx';
import './video-editor/pdx-video-editor.pdx';

// Tier 1A: Atoms
import './share/pdx-share.pdx';
import './barcode/pdx-barcode.pdx';
import './qr-code/pdx-qr-code.pdx';
import './code-scanner/pdx-code-scanner.pdx';
import './map/pdx-map.pdx';
import './color-gradient/pdx-color-gradient.pdx';

// Tier 1C: Forms
import './captcha/pdx-captcha.pdx';

// Tier 3A: Data-bound
import './pivot-grid/pdx-pivot-grid.pdx';

// Utilities (functions, not components)
export { autoPageSize } from './data-grid/auto-page-size';
export type { AutoPageSizeOptions } from './data-grid/auto-page-size';
