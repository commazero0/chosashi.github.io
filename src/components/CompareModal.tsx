import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { PdfQueueItem } from '../types/pdf';
import { calcReductionPercent, formatBytes } from '../utils/compressionMath';
import { renderPdfPagePreview } from '../utils/pdfEngine';

interface CompareModalProps {
  item: PdfQueueItem | null;
  onClose: () => void;
}

export function CompareModal({ item, onClose }: CompareModalProps) {
  const [pageNum, setPageNum] = useState(1);
  const [zoom, setZoom] = useState<1 | 2>(1);
  const [isRendering, setIsRendering] = useState(false);
  const [renderedKey, setRenderedKey] = useState<string>('');
  const [renderError, setRenderError] = useState<string | null>(null);

  const origCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setPageNum(1);
    setZoom(1);
    setRenderedKey('');
  }, [item?.id]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  useEffect(() => {
    if (!item || !item.compressedBytes) return;
    let cancelled = false;
    const targetKey = `${item.id}-${pageNum}-${zoom}`;

    const renderBoth = async () => {
      if (!origCanvasRef.current || !compCanvasRef.current || !item.compressedBytes) return;
      setIsRendering(true);
      setRenderError(null);
      try {
        const scale = zoom === 2 ? 2.1 : 1.15;
        await Promise.all([
          renderPdfPagePreview(item.originalBytes, pageNum, origCanvasRef.current, scale),
          renderPdfPagePreview(item.compressedBytes, pageNum, compCanvasRef.current, scale),
        ]);
        if (!cancelled) {
          setRenderedKey(targetKey);
        }
      } catch (err) {
        if (!cancelled) {
          setRenderError(
            err instanceof Error ? err.message : 'プレビューの描画に失敗しました。'
          );
        }
      } finally {
        if (!cancelled) setIsRendering(false);
      }
    };

    renderBoth();
    return () => {
      cancelled = true;
    };
  }, [item, pageNum, zoom]);

  if (!item || !item.compressedBytes || typeof item.compressedSize !== 'number') {
    return null;
  }

  const reduction = calcReductionPercent(item.originalSize, item.compressedSize);
  const expectedKey = `${item.id}-${pageNum}-${zoom}`;
  const isReady = renderedKey === expectedKey && !isRendering;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      data-testid="compare-modal"
      data-rendered={isReady ? 'true' : 'false'}
    >
      <div className="bg-white border border-[#CBD5E1] rounded-xl w-full max-w-[1160px] max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="compare-modal-title" className="text-sm font-bold text-[#0F172A] truncate">
              圧縮前後の画質・判読性比較 — {item.name}
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#475569] font-mono tabular-nums">
              <span>元: {formatBytes(item.originalSize)}</span>
              <span aria-hidden="true">→</span>
              <span className="font-semibold text-[#15803D]">
                圧縮後: {formatBytes(item.compressedSize)} ({reduction >= 0 ? '-' : '+'}
                {Math.abs(reduction).toFixed(1)}%)
              </span>
              {item.appliedSettings && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {item.appliedSettings.dpi}dpi /{' '}
                    {item.appliedSettings.colorMode === 'monochrome'
                      ? '1-bitモノクロ2値'
                      : item.appliedSettings.colorMode === 'grayscale'
                      ? 'グレースケール'
                      : 'カラー'}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Zoom toggle */}
            <button
              type="button"
              onClick={() => setZoom((z) => (z === 1 ? 2 : 1))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              {zoom === 1 ? (
                <>
                  <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>200% 細字拡大</span>
                </>
              ) : (
                <>
                  <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>100% 全体表示</span>
                </>
              )}
            </button>

            {/* Page switcher */}
            <div className="inline-flex items-center border border-[#CBD5E1] rounded-md overflow-hidden bg-white">
              <button
                type="button"
                aria-label="前のページ"
                disabled={pageNum <= 1}
                onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                className="p-1.5 text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="px-2.5 text-xs font-mono tabular-nums text-[#0F172A]">
                {pageNum} / {item.pageCount}頁
              </span>
              <button
                type="button"
                aria-label="次のページ"
                disabled={pageNum >= item.pageCount}
                onClick={() => setPageNum((p) => Math.min(item.pageCount, p + 1))}
                className="p-1.5 text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-35 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="比較モーダルを閉じる"
              className="p-1.5 text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-md cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Dual Canvas Viewport */}
        <div className="flex-1 overflow-auto bg-[#EDF0F4] p-4 sm:p-5">
          {renderError ? (
            <div className="p-8 text-center text-sm text-[#B91C1C] bg-white rounded-lg border border-[#FECACA]">
              {renderError}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white border border-[#CBD5E1] rounded-lg overflow-hidden flex flex-col">
                <div className="px-3.5 py-2 bg-[#F8FAFC] border-b border-[#E2E6EC] flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#334155]">圧縮前（原本）</span>
                  <span className="font-mono tabular-nums text-[#64748B]">
                    {formatBytes(item.originalSize)}
                  </span>
                </div>
                <div className="relative overflow-auto h-[64vh] p-3 bg-[#E2E8F0]/50 flex items-start justify-center">
                  {!isReady && (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#F8FAFC]/85 text-xs font-medium text-[#475569] z-10">
                      原本ページを描画中...
                    </div>
                  )}
                  <canvas
                    ref={origCanvasRef}
                    data-testid="compare-canvas-original"
                    className={`bg-white shadow-sm block ${
                      zoom === 1 ? 'w-full h-auto max-w-[520px]' : 'max-w-none'
                    } ${isReady ? 'opacity-100' : 'opacity-0'} transition-opacity duration-150`}
                  />
                </div>
              </div>

              <div className="bg-white border border-[#CBD5E1] rounded-lg overflow-hidden flex flex-col">
                <div className="px-3.5 py-2 bg-[#F8FAFC] border-b border-[#E2E6EC] flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#1E3A8A]">圧縮後（提出用データ）</span>
                  <span className="font-mono tabular-nums font-semibold text-[#15803D]">
                    {formatBytes(item.compressedSize)}
                  </span>
                </div>
                <div className="relative overflow-auto h-[64vh] p-3 bg-[#E2E8F0]/50 flex items-start justify-center">
                  {!isReady && (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#F8FAFC]/85 text-xs font-medium text-[#475569] z-10">
                      圧縮後ページを描画中...
                    </div>
                  )}
                  <canvas
                    ref={compCanvasRef}
                    data-testid="compare-canvas-compressed"
                    className={`bg-white shadow-sm block ${
                      zoom === 1 ? 'w-full h-auto max-w-[520px]' : 'max-w-none'
                    } ${isReady ? 'opacity-100' : 'opacity-0'} transition-opacity duration-150`}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
