export type ColorMode = 'color' | 'grayscale' | 'monochrome';

export type WhiteningStrength = 'off' | 'light' | 'medium' | 'strong';

export type ThresholdMode = 'auto' | 'manual';

export type PresetId = 'koseki_ultra' | 'balanced_150' | 'seal_color' | 'drawing_200' | 'custom';

export interface CompressionSettings {
  dpi: number;
  colorMode: ColorMode;
  jpegQuality: number; // 0.35 - 0.95
  whitening: WhiteningStrength;
  sharpen: boolean;
  thresholdMode: ThresholdMode;
  manualThreshold: number; // 80 - 230
  stripMetadata: boolean;
  preservePhysicalSize: boolean;
}

export interface FileOverrideSettings {
  colorMode?: ColorMode;
  dpi?: number;
}

export type FileStatus = 'ready' | 'compressing' | 'done' | 'error';

export interface PdfPageMeta {
  widthPts: number;
  heightPts: number;
}

export interface PdfQueueItem {
  id: string;
  name: string;
  originalBytes: Uint8Array;
  originalSize: number;
  pageCount: number;
  paperLabel: string; // e.g., "A4縦", "B4横", "混在"
  pagesMeta: PdfPageMeta[];
  status: FileStatus;
  progressCurrent: number;
  progressTotal: number;
  compressedBytes?: Uint8Array;
  compressedSize?: number;
  appliedSettings?: CompressionSettings;
  override: FileOverrideSettings;
  errorMessage?: string;
}

export type BudgetStatus = 'empty' | 'safe' | 'tight' | 'exceeded';

export interface BudgetSummary {
  fileCount: number;
  totalPages: number;
  originalTotalBytes: number;
  currentTotalBytes: number; // Uses compressedSize where available, otherwise originalSize
  compressedCount: number;
  limitBytes: number;
  signatureMarginBytes: number;
  effectiveLimitBytes: number;
  remainingBytes: number;
  utilizationRatio: number; // currentTotalBytes / effectiveLimitBytes
  totalBarRatio: number; // (currentTotalBytes + signatureMarginBytes) / limitBytes
  reductionPercent: number;
  status: BudgetStatus;
}

export interface AutoFitCandidate {
  id: string;
  label: string;
  dpi: number;
  colorMode: ColorMode;
  jpegQuality: number;
  whitening: WhiteningStrength;
  sharpen: boolean;
}
