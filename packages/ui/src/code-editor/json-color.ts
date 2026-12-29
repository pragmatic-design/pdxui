import { tokens, paint } from './scan';

export function jsonTokens(source: string) { return tokens(source); }

export function colorCode(layer: HTMLElement, source: string) {
    paint(layer, source, jsonTokens);
}
