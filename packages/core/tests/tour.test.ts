// @vitest-environment node
import { expect, it } from 'vitest';
import { createTour, signal } from '../src/index';

const steps = {
    choice: { write: 'compose', read: 'review' },
    compose: { saved: 'review' },
    review: { back: 'choice', accepted: null },
} as const;

it('requires a current step event, follows both branches and resumes after remount', () => {
    const saved = signal<string | null>(null);
    const first = createTour(steps, 'choice', saved);
    expect(first.step()).toBeNull();
    first.start();
    expect(first.advance('saved')).toBe(false);
    expect(first.advance('constructor')).toBe(false);
    expect(first.advance('write')).toBe(true);
    first.pause();
    expect(first.advance('saved')).toBe(false);
    expect(saved()).toBe('compose');
    const second = createTour(steps, 'choice', saved);
    second.start();
    expect(second.step()).toBe('compose');
    second.advance('saved');
    second.advance('back');
    second.advance('read');
    expect(second.step()).toBe('review');
    second.advance('accepted');
    expect(second.step()).toBeNull();
    expect(saved()).toBeNull();
    second.start();
    expect(second.step()).toBe('choice');
});

it('ignores a stale checkpoint, resets explicitly and keeps request state local', () => {
    const saved = signal<string | null>('removed');
    const first = createTour(steps, 'choice', saved);
    const second = createTour(steps, 'choice');
    first.start();
    expect(first.step()).toBe('choice');
    first.advance('write');
    second.start();
    expect(second.step()).toBe('choice');
    first.reset();
    expect(first.step()).toBeNull();
    expect(saved()).toBeNull();
    expect(second.step()).toBe('choice');
});
