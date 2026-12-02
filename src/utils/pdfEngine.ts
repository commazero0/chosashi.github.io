import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  PDFDocument,
  PDFName,
  PDFRawStream,
  concatTransformationMatrix,
  drawObject,
  popGraphicsState,
  pushGraphicsState,
} from 'pdf-lib';
import { deflate } from 'pako';
import JSZip from 'jszip';
import type { CompressionSettings, PdfPageMeta, PdfQueueItem } from '../types/pdf';
import {
  applyUnsharpMaskGray,
  applyUnsharpMaskRgba,
  applyWhiteningToRgba,
  buildCompressedFilename,
  calcPixelDimensions,
  classifyPaperSize,
  computeOtsuThreshold,
  packMonochrome1Bit,
  rgbaToGrayscale,
} from './compressionMath';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

export interface PdfInspectionResult {
  pageCount: number;
  pagesMeta: PdfPageMeta[];
  paperLabel: string;
}

export async function inspectPdfBytes(bytes: Uint8Array): Promise<PdfInspectionResult> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  try {
    const pageCount = pdf.numPages;
    const pagesMeta: PdfPageMeta[] = [];

    for (let i = 1; i <= pageCount; i++) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 1 });
      pagesMeta.push({
        widthPts: viewport.width,
        heightPts: viewport.height,
      });
      page.cleanup();
    }

    return {
      pageCount,
      pagesMeta,
      paperLabel: classifyPaperSize(pagesMeta),
    };
  } finally {
    await loadingTask.destroy();
  }
}

function canvasToJpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('JPEGエンコードに失敗しました。'));
          return;
        }
        blob
          .arrayBuffer()
          .then((buf) => resolve(new Uint8Array(buf)))
          .catch(reject);
      },
      'image/jpeg',
      quality
    );
  });
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export async function compressPdfBytes(
  originalBytes: Uint8Array,
  settings: CompressionSettings,
  onPageProgress?: (current: number, total: number) => void
): Promise<Uint8Array> {
  const loadingTask = pdfjsLib.getDocument({ data: originalBytes.slice() });
  const srcPdf = await loadingTask.promise;
  const outPdf = await PDFDocument.create();

  if (settings.stripMetadata) {
    outPdf.setTitle('');
    outPdf.setAuthor('');
    outPdf.setSubject('');
    outPdf.setKeywords([]);
    outPdf.setProducer('');
    outPdf.setCreator('');
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    await loadingTask.destroy();
    throw new Error('Canvas 2Dコンテキストの初期化に失敗しました。');
  }

  try {
    const totalPages = srcPdf.numPages;

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      onPageProgress?.(pageNum, totalPages);

      const srcPage = await srcPdf.getPage(pageNum);
      const baseViewport = srcPage.getViewport({ scale: 1 });
      const dims = calcPixelDimensions(baseViewport.width, baseViewport.height, settings.dpi);
      const renderViewport = srcPage.getViewport({ scale: dims.scale });

      canvas.width = Math.max(1, Math.round(renderViewport.width));
      canvas.height = Math.max(1, Math.round(renderViewport.height));

      // Fill pure white paper background so transparent PDFs don't turn black in JPEG/1-bit
      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();

      await srcPage.render({
        canvasContext: ctx,
        viewport: renderViewport,
        canvas,
      }).promise;
      srcPage.cleanup();

      const outPageWidth = baseViewport.width;
      const outPageHeight = baseViewport.height;
      const outPage = outPdf.addPage([outPageWidth, outPageHeight]);

      if (settings.colorMode === 'monochrome') {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let gray = rgbaToGrayscale(imgData.data, settings.whitening);
        if (settings.sharpen) {
          gray = applyUnsharpMaskGray(gray, canvas.width, canvas.height, 0.55);
        }
        const threshold =
          settings.thresholdMode === 'auto'
            ? computeOtsuThreshold(gray)
            : settings.manualThreshold;

        const packed = packMonochrome1Bit(gray, canvas.width, canvas.height, threshold);
        const deflated = deflate(packed.data, { level: 9 });

        const imgDict = outPdf.context.obj({
          Type: PDFName.of('XObject'),
          Subtype: PDFName.of('Image'),
          Width: canvas.width,
          Height: canvas.height,
          ColorSpace: PDFName.of('DeviceGray'),
          BitsPerComponent: 1,
          Filter: PDFName.of('FlateDecode'),
          Length: deflated.length,
        });
        const imgStream = PDFRawStream.of(imgDict, deflated);
        const imgRef = outPdf.context.register(imgStream);
        const xObjName = PDFName.of(`ImMono${pageNum}`);

        outPage.node.setXObject(xObjName, imgRef);
        outPage.pushOperators(
          pushGraphicsState(),
          concatTransformationMatrix(outPageWidth, 0, 0, outPageHeight, 0, 0),
          drawObject(xObjName),
          popGraphicsState()
        );
      } else if (settings.colorMode === 'grayscale') {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let gray = rgbaToGrayscale(imgData.data, settings.whitening);
        if (settings.sharpen) {
          gray = applyUnsharpMaskGray(gray, canvas.width, canvas.height, 0.5);
        }

        const outRgba = imgData.data;
        for (let p = 0, i = 0; p < gray.length; p++, i += 4) {
          const v = gray[p];
          outRgba[i] = v;
          outRgba[i + 1] = v;
          outRgba[i + 2] = v;
          outRgba[i + 3] = 255;
        }
        ctx.putImageData(imgData, 0, 0);

        const jpegBytes = await canvasToJpegBytes(canvas, settings.jpegQuality);
        const embedded = await outPdf.embedJpg(jpegBytes);
        outPage.drawImage(embedded, {
          x: 0,
          y: 0,
          width: outPageWidth,
          height: outPageHeight,
        });
      } else {
        // Color mode: apply selective whitening (preserving red seals) & optional unsharp mask
        if (settings.whitening !== 'off' || settings.sharpen) {
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          if (settings.whitening !== 'off') {
            applyWhiteningToRgba(imgData.data, settings.whitening);
          }
          if (settings.sharpen) {
            applyUnsharpMaskRgba(imgData.data, canvas.width, canvas.height, 0.42);
          }
          ctx.putImageData(imgData, 0, 0);
        }

        const jpegBytes = await canvasToJpegBytes(canvas, settings.jpegQuality);
        const embedded = await outPdf.embedJpg(jpegBytes);
        outPage.drawImage(embedded, {
          x: 0,
          y: 0,
          width: outPageWidth,
          height: outPageHeight,
        });
      }

      // Let the browser paint progress updates smoothly
      await yieldToMainThread();
    }

    const resultBytes = await outPdf.save({
      useObjectStreams: true,
      addDefaultPage: false,
    });
    return new Uint8Array(resultBytes);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    await loadingTask.destroy();
  }
}

export async function renderPdfPagePreview(
  pdfBytes: Uint8Array,
  pageNumber: number,
  targetCanvas: HTMLCanvasElement,
  scale = 1.4
): Promise<{ width: number; height: number }> {
  const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice() });
  const pdf = await loadingTask.promise;
  try {
    const safePage = Math.min(Math.max(1, pageNumber), pdf.numPages);
    const page = await pdf.getPage(safePage);
    const viewport = page.getViewport({ scale });

    targetCanvas.width = Math.max(1, Math.round(viewport.width));
    targetCanvas.height = Math.max(1, Math.round(viewport.height));

    const ctx = targetCanvas.getContext('2d');
    if (!ctx) throw new Error('プレビューCanvasの取得に失敗しました。');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas: targetCanvas,
    }).promise;
    page.cleanup();

    return { width: targetCanvas.width, height: targetCanvas.height };
  } finally {
    await loadingTask.destroy();
  }
}

export async function mergePdfsToSingleBytes(
  items: PdfQueueItem[],
  stripMetadata = true
): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  if (stripMetadata) {
    merged.setTitle('');
    merged.setAuthor('');
    merged.setSubject('');
    merged.setKeywords([]);
    merged.setProducer('');
    merged.setCreator('');
  }

  for (const item of items) {
    const bytes = item.compressedBytes ?? item.originalBytes;
    const src = await PDFDocument.load(bytes);
    const copied = await merged.copyPages(src, src.getPageIndices());
    for (const p of copied) {
      merged.addPage(p);
    }
  }

  const out = await merged.save({ useObjectStreams: true, addDefaultPage: false });
  return new Uint8Array(out);
}

export async function buildBatchZipBlob(items: PdfQueueItem[]): Promise<Blob> {
  const zip = new JSZip();
  const usedNames = new Set<string>();

  for (const item of items) {
    const bytes = item.compressedBytes ?? item.originalBytes;
    const settings = item.appliedSettings;
    let filename = settings
      ? buildCompressedFilename(item.name, settings.dpi, settings.colorMode)
      : item.name;

    // Deduplicate filenames safely
    if (usedNames.has(filename)) {
      const base = filename.replace(/\.pdf$/i, '');
      let n = 2;
      while (usedNames.has(`${base}_${n}.pdf`)) n++;
      filename = `${base}_${n}.pdf`;
    }
    usedNames.add(filename);
    zip.file(filename, bytes);
  }

  return zip.generateAsync({ type: 'blob' });
}

export function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
