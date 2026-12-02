import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { BudgetSummary } from '../types/pdf';
import { formatBytes, formatMegabytes } from '../utils/compressionMath';

interface BudgetBarProps {
  budget: BudgetSummary;
  limitMb: number;
  signatureMarginMb: number;
}

export function BudgetBar({ budget, limitMb, signatureMarginMb }: BudgetBarProps) {
  const pdfPercent = Math.min(100, (budget.currentTotalBytes / budget.limitBytes) * 100);
  const sigPercent = Math.min(
    Math.max(0, 100 - pdfPercent),
    (budget.signatureMarginBytes / budget.limitBytes) * 100
  );

  const statusConfig = {
    empty: {
      icon: Info,
      label: 'PDF未追加',
      detail: `電子署名マージン ${signatureMarginMb.toFixed(1)} MB を除き、実質 ${(
        limitMb - signatureMarginMb
      ).toFixed(1)} MB まで添付可能`,
      textClass: 'text-[#475569]',
      barClass: 'bg-[#CBD5E1]',
    },
    safe: {
      icon: CheckCircle2,
      label: '15MB上限内・申請可能',
      detail: `実質上限まで残り ${formatBytes(budget.remainingBytes)}（電子署名枠 ${signatureMarginMb.toFixed(
        1
      )} MB 確保済）`,
      textClass: 'text-[#15803D]',
      barClass: 'bg-[#15803D]',
    },
    tight: {
      icon: AlertTriangle,
      label: '上限ギリギリ・要確認',
      detail: `実質上限まで残り ${formatBytes(budget.remainingBytes)}（署名後に超過する恐れあり）`,
      textClass: 'text-[#B45309]',
      barClass: 'bg-[#D97706]',
    },
    exceeded: {
      icon: ShieldAlert,
      label: '容量上限を超過',
      detail: `${formatBytes(Math.abs(budget.remainingBytes))} の削減が必要です（一括圧縮または自動調整を実行してください）`,
      textClass: 'text-[#B91C1C]',
      barClass: 'bg-[#DC2626]',
    },
  }[budget.status];

  const StatusIcon = statusConfig.icon;

  return (
    <section
      aria-label="15MB申請容量モニター"
      className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden"
      data-testid="budget-bar"
      data-budget-status={budget.status}
    >
      {/* Top KPI Grid — Clean hairline dividers, no nested cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-[#E2E6EC]">
        <div className="px-4 sm:px-5 py-4">
          <div className="text-xs font-medium text-[#64748B]">現在のPDF合計</div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span
              className={`text-lg sm:text-2xl font-bold font-mono tabular-nums tracking-tight whitespace-nowrap ${
                budget.status === 'exceeded' ? 'text-[#B91C1C]' : 'text-[#0F172A]'
              }`}
              data-testid="current-total-size"
            >
              {formatMegabytes(budget.currentTotalBytes)}
            </span>
            <span className="text-xs text-[#64748B] font-mono tabular-nums whitespace-nowrap">
              / {(limitMb - signatureMarginMb).toFixed(1)} MB
            </span>
          </div>
        </div>

        <div className="px-4 sm:px-5 py-4">
          <div className="text-xs font-medium text-[#64748B]">圧縮前の合計</div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span
              className="text-lg sm:text-2xl font-semibold font-mono tabular-nums tracking-tight text-[#334155] whitespace-nowrap"
              data-testid="original-total-size"
            >
              {formatMegabytes(budget.originalTotalBytes)}
            </span>
            <span className="text-xs text-[#64748B] tabular-nums whitespace-nowrap">
              {budget.fileCount}件 · {budget.totalPages}頁
            </span>
          </div>
        </div>

        <div className="px-4 sm:px-5 py-4">
          <div className="text-xs font-medium text-[#64748B]">合計削減率</div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span
              className={`text-lg sm:text-2xl font-bold font-mono tabular-nums tracking-tight whitespace-nowrap ${
                budget.compressedCount > 0 && budget.reductionPercent > 0
                  ? 'text-[#15803D]'
                  : 'text-[#64748B]'
              }`}
              data-testid="total-reduction"
            >
              {budget.compressedCount > 0
                ? `${budget.reductionPercent >= 0 ? '-' : '+'}${Math.abs(
                    budget.reductionPercent
                  ).toFixed(1)}%`
                : '—'}
            </span>
            <span className="text-xs text-[#64748B] tabular-nums whitespace-nowrap">
              {budget.compressedCount > 0
                ? `${budget.compressedCount}/${budget.fileCount}件 処理済`
                : '未圧縮'}
            </span>
          </div>
        </div>

        <div className="px-4 sm:px-5 py-4">
          <div className="text-xs font-medium text-[#64748B]">調査士報告方式 判定</div>
          <div className={`mt-1.5 flex items-center gap-1.5 text-xs sm:text-sm font-semibold leading-snug ${statusConfig.textClass}`}>
            <StatusIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span data-testid="budget-verdict">{statusConfig.label}</span>
          </div>
          <p className="mt-0.5 text-xs text-[#64748B] leading-snug">{statusConfig.detail}</p>
        </div>
      </div>

      {/* Linear 15MB Gauge */}
      <div className="px-5 py-3 bg-[#F8FAFC] border-t border-[#E2E6EC]">
        <div className="flex items-center justify-between text-xs text-[#475569] mb-1.5">
          <div className="flex items-center gap-3 flex-wrap">
            <span>添付容量ゲージ（上限 {limitMb.toFixed(0)} MB）</span>
            <span className="text-[#94A3B8]" aria-hidden="true">
              ·
            </span>
            <span className="font-mono tabular-nums text-[#334155]">
              PDF {formatMegabytes(budget.currentTotalBytes)} ＋ 電子署名枠{' '}
              {signatureMarginMb.toFixed(1)} MB
            </span>
          </div>
          <span className="font-mono tabular-nums font-medium text-[#0F172A]">
            {Math.min(999, Math.round(budget.totalBarRatio * 100))}%
          </span>
        </div>

        <div
          className="relative h-2.5 w-full bg-[#E2E8F0] rounded-full overflow-hidden flex"
          role="progressbar"
          aria-label="15MB申請上限に対する現在の占有率"
          aria-valuenow={Math.round(Math.min(100, budget.totalBarRatio * 100))}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={`h-full transition-all duration-200 ${statusConfig.barClass}`}
            style={{ width: `${pdfPercent}%` }}
          />
          {budget.fileCount > 0 && sigPercent > 0 && (
            <div
              className="h-full bg-[#94A3B8]/65 border-l border-white/80"
              style={{ width: `${sigPercent}%` }}
              title={`電子署名マージン (${signatureMarginMb.toFixed(1)} MB)`}
            />
          )}
        </div>
      </div>
    </section>
  );
}
