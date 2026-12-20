import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filterDirectory, mergeServerHits } from '../src/lib/serverDirectory.js';

const { entries } = JSON.parse(readFileSync(new URL('../src/data/server-directory.json', import.meta.url), 'utf8'));

test('the directory preserves 570 source listings across 568 unique Minecraft hosts', () => {
    assert.equal(entries.length, 568);
    const hosts = new Set();
    const slugs = new Set();
    for (const { name, address, sources } of entries) {
        assert.match(name, /\S/);
        assert.ok(address.length <= 253, address);
        assert.match(address, /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i);
        assert.ok(!hosts.has(address.toLowerCase()), address);
        hosts.add(address.toLowerCase());
        assert.ok(Array.isArray(sources) && sources.length > 0, address);
        for (const slug of sources) {
            assert.match(slug, /^[a-z0-9][a-z0-9_.-]*$/i);
            assert.ok(!slugs.has(slug.toLowerCase()), slug);
            slugs.add(slug.toLowerCase());
        }
    }
    assert.equal(slugs.size, 570);
    const shared = entries.filter((entry) => entry.sources.length > 1);
    assert.deepEqual(Object.fromEntries(shared.map(({ address, sources }) => [address, [...sources].sort()])), {
        'coding-area.net': ['codingarea', 'codingareanetwork'],
        'foxxi.net': ['foxxi', 'foxxinet']
    });
});

test('the snapshot contains distinct game tags and omits live population fields', () => {
    const modes = new Set();
    for (const entry of entries) {
        assert.ok(!Object.hasOwn(entry, 'onlinePlayers') && !Object.hasOwn(entry, 'maxPlayers'), entry.address);
        if (!Object.hasOwn(entry, 'tags')) continue;
        assert.ok(Array.isArray(entry.tags) && entry.tags.length > 0, entry.address);
        assert.equal(new Set(entry.tags).size, entry.tags.length, entry.address);
        for (const tag of entry.tags) {
            assert.match(tag, /^\S(?:.*\S)?$/);
            modes.add(tag);
        }
    }
    assert.equal(entries.filter((entry) => entry.tags).length, 181);
    assert.equal(modes.size, 32);
});

test('every letter and the numeric group have results and cover the whole directory', () => {
    assert.deepEqual(filterDirectory(entries, {}), entries);
    let count = 0;
    for (const letter of '#ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
        const matches = filterDirectory(entries, { letter });
        assert.ok(matches.length > 0, letter);
        for (const { name } of matches) {
            if (letter === '#') assert.match(name, /^\d/);
            else assert.equal(name[0].toUpperCase(), letter, name);
        }
        count += matches.length;
    }
    assert.equal(count, entries.length);
});

test('search matches partial names, addresses and tags, combined with exact game modes and initials', () => {
    const names = (filters) => filterDirectory(entries, filters).map((entry) => entry.name);
    assert.deepEqual(names({ q: 'aCk PLasMa' }), ['Black Plasma Studios Network']);
    assert.deepEqual(names({ q: 'ABSENTmp' }), ['absent community server']);
    assert.deepEqual(names({ q: 'sPeEd Bu', letter: 'M', mode: 'Survival' }), ['MORVADI']);
    assert.deepEqual(names({ q: 'sPeEd Bu', letter: 'M', mode: 'Survival Games' }), ['Mineplex']);
    assert.deepEqual(names({ mode: 'Surviv' }), []);
});

test('live results win across case and default port variants before applying the hit limit', () => {
    const [first, second, third] = entries;
    const live = [
        { address: second.address.toUpperCase(), onlinePlayers: 0 },
        { address: first.address + ':25565', onlinePlayers: 8 }
    ];
    const alternate = { ...first, address: first.address + ':25566' };
    const imported = [first, second, alternate, third];
    assert.deepEqual(mergeServerHits(live, imported, 3), [...live, alternate]);
    assert.deepEqual(mergeServerHits(live, imported, 1), [live[0]]);
    assert.deepEqual(mergeServerHits([], imported, 2), [first, second]);
});
