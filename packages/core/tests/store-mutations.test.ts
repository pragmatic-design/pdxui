import { expect, it } from 'vitest';
import { batch, effect, store } from '../src/index';

it('direct writes beyond the end update length, sparse iteration and affected indexes together', () => {
    const list = store([1, 2, 3]);
    const seen: string[] = [];
    const stop = effect(() => { seen.push([list.length, list.join(','), Object.keys(list)].join('|')); });
    const lengths: number[] = [];
    const stopLength = effect(() => { lengths.push(list.length); });
    list[4] = 5;
    expect(lengths).toEqual([3, 5]);
    stopLength();
    expect(seen).toEqual(['3|1,2,3|0,1,2', '5|1,2,3,,5|0,1,2,4']);
    list[4] = 5;
    expect(seen).toHaveLength(2);
    delete list[1];
    list.length = 1;
    expect(seen.at(-1)).toBe('1|1|0');
    stop();
});

it('fluent methods keep the reactive receiver for object keys, delete keeps its boolean', () => {
    const key = {};
    const map = store(new Map<object, number>());
    const set = store(new Set<object>());
    let latest = '';
    const stop = effect(() => { latest = [map.has(key), set.has(key)].join(); });
    expect(map.set(key, 1)).toBe(map);
    expect(set.add(key)).toBe(set);
    expect(latest).toBe('true,true');
    expect(map.set(key, 2).delete(key)).toBe(true);
    expect(set.add(key).delete(key)).toBe(true);
    expect(latest).toBe('false,false');
    stop();
});

it('batch notifications for one native operation and preserve the array receiver', () => {
    const list = store([1, 2, 3, 4]);
    const seen: string[] = [];
    const stop = effect(() => { seen.push(list.join()); });
    list.splice(1, 2, 9);
    expect(list.reverse()).toBe(list);
    list.sort();
    list.fill(0, 0, 2);
    list.copyWithin(1, 2);
    expect(seen).toEqual(['1,2,3,4', '1,9,4', '4,9,1', '1,4,9', '0,0,9', '0,9,9']);
    stop();
});

it('unmodified collections do not notify observers', () => {
    const set = store(new Set([1]));
    const map = store(new Map([[1, 'a']]));
    let runs = 0;
    const stop = effect(() => { runs++; set.has(1); map.get(1); });
    set.add(1);
    set.delete(2);
    map.set(1, 'a');
    map.delete(2);
    expect(runs).toBe(1);
    stop();
});

it('does not wake readers of unrelated keys, even when keys collide with property names', () => {
    const key = {};
    const map = store(new Map<unknown, string>([[key, 'a']]));
    const set = store(new Set(['size']));
    const seen: string[] = [];
    const stop = effect(() => { seen.push(String(map.get(key)) + set.has('size')); });
    for (let i = 0; i < 100; i++) { map.set(i, 'b'); set.add(String(i)); }
    map.set(key, 'c');
    set.delete('size');
    map.clear();
    expect(seen).toEqual(['atrue', 'ctrue', 'cfalse', 'undefinedfalse']);
    stop();
});

it('normalises fractional splice offsets before notifying indexed readers', () => {
    const list = store([0, 1, 2]);
    const seen: number[] = [];
    const stop = effect(() => { seen.push(list[1]); });
    list.splice(1.75, 1, 9);
    expect(seen).toEqual([1, 9]);
    stop();
});

it.each([10, 100, 10000])('runs one observer per array mutation at length %i', n => {
    const list = store(Array.from({ length: n }, (_, i) => i));
    let runs = 0;
    const stop = effect(() => { list.join(); runs++; });
    list.reverse();
    list.sort((a, b) => a - b);
    list.fill(3);
    list.splice(1, 3, 5);
    expect(runs).toBe(5);
    batch(() => { list.fill(1); list.splice(0, 1, 2); });
    expect(runs).toBe(6);
    stop();
});
