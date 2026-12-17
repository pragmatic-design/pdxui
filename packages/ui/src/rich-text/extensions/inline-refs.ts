// ── pdx-rich-text's mentions and variables (#1699) ────────────────
// What the component's `mentionSource`, `mentionTrigger` and `variables` props become: the two
// suggestion lists a typed `@` and `{{` open, and the variables the toolbar's menu offers. The props
// are read when a trigger is typed or the menu opens, so a change applies without a rebuild.

import type { Extension } from '../state/plugin.js';
import { suggestions } from './suggest.js';
import { mentionNode, variableNode } from './inline-atoms.js';
import { filterSuggestions } from '../../mention/suggestion-keys';
import type { MentionItem } from '../../mention/mention-types';
import { uiString } from '../../shared/i18n';
import '../rich-text-strings';
import '../../mention/mention-strings';

/** The component's props, read when needed, and where a picked mention is announced. */
export interface InlineRefProps {
  mentionSource(): unknown;
  mentionTrigger(): string;
  variables(): unknown;
  onMention(mention: { id: string; label: string }): void;
}

type Person = { id?: unknown; label?: unknown };
type MergeVariable = { key?: unknown; label?: unknown; group?: unknown };
const MAX_SUGGESTIONS = 10;
const personItem = (p: Person): MentionItem => ({ value: String(p.id ?? ''), label: String(p.label ?? p.id ?? '') });

/** The people `source` suggests for `query`: filtered here from an array, searched by a function. */
function mentionItems(source: unknown, query: string): readonly MentionItem[] | Promise<readonly MentionItem[]> {
  if (typeof source === 'function') {
    return Promise.resolve((source as (q: string) => unknown)(query))
      .then(rows => (Array.isArray(rows) ? rows as Person[] : []).map(personItem).slice(0, MAX_SUGGESTIONS));
  }
  return Array.isArray(source) ? filterSuggestions((source as Person[]).map(personItem), query, MAX_SUGGESTIONS) : [];
}

/** The variables as suggestions: the key is the value, the group the description. */
export function variableItems(list: unknown): MentionItem[] {
  return (Array.isArray(list) ? list as MergeVariable[] : []).filter(v => v && v.key).map(v => ({
    value: String(v.key), label: String(v.label ?? v.key), description: v.group ? String(v.group) : undefined,
  }));
}

/** The two suggestion extensions: people after the mention trigger, variables after `{{`. */
export function inlineRefExtensions(props: InlineRefProps): Extension[] {
  return [
    suggestions({
      name: 'mentionSuggestions',
      trigger: () => (props.mentionSource() ? props.mentionTrigger() || '@' : ''),
      items: (query) => mentionItems(props.mentionSource(), query),
      node: (item, trigger) => mentionNode(item.value, item.label, trigger),
      label: () => uiString('mention', 'label'),
      onPick: (item) => props.onMention({ id: item.value, label: item.label }),
    }),
    suggestions({
      name: 'variableSuggestions',
      trigger: () => (variableItems(props.variables()).length ? '{{' : ''),
      items: (query) => filterSuggestions(variableItems(props.variables()), query, MAX_SUGGESTIONS),
      node: (item) => variableNode(item.value),
      label: () => uiString('rich-text', 'variables'),
    }),
  ];
}
