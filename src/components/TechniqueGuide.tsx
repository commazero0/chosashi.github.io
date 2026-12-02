export function TechniqueGuide() {
  const techniques = [
    {
      index: '01.',
      title: '1-bit モノクロ2値＋可逆Flate格納',
      body: '戸籍謄本や住民票のような文字中心の書類では、JPEG圧縮を使うと漢字の周囲にモスキートノイズが生じ容量も膨らみます。Otsu法で自動2値化しISO標準の1-bit可逆圧縮（/BitsPerComponent 1 /FlateDecode）として格納することで、画質劣化のない鮮明な文字を保ったまま80〜90%以上削減できます。',
    },
    {
      index: '02.',
      title: '背景の白飛ばし・地色ノイズ除去',
      body: '複合機スキャン特有の紙面の薄グレーや、古い改製原戸籍の黄ばみ・透かし模様は画像圧縮の最大の容量要因です。背景領域を純白（#FFFFFF）に正規化し墨文字のコントラストを深めることで、読みやすさを高めながら圧縮率を大幅に向上させます。カラー設定時は朱肉印影の彩度を保護します。',
    },
    {
      index: '03.',
      title: 'ダウンサンプリング後の文字エッジ強調',
      body: '200dpiから150dpi・120dpiへ解像度を落とすと、旧字体や細かい地番数字の画線がわずかに軟調になります。微細な紙ノイズを無視して文字輪郭だけを引き締める軽量アンシャープマスクを適用することで、低いDPIでも登記官が判読しやすい鮮鋭度を維持します。',
    },
    {
      index: '04.',
      title: '物理用紙サイズの厳密維持と構造最適化',
      body: '地積測量図や建物図面を含む申請でも、A4・B4・A3等のPDF物理ポイント寸法を一切変えずに内部画像のみ再生成します。さらに不要なスキャナXMPメタデータ・更新履歴を削除し、PDFオブジェクトストリーム圧縮を有効化して構造面からも無駄を省きます。',
    },
  ];

  return (
    <section
      id="techniques"
      aria-labelledby="techniques-heading"
      className="mt-10 pt-8 border-t border-[#E2E6EC]"
    >
      <div className="mb-6">
        <h2 id="techniques-heading" className="text-base font-bold text-[#0F172A]">
          画質を保ったまま15MB以内へ収める4つの仕組み
        </h2>
        <p className="mt-1 text-sm text-[#475569]">
          単純な解像度低下や強JPEG圧縮だけに頼らず、登記・相続資料の判読性を守る専用処理を実装しています。
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {techniques.map((item) => (
          <div key={item.index} className="bg-white border border-[#E2E6EC] rounded-xl p-5">
            <div className="text-xs font-mono font-semibold text-[#1E3A8A]">{item.index}</div>
            <h3 className="mt-1.5 text-sm font-bold text-[#0F172A] leading-snug">{item.title}</h3>
            <p className="mt-2 text-xs text-[#475569] leading-relaxed">{item.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
