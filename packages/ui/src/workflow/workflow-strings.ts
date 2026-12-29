import { registerComponentStrings } from '@pdxui/core';

registerComponentStrings('workflow', {
    label: 'Workflow', empty: 'Choose a workflow.', loading: 'Loading history…',
    invalid: 'Check the workflow steps and event order.', failed: 'Failed',
    loadError: 'Could not load history.', retryLoad: 'Try again', partial: 'Provide the complete run in execution order.',
    running: 'In progress', completed: 'Completed', cancelled: 'Cancelled',
    fail: 'Attempt failed', retry: 'Retry', cancel: 'Cancelled', transition: 'Transition',
    smaller: 'Zoom out', larger: 'Zoom in', fit: 'Fit', locate: 'Current step',
    visits: 'Visits', history: 'Event history', latest: 'Live', previous: 'Previous event', next: 'Next event',
});
