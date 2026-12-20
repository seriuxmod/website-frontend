import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const source = html.match(/<script id="site-entry-bootstrap">([\s\S]*?)<\/script>/)?.[1];
assert.ok(source, 'the first-paint controller must exist in the actual entry HTML');

function events() {
    const listeners = new Map();
    return {
        addEventListener(type, callback) {
            if (!listeners.has(type)) listeners.set(type, new Set());
            listeners.get(type).add(callback);
        },
        removeEventListener(type, callback) {
            listeners.get(type)?.delete(callback);
        },
        dispatch(type, extra = {}) {
            for (const callback of [...(listeners.get(type) ?? [])]) callback({ type, ...extra });
        },
        countListeners() {
            return [...listeners.values()].reduce((sum, set) => sum + set.size, 0);
        }
    };
}

function boot({ pathname = '/', reducedMotion = false, inert = false } = {}) {
    let now = 0;
    let nextTimer = 1;
    const timers = new Map();
    const window = {
        ...events(),
        location: { pathname },
        matchMedia: () => ({ matches: reducedMotion }),
        setTimeout(callback, delay) {
            const id = nextTimer++;
            timers.set(id, { callback, at: now + delay });
            return id;
        },
        clearTimeout(id) {
            timers.delete(id);
        }
    };
    const skip = events();
    const overlay = {
        ...events(),
        hidden: true,
        dataset: {},
        style: {
            setProperty(name, value) {
                this[name] = value;
            }
        },
        querySelector: () => skip,
        contains: (element) => element === skip
    };
    const app = { inert };
    const root = { dataset: {}, style: { overflow: 'scroll', scrollbarGutter: 'auto' } };
    const previousFocus = {
        isConnected: true,
        focus() {
            document.activeElement = previousFocus;
        }
    };
    const document = {
        ...events(),
        documentElement: root,
        activeElement: previousFocus,
        getElementById: (id) => (id === 'site-entry' ? overlay : app)
    };
    vm.runInNewContext(source, { window, document, performance: { now: () => now } });

    function advance(milliseconds) {
        const until = now + milliseconds;
        for (;;) {
            const next = [...timers].filter(([, timer]) => timer.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
            if (!next) break;
            const [id, timer] = next;
            timers.delete(id);
            now = timer.at;
            timer.callback();
        }
        now = until;
    }

    return { window, document, root, overlay, app, skip, previousFocus, timers, advance };
}

test('homepage entry starts before React, covers the page and fences underlying controls', () => {
    const { root, overlay, app } = boot();
    assert.equal(overlay.hidden, false);
    assert.equal(root.dataset.siteEntry, 'loading');
    assert.equal(root.style.overflow, 'hidden');
    assert.equal(app.inert, true);
    const word = html.match(/<p class="site-entry-word"[^>]*>([\s\S]*?)<\/p\s*>/)?.[1] ?? '';
    assert.equal(word.replace(/<[^>]*>|\s/g, ''), 'SERIUXMOD');
});

test('the loading stage is decorative and honest: no fake percentage, accessible status label', () => {
    const stage = html.match(/<div id="site-entry"[\s\S]*?<div id="app">/)?.[0] ?? '';
    assert.match(stage, /role="status"[^>]*aria-label="SeriuxMod wird vorbereitet"/);
    assert.equal((stage.match(/<i style="--i: \d+"><\/i\s*>/g) ?? []).length, 10);
    assert.doesNotMatch(stage.replace(/<[^>]*>/g, ''), /\d+\s*%/);
    const reduced = html.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n {12}\}/)?.[1] ?? '';
    assert.match(reduced, /\.site-entry-word > span/);
    assert.match(reduced, /animation:\s*none/);
});

test('direct login callbacks, legal and application routes never receive a blocking intro', () => {
    for (const pathname of ['/auth/callback', '/privacy', '/friends', '/community/skins']) {
        const { root, overlay, app, timers, window } = boot({ pathname });
        assert.equal(overlay.hidden, true, pathname);
        assert.equal(app.inert, false, pathname);
        assert.equal(root.dataset.siteEntry, undefined, pathname);
        assert.equal(timers.size, 0, pathname);
        assert.equal(window.countListeners(), 0, pathname);
    }
});

test('ready is idempotent under React StrictMode and releases all transient locks after the reveal', () => {
    const { window, root, overlay, app, timers, advance } = boot();
    advance(100);
    window.dispatch('seriux-home-ready');
    window.dispatch('seriux-home-ready');
    advance(1249);
    assert.equal(root.dataset.siteEntry, 'loading');
    advance(1);
    assert.equal(root.dataset.siteEntry, 'revealing');
    assert.equal(overlay.dataset.phase, 'leaving');
    advance(1060);
    assert.equal(overlay.hidden, true);
    assert.equal(app.inert, false);
    assert.equal(root.dataset.siteEntry, undefined);
    assert.equal(root.style.overflow, 'scroll');
    assert.equal(root.style.scrollbarGutter, 'auto');
    assert.equal(timers.size, 0);
    assert.equal(window.countListeners(), 0);
});

test('missing app readiness cannot leave an endless brand screen or inert application', () => {
    const { root, overlay, app, timers, advance } = boot();
    advance(2800);
    assert.equal(root.dataset.siteEntry, 'revealing');
    advance(1060);
    assert.equal(overlay.hidden, true);
    assert.equal(app.inert, false);
    assert.equal(timers.size, 0);
});

test('Escape and the keyboard-accessible skip control immediately release the page and restore focus', () => {
    for (const method of ['escape', 'button']) {
        const { document, skip, overlay, app, previousFocus, timers, advance } = boot();
        document.activeElement = skip;
        if (method === 'escape') document.dispatch('keydown', { key: 'Escape' });
        else skip.dispatch('click');
        assert.equal(overlay.hidden, true, method);
        assert.equal(app.inert, false, method);
        assert.equal(document.activeElement, previousFocus, method);
        assert.equal(timers.size, 0, method);
        advance(10_000);
        assert.equal(overlay.hidden, true, method);
    }
});

test('route cancellation and pagehide clean up without replaying the intro on client-side navigation', () => {
    for (const event of ['seriux-entry-cancel', 'pagehide']) {
        const { window, overlay, app, timers } = boot();
        window.dispatch(event);
        assert.equal(overlay.hidden, true, event);
        assert.equal(app.inert, false, event);
        assert.equal(timers.size, 0, event);
        window.dispatch('seriux-home-ready');
        assert.equal(overlay.hidden, true, event);
        assert.equal(timers.size, 0, event);
    }
});

test('reduced motion keeps a gentle opacity fade and an already-inert root is not incorrectly unlocked', () => {
    const { window, overlay, app, advance } = boot({ reducedMotion: true, inert: true });
    assert.equal(overlay.style['--entry-exit-ms'], '500ms');
    window.dispatch('seriux-home-ready');
    advance(1350 + 660);
    assert.equal(overlay.hidden, true);
    assert.equal(app.inert, true);
});

test('a late-ready application does not pay the minimum intro duration twice', () => {
    const { window, root, overlay, advance } = boot();
    advance(2000);
    window.dispatch('seriux-home-ready');
    advance(0);
    assert.equal(root.dataset.siteEntry, 'revealing');
    advance(1060);
    assert.equal(overlay.hidden, true);
});

test('the actual opacity transition, not an unrelated transition or early timeout, completes the intro', () => {
    const { window, root, overlay, skip, app, timers, advance } = boot();
    window.dispatch('seriux-home-ready');
    advance(1350);
    overlay.dispatch('transitionend', { target: skip, propertyName: 'opacity' });
    overlay.dispatch('transitionend', { target: overlay, propertyName: 'transform' });
    advance(450);
    assert.equal(root.dataset.siteEntry, 'revealing');
    assert.equal(overlay.hidden, false);
    assert.equal(app.inert, true);
    overlay.dispatch('transitionend', { target: overlay, propertyName: 'opacity' });
    assert.equal(overlay.hidden, true);
    assert.equal(app.inert, false);
    assert.equal(overlay.countListeners(), 0);
    assert.equal(timers.size, 0);
});

test('the scoped crossfade survives the global reduced-motion reset without a wipe or transform', () => {
    const style = html.match(/\.site-entry\s*\{([\s\S]*?)\}/)?.[1];
    assert.ok(style);
    assert.match(style, /transition-property:\s*opacity/);
    assert.match(style, /transition-duration:\s*var\(--entry-exit-ms,[^)]+\)\s*!important/);
    assert.doesNotMatch(style, /clip-path\s*:|transform\s*:/);
});
