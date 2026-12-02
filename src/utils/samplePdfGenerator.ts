import {
  PDFDocument,
  PDFName,
  PDFRawStream,
  concatTransformationMatrix,
  drawObject,
  popGraphicsState,
  pushGraphicsState,
} from 'pdf-lib';

export interface GeneratedSampleFile {
  name: string;
  bytes: Uint8Array;
}

/**
 * Draws a deterministic realistic Japanese document page onto a canvas and embeds it as a
 * raw 24-bit uncompressed scanner-style PDF stream so the sample batch totals ~16.4 MB
 * (genuinely exceeding the 15MB 調査士報告方式 limit) while generating in under 350ms.
 */
function addRawCanvasPageToPdf(
  pdfDoc: PDFDocument,
  canvas: HTMLCanvasElement,
  pageIndex: number,
  widthPts = 595.28,
  heightPts = 841.89
): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h).data;

  // Pack RGB bytes (3 bytes/px) as a standard uncompressed scanner raster Image XObject
  const rgb = new Uint8Array(w * h * 3);
  for (let p = 0, s = 0, d = 0; p < w * h; p++, s += 4, d += 3) {
    rgb[d] = imgData[s];
    rgb[d + 1] = imgData[s + 1];
    rgb[d + 2] = imgData[s + 2];
  }

  const imgDict = pdfDoc.context.obj({
    Type: PDFName.of('XObject'),
    Subtype: PDFName.of('Image'),
    Width: w,
    Height: h,
    ColorSpace: PDFName.of('DeviceRGB'),
    BitsPerComponent: 8,
    Length: rgb.length,
  });
  const imgStream = PDFRawStream.of(imgDict, rgb);
  const imgRef = pdfDoc.context.register(imgStream);

  const page = pdfDoc.addPage([widthPts, heightPts]);
  const xObjName = PDFName.of(`ImScan${pageIndex}`);
  page.node.setXObject(xObjName, imgRef);
  page.pushOperators(
    pushGraphicsState(),
    concatTransformationMatrix(widthPts, 0, 0, heightPts, 0, 0),
    drawObject(xObjName),
    popGraphicsState()
  );
}

function drawScannerBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tint: string,
  grainSeed: number
): void {
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, w, h);

  // Subtle scanner edge shadow gradient (common in flatbed scans of bound koseki)
  const grad = ctx.createLinearGradient(0, 0, 48, 0);
  grad.addColorStop(0, 'rgba(60, 58, 52, 0.16)');
  grad.addColorStop(1, 'rgba(60, 58, 52, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 48, h);

  // Subtle diagonal watermark lines (like official koseki security paper)
  ctx.save();
  ctx.strokeStyle = 'rgba(130, 145, 138, 0.12)';
  ctx.lineWidth = 1;
  for (let y = -w; y < h + w; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + w * 0.35);
    ctx.stroke();
  }
  ctx.restore();

  // Lightweight deterministic speckles
  ctx.fillStyle = 'rgba(85, 85, 80, 0.08)';
  let s = grainSeed * 1337 + 17;
  for (let i = 0; i < 420; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const x = s % w;
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const y = s % h;
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawKosekiPage(ctx: CanvasRenderingContext2D, w: number, h: number, pageNo: number): void {
  drawScannerBackground(ctx, w, h, '#EFEFE9', pageNo);

  const m = 52;
  ctx.strokeStyle = '#1A1A1A';
  ctx.lineWidth = 2;
  ctx.strokeRect(m, m, w - m * 2, h - m * 2);

  // Header box
  ctx.fillStyle = '#141414';
  ctx.font = 'bold 24px "Noto Sans JP", sans-serif';
  ctx.fillText('全部事項証明書（戸籍謄本）', m + 20, m + 42);
  ctx.font = '13px "Noto Sans JP", sans-serif';
  ctx.fillText(`発行番号：令08-第04291号  ${pageNo} / 4 頁`, w - m - 230, m + 40);

  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(m, m + 62);
  ctx.lineTo(w - m, m + 62);
  ctx.stroke();

  // Table rows simulating dense Japanese Koseki entries
  const rows = [
    ['本籍', '東京都千代田区霞が関一丁目一番地'],
    ['筆頭者の氏名', '山田 太郎（昭和十二年五月十四日生）'],
    ['戸籍事項', '平成二十六年十月一日 コンピュータ化につき改製'],
    ['身分事項・出生', '昭和十二年五月十四日 東京市麹町区にて出生'],
    ['身分事項・婚姻', '昭和三十八年十一月三日 鈴木花子と婚姻届出'],
    ['身分事項・死亡', '令和七年八月十九日 午後二時十分 東京都新宿区にて死亡'],
    ['相続関係記録', `第${pageNo}葉：長男 山田一郎・長女 佐藤美咲 出生・婚姻事項記載`],
    ['備考・附記', '調査士報告方式添付書面（原本還付請求対象・相続証明情報）'],
  ];

  let y = m + 84;
  for (const [label, val] of rows) {
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(m + 14, y, w - m * 2 - 28, 62);
    ctx.beginPath();
    ctx.moveTo(m + 170, y);
    ctx.lineTo(m + 170, y + 62);
    ctx.stroke();

    ctx.fillStyle = '#1F1F1F';
    ctx.font = 'bold 14px "Noto Sans JP", sans-serif';
    ctx.fillText(label, m + 26, y + 36);

    ctx.font = '14px "Noto Sans JP", sans-serif';
    ctx.fillText(val, m + 186, y + 28);
    ctx.font = '11px "Noto Sans JP", sans-serif';
    ctx.fillStyle = '#3A3A3A';
    ctx.fillText(
      '【細字確認用】地番：三百二十一番四 土地家屋調査士確認済・登記原因証明情報',
      m + 186,
      y + 50
    );
    y += 70;
  }

  // Dense fine kanji block at bottom to test 120-150dpi readability
  ctx.fillStyle = '#191919';
  ctx.font = '12px "Noto Sans JP", sans-serif';
  const lines = [
    'これは、戸籍に記録されている事項の全部を証明した書面である。',
    '令和八年九月十日  千代田区長  印',
    '細字テスト：明治・大正・昭和・平成・令和／筆頭者／除籍／改製原戸籍／地積測量図／表題部変更登記',
  ];
  lines.forEach((line, idx) => {
    ctx.fillText(line, m + 18, h - m - 75 + idx * 22);
  });
}

function drawOldKosekiPage(ctx: CanvasRenderingContext2D, w: number, h: number, pageNo: number): void {
  drawScannerBackground(ctx, w, h, '#ECE7D8', pageNo + 20);

  const m = 48;
  ctx.strokeStyle = '#2B2620';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(m, m, w - m * 2, h - m * 2);

  ctx.fillStyle = '#231F1A';
  ctx.font = 'bold 22px "Noto Sans JP", sans-serif';
  ctx.fillText(`改製原戸籍謄本（昭和三十二年法務省令編製） 第${pageNo}葉`, m + 18, m + 38);

  // Vertical column grid mimicking traditional Japanese vertical koseki
  const cols = 8;
  const gridTop = m + 60;
  const gridH = h - m * 2 - 90;
  const colW = (w - m * 2 - 24) / cols;

  for (let c = 0; c <= cols; c++) {
    const x = m + 12 + c * colW;
    ctx.strokeStyle = '#4A4338';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, gridTop);
    ctx.lineTo(x, gridTop + gridH);
    ctx.stroke();
  }
  ctx.strokeRect(m + 12, gridTop, w - m * 2 - 24, gridH);

  const colTexts = [
    '本籍 東京都麹町区一番町五番地',
    '戸主 山田徳次郎 明治十八年生',
    '前戸主死亡ニ因リ家督相続届出',
    '昭和二十三年新法ニ依リ改製',
    '長男 太郎 昭和十二年五月出生',
    '二男 次郎 昭和十五年三月出生',
    '昭和三十六年分籍ニ付キ除籍',
    '認証 令和八年九月十日 区長印',
  ];

  ctx.fillStyle = '#221E18';
  ctx.font = '15px "Noto Sans JP", sans-serif';
  for (let c = 0; c < cols; c++) {
    const text = colTexts[c];
    const x = w - m - 12 - c * colW - colW / 2 - 7;
    for (let i = 0; i < text.length; i++) {
      ctx.fillText(text[i], x, gridTop + 34 + i * 26);
    }
  }
}

function drawAgreementWithSealPage(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pageNo: number
): void {
  drawScannerBackground(ctx, w, h, '#F4F4F0', pageNo + 50);

  const m = 58;
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 26px "Noto Sans JP", sans-serif';
  ctx.fillText('遺産分割協議書', w / 2 - 92, m + 42);

  ctx.font = '15px "Noto Sans JP", sans-serif';
  const body = [
    `被相続人 山田太郎（令和七年八月十九日死亡）の遺産分割について、`,
    `共同相続人全員において協議した結果、下記のとおり分割することに合意した。`,
    '',
    `第${pageNo}条（不動産の取得）`,
    '  1. 所在：東京都千代田区霞が関一丁目  地番：105番3  地目：宅地  地積：168.42㎡',
    '  2. 所在：東京都千代田区霞が関一丁目  家屋番号：105番3  種類：居宅  木造2階建',
    '  上記不動産は、相続人 山田一郎 が単独で取得する。',
    '',
    '以上の協議を証するため本協議書を作成し、各自署名押印（実印）する。',
  ];

  let y = m + 108;
  for (const line of body) {
    ctx.fillText(line, m, y);
    y += 34;
  }

  // Signature block + vivid vermilion red seals (朱肉) to verify color preservation
  const signers = [
    { role: '相続人（長男）', name: '山田 一郎', stamp: '山田' },
    { role: '相続人（長女）', name: '佐藤 美咲', stamp: '佐藤' },
  ];

  let sy = h - 320;
  for (const signer of signers) {
    ctx.fillStyle = '#1F2937';
    ctx.font = '14px "Noto Sans JP", sans-serif';
    ctx.fillText(signer.role, m + 16, sy);
    ctx.font = 'bold 18px "Noto Sans JP", sans-serif';
    ctx.fillText(signer.name, m + 160, sy);

    ctx.strokeStyle = '#6B7280';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(m + 150, sy + 12);
    ctx.lineTo(w - m - 110, sy + 12);
    ctx.stroke();

    // Vermilion red circular official seal (実印)
    const cx = w - m - 64;
    const cy = sy - 6;
    ctx.save();
    ctx.strokeStyle = '#CC221E';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#CC221E';
    ctx.font = 'bold 16px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(signer.stamp[0], cx, cy - 3);
    ctx.fillText(signer.stamp[1], cx, cy + 16);
    ctx.restore();

    sy += 96;
  }
}

export async function generateSampleLegalPdfSet(): Promise<GeneratedSampleFile[]> {
  // 760 x 1075 RGB raw = 2.45 MB / page -> 7 pages total = ~17.1 MB (> 15MB ceiling!)
  const w = 760;
  const h = 1075;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('サンプルPDFの生成に失敗しました。');

  const buildDoc = async (
    name: string,
    pages: number,
    drawer: (c: CanvasRenderingContext2D, cw: number, ch: number, p: number) => void
  ): Promise<GeneratedSampleFile> => {
    const doc = await PDFDocument.create();
    doc.setTitle(name);
    doc.setCreator('Flatbed Scanner 200dpi Raw Export');
    for (let p = 1; p <= pages; p++) {
      drawer(ctx, w, h, p);
      addRawCanvasPageToPdf(doc, canvas, p);
    }
    const bytes = new Uint8Array(await doc.save({ useObjectStreams: false }));
    return { name, bytes };
  };

  try {
    const file1 = await buildDoc('01_戸籍謄本一式_山田太郎.pdf', 3, drawKosekiPage);
    const file2 = await buildDoc('02_改製原戸籍_昭和32年.pdf', 2, drawOldKosekiPage);
    const file3 = await buildDoc('03_遺産分割協議書_印影あり.pdf', 2, drawAgreementWithSealPage);
    return [file1, file2, file3];
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
