import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { createWorker } from 'tesseract.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export interface PdfExtractionResult {
  text: string;
  method: 'PDF_JS' | 'OCR_TESSERACT' | 'HYBRID';
  pageCount: number;
  previewDataUrl: string | null;
}

export async function extractOfferPdfContent(
  file: File,
  onProgress?: (stage: string) => void
): Promise<PdfExtractionResult> {
  onProgress?.('Reading PDF document structure with PDF.js...');
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const pageCount = pdf.numPages;
  const pageTexts: string[] = [];
  let previewDataUrl: string | null = null;
  let firstPageCanvas: HTMLCanvasElement | null = null;

  for (let i = 1; i <= Math.min(pageCount, 5); i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    pageTexts.push(strings.join(' '));

    if (i === 1) {
      const viewport = page.getViewport({ scale: 1.5 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        previewDataUrl = canvas.toDataURL('image/png');
        firstPageCanvas = canvas;
      }
    }
  }

  const pdfText = pageTexts.join('\n').replace(/\s+/g, ' ').trim();

  // If scanned or image-only PDF (< 40 characters extracted), trigger Tesseract OCR
  if (pdfText.length < 40 && firstPageCanvas) {
    onProgress?.('Scanned PDF detected. Running Tesseract.js OCR...');
    const worker = await createWorker('eng');
    try {
      const result = await worker.recognize(firstPageCanvas);
      const ocrText = (result.data.text || '').trim();
      return {
        text: ocrText || pdfText,
        method: pdfText.length > 0 ? 'HYBRID' : 'OCR_TESSERACT',
        pageCount,
        previewDataUrl,
      };
    } finally {
      await worker.terminate();
    }
  }

  return {
    text: pdfText,
    method: 'PDF_JS',
    pageCount,
    previewDataUrl,
  };
}
