import React, { useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import {
  ArrowDown,
  ArrowUp,
  Download,
  FileArchive,
  Files,
  Upload,
} from 'lucide-react';
import { Customer, Language } from '../../types/cshop';
import { SaveOutputFn, SaveToCustomerBar } from './SaveToCustomerBar';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface PdfAndImageBulkToolsProps {
  activeTool:
    | 'pdf-suite'
    | 'image-resize'
    | 'image-compress'
    | 'image-convert'
    | 'image-to-pdf';
  language: Language;
  customers: Customer[];
  initialCustomerId?: string;
  isLocked: boolean;
  onSaveOutput: SaveOutputFn;
}

type PdfOp =
  | 'merge'
  | 'split'
  | 'reorder'
  | 'compress'
  | 'pdf-to-img'
  | 'pdf-to-text'
  | 'page-numbers';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = src;
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('File read failed'));
    r.readAsDataURL(file);
  });
}

export const PdfAndImageBulkTools: React.FC<PdfAndImageBulkToolsProps> = ({
  activeTool,
  customers,
  initialCustomerId = '',
  isLocked,
  onSaveOutput,
}) => {
  const [customerId, setCustomerId] = useState(initialCustomerId);

  // ---------------- 7-IN-1 PDF SUITE ----------------
  const [pdfOp, setPdfOp] = useState<PdfOp>('merge');
  const [pdfFiles, setPdfFiles] = useState<File[]>([]);
  const [pdfStatus, setPdfStatus] = useState<string>('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [reorderOrder, setReorderOrder] = useState<number[]>([]);
  const [extractedText, setExtractedText] = useState<string>('');
  const [compressPreset, setCompressPreset] = useState<'screen' | 'print'>('screen');
  const [numPosition, setNumPosition] = useState<'bottom' | 'top'>('bottom');

  const handleLoadSinglePdfForReorder = async (file: File) => {
    setPdfFiles([file]);
    const doc = await PDFDocument.load(await file.arrayBuffer());
    setReorderOrder(Array.from({ length: doc.getPageCount() }, (_, i) => i));
    setPdfStatus(`Loaded "${file.name}" (${doc.getPageCount()} pages).`);
  };

  const runPdfOperation = async () => {
    if (pdfFiles.length === 0) return;
    setPdfBusy(true);
    setPdfStatus('Processing PDF...');
    try {
      if (pdfOp === 'merge') {
        const merged = await PDFDocument.create();
        for (const f of pdfFiles) {
          const src = await PDFDocument.load(await f.arrayBuffer());
          const pages = await merged.copyPages(src, src.getPageIndices());
          pages.forEach((p) => merged.addPage(p));
        }
        const bytes = await merged.save();
        const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
        downloadBlob(blob, 'cshop-merged.pdf');
        setPdfStatus(`Merged ${pdfFiles.length} PDFs (${(blob.size / 1024).toFixed(1)} KB).`);
      } else if (pdfOp === 'split') {
        const f = pdfFiles[0];
        const src = await PDFDocument.load(await f.arrayBuffer());
        const zip = new JSZip();
        const total = src.getPageCount();
        for (let i = 0; i < total; i++) {
          const single = await PDFDocument.create();
          const [p] = await single.copyPages(src, [i]);
          single.addPage(p);
          const bytes = await single.save();
          zip.file(`page-${i + 1}.pdf`, bytes);
        }
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        downloadBlob(zipBlob, `${f.name.replace(/\.pdf$/i, '')}-split.zip`);
        setPdfStatus(`Split into ${total} single-page PDFs (ZIP downloaded).`);
      } else if (pdfOp === 'reorder') {
        const f = pdfFiles[0];
        const src = await PDFDocument.load(await f.arrayBuffer());
        const out = await PDFDocument.create();
        const copied = await out.copyPages(src, reorderOrder);
        copied.forEach((p) => out.addPage(p));
        const bytes = await out.save();
        downloadBlob(new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }), 'cshop-reordered.pdf');
        setPdfStatus('Saved reordered PDF.');
      } else if (pdfOp === 'page-numbers') {
        const f = pdfFiles[0];
        const pdf = await PDFDocument.load(await f.arrayBuffer());
        const font = await pdf.embedFont(StandardFonts.Helvetica);
        const pages = pdf.getPages();
        const total = pages.length;
        pages.forEach((pg, idx) => {
          const { width, height } = pg.getSize();
          const label = `Page ${idx + 1} of ${total}`;
          const textWidth = font.widthOfTextAtSize(label, 10);
          pg.drawText(label, {
            x: (width - textWidth) / 2,
            y: numPosition === 'bottom' ? 18 : height - 24,
            size: 10,
            font,
            color: rgb(0.15, 0.18, 0.24),
          });
        });
        const bytes = await pdf.save();
        downloadBlob(new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }), 'cshop-numbered.pdf');
        setPdfStatus(`Added page numbers to ${total} pages.`);
      } else if (pdfOp === 'pdf-to-img' || pdfOp === 'compress') {
        const f = pdfFiles[0];
        const loadingTask = pdfjsLib.getDocument({ data: await f.arrayBuffer() });
        const pdfDoc = await loadingTask.promise;
        const zip = new JSZip();
        const outPdf = pdfOp === 'compress' ? new jsPDF({ unit: 'pt' }) : null;
        const scale = pdfOp === 'compress' ? (compressPreset === 'screen' ? 1.15 : 1.7) : 1.8;
        const jpegQ = pdfOp === 'compress' ? (compressPreset === 'screen' ? 0.55 : 0.78) : 0.92;

        for (let i = 1; i <= pdfDoc.numPages; i++) {
          const page = await pdfDoc.getPage(i);
          const vp = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(vp.width);
          canvas.height = Math.round(vp.height);
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;

          if (pdfOp === 'pdf-to-img') {
            const url = canvas.toDataURL('image/jpeg', 0.92);
            zip.file(`page-${i}.jpg`, url.split(',')[1], { base64: true });
          } else if (outPdf) {
            const ptW = (vp.width / scale) * 0.75;
            const ptH = (vp.height / scale) * 0.75;
            if (i > 1) outPdf.addPage([ptW, ptH]);
            else {
              outPdf.deletePage(1);
              outPdf.addPage([ptW, ptH]);
            }
            outPdf.addImage(canvas.toDataURL('image/jpeg', jpegQ), 'JPEG', 0, 0, ptW, ptH);
          }
        }

        if (pdfOp === 'pdf-to-img') {
          const zBlob = await zip.generateAsync({ type: 'blob' });
          downloadBlob(zBlob, `${f.name.replace(/\.pdf$/i, '')}-images.zip`);
          setPdfStatus(`Exported ${pdfDoc.numPages} page images as ZIP.`);
        } else if (outPdf) {
          const blob = outPdf.output('blob');
          const beforeKb = (f.size / 1024).toFixed(1);
          const afterKb = (blob.size / 1024).toFixed(1);
          if (blob.size >= f.size) {
            setPdfStatus(
              `Note: Already optimized (${beforeKb} KB → ${afterKb} KB). Downloaded compressed version.`
            );
          } else {
            setPdfStatus(`Compressed ${beforeKb} KB → ${afterKb} KB (${compressPreset} preset).`);
          }
          downloadBlob(blob, `compressed-${f.name}`);
        }
      } else if (pdfOp === 'pdf-to-text') {
        const f = pdfFiles[0];
        const loadingTask = pdfjsLib.getDocument({ data: await f.arrayBuffer() });
        const pdfDoc = await loadingTask.promise;
        let combined = '';
        for (let i = 1; i <= pdfDoc.numPages; i++) {
          const pg = await pdfDoc.getPage(i);
          const content = await pg.getTextContent();
          const text = content.items
            .map((it) => ('str' in it ? it.str : ''))
            .join(' ');
          combined += `--- Page ${i} ---\n${text}\n\n`;
        }
        setExtractedText(combined.trim() || 'No embedded text found (use OCR Tool for scanned PDFs).');
        setPdfStatus(`Extracted text from ${pdfDoc.numPages} pages.`);
      }
    } catch (err) {
      setPdfStatus(err instanceof Error ? err.message : 'PDF operation failed.');
    } finally {
      setPdfBusy(false);
    }
  };

  // ---------------- BULK IMAGE TOOLS (RESIZE / COMPRESS / CONVERT / IMG->PDF) ----------------
  const [bulkFiles, setBulkFiles] = useState<Array<{ name: string; src: string; size: number }>>([]);
  const [resizeW, setResizeW] = useState<number>(800);
  const [resizeH, setResizeH] = useState<number>(800);
  const [keepAspect, setKeepAspect] = useState<boolean>(true);
  const [targetKb, setTargetKb] = useState<number>(100);
  const [targetFormat, setTargetFormat] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [pdfLayoutMode, setPdfLayoutMode] = useState<'one-per-page' | 'grid-2x2'>('one-per-page');
  const [bulkOutputs, setBulkOutputs] = useState<Array<{ name: string; dataUrl: string; kb: number }>>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const handleBulkInput = async (files: FileList | null) => {
    if (!files) return;
    const loaded = await Promise.all(
      Array.from(files).map(async (f) => ({
        name: f.name,
        src: await fileToDataUrl(f),
        size: f.size,
      }))
    );
    setBulkFiles(loaded);
    setBulkOutputs([]);
  };

  const runBulkImageBatch = async () => {
    if (bulkFiles.length === 0) return;
    setBulkBusy(true);
    try {
      if (activeTool === 'image-to-pdf') {
        const doc = new jsPDF({ unit: 'mm', format: 'a4' });
        if (pdfLayoutMode === 'one-per-page') {
          for (let i = 0; i < bulkFiles.length; i++) {
            const img = await loadImg(bulkFiles[i].src);
            if (i > 0) doc.addPage();
            const scale = Math.min(190 / img.width, 277 / img.height);
            const dw = img.width * scale;
            const dh = img.height * scale;
            doc.addImage(bulkFiles[i].src, 'JPEG', (210 - dw) / 2, (297 - dh) / 2, dw, dh);
          }
        } else {
          for (let i = 0; i < bulkFiles.length; i++) {
            const slot = i % 4;
            if (i > 0 && slot === 0) doc.addPage();
            const img = await loadImg(bulkFiles[i].src);
            const col = slot % 2;
            const row = Math.floor(slot / 2);
            const boxW = 92;
            const boxH = 132;
            const scale = Math.min(boxW / img.width, boxH / img.height);
            const dw = img.width * scale;
            const dh = img.height * scale;
            const x = 10 + col * 98 + (boxW - dw) / 2;
            const y = 12 + row * 140 + (boxH - dh) / 2;
            doc.addImage(bulkFiles[i].src, 'JPEG', x, y, dw, dh);
          }
        }
        doc.save('cshop-images-to-a4.pdf');
        setBulkBusy(false);
        return;
      }

      const outList: typeof bulkOutputs = [];
      for (const f of bulkFiles) {
        const img = await loadImg(f.src);
        let w = img.width;
        let h = img.height;
        if (activeTool === 'image-resize') {
          if (keepAspect) {
            const scale = Math.min(resizeW / img.width, resizeH / img.height);
            w = Math.max(1, Math.round(img.width * scale));
            h = Math.max(1, Math.round(img.height * scale));
          } else {
            w = resizeW;
            h = resizeH;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        if (targetFormat === 'image/jpeg' || activeTool !== 'image-convert') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
        }
        ctx.drawImage(img, 0, 0, w, h);

        let mime: string = activeTool === 'image-convert' ? targetFormat : 'image/jpeg';
        let dataUrl = canvas.toDataURL(mime, 0.9);
        if (activeTool === 'image-compress') {
          let lo = 0.15;
          let hi = 0.95;
          for (let step = 0; step < 7; step++) {
            const mid = (lo + hi) / 2;
            const cand = canvas.toDataURL('image/jpeg', mid);
            const bytes = Math.round(cand.length * 0.75);
            if (bytes <= targetKb * 1024) {
              dataUrl = cand;
              lo = mid;
            } else {
              hi = mid;
            }
          }
          mime = 'image/jpeg';
        }
        const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
        const kb = Number(((dataUrl.length * 0.75) / 1024).toFixed(1));
        outList.push({
          name: `${f.name.replace(/\.[^.]+$/, '')}.${ext}`,
          dataUrl,
          kb,
        });
      }
      setBulkOutputs(outList);
    } finally {
      setBulkBusy(false);
    }
  };

  if (activeTool === 'pdf-suite') {
    const ops: Array<[PdfOp, string]> = [
      ['merge', '1. Merge PDF'],
      ['split', '2. Split PDF'],
      ['reorder', '3. Reorder Pages'],
      ['compress', '4. Compress PDF'],
      ['pdf-to-img', '5. PDF to Image'],
      ['pdf-to-text', '6. PDF to Text'],
      ['page-numbers', '7. Page Numbers'],
    ];

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Files size={20} className="text-[var(--cshop-blue)]" />
            7-in-1 PDF Suite
          </h2>
          <p className="text-xs text-[var(--cshop-text-muted)]">
            All 7 counter PDF utilities run locally in the browser with no external watermarks.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ops.map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setPdfOp(k);
                setPdfStatus('');
              }}
              className={`px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                pdfOp === k
                  ? 'bg-[var(--cshop-blue)] text-white'
                  : 'border border-[var(--cshop-border)] bg-[var(--cshop-surface)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[var(--cshop-blue)] text-white text-sm font-semibold cursor-pointer">
              <Upload size={16} />
              <span>{pdfOp === 'merge' ? 'Upload Multiple PDFs' : 'Upload PDF'}</span>
              <input
                type="file"
                accept="application/pdf"
                multiple={pdfOp === 'merge'}
                disabled={isLocked}
                className="hidden"
                onChange={(e) => {
                  const list = Array.from(e.target.files || []);
                  if (list.length === 0) return;
                  if (pdfOp === 'reorder') {
                    void handleLoadSinglePdfForReorder(list[0]);
                  } else {
                    setPdfFiles(list);
                    setPdfStatus(`${list.length} PDF file(s) ready.`);
                  }
                }}
              />
            </label>

            {pdfOp === 'compress' && (
              <select
                value={compressPreset}
                onChange={(e) => setCompressPreset(e.target.value as 'screen' | 'print')}
                className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
              >
                <option value="screen">Smallest File (Screen Quality)</option>
                <option value="print">Balanced Print Quality</option>
              </select>
            )}

            {pdfOp === 'page-numbers' && (
              <select
                value={numPosition}
                onChange={(e) => setNumPosition(e.target.value as 'bottom' | 'top')}
                className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
              >
                <option value="bottom">Bottom Center</option>
                <option value="top">Top Center</option>
              </select>
            )}

            <button
              type="button"
              disabled={isLocked || pdfBusy || pdfFiles.length === 0}
              onClick={() => void runPdfOperation()}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              <Download size={16} />
              <span>{pdfBusy ? 'Working...' : 'Run & Export'}</span>
            </button>
          </div>

          {pdfOp === 'reorder' && reorderOrder.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[var(--cshop-border)]">
              <p className="text-xs font-semibold">Tap arrows to reorder pages:</p>
              <div className="flex flex-wrap gap-2">
                {reorderOrder.map((origIdx, pos) => (
                  <div
                    key={`${origIdx}-${pos}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs font-mono-num"
                  >
                    <span>Pg {origIdx + 1}</span>
                    {pos > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setReorderOrder((arr) => {
                            const copy = [...arr];
                            [copy[pos - 1], copy[pos]] = [copy[pos], copy[pos - 1]];
                            return copy;
                          })
                        }
                        className="cursor-pointer"
                      >
                        <ArrowUp size={13} />
                      </button>
                    )}
                    {pos < reorderOrder.length - 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setReorderOrder((arr) => {
                            const copy = [...arr];
                            [copy[pos + 1], copy[pos]] = [copy[pos], copy[pos + 1]];
                            return copy;
                          })
                        }
                        className="cursor-pointer"
                      >
                        <ArrowDown size={13} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {pdfStatus && <p className="text-xs text-[var(--cshop-blue)] font-medium">{pdfStatus}</p>}

          {pdfOp === 'pdf-to-text' && extractedText && (
            <textarea
              rows={8}
              value={extractedText}
              onChange={(e) => setExtractedText(e.target.value)}
              className="w-full p-3 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
            />
          )}

          <SaveToCustomerBar
            customers={customers}
            selectedCustomerId={customerId}
            onChangeCustomerId={setCustomerId}
            disabled={isLocked || pdfFiles.length === 0}
            onSave={async (cid) => {
              await onSaveOutput({
                customerId: cid,
                toolKey: 'pdf-suite',
                category: 'pdf',
                title: `PDF ${pdfOp.toUpperCase()} — ${pdfFiles[0]?.name || 'document.pdf'}`,
                fileName: pdfFiles[0]?.name || 'output.pdf',
                mimeType: 'application/pdf',
                sizeBytes: pdfFiles.reduce((s, f) => s + f.size, 0),
                textPayload: extractedText || pdfStatus || undefined,
              });
            }}
          />
        </div>
      </div>
    );
  }

  // Bulk Image Tools (image-resize, image-compress, image-convert, image-to-pdf)
  const titleMap = {
    'image-resize': 'Bulk Image Resize',
    'image-compress': 'Target KB Bulk Compression',
    'image-convert': 'Bulk Image Format Converter',
    'image-to-pdf': 'Image to A4 PDF (Bulk)',
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">{titleMap[activeTool]}</h2>
        <p className="text-xs text-[var(--cshop-text-muted)]">
          Upload multiple images at once, process locally, and export individually or as one ZIP file.
        </p>
      </div>

      <div className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <label className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[var(--cshop-blue)] text-white text-sm font-semibold cursor-pointer">
            <Upload size={16} /> Select Images ({bulkFiles.length})
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={isLocked}
              className="hidden"
              onChange={(e) => void handleBulkInput(e.target.files)}
            />
          </label>

          {activeTool === 'image-resize' && (
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={resizeW}
                onChange={(e) => setResizeW(Math.max(10, Number(e.target.value) || 800))}
                className="w-24 px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm font-mono-num"
              />
              <span>×</span>
              <input
                type="number"
                value={resizeH}
                onChange={(e) => setResizeH(Math.max(10, Number(e.target.value) || 800))}
                className="w-24 px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm font-mono-num"
              />
              <label className="text-xs flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={keepAspect}
                  onChange={(e) => setKeepAspect(e.target.checked)}
                />
                Lock aspect
              </label>
            </div>
          )}

          {activeTool === 'image-compress' && (
            <div className="flex items-center gap-2">
              {[50, 100, 200].map((kb) => (
                <button
                  key={kb}
                  type="button"
                  onClick={() => setTargetKb(kb)}
                  className={`px-3 py-2 rounded-xl text-xs font-mono-num font-semibold cursor-pointer ${
                    targetKb === kb ? 'bg-[var(--cshop-blue)] text-white' : 'border border-[var(--cshop-border)]'
                  }`}
                >
                  ≤{kb} KB
                </button>
              ))}
              <input
                type="number"
                min={10}
                value={targetKb}
                onChange={(e) => setTargetKb(Math.max(10, Number(e.target.value) || 100))}
                className="w-24 px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm font-mono-num"
              />
            </div>
          )}

          {activeTool === 'image-convert' && (
            <select
              value={targetFormat}
              onChange={(e) => setTargetFormat(e.target.value as 'image/jpeg' | 'image/png' | 'image/webp')}
              className="px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            >
              <option value="image/jpeg">Convert to JPG (White BG)</option>
              <option value="image/png">Convert to PNG</option>
              <option value="image/webp">Convert to WebP</option>
            </select>
          )}

          {activeTool === 'image-to-pdf' && (
            <select
              value={pdfLayoutMode}
              onChange={(e) => setPdfLayoutMode(e.target.value as 'one-per-page' | 'grid-2x2')}
              className="px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            >
              <option value="one-per-page">1 Image per A4 Page</option>
              <option value="grid-2x2">4 Images Grid (2×2 per A4)</option>
            </select>
          )}

          <button
            type="button"
            disabled={isLocked || bulkBusy || bulkFiles.length === 0}
            onClick={() => void runBulkImageBatch()}
            className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {bulkBusy ? 'Processing...' : activeTool === 'image-to-pdf' ? 'Export A4 PDF' : 'Process Batch'}
          </button>
        </div>

        {bulkOutputs.length > 0 && (
          <div className="space-y-3 pt-3 border-t border-[var(--cshop-border)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">{bulkOutputs.length} processed files ready</span>
              <button
                type="button"
                onClick={async () => {
                  const zip = new JSZip();
                  bulkOutputs.forEach((o) => zip.file(o.name, o.dataUrl.split(',')[1], { base64: true }));
                  downloadBlob(await zip.generateAsync({ type: 'blob' }), `${activeTool}-batch.zip`);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--cshop-blue)] text-white text-xs font-semibold cursor-pointer"
              >
                <FileArchive size={14} /> Download ZIP
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {bulkOutputs.map((out, i) => (
                <div key={i} className="p-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] space-y-1.5">
                  <img src={out.dataUrl} alt={out.name} className="w-full h-24 object-contain bg-white rounded" />
                  <p className="text-xs font-medium truncate">{out.name}</p>
                  <p className="text-[11px] font-mono-num text-[var(--cshop-text-muted)]">{out.kb} KB</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <SaveToCustomerBar
          customers={customers}
          selectedCustomerId={customerId}
          onChangeCustomerId={setCustomerId}
          disabled={isLocked || (bulkOutputs.length === 0 && bulkFiles.length === 0)}
          onSave={async (cid) => {
            const first = bulkOutputs[0];
            await onSaveOutput({
              customerId: cid,
              toolKey: activeTool,
              category: activeTool === 'image-to-pdf' ? 'pdf' : 'converted',
              title: `${titleMap[activeTool]} (${bulkOutputs.length || bulkFiles.length} files)`,
              fileName: first?.name || 'batch-output.jpg',
              mimeType: 'image/jpeg',
              sizeBytes: first ? Math.round(first.kb * 1024) : bulkFiles[0]?.size || 1024,
              previewDataUrl: first?.dataUrl,
            });
          }}
        />
      </div>
    </div>
  );
};
