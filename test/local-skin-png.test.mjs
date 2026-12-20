import test from 'node:test';
import assert from 'node:assert/strict';
import { crc32, deflateSync } from 'node:zlib';
import { inspectSkinPng, decodeSkinPng } from '../src/lib/localSkinPng.js';

function chunk(name, data = Buffer.alloc(0)) {
    const bytes = Buffer.concat([Buffer.from(name), data]);
    const length = Buffer.alloc(4);
    const crc = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    crc.writeUInt32BE(crc32(bytes));
    return Buffer.concat([length, bytes, crc]);
}

function png(width = 64, height = 64, extra = []) {
    const header = Buffer.alloc(13);
    header.writeUInt32BE(width);
    header.writeUInt32BE(height, 4);
    header[8] = 8;
    header[9] = 6;
    return new File(
        [
            Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
            chunk('IHDR', header),
            ...extra,
            chunk('IDAT', deflateSync(Buffer.alloc((width * 4 + 1) * height))),
            chunk('IEND')
        ],
        'local.png'
    );
}

test('Accept both Minecraft skin formats regardless of browser MIME hints', async () => {
    for (const height of [32, 64]) {
        assert.deepEqual(await inspectSkinPng(png(64, height)), { width: 64, height });
    }
});

test('Reject renamed, incomplete, animated or wrongly sized files before decoding', async () => {
    const valid = png();
    await assert.rejects(inspectSkinPng(new File(['x'.repeat(100)], 'renamed.png', { type: 'image/png' })), /PNG/);
    await assert.rejects(inspectSkinPng(valid.slice(0, -1)), /PNG/);
    await assert.rejects(inspectSkinPng(png(32, 64)), /64 ×/);
    await assert.rejects(inspectSkinPng(png(64, 16)), /64 ×/);
    await assert.rejects(inspectSkinPng(png(64, 64, [chunk('acTL', Buffer.alloc(8))])), /Animation/);
    await assert.rejects(inspectSkinPng({ size: 2 * 1024 * 1024 + 1 }), /2 MB/);
});

test('A failed browser decode releases the local object URL', async (t) => {
    let source;
    const previous = globalThis.Image;
    globalThis.Image = class {
        async decode() {
            source = this.src;
            throw new Error('Invalid pixel data');
        }
    };
    t.after(() => {
        if (previous) globalThis.Image = previous;
        else delete globalThis.Image;
    });
    const revoke = t.mock.method(URL, 'revokeObjectURL');
    await assert.rejects(decodeSkinPng(png()), /PNG/);
    assert.match(source, /^blob:/);
    assert.equal(revoke.mock.callCount(), 1);
    assert.equal(revoke.mock.calls[0].arguments[0], source);
});
