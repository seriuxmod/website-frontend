import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { enrichEntries, rankedServers, shownCount, counts } from '../src/lib/serverListing.js';

const read = (file) => JSON.parse(readFileSync(new URL('../src/data/' + file + '.json', import.meta.url), 'utf8'));
const directory = read('server-directory');
const stats = read('server-statistics');
const languages = read('server-languages');
const entries = enrichEntries(directory.entries, stats, languages);

test('the first 20 results expand in groups of 20 with a final partial group', () => {
    for (const p of [null, '', '0', '-1', '1', 'invalid', '2.1']) assert.equal(shownCount(p, 568), 20);
    assert.equal(shownCount(2, 568), 40);
    assert.equal(shownCount(28, 568), 560);
    assert.equal(shownCount(29, 568), 568);
    assert.equal(shownCount(3, 12), 12);
    assert.equal(shownCount(1, 0), 0);
});

test('all snapshot metadata maps to known servers without replacing missing values by zero', () => {
    const known = new Set(entries.map((e) => e.address));
    for (const part of [stats.online, stats.weeklyChange, stats.highlights, stats.reference.rows, languages]) {
        for (const key of Object.keys(part)) assert.ok(known.has(key), key);
    }
    const ordered = rankedServers(entries, {});
    assert.equal(ordered.length, 568);
    assert.equal(ordered[0].address, 'mc.hypixel.net');
    assert.equal(ordered.at(-1).online, undefined);
    assert.ok(ordered.findIndex((e) => e.online === 0) < ordered.findIndex((e) => e.online == null));
    assert.equal(
        rankedServers(entries, { online: true }).length,
        Object.values(stats.online).filter((n) => n > 0).length
    );
    assert.equal(stats.reference.relativeHours.length, 24);
    assert.equal(counts(entries, 'languages').length, 34);
    assert.equal(counts(entries, 'tags').filter(([, n]) => n >= 5).length, 32);
});

test('rating and trend order handle unreported values, zero and negative changes', () => {
    const byRating = rankedServers(entries, { sort: 'rating' });
    assert.equal(byRating[0].address, 'jogar.gladmc.com');
    assert.equal(byRating.at(-1).rating, undefined);
    const byTrend = rankedServers(entries, { sort: 'trend' });
    assert.equal(byTrend[0].address, 'spotgames.net');
    const changes = byTrend.map((e) => e.change);
    assert.ok(changes.indexOf(0) > 0 && changes.indexOf(0) < changes.indexOf(-12));
    assert.ok(changes.indexOf(-12) < changes.indexOf(undefined));
});

test('filters intersect before pagination and never infer partner status', () => {
    const filtered = rankedServers(entries, { language: 'de', mode: 'BedWars', online: true });
    assert.ok(filtered.length > 0);
    assert.ok(filtered.every((e) => e.languages.includes('de') && e.tags.includes('BedWars') && e.online > 0));
    assert.deepEqual(
        rankedServers(entries, { pins: ['symtox.net'], q: 'Symtox' }).map((e) => e.address),
        ['symtox.net']
    );
    assert.deepEqual(rankedServers(entries, { partners: true }), []);
    assert.equal(rankedServers([{ ...entries[0], partner: true }, entries[1]], { partners: true }).length, 1);
});
