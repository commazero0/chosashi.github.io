import type {
  ColorMode,
  CompressionSettings,
  PresetId,
  WhiteningStrength,
} from '../types/pdf';
import {
  COMPRESSION_PRESETS,
  DPI_OPTIONS,
  clamp,
  detectPresetId,
} from '../utils/compressionMath';

interface CompressionPanelProps {
  settings: CompressionSettings;
  signatureMarginMb: number;
  disabled: boolean;
  onChangeSettings: (next: CompressionSettings) => void;
  onChangeSignatureMargin: (mb: number) => void;
}

const WHITENING_OPTIONS: Array<{ value: WhiteningStrength; label: string }> = [
  { value: 'off', label: 'オフ' },
  { value: 'light', label: '弱' },
  { value: 'medium', label: '標準' },
  { value: 'strong', label: '強' },
];

const MARGIN_OPTIONS = [0.5, 1.0, 1.5, 2.0];

export function CompressionPanel({
  settings,
  signatureMarginMb,
  disabled,
  onChangeSettings,
  onChangeSignatureMargin,
}: CompressionPanelProps) {
  const activePreset: PresetId = detectPresetId(settings);

  const update = <K extends keyof CompressionSettings>(
    key: K,
    value: CompressionSettings[K]
  ) => {
    onChangeSettings({ ...settings, [key]: value });
  };

  return (
    <aside
      id="settings-panel"
      aria-label="一括圧縮パラメータ設定"
      className="bg-white border border-[#E2E6EC] rounded-xl divide-y divide-[#E2E6EC]"
    >
      {/* Section 1: Quick Purpose Presets */}
      <div className="p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-bold text-[#0F172A]">用途別プリセット</h2>
          <span className="text-xs text-[#64748B]">ワンクリック切替</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
          {(
            Object.entries(COMPRESSION_PRESETS) as Array<
              [Exclude<PresetId, 'custom'>, (typeof COMPRESSION_PRESETS)[Exclude<PresetId, 'custom'>]]
            >
          ).map(([id, preset]) => {
            const isActive = activePreset === id;
            return (
              <button
                key={id}
                type="button"
                disabled={disabled}
                onClick={() => onChangeSettings({ ...preset.settings })}
                aria-pressed={isActive}
                className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
                  isActive
                    ? 'border-[#1E3A8A] bg-[#EFF6FF]/80'
                    : 'border-[#E2E6EC] bg-white hover:border-[#94A3B8] hover:bg-[#F8FAFC]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-bold ${
                      isActive ? 'text-[#1E3A8A]' : 'text-[#0F172A]'
                    }`}
                  >
                    {preset.label}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                    {preset.settings.dpi}dpi
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#475569] leading-relaxed">
                  {preset.shortDesc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 2: Resolution (DPI) */}
      <div className="p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <label htmlFor="custom-dpi-input" className="text-sm font-bold text-[#0F172A]">
            解像度（DPI）
          </label>
          <div className="flex items-center gap-1.5">
            <input
              id="custom-dpi-input"
              type="number"
              min={50}
              max={400}
              step={10}
              disabled={disabled}
              value={settings.dpi}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                if (!Number.isNaN(parsed)) {
                  update('dpi', clamp(parsed, 50, 400));
                }
              }}
              className="w-18 px-2 py-1 text-right text-xs font-mono tabular-nums font-semibold text-[#0F172A] border border-[#CBD5E1] rounded-md bg-white focus-visible:outline-2 focus-visible:outline-[#1E3A8A]"
            />
            <span className="text-xs font-mono text-[#64748B]">dpi</span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="解像度プリセット">
          {DPI_OPTIONS.map((dpi) => {
            const selected = settings.dpi === dpi;
            return (
              <button
                key={dpi}
                type="button"
                disabled={disabled}
                aria-pressed={selected}
                onClick={() => update('dpi', dpi)}
                className={`py-2 px-2 text-xs font-mono tabular-nums font-semibold rounded-md border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#1E3A8A] ${
                  selected
                    ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                    : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                }`}
              >
                {dpi} dpi
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-[#64748B] leading-relaxed">
          物理用紙サイズ（A4・B4等）の縮尺を保持したまま内部解像度のみ変換します。戸籍の細字は120〜150dpiが目安です。
        </p>
      </div>

      {/* Section 3: Color Mode */}
      <div className="p-5">
        <div className="text-sm font-bold text-[#0F172A] mb-3">カラーモード（一括設定）</div>
        <div
          className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] rounded-lg"
          role="group"
          aria-label="カラーモード選択"
        >
          {(
            [
              { id: 'color', label: 'カラー' },
              { id: 'grayscale', label: 'グレースケール' },
              { id: 'monochrome', label: 'モノクロ2値' },
            ] as Array<{ id: ColorMode; label: string }>
          ).map((mode) => {
            const active = settings.colorMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() => update('colorMode', mode.id)}
                className={`py-2 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#1E3A8A] ${
                  active
                    ? 'bg-white text-[#1E3A8A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        <p className="mt-2.5 text-[11px] text-[#475569] leading-relaxed">
          {settings.colorMode === 'monochrome' &&
            '1-bit（白黒2値）＋可逆Flate圧縮で格納します。JPEG特有のモスキートノイズが発生せず、戸籍の文字を鮮明なまま極小化できます。'}
          {settings.colorMode === 'grayscale' &&
            '色差情報を省いた8-bit階調で保存します。古い改製原戸籍のかすれ文字や濃淡を残しつつ大幅に軽量化できます。'}
          {settings.colorMode === 'color' &&
            '朱肉印影やカラーマーカーを保持します。一覧テーブルから特定ファイルのみ「カラー維持」に個別指定することも可能です。'}
        </p>
      </div>

      {/* Section 4: Quality-Preserving Optimizations */}
      <div className="p-5 space-y-5">
        <div>
          <h3 className="text-sm font-bold text-[#0F172A]">画質を保ったまま軽量化する追加機能</h3>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            文字の判読性を維持・向上させながら不要な情報量だけを削減します。
          </p>
        </div>

        {/* Dynamic Encoding Control: JPEG Quality OR 1-bit Binarization Threshold */}
        {settings.colorMode === 'monochrome' ? (
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold text-[#1E293B]">2値化しきい値</span>
              <div className="flex items-center gap-1 bg-[#F1F5F9] p-0.5 rounded-md">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => update('thresholdMode', 'auto')}
                  className={`px-2 py-1 text-[11px] font-semibold rounded cursor-pointer whitespace-nowrap ${
                    settings.thresholdMode === 'auto'
                      ? 'bg-white text-[#1E3A8A] shadow-xs'
                      : 'text-[#64748B]'
                  }`}
                >
                  自動（Otsu法）
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => update('thresholdMode', 'manual')}
                  className={`px-2 py-1 text-[11px] font-semibold rounded cursor-pointer whitespace-nowrap ${
                    settings.thresholdMode === 'manual'
                      ? 'bg-white text-[#1E3A8A] shadow-xs'
                      : 'text-[#64748B]'
                  }`}
                >
                  手動調整
                </button>
              </div>
            </div>

            {settings.thresholdMode === 'manual' ? (
              <div>
                <div className="flex justify-between text-[11px] text-[#64748B] font-mono tabular-nums mb-1">
                  <span>薄字を飛ばす (95)</span>
                  <span className="font-semibold text-[#0F172A]">{settings.manualThreshold}</span>
                  <span>細字を残す (225)</span>
                </div>
                <input
                  type="range"
                  aria-label="2値化しきい値の手動調整"
                  min={95}
                  max={225}
                  step={1}
                  disabled={disabled}
                  value={settings.manualThreshold}
                  onChange={(e) => update('manualThreshold', Number(e.target.value))}
                  className="w-full cursor-pointer"
                />
              </div>
            ) : (
              <p className="text-[11px] text-[#64748B]">
                各ページの明暗ヒストグラムから最適な白黒境界を自動算出します。
              </p>
            )}
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="jpeg-quality-slider" className="font-semibold text-[#1E293B]">
                JPEG圧縮品質
              </label>
              <span className="font-mono tabular-nums font-semibold text-[#1E3A8A]">
                {Math.round(settings.jpegQuality * 100)}%
              </span>
            </div>
            <input
              id="jpeg-quality-slider"
              type="range"
              min={45}
              max={92}
              step={1}
              disabled={disabled}
              value={Math.round(settings.jpegQuality * 100)}
              onChange={(e) => update('jpegQuality', Number(e.target.value) / 100)}
              className="w-full cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-[#64748B] mt-1">
              <span>容量優先 (45%)</span>
              <span>推奨 65〜78%</span>
              <span>高画質 (92%)</span>
            </div>
          </div>
        )}

        {/* Background Whitening */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold text-[#1E293B]">
              背景の白飛ばし・地色除去
            </span>
          </div>
          <div
            className="grid grid-cols-4 gap-1 p-1 bg-[#F1F5F9] rounded-lg"
            role="group"
            aria-label="背景の白飛ばし強度"
          >
            {WHITENING_OPTIONS.map((opt) => {
              const active = settings.whitening === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  onClick={() => update('whitening', opt.value)}
                  className={`py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                    active
                      ? 'bg-white text-[#1E3A8A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-[11px] text-[#64748B] leading-relaxed">
            スキャン紙面の黄ばみ・薄影・透かし模様を純白化し、文字のコントラストを上げつつ圧縮率を高めます（カラー時は朱肉印影を保護）。
          </p>
        </div>

        {/* Toggle switches */}
        <div className="space-y-3 pt-1">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.sharpen}
              disabled={disabled}
              onChange={(e) => update('sharpen', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#1E3A8A] accent-[#1E3A8A] cursor-pointer"
            />
            <span className="text-xs leading-relaxed">
              <span className="block font-semibold text-[#1E293B]">
                文字エッジ強調（アンシャープマスク）
              </span>
              <span className="block text-[11px] text-[#64748B]">
                解像度を下げた際の細い画数・旧字体のにじみを補正し判読性を維持します。
              </span>
            </span>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.stripMetadata}
              disabled={disabled}
              onChange={(e) => update('stripMetadata', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#1E3A8A] accent-[#1E3A8A] cursor-pointer"
            />
            <span className="text-xs leading-relaxed">
              <span className="block font-semibold text-[#1E293B]">
                メタデータ除去・オブジェクトストリーム最適化
              </span>
              <span className="block text-[11px] text-[#64748B]">
                スキャナ固有情報・XMP・不要な更新履歴を削除しPDF内部構造を無劣化圧縮します。
              </span>
            </span>
          </label>
        </div>
      </div>

      {/* Section 5: Electronic Signature Margin */}
      <div className="p-5 bg-[#F8FAFC]/70">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-[#0F172A]">電子署名マージン（15MB上限内）</span>
          <span className="text-xs font-mono tabular-nums font-semibold text-[#1E3A8A]">
            {signatureMarginMb.toFixed(1)} MB
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="電子署名マージン容量">
          {MARGIN_OPTIONS.map((mb) => {
            const active = Math.abs(signatureMarginMb - mb) < 0.01;
            return (
              <button
                key={mb}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() => onChangeSignatureMargin(mb)}
                className={`py-1.5 text-xs font-mono tabular-nums font-semibold rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                    : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F1F5F9]'
                }`}
              >
                {mb.toFixed(1)}MB
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-[#64748B] leading-relaxed">
          調査士報告方式ではPDFへの電子署名付与や申請書XML分で容量が増えるため、余裕枠を確保して判定します。
        </p>
      </div>
    </aside>
  );
}
