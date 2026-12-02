import type {
  AutoFitCandidate,
  BudgetStatus,
  BudgetSummary,
  ColorMode,
  CompressionSettings,
  FileOverrideSettings,
  PdfPageMeta,
  PresetId,
  WhiteningStrength,
} from '../types/pdf';

export const MB_BYTES = 1024 * 1024;
export const DEFAULT_LIMIT_MB = 15;
export const DEFAULT_SIGNATURE_MARGIN_MB = 1.0;

export const DPI_OPTIONS = [72, 100, 120, 150, 200, 300] as const;

export const COMPRESSION_PRESETS: Record<
  Exclude<PresetId, 'custom'>,
  {
    label: string;
    shortDesc: string;
    settings: CompressionSettings;
  }
> = {
  koseki_ultra: {
    label: '戸籍・文字書類（高圧縮）',
    shortDesc: '150dpi・1-bitモノクロ2値＋背景白飛ばしで文字鮮明＆極小化',
    settings: {
      dpi: 150,
      colorMode: 'monochrome',
      jpegQuality: 0.72,
      whitening: 'medium',
      sharpen: true,
      thresholdMode: 'auto',
      manualThreshold: 175,
      stripMetadata: true,
      preservePhysicalSize: true,
    },
  },
  balanced_150: {
    label: '標準バランス（推奨）',
    shortDesc: '150dpi・グレースケール＋背景白飛ばし＋エッジ強調（相続全般）',
    settings: {
      dpi: 150,
      colorMode: 'grayscale',
      jpegQuality: 0.72,
      whitening: 'medium',
      sharpen: true,
      thresholdMode: 'auto',
      manualThreshold: 175,
      stripMetadata: true,
      preservePhysicalSize: true,
    },
  },
  seal_color: {
    label: '印影・カラー維持',
    shortDesc: '150dpi・カラー維持＋背景白飛ばし（協議書・印鑑証明書向け）',
    settings: {
      dpi: 150,
      colorMode: 'color',
      jpegQuality: 0.75,
      whitening: 'light',
      sharpen: true,
      thresholdMode: 'auto',
      manualThreshold: 175,
      stripMetadata: true,
      preservePhysicalSize: true,
    },
  },
  drawing_200: {
    label: '図面・細線重視（200dpi）',
    shortDesc: '200dpi・1-bitモノクロ2値（地積測量図・建物図面の細線維持）',
    settings: {
      dpi: 200,
      colorMode: 'monochrome',
      jpegQuality: 0.8,
      whitening: 'light',
      sharpen: true,
      thresholdMode: 'auto',
      manualThreshold: 180,
      stripMetadata: true,
      preservePhysicalSize: true,
    },
  },
};

/**
 * Progressive quality-first compression ladder used by "15MB以内へ自動最適化".
 * Ordered from highest visual fidelity to highest compression ratio.
 */
export const AUTO_FIT_LADDER: AutoFitCandidate[] = [
  {
    id: 'step_1',
    label: '200dpi グレースケール（高品質）',
    dpi: 200,
    colorMode: 'grayscale',
    jpegQuality: 0.78,
    whitening: 'light',
    sharpen: true,
  },
  {
    id: 'step_2',
    label: '150dpi グレースケール（標準）',
    dpi: 150,
    colorMode: 'grayscale',
    jpegQuality: 0.72,
    whitening: 'medium',
    sharpen: true,
  },
  {
    id: 'step_3',
    label: '150dpi 1-bitモノクロ2値（文字鮮明）',
    dpi: 150,
    colorMode: 'monochrome',
    jpegQuality: 0.68,
    whitening: 'medium',
    sharpen: true,
  },
  {
    id: 'step_4',
    label: '120dpi 1-bitモノクロ2値（高圧縮）',
    dpi: 120,
    colorMode: 'monochrome',
    jpegQuality: 0.62,
    whitening: 'medium',
    sharpen: true,
  },
  {
    id: 'step_5',
    label: '100dpi 1-bitモノクロ2値（最大圧縮）',
    dpi: 100,
    colorMode: 'monochrome',
    jpegQuality: 0.55,
    whitening: 'strong',
    sharpen: true,
  },
];

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < MB_BYTES) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / MB_BYTES).toFixed(2)} MB`;
}

export function formatMegabytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0.00 MB';
  return `${(bytes / MB_BYTES).toFixed(2)} MB`;
}

export function calcReductionPercent(originalBytes: number, compressedBytes: number): number {
  if (originalBytes <= 0) return 0;
  return ((originalBytes - compressedBytes) / originalBytes) * 100;
}

/**
 * Calculates target raster pixel dimensions from PDF page dimensions in points (1 pt = 1/72 inch).
 * Applies a safe canvas dimension ceiling to avoid browser OOM on huge architectural sheets.
 */
export function calcPixelDimensions(
  widthPts: number,
  heightPts: number,
  dpi: number,
  maxEdgePx = 4200
): { width: number; height: number; scale: number; effectiveDpi: number } {
  const safeDpi = clamp(Math.round(dpi), 50, 400);
  const rawScale = safeDpi / 72;
  let width = Math.max(1, Math.round(widthPts * rawScale));
  let height = Math.max(1, Math.round(heightPts * rawScale));
  let scale = rawScale;

  const maxDim = Math.max(width, height);
  if (maxDim > maxEdgePx) {
    const ratio = maxEdgePx / maxDim;
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
    scale = rawScale * ratio;
  }

  return {
    width,
    height,
    scale,
    effectiveDpi: Math.round(scale * 72),
  };
}

export function resolveEffectiveSettings(
  globalSettings: CompressionSettings,
  override?: FileOverrideSettings
): CompressionSettings {
  if (!override) return globalSettings;
  return {
    ...globalSettings,
    colorMode: override.colorMode ?? globalSettings.colorMode,
    dpi: override.dpi ?? globalSettings.dpi,
  };
}

export function classifyPaperSize(pages: PdfPageMeta[]): string {
  if (pages.length === 0) return '不明';

  const classifySingle = (w: number, h: number): string => {
    const isLandscape = w > h;
    const shortSide = Math.min(w, h);
    const longSide = Math.max(w, h);
    const orient = isLandscape ? '横' : '縦';

    const standards: Array<{ name: string; s: number; l: number }> = [
      { name: 'A4', s: 595.28, l: 841.89 },
      { name: 'B5', s: 515.91, l: 728.5 },
      { name: 'B4', s: 728.5, l: 1031.81 },
      { name: 'A3', s: 841.89, l: 1190.55 },
      { name: 'A5', s: 419.53, l: 595.28 },
      { name: 'Letter', s: 612, l: 792 },
    ];

    for (const std of standards) {
      if (Math.abs(shortSide - std.s) <= 18 && Math.abs(longSide - std.l) <= 18) {
        return `${std.name}${orient}`;
      }
    }
    const wMm = Math.round((w / 72) * 25.4);
    const hMm = Math.round((h / 72) * 25.4);
    return `${wMm}×${hMm}mm`;
  };

  const first = classifySingle(pages[0].widthPts, pages[0].heightPts);
  for (let i = 1; i < pages.length; i++) {
    if (classifySingle(pages[i].widthPts, pages[i].heightPts) !== first) {
      return `${first}ほか混在`;
    }
  }
  return first;
}

export function evaluateBudget(
  items: Array<{ originalSize: number; compressedSize?: number; pageCount: number }>,
  limitMb = DEFAULT_LIMIT_MB,
  signatureMarginMb = DEFAULT_SIGNATURE_MARGIN_MB
): BudgetSummary {
  const limitBytes = Math.max(1, limitMb) * MB_BYTES;
  const signatureMarginBytes = clamp(signatureMarginMb, 0, Math.max(0, limitMb - 0.5)) * MB_BYTES;
  const effectiveLimitBytes = Math.max(MB_BYTES * 0.5, limitBytes - signatureMarginBytes);

  let originalTotalBytes = 0;
  let currentTotalBytes = 0;
  let totalPages = 0;
  let compressedCount = 0;

  for (const item of items) {
    originalTotalBytes += item.originalSize;
    totalPages += item.pageCount;
    if (typeof item.compressedSize === 'number') {
      currentTotalBytes += item.compressedSize;
      compressedCount += 1;
    } else {
      currentTotalBytes += item.originalSize;
    }
  }

  const remainingBytes = effectiveLimitBytes - currentTotalBytes;
  const utilizationRatio = currentTotalBytes / effectiveLimitBytes;
  const totalBarRatio =
    items.length === 0 ? 0 : (currentTotalBytes + signatureMarginBytes) / limitBytes;

  let status: BudgetStatus;
  if (items.length === 0) {
    status = 'empty';
  } else if (currentTotalBytes > effectiveLimitBytes) {
    status = 'exceeded';
  } else if (utilizationRatio >= 0.88) {
    status = 'tight';
  } else {
    status = 'safe';
  }

  return {
    fileCount: items.length,
    totalPages,
    originalTotalBytes,
    currentTotalBytes,
    compressedCount,
    limitBytes,
    signatureMarginBytes,
    effectiveLimitBytes,
    remainingBytes,
    utilizationRatio,
    totalBarRatio,
    reductionPercent: calcReductionPercent(originalTotalBytes, currentTotalBytes),
    status,
  };
}

/**
 * Builds a 256-entry levels LUT for background paper whitening & ink contrast deepening.
 * Clipping near-white paper gray/yellow tint to pure 255 removes high-frequency scanner noise,
 * yielding cleaner Kanji text and 20-45% smaller compressed streams.
 */
export function buildContrastLut(strength: WhiteningStrength): Uint8Array {
  const lut = new Uint8Array(256);
  if (strength === 'off') {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }

  const params: Record<Exclude<WhiteningStrength, 'off'>, { black: number; white: number; gamma: number }> = {
    light: { black: 10, white: 238, gamma: 0.96 },
    medium: { black: 20, white: 222, gamma: 0.92 },
    strong: { black: 32, white: 204, gamma: 0.88 },
  };

  const { black, white, gamma } = params[strength];
  const span = Math.max(1, white - black);

  for (let i = 0; i < 256; i++) {
    if (i <= black) {
      lut[i] = 0;
    } else if (i >= white) {
      lut[i] = 255;
    } else {
      const norm = (i - black) / span;
      const curved = Math.pow(norm, gamma);
      lut[i] = clamp(Math.round(curved * 255), 0, 255);
    }
  }
  return lut;
}

/**
 * Applies background whitening to RGBA image data while preserving saturated vermilion stamps (朱肉)
 * and colored annotations. Neutral near-white paper pixels snap to pure #FFFFFF.
 */
export function applyWhiteningToRgba(rgba: Uint8ClampedArray, strength: WhiteningStrength): void {
  if (strength === 'off') return;
  const lut = buildContrastLut(strength);
  const paperWhiteThreshold = strength === 'strong' ? 202 : strength === 'medium' ? 220 : 236;
  const maxPaperChroma = strength === 'strong' ? 32 : strength === 'medium' ? 24 : 18;

  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
    const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
    const chroma = maxC - minC;

    // Pure paper background (bright & low saturation) -> snap cleanly to white
    if (minC >= paperWhiteThreshold && chroma <= maxPaperChroma) {
      rgba[i] = 255;
      rgba[i + 1] = 255;
      rgba[i + 2] = 255;
      continue;
    }

    // Saturated ink (e.g. red vermilion seal 朱肉) -> preserve color ratio while brightening subtle paper tint
    if (chroma > 35) {
      rgba[i] = Math.min(255, Math.round(r * 0.96 + lut[r] * 0.04));
      rgba[i + 1] = Math.min(255, Math.round(g * 0.96 + lut[g] * 0.04));
      rgba[i + 2] = Math.min(255, Math.round(b * 0.96 + lut[b] * 0.04));
    } else {
      rgba[i] = lut[r];
      rgba[i + 1] = lut[g];
      rgba[i + 2] = lut[b];
    }
  }
}

/**
 * Converts RGBA pixels to 8-bit grayscale luminance (Rec. 709) with optional contrast LUT.
 */
export function rgbaToGrayscale(
  rgba: Uint8ClampedArray,
  whitening: WhiteningStrength
): Uint8Array {
  const pixelCount = rgba.length >>> 2;
  const gray = new Uint8Array(pixelCount);
  const lut = buildContrastLut(whitening);

  for (let p = 0, i = 0; p < pixelCount; p++, i += 4) {
    const lum = Math.round(0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2]);
    gray[p] = lut[clamp(lum, 0, 255)];
  }
  return gray;
}

/**
 * Lightweight 3x3 unsharp mask on 8-bit grayscale image to keep fine Kanji strokes crisp
 * when downsampling from 200-300 DPI to 120-150 DPI.
 */
export function applyUnsharpMaskGray(
  gray: Uint8Array,
  width: number,
  height: number,
  amount = 0.55
): Uint8Array {
  if (width < 3 || height < 3 || amount <= 0) return gray;
  const out = new Uint8Array(gray.length);
  out.set(gray);

  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    const rowPrev = row - width;
    const rowNext = row + width;
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x;
      const center = gray[idx];
      const blur =
        (gray[rowPrev + x - 1] +
          gray[rowPrev + x] +
          gray[rowPrev + x + 1] +
          gray[row + x - 1] +
          center +
          gray[row + x + 1] +
          gray[rowNext + x - 1] +
          gray[rowNext + x] +
          gray[rowNext + x + 1]) /
        9;
      const diff = center - blur;
      // Ignore tiny scanner grain noise (< 4 levels) so we sharpen text edges, not paper dust
      if (Math.abs(diff) > 4) {
        out[idx] = clamp(Math.round(center + diff * amount), 0, 255);
      }
    }
  }
  return out;
}

/**
 * Lightweight 3x3 unsharp mask directly on RGBA buffer (modifies in place).
 */
export function applyUnsharpMaskRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  amount = 0.45
): void {
  if (width < 3 || height < 3 || amount <= 0) return;
  const copy = new Uint8ClampedArray(rgba);
  const stride = width * 4;

  for (let y = 1; y < height - 1; y++) {
    const row = y * stride;
    const rowPrev = row - stride;
    const rowNext = row + stride;
    for (let x = 1; x < width - 1; x++) {
      const base = row + x * 4;
      for (let c = 0; c < 3; c++) {
        const center = copy[base + c];
        const blur =
          (copy[rowPrev + (x - 1) * 4 + c] +
            copy[rowPrev + x * 4 + c] +
            copy[rowPrev + (x + 1) * 4 + c] +
            copy[base - 4 + c] +
            center +
            copy[base + 4 + c] +
            copy[rowNext + (x - 1) * 4 + c] +
            copy[rowNext + x * 4 + c] +
            copy[rowNext + (x + 1) * 4 + c]) /
          9;
        const diff = center - blur;
        if (Math.abs(diff) > 4) {
          rgba[base + c] = clamp(Math.round(center + diff * amount), 0, 255);
        }
      }
    }
  }
}

/**
 * Computes optimal binarization threshold via Otsu's method.
 * Biased slightly upward (+8) for legal documents so thin kanji strokes remain intact.
 */
export function computeOtsuThreshold(gray: Uint8Array): number {
  const hist = new Uint32Array(256);
  const total = gray.length;
  if (total === 0) return 175;

  for (let i = 0; i < total; i++) {
    hist[gray[i]] += 1;
  }

  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];

  let sumB = 0;
  let wB = 0;
  let maxVariance = -1;
  let bestThreshold = 175;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;

    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const diff = mB - mF;
    const variance = wB * wF * diff * diff;

    if (variance > maxVariance) {
      maxVariance = variance;
      bestThreshold = t;
    }
  }

  // Bias slightly toward preserving thin strokes on light paper
  return clamp(bestThreshold + 8, 95, 225);
}

/**
 * Packs 8-bit grayscale pixels into a PDF ISO 32000-1 compliant 1-bit monochrome bitmap:
 * MSB-first, row-byte-aligned (rowBytes = ceil(width / 8)), bit 1 = white, bit 0 = black.
 */
export function packMonochrome1Bit(
  gray: Uint8Array,
  width: number,
  height: number,
  threshold: number
): { data: Uint8Array; rowBytes: number } {
  const rowBytes = Math.ceil(width / 8);
  const data = new Uint8Array(rowBytes * height);

  for (let y = 0; y < height; y++) {
    const srcRow = y * width;
    const dstRow = y * rowBytes;

    for (let bx = 0; bx < rowBytes; bx++) {
      let byte = 0;
      const startX = bx * 8;
      for (let bit = 0; bit < 8; bit++) {
        const x = startX + bit;
        // Pad trailing bits beyond image width with white (1)
        const isWhite = x >= width ? true : gray[srcRow + x] >= threshold;
        if (isWhite) {
          byte |= 1 << (7 - bit);
        }
      }
      data[dstRow + bx] = byte;
    }
  }

  return { data, rowBytes };
}

export function buildCompressedFilename(originalName: string, dpi: number, colorMode: ColorMode): string {
  const base = originalName.replace(/\.pdf$/i, '');
  const modeSuffix =
    colorMode === 'monochrome' ? 'mono1bit' : colorMode === 'grayscale' ? 'gray' : 'color';
  return `${base}_${dpi}dpi_${modeSuffix}.pdf`;
}

export function detectPresetId(settings: CompressionSettings): PresetId {
  for (const [key, preset] of Object.entries(COMPRESSION_PRESETS)) {
    const s = preset.settings;
    if (
      s.dpi === settings.dpi &&
      s.colorMode === settings.colorMode &&
      Math.abs(s.jpegQuality - settings.jpegQuality) < 0.01 &&
      s.whitening === settings.whitening &&
      s.sharpen === settings.sharpen
    ) {
      return key as Exclude<PresetId, 'custom'>;
    }
  }
  return 'custom';
}
