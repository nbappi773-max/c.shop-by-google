import React, { useEffect, useRef, useState } from 'react';
import Tesseract from 'tesseract.js';
import { jsPDF } from 'jspdf';
import { Document as DocxDocument, Packer, Paragraph, TextRun } from 'docx';
import {
  Download,
  FileSearch,
  Mic,
  MicOff,
  ScanText,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import { Customer, Language } from '../../types/cshop';
import { SaveOutputFn, SaveToCustomerBar } from './SaveToCustomerBar';

interface AiAndOcrToolsProps {
  activeTool: 'ocr-tool' | 'doc-analyst' | 'studio-image-gen' | 'live-translate';
  language: Language;
  customers: Customer[];
  initialCustomerId?: string;
  isLocked: boolean;
  onSaveOutput: SaveOutputFn;
}

const ASPECT_RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'] as const;

const TARGET_LANGUAGES = [
  { code: 'bn', label: 'Bengali (বাংলা)' },
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi (हिन्दी)' },
  { code: 'ar', label: 'Arabic (العربية)' },
  { code: 'ur', label: 'Urdu (اردو)' },
  { code: 'ms', label: 'Malay (Bahasa Melayu)' },
  { code: 'es', label: 'Spanish (Español)' },
  { code: 'fr', label: 'French (Français)' },
  { code: 'ja', label: 'Japanese (日本語)' },
  { code: 'ko', label: 'Korean (한국어)' },
];

const VOICE_PRESETS = ['', 'Puck', 'Charon', 'Kore', 'Fenrir', 'Aoede'];

function fileToBase64(file: File): Promise<{ base64: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      resolve({ base64, dataUrl });
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function int16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToInt16(b64: string): Int16Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer);
}

export const AiAndOcrTools: React.FC<AiAndOcrToolsProps> = ({
  activeTool,
  customers,
  initialCustomerId = '',
  isLocked,
  onSaveOutput,
}) => {
  const [customerId, setCustomerId] = useState(initialCustomerId);

  // ---------------- 1. OCR TOOL (Tesseract.js) ----------------
  const [ocrSrc, setOcrSrc] = useState<string>('');
  const [ocrLang, setOcrLang] = useState<'eng' | 'ben' | 'eng+ben'>('eng+ben');
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrText, setOcrText] = useState('');
  const [ocrError, setOcrError] = useState<string | null>(null);

  const runOcr = async (src: string) => {
    if (!src) return;
    setOcrRunning(true);
    setOcrProgress(0);
    setOcrError(null);
    try {
      const result = await Tesseract.recognize(src, ocrLang, {
        logger: (m) => {
          if (m.status === 'recognizing text' && typeof m.progress === 'number') {
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      });
      setOcrText(result.data.text || '');
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : 'OCR failed.');
    } finally {
      setOcrRunning(false);
    }
  };

  const exportOcrDocx = async () => {
    const paragraphs = ocrText
      .split('\n')
      .map((line) => new Paragraph({ children: [new TextRun(line)] }));
    const doc = new DocxDocument({ sections: [{ children: paragraphs }] });
    const blob = await Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cshop-ocr-text.docx';
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportOcrPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(11);
    const lines = doc.splitTextToSize(ocrText, 180) as string[];
    doc.text(lines, 15, 20);
    doc.save('cshop-ocr-text.pdf');
  };

  // ---------------- 2. ANALYZE DOCS & FILES (gemini-4-hydrogen) ----------------
  const [docFile, setDocFile] = useState<{ name: string; mimeType: string; base64: string } | null>(null);
  const [docMode, setDocMode] = useState<'summary' | 'extract' | 'qa'>('summary');
  const [docPrompt, setDocPrompt] = useState('');
  const [docResult, setDocResult] = useState('');
  const [docBusy, setDocBusy] = useState(false);
  const [docErr, setDocErr] = useState<string | null>(null);

  const runDocAnalysis = async () => {
    if (!docFile) return;
    setDocBusy(true);
    setDocErr(null);
    try {
      const res = await fetch('/api/gemini/analyze-doc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileBase64: docFile.base64,
          mimeType: docFile.mimeType,
          fileName: docFile.name,
          mode: docMode,
          prompt: docPrompt,
        }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Document analysis failed.');
      setDocResult(data.text || '');
    } catch (err) {
      setDocErr(err instanceof Error ? err.message : 'Document analysis failed.');
    } finally {
      setDocBusy(false);
    }
  };

  // ---------------- 3. STUDIO DESIGN GENERATOR (gemini-nano-banana-2.1) ----------------
  const [imgPrompt, setImgPrompt] = useState(
    'Clean modern print shop service counter promotional poster with bold blue and orange typography space, crisp studio lighting'
  );
  const [aspectRatio, setAspectRatio] = useState<string>('1:1');
  const [refImg, setRefImg] = useState<{ base64: string; mimeType: string; dataUrl: string } | null>(null);
  const [genImgUrl, setGenImgUrl] = useState<string>('');
  const [genBusy, setGenBusy] = useState(false);
  const [genErr, setGenErr] = useState<string | null>(null);

  const runGenerateImage = async () => {
    if (!imgPrompt.trim()) return;
    setGenBusy(true);
    setGenErr(null);
    try {
      const res = await fetch('/api/gemini/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: imgPrompt.trim(),
          aspectRatio,
          referenceImageBase64: refImg?.base64,
          referenceMimeType: refImg?.mimeType,
        }),
      });
      const data = (await res.json()) as { imageDataUrl?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Image generation failed.');
      setGenImgUrl(data.imageDataUrl || '');
    } catch (err) {
      setGenErr(err instanceof Error ? err.message : 'Image generation failed.');
    } finally {
      setGenBusy(false);
    }
  };

  // ---------------- 4. LIVE COUNTER TRANSLATION (gemini-4-live-translate) ----------------
  const [targetLang, setTargetLang] = useState('bn');
  const [voiceName, setVoiceName] = useState('');
  const [liveActive, setLiveActive] = useState(false);
  const [liveStatus, setLiveStatus] = useState('Idle');
  const [liveInputLog, setLiveInputLog] = useState<string>('');
  const [liveOutputLog, setLiveOutputLog] = useState<string>('');
  const [liveErr, setLiveErr] = useState<string | null>(null);

  // Use refs exclusively for WebSocket & Web Audio playback queues/cursors
  const wsRef = useRef<WebSocket | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const nextPlayTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const stopLiveTranslation = () => {
    setLiveActive(false);
    setLiveStatus('Disconnected');

    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // Ignore already stopped
      }
    });
    activeSourcesRef.current.clear();
    nextPlayTimeRef.current = 0;

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (inputCtxRef.current) {
      void inputCtxRef.current.close();
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      void outputCtxRef.current.close();
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // Ignore
      }
      wsRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopLiveTranslation();
    };
  }, []);

  const schedulePcmPlayback = (b64Audio: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;
    const pcm16 = base64ToInt16(b64Audio);
    const floatData = new Float32Array(pcm16.length);
    for (let i = 0; i < pcm16.length; i++) {
      floatData[i] = pcm16[i] / 32768;
    }
    const audioBuffer = ctx.createBuffer(1, floatData.length, 24000);
    audioBuffer.copyToChannel(floatData, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now, nextPlayTimeRef.current);
    source.start(startAt);
    nextPlayTimeRef.current = startAt + audioBuffer.duration;
    activeSourcesRef.current.add(source);
    source.onended = () => {
      activeSourcesRef.current.delete(source);
    };
  };

  const startLiveTranslation = async () => {
    stopLiveTranslation();
    setLiveErr(null);
    setLiveStatus('Connecting...');
    setLiveInputLog('');
    setLiveOutputLog('');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      mediaStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      inputCtxRef.current = inputCtx;
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      outputCtxRef.current = outputCtx;
      nextPlayTimeRef.current = outputCtx.currentTime;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws/live-translate?targetLang=${encodeURIComponent(
        targetLang
      )}&voice=${encodeURIComponent(voiceName)}`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(String(event.data)) as {
            ready?: boolean;
            inputTranscript?: string;
            outputTranscript?: string;
            audio?: string;
            interrupted?: boolean;
            error?: string;
          };
          if (payload.error) {
            setLiveErr(payload.error);
            stopLiveTranslation();
            return;
          }
          if (payload.ready) {
            setLiveActive(true);
            setLiveStatus('Listening & Translating');
          }
          if (payload.inputTranscript) {
            setLiveInputLog((prev) => `${prev}${prev ? ' ' : ''}${payload.inputTranscript}`);
          }
          if (payload.outputTranscript) {
            setLiveOutputLog((prev) => `${prev}${prev ? ' ' : ''}${payload.outputTranscript}`);
          }
          if (payload.interrupted) {
            activeSourcesRef.current.forEach((s) => {
              try {
                s.stop();
              } catch {
                // ignore
              }
            });
            activeSourcesRef.current.clear();
            if (outputCtxRef.current) {
              nextPlayTimeRef.current = outputCtxRef.current.currentTime;
            }
          }
          if (payload.audio) {
            schedulePcmPlayback(payload.audio);
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        setLiveErr('WebSocket translation stream encountered an error.');
        stopLiveTranslation();
      };

      ws.onclose = () => {
        setLiveActive(false);
        setLiveStatus('Closed');
      };

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      const muteGain = inputCtx.createGain();
      muteGain.gain.value = 0;

      processor.onaudioprocess = (e) => {
        if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
        const floatSamples = e.inputBuffer.getChannelData(0);
        const pcm16 = new Int16Array(floatSamples.length);
        for (let i = 0; i < floatSamples.length; i++) {
          const clamped = Math.max(-1, Math.min(1, floatSamples[i]));
          pcm16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
        }
        wsRef.current.send(JSON.stringify({ audio: int16ToBase64(pcm16) }));
      };

      source.connect(processor);
      processor.connect(muteGain);
      muteGain.connect(inputCtx.destination);
    } catch (err) {
      setLiveErr(err instanceof Error ? err.message : 'Microphone permission or connection failed.');
      stopLiveTranslation();
    }
  };

  if (activeTool === 'ocr-tool') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <ScanText size={20} className="text-[var(--cshop-blue)]" />
            Printed &amp; Handwriting OCR (Offline Browser Engine)
          </h2>
          <p className="text-xs text-[var(--cshop-text-muted)]">
            Extracts English &amp; Bangla printed scans cleanly. Handwriting accuracy varies by penmanship — always review &amp; edit the box before exporting.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4 p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <div className="flex flex-wrap gap-2">
              <select
                value={ocrLang}
                onChange={(e) => setOcrLang(e.target.value as 'eng' | 'ben' | 'eng+ben')}
                className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
              >
                <option value="eng+ben">English + Bangla</option>
                <option value="ben">Bangla Only</option>
                <option value="eng">English Only</option>
              </select>

              <label className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl bg-[var(--cshop-blue)] text-white text-sm font-semibold cursor-pointer">
                <Upload size={15} /> Upload Scan
                <input
                  type="file"
                  accept="image/*"
                  disabled={isLocked}
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const { dataUrl } = await fileToBase64(f);
                    setOcrSrc(dataUrl);
                    void runOcr(dataUrl);
                  }}
                />
              </label>
            </div>

            {ocrSrc && (
              <img
                src={ocrSrc}
                alt="OCR source"
                className="w-full max-h-64 object-contain bg-white rounded-xl border border-[var(--cshop-border)]"
              />
            )}

            {ocrRunning && (
              <p className="text-xs font-mono-num text-[var(--cshop-blue)]">
                Recognizing text... {ocrProgress}%
              </p>
            )}
            {ocrError && <p className="text-xs text-red-500">{ocrError}</p>}
          </div>

          <div className="lg:col-span-7 space-y-4 p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <label className="block text-xs font-semibold">Editable Extracted Text (Review &amp; Correct)</label>
            <textarea
              rows={10}
              value={ocrText}
              onChange={(e) => setOcrText(e.target.value)}
              placeholder="Upload a document or handwritten note photo to extract editable text..."
              className="w-full p-3 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!ocrText.trim()}
                onClick={() => void exportOcrDocx()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--cshop-orange)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Download size={14} /> Export .docx
              </button>
              <button
                type="button"
                disabled={!ocrText.trim()}
                onClick={exportOcrPdf}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--cshop-border)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Download size={14} /> Export White PDF
              </button>
            </div>
            <SaveToCustomerBar
              customers={customers}
              selectedCustomerId={customerId}
              onChangeCustomerId={setCustomerId}
              disabled={isLocked || !ocrText.trim()}
              onSave={async (cid) => {
                await onSaveOutput({
                  customerId: cid,
                  toolKey: 'ocr-tool',
                  category: 'converted',
                  title: `OCR Extract (${ocrLang})`,
                  fileName: 'ocr-extract.txt',
                  mimeType: 'text/plain',
                  sizeBytes: ocrText.length,
                  textPayload: ocrText,
                });
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (activeTool === 'doc-analyst') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <FileSearch size={20} className="text-[var(--cshop-blue)]" />
            Analyze Docs &amp; Files (PDF, Word, Excel, PPTX)
          </h2>
          <p className="text-xs text-[var(--cshop-text-muted)]">
            Extract structured fields, summarize agreements, or ask grounded questions about uploaded files.
          </p>
        </div>

        <div className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[var(--cshop-blue)] text-white text-sm font-semibold cursor-pointer">
              <Upload size={16} />
              <span className="truncate">{docFile ? docFile.name : 'Upload PDF / DOCX / XLSX / PPTX'}</span>
              <input
                type="file"
                accept=".pdf,.docx,.xlsx,.pptx,image/*,application/pdf"
                disabled={isLocked}
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const { base64 } = await fileToBase64(f);
                  setDocFile({
                    name: f.name,
                    mimeType: f.type || 'application/pdf',
                    base64,
                  });
                }}
              />
            </label>

            <select
              value={docMode}
              onChange={(e) => setDocMode(e.target.value as 'summary' | 'extract' | 'qa')}
              className="px-3 py-2.5 min-h-[44px] rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            >
              <option value="summary">Executive Summary</option>
              <option value="extract">Extract Names, Dates &amp; Fields</option>
              <option value="qa">Ask Specific Question</option>
            </select>

            <button
              type="button"
              disabled={isLocked || docBusy || !docFile}
              onClick={() => void runDocAnalysis()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              <Sparkles size={16} />
              <span>{docBusy ? 'Analyzing...' : 'Analyze File'}</span>
            </button>
          </div>

          <input
            type="text"
            value={docPrompt}
            onChange={(e) => setDocPrompt(e.target.value)}
            placeholder={
              docMode === 'qa'
                ? 'Ask a specific question about the uploaded file...'
                : 'Optional note (e.g. Answer in Bangla or list NID numbers)...'
            }
            className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
          />

          {docErr && <p className="text-xs text-red-500">{docErr}</p>}

          {docResult && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm whitespace-pre-wrap leading-relaxed">
                {docResult}
              </div>
              <SaveToCustomerBar
                customers={customers}
                selectedCustomerId={customerId}
                onChangeCustomerId={setCustomerId}
                disabled={isLocked}
                onSave={async (cid) => {
                  await onSaveOutput({
                    customerId: cid,
                    toolKey: 'doc-analyst',
                    category: 'document',
                    title: `Analysis · ${docFile?.name || 'document'}`,
                    fileName: 'analysis.txt',
                    mimeType: 'text/plain',
                    sizeBytes: docResult.length,
                    textPayload: docResult,
                  });
                }}
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  if (activeTool === 'studio-image-gen') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Wand2 size={20} className="text-[var(--cshop-blue)]" />
            Studio Design Generator (8 Aspect Ratios)
          </h2>
          <p className="text-xs text-[var(--cshop-text-muted)]">
            Generate print posters, social cards, and studio backdrops across 1:1 through 21:9 aspect ratios.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4 p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <div>
              <label className="block text-xs font-semibold mb-1.5">Design Prompt</label>
              <textarea
                rows={4}
                value={imgPrompt}
                onChange={(e) => setImgPrompt(e.target.value)}
                className="w-full p-3 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Aspect Ratio</label>
              <div className="grid grid-cols-4 gap-1.5">
                {ASPECT_RATIOS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setAspectRatio(r)}
                    className={`py-2 rounded-xl text-xs font-mono-num font-semibold cursor-pointer ${
                      aspectRatio === r
                        ? 'bg-[var(--cshop-blue)] text-white'
                        : 'border border-[var(--cshop-border)] bg-[var(--cshop-canvas)]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[var(--cshop-border)] text-xs cursor-pointer">
                <Upload size={14} /> {refImg ? 'Change Reference Image' : 'Optional Reference Image'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const res = await fileToBase64(f);
                    setRefImg({ ...res, mimeType: f.type || 'image/png' });
                  }}
                />
              </label>
            </div>

            <button
              type="button"
              disabled={isLocked || genBusy || !imgPrompt.trim()}
              onClick={() => void runGenerateImage()}
              className="w-full py-2.5 min-h-[44px] rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {genBusy ? 'Generating Design...' : `Generate (${aspectRatio})`}
            </button>

            {genErr && (
              <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs text-amber-700 dark:text-amber-300">
                {genErr}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-4">
            {genImgUrl ? (
              <>
                <img
                  src={genImgUrl}
                  alt="Generated studio design"
                  className="w-full max-h-[480px] object-contain rounded-xl border border-[var(--cshop-border)] bg-white"
                />
                <div className="flex flex-wrap gap-2">
                  <a
                    href={genImgUrl}
                    download={`studio-design-${aspectRatio.replace(':', 'x')}.png`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--cshop-blue)] text-white text-xs font-semibold"
                  >
                    <Download size={14} /> Download Design
                  </a>
                </div>
                <SaveToCustomerBar
                  customers={customers}
                  selectedCustomerId={customerId}
                  onChangeCustomerId={setCustomerId}
                  disabled={isLocked}
                  onSave={async (cid) => {
                    await onSaveOutput({
                      customerId: cid,
                      toolKey: 'studio-image-gen',
                      category: 'photo',
                      title: `Studio Design (${aspectRatio})`,
                      fileName: `design-${aspectRatio}.png`,
                      mimeType: 'image/png',
                      sizeBytes: Math.round(genImgUrl.length * 0.75),
                      previewDataUrl: genImgUrl,
                    });
                  }}
                />
              </>
            ) : (
              <div className="h-80 flex flex-col items-center justify-center text-center text-sm text-[var(--cshop-text-muted)]">
                <Wand2 size={32} className="text-[var(--cshop-blue)] mb-2" />
                Select an aspect ratio and enter a prompt to generate a counter print asset.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // live-translate
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Mic size={20} className="text-[var(--cshop-blue)]" />
          Live Counter Speech Translation (70+ Languages)
        </h2>
        <p className="text-xs text-[var(--cshop-text-muted)]">
          Speak into the shop counter microphone to translate live for walk-in customers with instant voice playback.
        </p>
      </div>

      <div className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium mb-1">Target Spoken Language</label>
            <select
              value={targetLang}
              disabled={liveActive}
              onChange={(e) => setTargetLang(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            >
              {TARGET_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Output Voice (Optional)</label>
            <select
              value={voiceName}
              disabled={liveActive}
              onChange={(e) => setVoiceName(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            >
              {VOICE_PRESETS.map((v) => (
                <option key={v || 'auto'} value={v}>
                  {v || 'Auto Match Speaker'}
                </option>
              ))}
            </select>
          </div>
          <div>
            {!liveActive ? (
              <button
                type="button"
                disabled={isLocked}
                onClick={() => void startLiveTranslation()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                <Mic size={16} /> Start Live Mic
              </button>
            ) : (
              <button
                type="button"
                onClick={stopLiveTranslation}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-red-600 text-white text-sm font-semibold cursor-pointer"
              >
                <MicOff size={16} /> Stop Translation
              </button>
            )}
          </div>
        </div>

        <p className="text-xs text-[var(--cshop-text-muted)]">Session State: {liveStatus}</p>
        {liveErr && <p className="text-xs text-red-500">{liveErr}</p>}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] min-h-[140px] space-y-1">
            <p className="text-xs font-semibold text-[var(--cshop-text-muted)]">Spoken Input Transcript</p>
            <p className="text-sm">{liveInputLog || 'Waiting for speech...'}</p>
          </div>
          <div className="p-4 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] min-h-[140px] space-y-1">
            <p className="text-xs font-semibold text-[var(--cshop-blue)]">Translated Speech Output</p>
            <p className="text-sm">{liveOutputLog || 'Translated text & audio will stream here...'}</p>
          </div>
        </div>

        <SaveToCustomerBar
          customers={customers}
          selectedCustomerId={customerId}
          onChangeCustomerId={setCustomerId}
          disabled={isLocked || (!liveInputLog && !liveOutputLog)}
          onSave={async (cid) => {
            const transcript = `Input: ${liveInputLog}\nTranslated (${targetLang}): ${liveOutputLog}`;
            await onSaveOutput({
              customerId: cid,
              toolKey: 'live-translate',
              category: 'converted',
              title: `Counter Translation (${targetLang})`,
              fileName: 'translation-transcript.txt',
              mimeType: 'text/plain',
              sizeBytes: transcript.length,
              textPayload: transcript,
            });
          }}
        />
      </div>
    </div>
  );
};
