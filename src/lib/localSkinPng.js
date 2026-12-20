const MAX_SIZE = 2 * 1024 * 1024;
const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const INVALID = 'Die Datei ist keine gültige PNG. Wähle eine andere Datei aus.';

// Check the actual file before starting a decoder. MIME types and extensions can be misleading.
export async function inspectSkinPng(file) {
    if (file.size > MAX_SIZE) throw new Error('Die PNG darf maximal 2 MB groß sein.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length < 45 || SIGNATURE.some((value, i) => bytes[i] !== value)) throw new Error(INVALID);
    const png = new DataView(bytes.buffer);
    if (png.getUint32(8) !== 13 || png.getUint32(12) !== 0x49484452) throw new Error(INVALID);
    const width = png.getUint32(16);
    const height = png.getUint32(20);
    if (width !== 64 || (height !== 32 && height !== 64)) {
        throw new Error('Dein Skin muss 64 × 64 oder 64 × 32 Pixel groß sein.');
    }
    // A PNG animation can decode many frames. Only static skins are supported.
    let data = false;
    for (let offset = 33; offset + 12 <= bytes.length; ) {
        const length = png.getUint32(offset);
        const type = png.getUint32(offset + 4);
        offset += length + 12;
        if (offset > bytes.length || type === 0x49484452) throw new Error(INVALID);
        if (type === 0x6163544c) throw new Error('Wähle eine PNG ohne Animation aus.');
        if (type === 0x49444154 && length) data = true;
        if (type === 0x49454e44) {
            if (!data || length || offset !== bytes.length) throw new Error(INVALID);
            return { width, height };
        }
    }
    throw new Error(INVALID);
}

export async function decodeSkinPng(file) {
    const { width, height } = await inspectSkinPng(file);
    const image = new Image();
    const url = URL.createObjectURL(new Blob([file], { type: 'image/png' }));
    try {
        image.src = url;
        await image.decode();
        if (image.naturalWidth !== width || image.naturalHeight !== height) throw new Error();
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(image, 0, 0);
        return { canvas, width, height, name: file.name };
    } catch {
        throw new Error(INVALID);
    } finally {
        URL.revokeObjectURL(url);
    }
}
