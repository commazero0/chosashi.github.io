import { Plus } from 'lucide-react';

interface HeaderProps {
  onAddFilesClick: () => void;
  disabled?: boolean;
}

export function Header({ onAddFilesClick, disabled }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E2E6EC]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A8A]"
        >
          登記PDF最適化
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="ページ内ナビゲーション"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]"
        >
          <a
            href="#workspace"
            className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-[#1E3A8A]"
          >
            ファイル一覧
          </a>
          <a
            href="#settings-panel"
            className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-[#1E3A8A]"
          >
            圧縮設定
          </a>
          <a
            href="#techniques"
            className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-[#1E3A8A]"
          >
            画質維持の仕組み
          </a>
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onAddFilesClick}
            disabled={disabled}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172D6B] active:bg-[#132456] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>PDFを追加</span>
          </button>
        </div>
      </div>
    </header>
  );
}
