import React, { useEffect, useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import {
  Camera,
  CheckCircle2,
  Download,
  FileArchive,
  Printer,
  RotateCw,
  Upload,
  AlertTriangle,
} from 'lucide-react';
import { Customer, Language, WorkOutput } from '../../types/cshop';
import {
  createThumbnailDataUrl,
  SaveOutputFn,
  SaveToCustomerBar,
} from './SaveToCustomerBar';

interface PhotoStudioToolsProps {
  activeTool: 'passport-sheet' | 'id-card' | 'a4-doc' | 'govt-photo-sig';
  language: Language;
  customers: Customer[];
  initialCustomerId?: string;
  initialOutput?: WorkOutput | null;
  isLocked: boolean;
  onSaveOutput: SaveOutputFn;
}

function loadImgFromSrc(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export const PhotoStudioTools: React.FC<PhotoStudioToolsProps> = ({
  activeTool,
  customers,
  initialCustomerId = '',
  initialOutput,
  isLocked,
  onSaveOutput,
}) => {
  const [customerId, setCustomerId] = useState(initialCustomerId);

  // ---------------- 1. PASSPORT PHOTO SHEET ----------------
  const [ppSrc, setPpSrc] = useState<string>(
    initialOutput?.previewDataUrl || '/src/assets/images/tool_passport_sample_1796715880144.jpg'
  );
  const [ppPreset, setPpPreset] = useState<'passport' | 'stamp'>('passport');
  const [sheetSize, setSheetSize] = useState<'A4' | '4R'>('A4');
  const [ppCopies, setPpCopies] = useState<number>(12);
  const [ppBrightness, setPpBrightness] = useState<number>(102);
  const [ppContrast, setPpContrast] = useState<number>(104);
  const [ppCutGuides, setPpCutGuides] = useState<boolean>(true);
  const [ppZoom, setPpZoom] = useState<number>(1);
  const [ppOffsetY, setPpOffsetY] = useState<number>(0);
  const ppCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (activeTool !== 'passport-sheet') return;
    let cancelled = false;
    void (async () => {
      try {
        const img = await loadImgFromSrc(ppSrc);
        if (cancelled || !ppCanvasRef.current) return;
        const canvas = ppCanvasRef.current;
        // 150 DPI render for crisp sheet preview + print PDF
        const dpi = 150;
        const mmToPx = dpi / 25.4;
        const sheetWmm = sheetSize === 'A4' ? 210 : 101.6;
        const sheetHmm = sheetSize === 'A4' ? 297 : 152.4;
        canvas.width = Math.round(sheetWmm * mmToPx);
        canvas.height = Math.round(sheetHmm * mmToPx);

        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const photoWmm = ppPreset === 'passport' ? 40 : 20;
        const photoHmm = ppPreset === 'passport' ? 50 : 25;
        const pW = photoWmm * mmToPx;
        const pH = photoHmm * mmToPx;
        const gap = 3 * mmToPx;
        const margin = 6 * mmToPx;

        const cols = Math.max(1, Math.floor((canvas.width - margin * 2 + gap) / (pW + gap)));
        const maxRows = Math.max(1, Math.floor((canvas.height - margin * 2 + gap) / (pH + gap)));
        const totalDraw = Math.min(ppCopies, cols * maxRows);

        // Compute centered aspect crop of source image
        const targetRatio = photoWmm / photoHmm;
        const srcRatio = img.width / img.height;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        if (srcRatio > targetRatio) {
          sw = img.height * targetRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / targetRatio;
          sy = (img.height - sh) / 2;
        }
        sw = sw / ppZoom;
        sh = sh / ppZoom;
        sx = (img.width - sw) / 2;
        sy = Math.max(0, Math.min(img.height - sh, (img.height - sh) / 2 + (ppOffsetY / 100) * img.height));

        ctx.filter = `brightness(${ppBrightness}%) contrast(${ppContrast}%)`;

        for (let i = 0; i < totalDraw; i++) {
          const col = i % cols;
          const row = Math.floor(i / cols);
          const x = margin + col * (pW + gap);
          const y = margin + row * (pH + gap);
          ctx.drawImage(img, sx, sy, sw, sh, x, y, pW, pH);
          if (ppCutGuides) {
            ctx.save();
            ctx.filter = 'none';
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 3]);
            ctx.strokeRect(x, y, pW, pH);
            ctx.restore();
          }
        }
        ctx.filter = 'none';
      } catch {
        // Ignore broken source image
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeTool, ppSrc, ppPreset, sheetSize, ppCopies, ppBrightness, ppContrast, ppCutGuides, ppZoom, ppOffsetY]);

  const exportPassportPdf = () => {
    const canvas = ppCanvasRef.current;
    if (!canvas) return;
    const isA4 = sheetSize === 'A4';
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: isA4 ? 'a4' : [101.6, 152.4],
    });
    const w = isA4 ? 210 : 101.6;
    const h = isA4 ? 297 : 152.4;
    doc.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, w, h);
    doc.save(`passport-sheet-${sheetSize.toLowerCase()}.pdf`);
  };

  const exportPassportJpg = () => {
    const canvas = ppCanvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/jpeg', 0.95);
    a.download = `passport-sheet-${sheetSize.toLowerCase()}.jpg`;
    a.click();
  };

  // ---------------- 2. ID / NID CARD LAYOUT ----------------
  const [idFrontSrc, setIdFrontSrc] = useState<string>('');
  const [idBackSrc, setIdBackSrc] = useState<string>('');
  const [idMode, setIdMode] = useState<'front-back' | 'front-only'>('front-back');
  const [idFilter, setIdFilter] = useState<'color' | 'bw'>('bw');
  const [idRepeatCount, setIdRepeatCount] = useState<number>(1);
  const idCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (activeTool !== 'id-card') return;
    let cancelled = false;
    void (async () => {
      if (!idCanvasRef.current) return;
      const canvas = idCanvasRef.current;
      const dpi = 150;
      const mmToPx = dpi / 25.4;
      canvas.width = Math.round(210 * mmToPx);
      canvas.height = Math.round(297 * mmToPx);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Actual CR80 card size: 85.6mm x 54mm
      const cardW = 85.6 * mmToPx;
      const cardH = 54 * mmToPx;
      const gapX = 10 * mmToPx;
      const gapY = 12 * mmToPx;

      const frontImg = idFrontSrc ? await loadImgFromSrc(idFrontSrc).catch(() => null) : null;
      const backImg =
        idMode === 'front-back' && idBackSrc
          ? await loadImgFromSrc(idBackSrc).catch(() => null)
          : null;
      if (cancelled) return;

      for (let i = 0; i < idRepeatCount; i++) {
        const y = 18 * mmToPx + i * (cardH + gapY);
        if (y + cardH > canvas.height - 10 * mmToPx) break;
        const startX = idMode === 'front-back' ? (canvas.width - (cardW * 2 + gapX)) / 2 : (canvas.width - cardW) / 2;

        ctx.save();
        ctx.filter = idFilter === 'bw' ? 'grayscale(100%) contrast(135%) brightness(106%)' : 'none';
        if (frontImg) {
          ctx.drawImage(frontImg, startX, y, cardW, cardH);
        } else {
          ctx.filter = 'none';
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(startX, y, cardW, cardH);
          ctx.fillStyle = '#64748b';
          ctx.font = '14px sans-serif';
          ctx.fillText('NID / ID Front (85.6 × 54 mm)', startX + 20, y + cardH / 2);
        }
        ctx.filter = 'none';
        ctx.strokeStyle = '#94a3b8';
        ctx.strokeRect(startX, y, cardW, cardH);

        if (idMode === 'front-back') {
          const bx = startX + cardW + gapX;
          ctx.filter = idFilter === 'bw' ? 'grayscale(100%) contrast(135%) brightness(106%)' : 'none';
          if (backImg) {
            ctx.drawImage(backImg, bx, y, cardW, cardH);
          } else {
            ctx.filter = 'none';
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(bx, y, cardW, cardH);
            ctx.fillStyle = '#64748b';
            ctx.font = '14px sans-serif';
            ctx.fillText('NID / ID Back (85.6 × 54 mm)', bx + 20, y + cardH / 2);
          }
          ctx.filter = 'none';
          ctx.strokeStyle = '#94a3b8';
          ctx.strokeRect(bx, y, cardW, cardH);
        }
        ctx.restore();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeTool, idFrontSrc, idBackSrc, idMode, idFilter, idRepeatCount]);

  // ---------------- 3. PHOTO TO CLEAN A4 DOCUMENT ----------------
  const [docPages, setDocPages] = useState<Array<{ id: string; src: string; rotation: number; mode: 'bw' | 'color'; contrast: number }>>([
    {
      id: 'sample-doc-1',
      src: '/src/assets/images/tool_document_sample_1796715879237.jpg',
      rotation: 0,
      mode: 'bw',
      contrast: 145,
    },
  ]);
  const [selectedDocIdx, setSelectedDocIdx] = useState(0);
  const a4CanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (activeTool !== 'a4-doc') return;
    const page = docPages[selectedDocIdx];
    if (!page || !a4CanvasRef.current) return;
    let cancelled = false;
    void (async () => {
      try {
        const img = await loadImgFromSrc(page.src);
        if (cancelled || !a4CanvasRef.current) return;
        const canvas = a4CanvasRef.current;
        canvas.width = 1240;
        canvas.height = 1754; // A4 @ 150 DPI
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((page.rotation * Math.PI) / 180);
        const isRotated = page.rotation % 180 !== 0;
        const availW = (isRotated ? canvas.height : canvas.width) - 70;
        const availH = (isRotated ? canvas.width : canvas.height) - 70;
        const scale = Math.min(availW / img.width, availH / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;

        ctx.filter =
          page.mode === 'bw'
            ? `grayscale(100%) contrast(${page.contrast}%) brightness(112%)`
            : `contrast(${Math.max(100, page.contrast - 25)}%) brightness(105%)`;
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      } catch {
        // Ignore broken image
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeTool, docPages, selectedDocIdx]);

  const exportMultiPageA4Pdf = async () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const temp = document.createElement('canvas');
    temp.width = 1240;
    temp.height = 1754;
    const ctx = temp.getContext('2d');
    if (!ctx) return;

    for (let i = 0; i < docPages.length; i++) {
      const p = docPages[i];
      const img = await loadImgFromSrc(p.src);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, temp.width, temp.height);
      ctx.save();
      ctx.translate(temp.width / 2, temp.height / 2);
      ctx.rotate((p.rotation * Math.PI) / 180);
      const isRotated = p.rotation % 180 !== 0;
      const availW = (isRotated ? temp.height : temp.width) - 70;
      const availH = (isRotated ? temp.width : temp.height) - 70;
      const scale = Math.min(availW / img.width, availH / img.height);
      ctx.filter =
        p.mode === 'bw'
          ? `grayscale(100%) contrast(${p.contrast}%) brightness(112%)`
          : `contrast(${Math.max(100, p.contrast - 25)}%) brightness(105%)`;
      ctx.drawImage(img, (-img.width * scale) / 2, (-img.height * scale) / 2, img.width * scale, img.height * scale);
      ctx.restore();
      if (i > 0) doc.addPage();
      doc.addImage(temp.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
    }
    doc.save('clean-a4-document.pdf');
  };

  // ---------------- 4. GOVT PHOTO (300x300) & SIGNATURE (300x80) ----------------
  const [govtMode, setGovtMode] = useState<'photo' | 'signature'>('photo');
  const [govtTargetKb, setGovtTargetKb] = useState<number>(100);
  const [govtResults, setGovtResults] = useState<
    Array<{
      name: string;
      dataUrl: string;
      kb: number;
      width: number;
      height: number;
      passed: boolean;
    }>
  >([]);
  const [govtProcessing, setGovtProcessing] = useState(false);

  const processGovtFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setGovtProcessing(true);
    const targetW = 300;
    const targetH = govtMode === 'photo' ? 300 : 80;
    const maxKb = govtMode === 'photo' ? govtTargetKb : Math.min(govtTargetKb, 60);

    try {
      const processed: typeof govtResults = [];
      for (const file of Array.from(files)) {
        const src = await fileToDataUrl(file);
        const img = await loadImgFromSrc(src);
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);

        if (govtMode === 'photo') {
          const srcRatio = img.width / img.height;
          let sx = 0;
          let sy = 0;
          let sw = img.width;
          let sh = img.height;
          if (srcRatio > 1) {
            sw = img.height;
            sx = (img.width - sw) / 2;
          } else {
            sh = img.width;
            sy = (img.height - sh) / 2;
          }
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
        } else {
          // Fit signature onto white background with contrast cleanup
          const scale = Math.min((targetW - 16) / img.width, (targetH - 12) / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          ctx.filter = 'grayscale(100%) contrast(165%) brightness(115%)';
          ctx.drawImage(img, (targetW - dw) / 2, (targetH - dh) / 2, dw, dh);
          ctx.filter = 'none';
        }

        // Binary search JPEG quality to stay below target KB
        let low = 0.25;
        let high = 0.96;
        let bestUrl = canvas.toDataURL('image/jpeg', 0.85);
        for (let step = 0; step < 7; step++) {
          const mid = (low + high) / 2;
          const candidate = canvas.toDataURL('image/jpeg', mid);
          const bytes = Math.round((candidate.length - 'data:image/jpeg;base64,'.length) * 0.75);
          if (bytes <= maxKb * 1024) {
            bestUrl = candidate;
            low = mid;
          } else {
            high = mid;
          }
        }
        const finalBytes = Math.round((bestUrl.length - 'data:image/jpeg;base64,'.length) * 0.75);
        const kb = Number((finalBytes / 1024).toFixed(1));
        processed.push({
          name: file.name.replace(/\.[^.]+$/, '') + `_${targetW}x${targetH}.jpg`,
          dataUrl: bestUrl,
          kb,
          width: targetW,
          height: targetH,
          passed: kb <= maxKb,
        });
      }
      setGovtResults(processed);
    } finally {
      setGovtProcessing(false);
    }
  };

  const downloadGovtZip = async () => {
    const zip = new JSZip();
    govtResults.forEach((item) => {
      const b64 = item.dataUrl.split(',')[1];
      zip.file(item.name, b64, { base64: true });
    });
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `govt-${govtMode}-batch.zip`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (activeTool === 'passport-sheet') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Camera size={20} className="text-[var(--cshop-blue)]" />
              Passport &amp; Stamp Photo Sheet
            </h2>
            <p className="text-xs text-[var(--cshop-text-muted)]">
              BD Passport (40×50mm) or Stamp (20×25mm) grid on white A4/4R sheet with cut guides.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl bg-[var(--cshop-blue)] text-white text-sm font-semibold cursor-pointer">
            <Upload size={16} /> Upload Portrait
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) setPpSrc(await fileToDataUrl(file));
              }}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4 p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Photo Size</label>
                <select
                  value={ppPreset}
                  onChange={(e) => setPpPreset(e.target.value as 'passport' | 'stamp')}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
                >
                  <option value="passport">BD Passport (40×50mm)</option>
                  <option value="stamp">Stamp (20×25mm)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Paper Size</label>
                <select
                  value={sheetSize}
                  onChange={(e) => setSheetSize(e.target.value as 'A4' | '4R')}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
                >
                  <option value="A4">A4 (210×297mm)</option>
                  <option value="4R">4R (4×6 inch)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Copies: {ppCopies}</label>
              <input
                type="range"
                min={2}
                max={30}
                value={ppCopies}
                onChange={(e) => setPpCopies(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Brightness ({ppBrightness}%)</label>
                <input
                  type="range"
                  min={75}
                  max={135}
                  value={ppBrightness}
                  onChange={(e) => setPpBrightness(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Contrast ({ppContrast}%)</label>
                <input
                  type="range"
                  min={75}
                  max={145}
                  value={ppContrast}
                  onChange={(e) => setPpContrast(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Zoom ({ppZoom.toFixed(1)}×)</label>
                <input
                  type="range"
                  min={1}
                  max={1.8}
                  step={0.05}
                  value={ppZoom}
                  onChange={(e) => setPpZoom(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Vertical Framing</label>
                <input
                  type="range"
                  min={-25}
                  max={25}
                  value={ppOffsetY}
                  onChange={(e) => setPpOffsetY(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={ppCutGuides}
                onChange={(e) => setPpCutGuides(e.target.checked)}
              />
              <span>Show scissor cut guides on sheet</span>
            </label>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                disabled={isLocked}
                onClick={exportPassportPdf}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                <Download size={16} /> Print PDF ({sheetSize})
              </button>
              <button
                type="button"
                disabled={isLocked}
                onClick={exportPassportJpg}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-xl border border-[var(--cshop-border)] text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                JPG Sheet
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-xl border border-[var(--cshop-border)] text-sm font-medium cursor-pointer"
              >
                <Printer size={16} /> Print
              </button>
            </div>

            <SaveToCustomerBar
              customers={customers}
              selectedCustomerId={customerId}
              onChangeCustomerId={setCustomerId}
              disabled={isLocked}
              onSave={async (cid) => {
                if (!ppCanvasRef.current) return;
                const dataUrl = createThumbnailDataUrl(ppCanvasRef.current, 900);
                await onSaveOutput({
                  customerId: cid,
                  toolKey: 'passport-sheet',
                  category: 'photo',
                  title: `${ppPreset === 'passport' ? 'Passport' : 'Stamp'} Sheet (${ppCopies}× ${sheetSize})`,
                  fileName: `passport-${sheetSize.toLowerCase()}.jpg`,
                  mimeType: 'image/jpeg',
                  sizeBytes: Math.round(dataUrl.length * 0.75),
                  previewDataUrl: dataUrl,
                });
              }}
            />
          </div>

          <div className="lg:col-span-7 p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] flex justify-center overflow-auto">
            <canvas
              ref={ppCanvasRef}
              className="print-sheet-white max-w-full max-h-[600px] border border-slate-300 shadow-sm"
            />
          </div>
        </div>
      </div>
    );
  }

  if (activeTool === 'id-card') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold">ID Card / NID Layout (A4 CR80 Exact Size)</h2>
          <p className="text-xs text-[var(--cshop-text-muted)]">
            Automatically scales NID/ID sides to 85.6 × 54 mm on a crisp white A4 sheet.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4 p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <div className="grid grid-cols-2 gap-3">
              <label className="p-3 rounded-xl border border-dashed border-[var(--cshop-border)] text-center text-xs cursor-pointer hover:border-[var(--cshop-blue)]">
                <Upload size={16} className="mx-auto mb-1 text-[var(--cshop-blue)]" />
                {idFrontSrc ? 'Replace Front' : 'Upload Front Side'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setIdFrontSrc(await fileToDataUrl(f));
                  }}
                />
              </label>
              <label className="p-3 rounded-xl border border-dashed border-[var(--cshop-border)] text-center text-xs cursor-pointer hover:border-[var(--cshop-blue)]">
                <Upload size={16} className="mx-auto mb-1 text-[var(--cshop-blue)]" />
                {idBackSrc ? 'Replace Back' : 'Upload Back Side'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setIdBackSrc(await fileToDataUrl(f));
                  }}
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <select
                value={idMode}
                onChange={(e) => setIdMode(e.target.value as 'front-back' | 'front-only')}
                className="px-2.5 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
              >
                <option value="front-back">Front &amp; Back</option>
                <option value="front-only">Front Only</option>
              </select>
              <select
                value={idFilter}
                onChange={(e) => setIdFilter(e.target.value as 'color' | 'bw')}
                className="px-2.5 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
              >
                <option value="bw">B&amp;W Photocopy</option>
                <option value="color">Full Colour</option>
              </select>
              <select
                value={idRepeatCount}
                onChange={(e) => setIdRepeatCount(Number(e.target.value))}
                className="px-2.5 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
              >
                <option value={1}>1 Set</option>
                <option value={2}>2 Sets</option>
                <option value={3}>3 Sets</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isLocked}
                onClick={() => {
                  if (!idCanvasRef.current) return;
                  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
                  doc.addImage(idCanvasRef.current.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, 210, 297);
                  doc.save('nid-a4-layout.pdf');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                <Download size={16} /> Export A4 PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-xl border border-[var(--cshop-border)] text-sm cursor-pointer"
              >
                <Printer size={16} /> Print
              </button>
            </div>

            <SaveToCustomerBar
              customers={customers}
              selectedCustomerId={customerId}
              onChangeCustomerId={setCustomerId}
              disabled={isLocked}
              onSave={async (cid) => {
                if (!idCanvasRef.current) return;
                const dataUrl = createThumbnailDataUrl(idCanvasRef.current, 900);
                await onSaveOutput({
                  customerId: cid,
                  toolKey: 'id-card',
                  category: 'document',
                  title: `NID / ID Layout (${idFilter.toUpperCase()})`,
                  fileName: 'nid-layout.jpg',
                  mimeType: 'image/jpeg',
                  sizeBytes: Math.round(dataUrl.length * 0.75),
                  previewDataUrl: dataUrl,
                });
              }}
            />
          </div>

          <div className="lg:col-span-7 p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] flex justify-center">
            <canvas ref={idCanvasRef} className="print-sheet-white max-w-full max-h-[560px] border border-slate-300" />
          </div>
        </div>
      </div>
    );
  }

  if (activeTool === 'a4-doc') {
    const activePage = docPages[selectedDocIdx] || docPages[0];
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">Photo to Clean A4 Document</h2>
            <p className="text-xs text-[var(--cshop-text-muted)]">
              Clean phone camera documents into crisp B&amp;W or Color multi-page A4 PDF.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl bg-[var(--cshop-blue)] text-white text-sm font-semibold cursor-pointer">
            <Upload size={16} /> Add Page Photo(s)
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={async (e) => {
                const files = e.target.files;
                if (!files) return;
                const added = await Promise.all(
                  Array.from(files).map(async (f, i) => ({
                    id: `pg-${Date.now()}-${i}`,
                    src: await fileToDataUrl(f),
                    rotation: 0,
                    mode: 'bw' as const,
                    contrast: 145,
                  }))
                );
                setDocPages((prev) => [...prev, ...added]);
              }}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4 p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <div className="flex flex-wrap gap-2">
              {docPages.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedDocIdx(idx)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    idx === selectedDocIdx
                      ? 'bg-[var(--cshop-blue)] text-white'
                      : 'border border-[var(--cshop-border)]'
                  }`}
                >
                  Page {idx + 1}
                </button>
              ))}
            </div>

            {activePage && (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setDocPages((prev) =>
                        prev.map((pg, i) =>
                          i === selectedDocIdx ? { ...pg, rotation: (pg.rotation + 90) % 360 } : pg
                        )
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--cshop-border)] text-xs font-medium cursor-pointer"
                  >
                    <RotateCw size={14} /> Rotate 90°
                  </button>
                  <select
                    value={activePage.mode}
                    onChange={(e) =>
                      setDocPages((prev) =>
                        prev.map((pg, i) =>
                          i === selectedDocIdx ? { ...pg, mode: e.target.value as 'bw' | 'color' } : pg
                        )
                      )
                    }
                    className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
                  >
                    <option value="bw">Clean B&amp;W Scan</option>
                    <option value="color">Enhanced Color</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">
                    Contrast / Whiteness ({activePage.contrast}%)
                  </label>
                  <input
                    type="range"
                    min={100}
                    max={210}
                    value={activePage.contrast}
                    onChange={(e) =>
                      setDocPages((prev) =>
                        prev.map((pg, i) =>
                          i === selectedDocIdx ? { ...pg, contrast: Number(e.target.value) } : pg
                        )
                      )
                    }
                    className="w-full"
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={isLocked}
              onClick={() => void exportMultiPageA4Pdf()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              <Download size={16} /> Export {docPages.length}-Page A4 PDF
            </button>

            <SaveToCustomerBar
              customers={customers}
              selectedCustomerId={customerId}
              onChangeCustomerId={setCustomerId}
              disabled={isLocked}
              onSave={async (cid) => {
                if (!a4CanvasRef.current) return;
                const dataUrl = createThumbnailDataUrl(a4CanvasRef.current, 900);
                await onSaveOutput({
                  customerId: cid,
                  toolKey: 'a4-doc',
                  category: 'document',
                  title: `Clean A4 Document (${docPages.length} pages)`,
                  fileName: 'clean-a4-doc.jpg',
                  mimeType: 'image/jpeg',
                  sizeBytes: Math.round(dataUrl.length * 0.75),
                  previewDataUrl: dataUrl,
                });
              }}
            />
          </div>

          <div className="lg:col-span-7 p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] flex justify-center">
            <canvas ref={a4CanvasRef} className="print-sheet-white max-w-full max-h-[560px] border border-slate-300" />
          </div>
        </div>
      </div>
    );
  }

  // govt-photo-sig
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Government Application Photo &amp; Signature</h2>
        <p className="text-xs text-[var(--cshop-text-muted)]">
          Exact Bangladesh Govt Portal specs: Photo (300×300 px) or Signature (300×80 px, white-cleaned) under target KB, single or bulk ZIP.
        </p>
      </div>

      <div className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Preset Mode</label>
            <select
              value={govtMode}
              onChange={(e) => setGovtMode(e.target.value as 'photo' | 'signature')}
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            >
              <option value="photo">Applicant Photo (300 × 300 px)</option>
              <option value="signature">Signature (300 × 80 px, White Bg)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Target Max Size (KB)</label>
            <input
              type="number"
              min={15}
              max={300}
              value={govtMode === 'photo' ? govtTargetKb : Math.min(govtTargetKb, 60)}
              onChange={(e) => setGovtTargetKb(Math.max(15, Number(e.target.value) || 100))}
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm font-mono-num"
            />
          </div>
          <div className="flex items-end">
            <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer">
              <Upload size={16} />
              <span>{govtProcessing ? 'Processing...' : 'Select Single or Bulk Images'}</span>
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={isLocked || govtProcessing}
                className="hidden"
                onChange={(e) => void processGovtFiles(e.target.files)}
              />
            </label>
          </div>
        </div>

        {govtResults.length > 0 && (
          <div className="space-y-4 pt-2 border-t border-[var(--cshop-border)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold">{govtResults.length} file(s) ready</span>
              <button
                type="button"
                onClick={() => void downloadGovtZip()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--cshop-blue)] text-white text-xs font-semibold cursor-pointer"
              >
                <FileArchive size={15} /> Download All as ZIP
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {govtResults.map((res, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] space-y-2"
                >
                  <img
                    src={res.dataUrl}
                    alt={res.name}
                    className="w-full h-28 object-contain bg-white rounded-lg border border-slate-200"
                  />
                  <p className="text-xs font-semibold truncate">{res.name}</p>
                  <div className="flex items-center justify-between text-xs font-mono-num">
                    <span>
                      {res.width}×{res.height} · {res.kb} KB
                    </span>
                    {res.passed ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600">
                        <CheckCircle2 size={13} /> Pass
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-600">
                        <AlertTriangle size={13} /> Over limit
                      </span>
                    )}
                  </div>
                  <a
                    href={res.dataUrl}
                    download={res.name}
                    className="block text-center py-1.5 rounded-lg border border-[var(--cshop-border)] text-xs font-medium hover:border-[var(--cshop-blue)]"
                  >
                    Download JPG
                  </a>
                </div>
              ))}
            </div>

            <SaveToCustomerBar
              customers={customers}
              selectedCustomerId={customerId}
              onChangeCustomerId={setCustomerId}
              disabled={isLocked}
              onSave={async (cid) => {
                const first = govtResults[0];
                if (!first) return;
                await onSaveOutput({
                  customerId: cid,
                  toolKey: 'govt-photo-sig',
                  category: govtMode === 'photo' ? 'photo' : 'signature',
                  title: `Govt ${govtMode === 'photo' ? '300×300 Photo' : '300×80 Signature'} (${first.kb} KB)`,
                  fileName: first.name,
                  mimeType: 'image/jpeg',
                  sizeBytes: Math.round(first.kb * 1024),
                  previewDataUrl: first.dataUrl,
                });
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
