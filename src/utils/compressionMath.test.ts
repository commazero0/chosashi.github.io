import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyUnsharpMaskGray,
  applyWhiteningToRgba,
  buildCompressedFilename,
  buildContrastLut,
  calcPixelDimensions,
  calcReductionPercent,
  classifyPaperSize,
  computeOtsuThreshold,
  evaluateBudget,
  formatBytes,
  MB_BYTES,
  packMonochrome1Bit,
} from './compressionMath';

test('calcPixelDimensions converts A4 points to exact pixels at 150dpi and clamps huge sheets', () => {
  const a4 = calcPixelDimensions(595.28, 841.89, 150);
  assert.equal(a4.width, 1240);
  assert.equal(a4.height, 1754);
  assert.equal(a4.effectiveDpi, 150);

  const huge = calcPixelDimensions(2400, 3600, 300, 4000);
  assert.ok(Math.max(huge.width, huge.height) <= 4000);
  assert.ok(huge.effectiveDpi < 300);
});

test('evaluateBudget accurately computes 15MB limit with 1MB electronic signature margin', () => {
  const empty = evaluateBudget([], 15, 1.0);
  assert.equal(empty.status, 'empty');
  assert.equal(empty.effectiveLimitBytes, 14 * MB_BYTES);

  const exceeded = evaluateBudget(
    [
      { originalSize: 9 * MB_BYTES, pageCount: 6 },
      { originalSize: 7 * MB_BYTES, pageCount: 5 },
    ],
    15,
    1.0
  );
  assert.equal(exceeded.status, 'exceeded');
  assert.equal(exceeded.totalPages, 11);
  assert.equal(exceeded.remainingBytes, -2 * MB_BYTES);

  const compressedSafe = evaluateBudget(
    [
      { originalSize: 9 * MB_BYTES, compressedSize: 2 * MB_BYTES, pageCount: 6 },
      { originalSize: 7 * MB_BYTES, compressedSize: 1.5 * MB_BYTES, pageCount: 5 },
    ],
    15,
    1.0
  );
  assert.equal(compressedSafe.status, 'safe');
  assert.equal(compressedSafe.compressedCount, 2);
  assert.ok(compressedSafe.reductionPercent > 78);

  const tight = evaluateBudget(
    [{ originalSize: 16 * MB_BYTES, compressedSize: 13.2 * MB_BYTES, pageCount: 10 }],
    15,
    1.0
  );
  assert.equal(tight.status, 'tight');
});

test('buildContrastLut snaps paper near-white pixels to 255 and deep ink to 0', () => {
  const lutOff = buildContrastLut('off');
  assert.equal(lutOff[230], 230);

  const lutMed = buildContrastLut('medium');
  assert.equal(lutMed[240], 255);
  assert.equal(lutMed[225], 255);
  assert.equal(lutMed[15], 0);
  assert.ok(lutMed[128] > 0 && lutMed[128] < 255);
});

test('applyWhiteningToRgba whitens gray paper tint while preserving red vermilion seals', () => {
  // Pixel 0: light gray scanner paper (230, 228, 224) -> should become pure white (255, 255, 255)
  // Pixel 1: red vermilion seal 朱肉 (215, 45, 40) -> should remain strongly red
  const rgba = new Uint8ClampedArray([
    230, 228, 224, 255,
    215, 45, 40, 255,
  ]);
  applyWhiteningToRgba(rgba, 'medium');

  assert.equal(rgba[0], 255);
  assert.equal(rgba[1], 255);
  assert.equal(rgba[2], 255);

  assert.ok(rgba[4] > 200, 'Red channel of seal stays strong');
  assert.ok(rgba[5] < 60, 'Green channel of seal stays low');
  assert.ok(rgba[6] < 60, 'Blue channel of seal stays low');
});

test('computeOtsuThreshold separates dark ink from light paper reliably', () => {
  const gray = new Uint8Array(1000);
  // 85% white paper around 240, 15% dark kanji ink around 30
  for (let i = 0; i < 850; i++) gray[i] = 240;
  for (let i = 850; i < 1000; i++) gray[i] = 30;

  const threshold = computeOtsuThreshold(gray);
  assert.ok(threshold >= 95 && threshold <= 225, `Threshold ${threshold} within safe range`);
  assert.ok(threshold > 30 && threshold < 240, 'Separates dark ink and white paper');
});

test('packMonochrome1Bit packs MSB-first rows with exact byte stride and white padding', () => {
  // 10px wide x 2px high -> rowBytes = ceil(10 / 8) = 2 bytes per row, total 4 bytes
  // Row 0: [black, white, black, white, white, white, white, white, black, white]
  // Byte 0: 0b01011111 = 0x5F
  // Byte 1: 0b01_111111 (bits 2..7 padded with 1=white) = 0x7F
  const gray = new Uint8Array([
    10, 250, 10, 250, 250, 250, 250, 250, 10, 250,
    250, 250, 250, 250, 250, 250, 250, 250, 250, 250,
  ]);

  const packed = packMonochrome1Bit(gray, 10, 2, 128);
  assert.equal(packed.rowBytes, 2);
  assert.equal(packed.data.length, 4);
  assert.equal(packed.data[0], 0x5f);
  assert.equal(packed.data[1], 0x7f);
  assert.equal(packed.data[2], 0xff);
  assert.equal(packed.data[3], 0xff);
});

test('applyUnsharpMaskGray increases edge contrast on dark stroke surrounded by white paper', () => {
  const width = 5;
  const height = 5;
  const gray = new Uint8Array(width * height).fill(240);
  // Dark gray stroke pixel in center (value 100)
  gray[2 * width + 2] = 100;

  const sharpened = applyUnsharpMaskGray(gray, width, height, 0.6);
  assert.ok(sharpened[2 * width + 2] < 100, 'Dark stroke becomes crisper/darker');
});

test('classifyPaperSize recognizes A4 portrait, B4 landscape, and mixed sets', () => {
  assert.equal(classifyPaperSize([{ widthPts: 595, heightPts: 842 }]), 'A4縦');
  assert.equal(classifyPaperSize([{ widthPts: 1032, heightPts: 728 }]), 'B4横');
  assert.equal(
    classifyPaperSize([
      { widthPts: 595, heightPts: 842 },
      { widthPts: 842, heightPts: 1191 },
    ]),
    'A4縦ほか混在'
  );
});

test('formatBytes, calcReductionPercent, and buildCompressedFilename format cleanly', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(15 * MB_BYTES), '15.00 MB');
  assert.equal(Math.round(calcReductionPercent(1000, 250)), 75);
  assert.equal(buildCompressedFilename('戸籍謄本.pdf', 150, 'monochrome'), '戸籍謄本_150dpi_mono1bit.pdf');
});
