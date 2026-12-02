import { useState, type DragEvent } from 'react';
import { FilePlus2, FileStack, Lock, Upload } from 'lucide-react';

interface DropzoneProps {
  hasFiles: boolean;
  isBusy: boolean;
  isLoadingSample: boolean;
  onFilesSelected: (files: FileList | File[]) => void;
  onOpenFilePicker: () => void;
  onLoadSampleSet: () => void;
}

export function Dropzone({
  hasFiles,
  isBusy,
  isLoadingSample,
  onFilesSelected,
  onOpenFilePicker,
  onLoadSampleSet,
}: DropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isBusy) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isBusy) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  if (hasFiles) {
    return (
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-5 py-3.5 rounded-xl border border-dashed transition-colors ${
          isDragging
            ? 'border-[#1E3A8A] bg-[#EFF6FF]'
            : 'border-[#CBD5E1] bg-white hover:border-[#94A3B8]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Upload className="w-4 h-4 text-[#1E3A8A] shrink-0" aria-hidden="true" />
          <p className="text-sm text-[#334155]">
            ここへPDFをドラッグ＆ドロップして追加できます（複数選択対応）
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenFilePicker}
          disabled={isBusy}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#1E3A8A] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
        >
          <FilePlus2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>ファイルを追加選択</span>
        </button>
      </div>
    );
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`rounded-xl border-2 border-dashed px-6 py-12 sm:py-16 text-center transition-colors ${
        isDragging
          ? 'border-[#1E3A8A] bg-[#EFF6FF]'
          : 'border-[#CBD5E1] bg-white hover:border-[#94A3B8]'
      }`}
    >
      <div className="mx-auto w-12 h-12 rounded-xl bg-[#F1F5F9] text-[#1E3A8A] flex items-center justify-center mb-4">
        <FileStack className="w-6 h-6" aria-hidden="true" />
      </div>

      <h2 className="text-lg font-bold text-[#0F172A] tracking-tight">
        複数のPDFファイルをここへドロップ、または選択
      </h2>
      <p className="mt-2 text-sm text-[#475569] max-w-lg mx-auto leading-relaxed">
        戸籍謄本・除籍謄本・改製原戸籍・遺産分割協議書などをまとめて読み込み、指定した解像度（DPI）とカラーモードで一括圧縮します。
      </p>

      <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
        <button
          type="button"
          onClick={onOpenFilePicker}
          disabled={isBusy}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172D6B] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
        >
          <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>複数のPDFを選択</span>
        </button>

        <button
          type="button"
          onClick={onLoadSampleSet}
          disabled={isBusy || isLoadingSample}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#1E293B] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] hover:border-[#94A3B8] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
        >
          <FilePlus2 className="w-4 h-4 text-[#1E3A8A] shrink-0" aria-hidden="true" />
          <span>{isLoadingSample ? 'サンプル生成中...' : 'サンプル資料（計17MB超）で試す'}</span>
        </button>
      </div>

      <div className="mt-6 inline-flex items-center gap-2 text-xs text-[#64748B]">
        <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>すべての処理はブラウザ内で完結 · 戸籍や個人情報が外部サーバーへ送信されることはありません</span>
      </div>
    </div>
  );
}
