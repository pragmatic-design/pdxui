import { registerComponentStrings } from '@pdxui/core';
import { uiString } from '../shared/i18n';

registerComponentStrings('chat', {
    title: 'Conversation', user: 'You', assistant: 'Assistant', agent: 'Support', system: 'Update',
    empty: 'Start a conversation', input: 'Message', placeholder: 'Write a message…', send: 'Send message',
    latest: 'Latest messages', pending: 'Replying…', stopped: 'Reply stopped', stop: 'Stop reply',
    failed: 'Could not finish the reply.', retry: 'Try again', regenerate: 'Regenerate',
    historyFailed: 'Could not load messages.', loading: 'Loading messages…', suggestions: 'Suggested messages',
});

export const text = (key: string) => uiString('chat', key);
