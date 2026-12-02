import {
  Archive,
  Combine,
  Download,
  Eye,
  Play,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { ColorMode, PdfQueueItem } from '../types/pdf';
import { calcReductionPercent, formatBytes } from '../utils/compressionMath';

interface FileQueueTableProps {
  items: PdfQueueItem[];
  isCompressing: boolean;
  isAutoFitting: boolean;
  autoFitMessage: string | null;
  globalColorMode: ColorMode;
  onOverrideColorMode: (id: string, colorMode: ColorMode | undefined) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onRunBatchCompress: () => void;
  onRunAutoFit: () => void;
  onDownloadSingle: (item: PdfQueueItem) => void;
  onDownloadZip: () => void;
  onDownloadMerged: () => void;
  onInspectCompare: (item: PdfQueueItem) => void;
}

const COLOR_MODE_LABELS: Record<ColorMode, string> = {
  color: 'カラー',
  grayscale: 'グレースケール',
  monochrome: 'モノクロ2値',
};

export function FileQueueTable({
  items,
  isCompressing,
  isAutoFitting,
  autoFitMessage,
  globalColorMode,
  onOverrideColorMode,
  onRemoveItem,
  onClearAll,
  onRunBatchCompress,
  onRunAutoFit,
  onDownloadSingle,
  onDownloadZip,
  onDownloadMerged,
  onInspectCompare,
}: FileQueueTableProps) {
  const isBusy = isCompressing || isAutoFitting;
  const hasAnyCompressed = items.some((i) => i.status === 'done' && i.compressedBytes);

  return (
    <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
      {/* Toolbar header */}
      <div className="px-5 py-3.5 border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-sm">
          <h2 className="font-bold text-[#0F172A]">処理対象PDF一覧</h2>
          <span className="text-[#CBD5E1]" aria-hidden="true">
            ·
          </span>
          <span className="text-xs font-mono tabular-nums text-[#64748B]">
            {items.length}ファイル / {items.reduce((acc, i) => acc + i.pageCount, 0)}ページ
          </span>
        </div>

        <button
          type="button"
          onClick={onClearAll}
          disabled={isBusy}
          className="text-xs font-medium text-[#64748B] hover:text-[#B91C1C] transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
        >
          一覧をクリア
        </button>
      </div>

      {/* Auto-fit status feedback banner (only shown when active/completed) */}
      {autoFitMessage && (
        <div
          role="status"
          className="px-5 py-2.5 bg-[#EFF6FF] border-b border-[#BFDBFE] text-xs font-medium text-[#1E3A8A]"
          data-testid="autofit-status"
        >
          {autoFitMessage}
        </div>
      )}

      {/* Data table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E2E6EC] text-xs font-semibold text-[#475569]">
              <th scope="col" className="py-2.5 pl-5 pr-3">
                ファイル名 / 用紙
              </th>
              <th scope="col" className="py-2.5 px-3 text-right whitespace-nowrap">
                元サイズ
              </th>
              <th scope="col" className="py-2.5 px-3 whitespace-nowrap">
                カラー個別指定
              </th>
              <th scope="col" className="py-2.5 px-3 text-right whitespace-nowrap">
                圧縮後
              </th>
              <th scope="col" className="py-2.5 px-3 text-right whitespace-nowrap">
                削減率
              </th>
              <th scope="col" className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                操作
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E6EC] text-sm">
            {items.map((item) => {
              const reduction =
                typeof item.compressedSize === 'number'
                  ? calcReductionPercent(item.originalSize, item.compressedSize)
                  : null;
              const isSmaller = reduction !== null && reduction >= 0;

              return (
                <tr
                  key={item.id}
                  className="hover:bg-[#F8FAFC]/80 transition-colors"
                  data-testid="pdf-queue-row"
                  data-file-status={item.status}
                >
                  {/* Filename + inline quiet metadata */}
                  <td className="py-3 pl-5 pr-3 max-w-[270px]">
                    <div className="font-medium text-[#0F172A] truncate" title={item.name}>
                      {item.name}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#64748B] tabular-nums">
                      <span>{item.pageCount}頁</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.paperLabel}</span>
                      {item.appliedSettings && item.status === 'done' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[#334155]">
                            {item.appliedSettings.dpi}dpi /{' '}
                            {COLOR_MODE_LABELS[item.appliedSettings.colorMode]}
                          </span>
                        </>
                      )}
                    </div>

                    {item.status === 'compressing' && (
                      <div className="mt-2">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#1E3A8A] mb-1">
                          <span>圧縮処理中...</span>
                          <span>
                            {item.progressCurrent} / {item.progressTotal} 頁
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#1E3A8A] transition-all duration-150"
                            style={{
                              width: `${
                                item.progressTotal > 0
                                  ? Math.round((item.progressCurrent / item.progressTotal) * 100)
                                  : 10
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {item.status === 'error' && item.errorMessage && (
                      <p className="mt-1 text-xs text-[#B91C1C]">{item.errorMessage}</p>
                    )}
                  </td>

                  {/* Original Size */}
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#475569] whitespace-nowrap">
                    {formatBytes(item.originalSize)}
                  </td>

                  {/* Per-file color override */}
                  <td className="py-3 px-3 whitespace-nowrap">
                    <select
                      aria-label={`${item.name}のカラーモード個別指定`}
                      value={item.override.colorMode ?? 'inherit'}
                      disabled={isBusy}
                      onChange={(e) => {
                        const val = e.target.value;
                        onOverrideColorMode(
                          item.id,
                          val === 'inherit' ? undefined : (val as ColorMode)
                        );
                      }}
                      className={`text-xs rounded-md border px-2 py-1.5 bg-white focus-visible:outline-2 focus-visible:outline-[#1E3A8A] cursor-pointer disabled:opacity-50 ${
                        item.override.colorMode
                          ? 'border-[#1E3A8A] text-[#1E3A8A] font-semibold'
                          : 'border-[#CBD5E1] text-[#334155]'
                      }`}
                    >
                      <option value="inherit">
                        一括設定（{COLOR_MODE_LABELS[globalColorMode]}）
                      </option>
                      <option value="color">カラー維持（印影向け）</option>
                      <option value="grayscale">グレースケール</option>
                      <option value="monochrome">モノクロ2値（極小）</option>
                    </select>
                  </td>

                  {/* Compressed Size */}
                  <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {typeof item.compressedSize === 'number' ? (
                      <span className="font-semibold text-[#0F172A]">
                        {formatBytes(item.compressedSize)}
                      </span>
                    ) : (
                      <span className="text-[#94A3B8]">—</span>
                    )}
                  </td>

                  {/* Reduction % */}
                  <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {reduction !== null ? (
                      <span
                        className={`font-semibold ${
                          isSmaller ? 'text-[#15803D]' : 'text-[#B45309]'
                        }`}
                      >
                        {isSmaller ? '-' : '+'}
                        {Math.abs(reduction).toFixed(1)}%
                      </span>
                    ) : (
                      <span className="text-[#94A3B8]">—</span>
                    )}
                  </td>

                  {/* Row Actions */}
                  <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onInspectCompare(item)}
                        disabled={item.status !== 'done' || !item.compressedBytes || isBusy}
                        aria-label={`${item.name}の画質を比較`}
                        title="圧縮前後の画質を目視比較"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1E3A8A] hover:bg-[#EFF6FF] rounded-md transition-colors disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1E3A8A]"
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>比較</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDownloadSingle(item)}
                        disabled={item.status !== 'done' || !item.compressedBytes || isBusy}
                        aria-label={`${item.name}を保存`}
                        title="圧縮済みPDFを保存"
                        className="p-1.5 text-[#334155] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-md transition-colors disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1E3A8A]"
                      >
                        <Download className="w-4 h-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        disabled={isBusy}
                        aria-label={`${item.name}を削除`}
                        title="一覧から削除"
                        className="p-1.5 text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-md transition-colors disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1E3A8A]"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Bottom Batch Actions Bar */}
      <div className="px-5 py-4 bg-[#F8FAFC] border-t border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRunBatchCompress}
            disabled={isBusy || items.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172D6B] active:bg-[#132456] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
          >
            <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isCompressing ? '一括圧縮を実行中...' : '一括圧縮を実行'}</span>
          </button>

          <button
            type="button"
            onClick={onRunAutoFit}
            disabled={isBusy || items.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#1E3A8A] bg-white border border-[#1E3A8A]/35 rounded-lg hover:bg-[#EFF6FF] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isAutoFitting ? '自動最適化中...' : '15MB以内へ自動調整'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onDownloadZip}
            disabled={!hasAnyCompressed || isBusy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
          >
            <Archive className="w-3.5 h-3.5 text-[#1E3A8A] shrink-0" aria-hidden="true" />
            <span>ZIPで一括保存</span>
          </button>

          <button
            type="button"
            onClick={onDownloadMerged}
            disabled={!hasAnyCompressed || isBusy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
          >
            <Combine className="w-3.5 h-3.5 text-[#1E3A8A] shrink-0" aria-hidden="true" />
            <span>1つのPDFに結合保存</span>
          </button>
        </div>
      </div>
    </div>
  );
}
