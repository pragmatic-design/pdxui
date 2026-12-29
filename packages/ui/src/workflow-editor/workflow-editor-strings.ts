import type { WorkflowIssue, WorkflowPlan } from '../diagram/workflow';
import { uiString } from '../shared/i18n';
import { registerComponentStrings } from '@pdxui/core';

registerComponentStrings('workflow-editor', {
    label: 'Workflow editor', step: 'Step', decision: 'Decision', newStep: 'New step', newDecision: 'Decision',
    addStep: 'Add step', addDecision: 'Add decision', save: 'Save draft', publish: 'Publish', simulate: 'Try path',
    leave: 'Back to editing', fail: 'Mark failed', retry: 'Retry', cancel: 'Cancel run', reset: 'Restart',
    back: 'Back one step', next: 'Continue', running: 'Choose an outcome', completed: 'Path complete',
    failed: 'Step failed', cancelled: 'Run cancelled', name: 'Step name', choices: 'Outcomes',
    outcome: 'Outcome', remove: 'Remove step', unlink: 'Remove connection',
    selection: 'Selected step', clear: 'Clear selection', noSelection: 'Choose a step',
    blank: 'Start with a step or decision.', help: 'Select a step to edit it or add its next step.',
    connect: 'Connect the ports by dragging, or activate two ports in sequence.',
    valid: 'Ready to publish', issues: 'Needs attention', end: 'This step ends the path.',
    input: 'Input', output: 'Output', both: 'Port', multiple: 'Multiple steps selected',
    refused: 'This change is protected.', invalid: 'Could not open this workflow.',
    entry: 'Choose one starting step by connecting the other steps.',
    'step-label': 'Name this step.', 'duplicate-choice': 'Use a distinct outcome name.',
    'choice-label': 'Name each outcome of this decision.', unreachable: 'Connect this step to the main path.',
    'no-exit': 'Add a path to an end step.', direction: 'Replace the connection with a one-way arrow.',
    'frame-transition': 'Connect steps instead of frames.', 'hidden-step': 'Make the step visible.',
    'hidden-transition': 'Make the connection visible.',
});

export const message = (key: string) => uiString('workflow-editor', key);

export function describeIssue(plan: WorkflowPlan, issue: WorkflowIssue) {
    const id = 'id' in issue ? issue.id : '';
    const link = plan.transitions.get(id);
    const step = plan.steps.get(link?.from ?? id);
    const name = step?.label || id;
    const target = link && plan.steps.get(link.to)?.label;
    return {
        key: issue.code + ':' + id, id: step?.id ?? '', link: link?.id,
        label: (name ? name + (target ? ' → ' + target : '') + ' · ' : '') + message(issue.code),
    };
}
