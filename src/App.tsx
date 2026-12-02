import { useCallback, useMemo, useRef, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import type { ColorMode, CompressionSettings, PdfQueueItem } from './types/pdf';
import {
  AUTO_FIT_LADDER,
  COMPRESSION_PRESETS,
  DEFAULT_LIMIT_MB,
  DEFAULT_SIGNATURE_MARGIN_MB,
  buildCompressedFilename,
  evaluateBudget,
  formatMegabytes,
  resolveEffectiveSettings,
} from './utils/compressionMath';
import {
  buildBatchZipBlob,
  compressPdfBytes,
  inspectPdfBytes,
  mergePdfsToSingleBytes,
  triggerBrowserDownload,
} from './utils/pdfEngine';
import { generateSampleLegalPdfSet } from './utils/samplePdfGenerator';
import { Header } from './components/Header';
import { BudgetBar } from './components/BudgetBar';
import { Dropzone } from './components/Dropzone';
import { FileQueueTable } from './components/FileQueueTable';
import { CompressionPanel } from './components/CompressionPanel';
import { CompareModal } from './components/CompareModal';
import { TechniqueGuide } from './components/TechniqueGuide';

export default function App() {
  const [items, setItems] = useState<PdfQueueItem[]>([]);
  const [settings, setSettings] = useState<CompressionSettings>(() => ({
    ...COMPRESSION_PRESETS.balanced_150.settings,
  }));
  const [signatureMarginMb, setSignatureMarginMb] = useState<number>(DEFAULT_SIGNATURE_MARGIN_MB);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isAutoFitting, setIsAutoFitting] = useState(false);
  const [isLoadingSample, setIsLoadingSample] = useState(false);
  const [autoFitMessage, setAutoFitMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [compareItemId, setCompareItemId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const budget = useMemo(
    () => evaluateBudget(items, DEFAULT_LIMIT_MB, signatureMarginMb),
    [items, signatureMarginMb]
  );

  const compareItem = useMemo(
    () => items.find((i) => i.id === compareItemId) ?? null,
    [items, compareItemId]
  );

  const appendPdfEntries = useCallback(
    async (entries: Array<{ name: string; bytes: Uint8Array }>) => {
      const added: PdfQueueItem[] = [];
      const failedNames: string[] = [];

      for (const entry of entries) {
        try {
          const meta = await inspectPdfBytes(entry.bytes);
          added.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
            name: entry.name,
            originalBytes: entry.bytes,
            originalSize: entry.bytes.byteLength,
            pageCount: meta.pageCount,
            paperLabel: meta.paperLabel,
            pagesMeta: meta.pagesMeta,
            status: 'ready',
            progressCurrent: 0,
            progressTotal: meta.pageCount,
            override: {},
          });
        } catch {
          failedNames.push(entry.name);
        }
      }

      if (added.length > 0) {
        setItems((prev) => [...prev, ...added]);
        setAutoFitMessage(null);
      }
      if (failedNames.length > 0) {
        setErrorBanner(
          `読み込みできないファイルがありました（暗号化または非対応PDF）: ${failedNames.join(', ')}`
        );
      }
    },
    []
  );

  const handleFilesSelected = useCallback(
    async (fileList: FileList | File[]) => {
      setErrorBanner(null);
      const files = Array.from(fileList);
      const pdfFiles = files.filter(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
      );

      if (pdfFiles.length === 0) {
        setErrorBanner('PDFファイル（.pdf）を選択してください。');
        return;
      }

      if (pdfFiles.length < files.length) {
        setErrorBanner('PDF以外のファイルはスキップしました。');
      }

      const loaded: Array<{ name: string; bytes: Uint8Array }> = [];
      for (const file of pdfFiles) {
        const buf = await file.arrayBuffer();
        loaded.push({ name: file.name, bytes: new Uint8Array(buf) });
      }
      await appendPdfEntries(loaded);
    },
    [appendPdfEntries]
  );

  const handleLoadSampleSet = useCallback(async () => {
    setErrorBanner(null);
    setIsLoadingSample(true);
    try {
      const samples = await generateSampleLegalPdfSet();
      const loaded: PdfQueueItem[] = [];
      for (const sample of samples) {
        const meta = await inspectPdfBytes(sample.bytes);
        const isSealDoc = sample.name.includes('印影');
        loaded.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          name: sample.name,
          originalBytes: sample.bytes,
          originalSize: sample.bytes.byteLength,
          pageCount: meta.pageCount,
          paperLabel: meta.paperLabel,
          pagesMeta: meta.pagesMeta,
          status: 'ready',
          progressCurrent: 0,
          progressTotal: meta.pageCount,
          // Pre-set the red-seal agreement to color override to demonstrate per-file control
          override: isSealDoc ? { colorMode: 'color' } : {},
        });
      }
      setItems((prev) => [...prev, ...loaded]);
      setAutoFitMessage(null);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'サンプルPDFの生成に失敗しました。'
      );
    } finally {
      setIsLoadingSample(false);
    }
  }, []);

  const handleOpenFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleOverrideColorMode = useCallback((id: string, colorMode: ColorMode | undefined) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, override: { ...item.override, colorMode } }
          : item
      )
    );
  }, []);

  const handleRemoveItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    setCompareItemId((prev) => (prev === id ? null : prev));
  }, []);

  const handleClearAll = useCallback(() => {
    setItems([]);
    setCompareItemId(null);
    setAutoFitMessage(null);
    setErrorBanner(null);
  }, []);

  const runCompressionPass = useCallback(
    async (
      targetItems: PdfQueueItem[],
      baseSettings: CompressionSettings
    ): Promise<PdfQueueItem[]> => {
      const updatedItems = [...targetItems];

      for (let i = 0; i < updatedItems.length; i++) {
        const current = updatedItems[i];
        const effective = resolveEffectiveSettings(baseSettings, current.override);

        setItems((prev) =>
          prev.map((item) =>
            item.id === current.id
              ? {
                  ...item,
                  status: 'compressing',
                  progressCurrent: 1,
                  progressTotal: item.pageCount,
                  errorMessage: undefined,
                }
              : item
          )
        );

        try {
          const compressedBytes = await compressPdfBytes(
            current.originalBytes,
            effective,
            (currPage, totalPages) => {
              setItems((prev) =>
                prev.map((item) =>
                  item.id === current.id
                    ? { ...item, progressCurrent: currPage, progressTotal: totalPages }
                    : item
                )
              );
            }
          );

          const finished: PdfQueueItem = {
            ...current,
            status: 'done',
            progressCurrent: current.pageCount,
            progressTotal: current.pageCount,
            compressedBytes,
            compressedSize: compressedBytes.byteLength,
            appliedSettings: effective,
            errorMessage: undefined,
          };
          updatedItems[i] = finished;

          setItems((prev) =>
            prev.map((item) => (item.id === current.id ? finished : item))
          );
        } catch (err) {
          const failed: PdfQueueItem = {
            ...current,
            status: 'error',
            errorMessage:
              err instanceof Error ? err.message : 'このPDFの圧縮中にエラーが発生しました。',
          };
          updatedItems[i] = failed;
          setItems((prev) =>
            prev.map((item) => (item.id === current.id ? failed : item))
          );
        }
      }

      return updatedItems;
    },
    []
  );

  const handleRunBatchCompress = useCallback(async () => {
    if (items.length === 0 || isCompressing || isAutoFitting) return;
    setErrorBanner(null);
    setAutoFitMessage(null);
    setIsCompressing(true);
    try {
      await runCompressionPass(items, settings);
    } finally {
      setIsCompressing(false);
    }
  }, [items, isCompressing, isAutoFitting, runCompressionPass, settings]);

  const handleRunAutoFit = useCallback(async () => {
    if (items.length === 0 || isCompressing || isAutoFitting) return;
    setErrorBanner(null);
    setIsAutoFitting(true);

    const effectiveLimit = evaluateBudget(items, DEFAULT_LIMIT_MB, signatureMarginMb)
      .effectiveLimitBytes;

    try {
      let bestResult = items;

      for (let stepIdx = 0; stepIdx < AUTO_FIT_LADDER.length; stepIdx++) {
        const candidate = AUTO_FIT_LADDER[stepIdx];
        setAutoFitMessage(
          `自動最適化 ステップ ${stepIdx + 1}/${AUTO_FIT_LADDER.length} を試行中: ${candidate.label}...`
        );

        const candidateSettings: CompressionSettings = {
          ...settings,
          dpi: candidate.dpi,
          colorMode: candidate.colorMode,
          jpegQuality: candidate.jpegQuality,
          whitening: candidate.whitening,
          sharpen: candidate.sharpen,
          thresholdMode: 'auto',
        };

        const passResult = await runCompressionPass(items, candidateSettings);
        bestResult = passResult;
        const summary = evaluateBudget(passResult, DEFAULT_LIMIT_MB, signatureMarginMb);

        if (summary.currentTotalBytes <= effectiveLimit) {
          setSettings(candidateSettings);
          setAutoFitMessage(
            `自動最適化完了：「${candidate.label}」で合計 ${formatMegabytes(
              summary.currentTotalBytes
            )} に収まりました（実質上限 ${(DEFAULT_LIMIT_MB - signatureMarginMb).toFixed(
              1
            )} MB 以内）。`
          );
          return;
        }
      }

      const finalSummary = evaluateBudget(bestResult, DEFAULT_LIMIT_MB, signatureMarginMb);
      setAutoFitMessage(
        `最大圧縮（100dpi モノクロ2値）まで試行しました（合計 ${formatMegabytes(
          finalSummary.currentTotalBytes
        )}）。さらに削減する場合はカラー個別指定を解除してください。`
      );
    } finally {
      setIsAutoFitting(false);
    }
  }, [items, isCompressing, isAutoFitting, runCompressionPass, settings, signatureMarginMb]);

  const handleDownloadSingle = useCallback((item: PdfQueueItem) => {
    if (!item.compressedBytes) return;
    const filename = item.appliedSettings
      ? buildCompressedFilename(item.name, item.appliedSettings.dpi, item.appliedSettings.colorMode)
      : item.name;
    const blob = new Blob([item.compressedBytes.slice()], { type: 'application/pdf' });
    triggerBrowserDownload(blob, filename);
  }, []);

  const handleDownloadZip = useCallback(async () => {
    const readyItems = items.filter((i) => i.compressedBytes);
    if (readyItems.length === 0) return;
    try {
      const zipBlob = await buildBatchZipBlob(readyItems);
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      triggerBrowserDownload(zipBlob, `登記添付PDF圧縮一式_${stamp}.zip`);
    } catch {
      setErrorBanner('ZIPアーカイブの作成に失敗しました。');
    }
  }, [items]);

  const handleDownloadMerged = useCallback(async () => {
    const readyItems = items.filter((i) => i.compressedBytes);
    if (readyItems.length === 0) return;
    try {
      const mergedBytes = await mergePdfsToSingleBytes(readyItems, settings.stripMetadata);
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const blob = new Blob([mergedBytes.slice()], { type: 'application/pdf' });
      triggerBrowserDownload(blob, `登記添付PDF結合済_${stamp}.pdf`);
    } catch {
      setErrorBanner('PDFの結合処理に失敗しました。');
    }
  }, [items, settings.stripMetadata]);

  const isBusy = isCompressing || isAutoFitting;

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F6F7F9]">
      {/* Hidden native multi-PDF input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleFilesSelected(e.target.files);
          }
          e.target.value = '';
        }}
      />

      <Header onAddFilesClick={handleOpenFilePicker} disabled={isBusy} />

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Compact Workspace Heading */}
        <div className="mb-5">
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight text-balance">
            調査士報告方式向け PDF解像度・一括圧縮ワークスペース
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            戸籍謄本・改製原戸籍・相続関係書類を複数まとめて読み込み、電子署名込み15MBの上限内に画質を保って最適化します。
          </p>
        </div>

        {/* Dismissible Error Alert */}
        {errorBanner && (
          <div
            role="alert"
            className="mb-5 px-4 py-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B] flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              aria-label="エラー通知を閉じる"
              className="p-1 hover:bg-[#FEE2E2] rounded cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Full-Width 15MB Attachment Budget Monitor */}
        <BudgetBar
          budget={budget}
          limitMb={DEFAULT_LIMIT_MB}
          signatureMarginMb={signatureMarginMb}
        />

        {/* Primary 2-Column Workspace */}
        <div
          id="workspace"
          className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          {/* Left Main Column: Dropzone + File Queue Table */}
          <div className="lg:col-span-8 space-y-4 min-w-0">
            <Dropzone
              hasFiles={items.length > 0}
              isBusy={isBusy}
              isLoadingSample={isLoadingSample}
              onFilesSelected={handleFilesSelected}
              onOpenFilePicker={handleOpenFilePicker}
              onLoadSampleSet={handleLoadSampleSet}
            />

            {items.length > 0 && (
              <FileQueueTable
                items={items}
                isCompressing={isCompressing}
                isAutoFitting={isAutoFitting}
                autoFitMessage={autoFitMessage}
                globalColorMode={settings.colorMode}
                onOverrideColorMode={handleOverrideColorMode}
                onRemoveItem={handleRemoveItem}
                onClearAll={handleClearAll}
                onRunBatchCompress={handleRunBatchCompress}
                onRunAutoFit={handleRunAutoFit}
                onDownloadSingle={handleDownloadSingle}
                onDownloadZip={handleDownloadZip}
                onDownloadMerged={handleDownloadMerged}
                onInspectCompare={(item) => setCompareItemId(item.id)}
              />
            )}
          </div>

          {/* Right Configuration Rail */}
          <div className="lg:col-span-4 lg:sticky lg:top-22">
            <CompressionPanel
              settings={settings}
              signatureMarginMb={signatureMarginMb}
              disabled={isBusy}
              onChangeSettings={setSettings}
              onChangeSignatureMargin={setSignatureMarginMb}
            />
          </div>
        </div>

        {/* Quality-Preserving Compression Reference Section */}
        <TechniqueGuide />
      </main>

      <footer className="mt-12 border-t border-[#E2E6EC] bg-white">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>登記PDF最適化 — 100%ブラウザ内ローカル処理（外部アップロードなし）</span>
          <span>不動産登記オンライン申請・調査士報告方式（15MB上限）補助ツール</span>
        </div>
      </footer>

      {/* Before / After Legibility Comparison Modal */}
      <CompareModal item={compareItem} onClose={() => setCompareItemId(null)} />
    </div>
  );
}
