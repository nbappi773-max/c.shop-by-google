import React, { useState } from 'react';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { Document as DocxDocument, Packer, Paragraph, TextRun } from 'docx';
import {
  ArrowLeftRight,
  Download,
  FileCheck2,
  LayoutTemplate,
  Plus,
  Printer,
  Upload,
} from 'lucide-react';
import {
  Customer,
  Language,
  ShopTemplate,
  SystemTemplate,
  WorkOutput,
} from '../../types/cshop';
import { TEMPLATE_CATEGORIES } from '../../lib/seedDefaults';
import { bijoyToUnicode, unicodeToBijoy } from '../../lib/bijoyConverter';
import { SaveOutputFn, SaveToCustomerBar } from './SaveToCustomerBar';

interface DocumentAndTemplateToolsProps {
  activeTool: 'cv-builder' | 'ready-docs' | 'templates' | 'bijoy-unicode';
  language: Language;
  customers: Customer[];
  systemTemplates: SystemTemplate[];
  shopTemplates: ShopTemplate[];
  initialCustomerId?: string;
  initialOutput?: WorkOutput | null;
  isLocked: boolean;
  onSaveOutput: SaveOutputFn;
  onSaveShopTemplate: (tpl: {
    name: string;
    categoryKey: string;
    layoutData: Record<string, unknown>;
  }) => Promise<ShopTemplate>;
}

export const DocumentAndTemplateTools: React.FC<DocumentAndTemplateToolsProps> = ({
  activeTool,
  language,
  customers,
  systemTemplates,
  shopTemplates,
  initialCustomerId = '',
  initialOutput,
  isLocked,
  onSaveOutput,
  onSaveShopTemplate,
}) => {
  const [customerId, setCustomerId] = useState(initialCustomerId);

  // ---------------- 1. CV & RESUME BUILDER ----------------
  const initialCvData = (() => {
    if (initialOutput?.toolKey === 'cv-builder' && initialOutput.textPayload) {
      try {
        return JSON.parse(initialOutput.textPayload) as Record<string, string>;
      } catch {
        return null;
      }
    }
    return null;
  })();

  const [cvDesign, setCvDesign] = useState<'classic' | 'sidebar' | 'biodata' | 'compact'>('classic');
  const [cvPhoto, setCvPhoto] = useState<string>(initialOutput?.previewDataUrl || '');
  const [cvForm, setCvForm] = useState({
    fullName: initialCvData?.fullName || 'Md. Rakibul Islam',
    title: initialCvData?.title || 'Office Executive & Computer Operator',
    mobile: initialCvData?.mobile || '01711-000000',
    email: initialCvData?.email || 'rakib.bd@example.com',
    address: initialCvData?.address || 'Mirpur-10, Dhaka-1216',
    fatherName: initialCvData?.fatherName || 'Md. Abdul Karim',
    motherName: initialCvData?.motherName || 'Mrs. Halima Begum',
    dob: initialCvData?.dob || '15 March 1999',
    nid: initialCvData?.nid || '1999269000001234',
    summary:
      initialCvData?.summary ||
      'Dedicated office executive skilled in MS Word, Excel, Bijoy Bangla typing, graphic preparation, and counter client handling.',
    education:
      initialCvData?.education ||
      'BBA (Honours) in Management — National University (2022)\nHSC (Business Studies) — Dhaka Board (2018)',
    experience:
      initialCvData?.experience ||
      'Computer Operator · Al-Amin Enterprise (2022–Present)\nHandled official deeds, Excel reports, online job portals, and client correspondence.',
    skills:
      initialCvData?.skills ||
      'MS Office, Bijoy & Unicode Typing, Photoshop, Online Applications, Tally',
  });

  const exportCvPdf = () => {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, 210, 297, 'F');
    doc.setTextColor(15, 23, 42);
    if (cvDesign === 'sidebar') {
      doc.setFillColor(37, 99, 235);
      doc.rect(0, 0, 62, 297, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14);
      doc.text(cvForm.fullName, 8, 22, { maxWidth: 48 });
      doc.setFontSize(9);
      doc.text(cvForm.title, 8, 32, { maxWidth: 48 });
      doc.text(`Mobile: ${cvForm.mobile}`, 8, 48, { maxWidth: 48 });
      doc.text(`Email: ${cvForm.email}`, 8, 55, { maxWidth: 48 });
      doc.text(cvForm.address, 8, 63, { maxWidth: 48 });
      doc.setTextColor(15, 23, 42);
      if (cvPhoto) doc.addImage(cvPhoto, 'JPEG', 14, 78, 32, 40);
      let y = 24;
      const rightX = 72;
      doc.setFontSize(12);
      doc.text('CAREER OBJECTIVE', rightX, y);
      y += 7;
      doc.setFontSize(10);
      doc.text(cvForm.summary, rightX, y, { maxWidth: 125 });
      y += 26;
      doc.setFontSize(12);
      doc.text('EDUCATION', rightX, y);
      y += 7;
      doc.setFontSize(10);
      doc.text(cvForm.education, rightX, y, { maxWidth: 125 });
      y += 28;
      doc.setFontSize(12);
      doc.text('EXPERIENCE', rightX, y);
      y += 7;
      doc.setFontSize(10);
      doc.text(cvForm.experience, rightX, y, { maxWidth: 125 });
      y += 28;
      doc.setFontSize(12);
      doc.text('SKILLS', rightX, y);
      y += 7;
      doc.setFontSize(10);
      doc.text(cvForm.skills, rightX, y, { maxWidth: 125 });
    } else {
      doc.setFontSize(18);
      doc.text(cvForm.fullName, 16, 22);
      doc.setFontSize(11);
      doc.text(cvForm.title, 16, 29);
      doc.setFontSize(9);
      doc.text(`${cvForm.mobile}  |  ${cvForm.email}  |  ${cvForm.address}`, 16, 36);
      if (cvPhoto) doc.addImage(cvPhoto, 'JPEG', 164, 14, 30, 38);
      doc.line(16, 54, 194, 54);
      let y = 63;
      const addSection = (heading: string, body: string) => {
        doc.setFontSize(11);
        doc.setTextColor(37, 99, 235);
        doc.text(heading, 16, y);
        y += 6;
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        const lines = doc.splitTextToSize(body, 176) as string[];
        doc.text(lines, 16, y);
        y += lines.length * 5.2 + 7;
      };
      if (cvDesign === 'biodata') {
        addSection(
          'PERSONAL DETAILS',
          `Father: ${cvForm.fatherName} | Mother: ${cvForm.motherName}\nDate of Birth: ${cvForm.dob} | NID: ${cvForm.nid}`
        );
      }
      addSection('CAREER SUMMARY', cvForm.summary);
      addSection('EDUCATION', cvForm.education);
      addSection('WORK EXPERIENCE', cvForm.experience);
      addSection('KEY SKILLS', cvForm.skills);
    }
    doc.save(`${cvForm.fullName.toLowerCase().replace(/\s+/g, '-')}-cv.pdf`);
  };

  // ---------------- 2. READY-MADE DOCUMENTS (DOLIL / ABEDON / PROTTOYON) ----------------
  const [docType, setDocType] = useState<'dolil' | 'abedon' | 'prottoyon'>('prottoyon');
  const [docFields, setDocFields] = useState({
    heading: 'প্রত্যয়নপত্র (Prottoyon Potro)',
    date: new Date().toLocaleDateString('en-GB'),
    issuer: 'চেয়ারম্যান / প্রধান শিক্ষক / প্রতিষ্ঠান প্রধান',
    recipient: 'Md. Tareq Rahman',
    guardian: 'Md. Shamsul Haque',
    address: 'Ward-04, Gazipur Sadar, Gazipur',
    purpose: 'পাসপোর্ট / সরকারি চাকরির আবেদন',
    bodyText:
      'এই মর্মে প্রত্যয়ন করা যাইতেছে যে, জনাব মো. তারেক রহমান, পিতা: মো. শামসুল হক, ঠিকানা: ওয়ার্ড-০৪, গাজীপুর সদর, গাজীপুর — আমার পরিচিত এবং এই এলাকার স্থায়ী বাসিন্দা। আমার জানামতে তিনি বাংলাদেশের একজন সুনাগরিক এবং রাষ্ট্রবিরোধী কোনো কর্মকাণ্ডে জড়িত নহেন।',
  });

  const switchDocType = (next: 'dolil' | 'abedon' | 'prottoyon') => {
    setDocType(next);
    if (next === 'dolil') {
      setDocFields((prev) => ({
        ...prev,
        heading: 'চুক্তিপত্র / ভাড়াটিয়া দলিল (Agreement Deed)',
        bodyText:
          'অদ্য ' +
          prev.date +
          ' তারিখে প্রথম পক্ষ (মালিক) ও দ্বিতীয় পক্ষ (ভাড়াটিয়া/গ্রহীতা: ' +
          prev.recipient +
          ')-এর মধ্যে এই মর্মে চুক্তি সম্পাদিত হইল যে, উভয় পক্ষ নিম্নবর্ণিত শর্তাবলি মানিয়া চলিতে বাধ্য থাকিবেন। মাসিক ভাড়া/মূল্য নিয়মিত পরিশোধ করিতে হইবে।',
      }));
    } else if (next === 'abedon') {
      setDocFields((prev) => ({
        ...prev,
        heading: 'আবেদনপত্র (Formal Application)',
        bodyText:
          'বরাবর,\n' +
          prev.issuer +
          '\nবিষয়: ' +
          prev.purpose +
          ' সংক্রান্ত আবেদন।\n\nমহোদয়,\nবিনীত নিবেদন এই যে, আমি নিম্নস্বাক্ষরকারী ' +
          prev.recipient +
          ', পিতা: ' +
          prev.guardian +
          '। অনুগ্রহপূর্বক আমার আবেদনটি মঞ্জুর করিতে মর্জি হয়।',
      }));
    } else {
      setDocFields((prev) => ({
        ...prev,
        heading: 'প্রত্যয়নপত্র (Prottoyon Potro)',
        bodyText:
          'এই মর্মে প্রত্যয়ন করা যাইতেছে যে, জনাব ' +
          prev.recipient +
          ', পিতা: ' +
          prev.guardian +
          ', ঠিকানা: ' +
          prev.address +
          ' — অত্র এলাকার একজন স্থায়ী বাসিন্দা ও সুনাগরিক।',
      }));
    }
  };

  // ---------------- 3. TEMPLATE LIBRARY ----------------
  const [tplCategoryFilter, setTplCategoryFilter] = useState('all');
  const [customTplName, setCustomTplName] = useState('');
  const [customTplCat, setCustomTplCat] = useState(TEMPLATE_CATEGORIES[0].key);
  const [customTplNotes, setCustomTplNotes] = useState('');

  // ---------------- 4. BIJOY <-> UNICODE CONVERTER & DOCX ----------------
  const [convDir, setConvDir] = useState<'bijoy-to-uni' | 'uni-to-bijoy'>('bijoy-to-uni');
  const [convInput, setConvInput] = useState('Avgvi †mvbvi evsjv, Avwg †Zvgvq fv‡jvevwm|');
  const [convOutput, setConvOutput] = useState(() =>
    bijoyToUnicode('Avgvi †mvbvi evsjv, Avwg †Zvgvq fv‡jvevwm|')
  );
  const [docxStatus, setDocxStatus] = useState<string | null>(null);
  const [convertedDocxBlob, setConvertedDocxBlob] = useState<Blob | null>(null);

  const handleRunTextConvert = (val: string, dir = convDir) => {
    setConvInput(val);
    setConvOutput(dir === 'bijoy-to-uni' ? bijoyToUnicode(val) : unicodeToBijoy(val));
  };

  const handleConvertDocxFile = async (file: File) => {
    setDocxStatus('Converting Word .docx paragraphs...');
    setConvertedDocxBlob(null);
    try {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const docXmlFile = zip.file('word/document.xml');
      if (!docXmlFile) {
        setDocxStatus('Invalid .docx file (missing word/document.xml).');
        return;
      }
      const xmlStr = await docXmlFile.async('string');
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');
      const textNodes = xmlDoc.getElementsByTagName('w:t');

      const previewBefore: string[] = [];
      const previewAfter: string[] = [];
      for (let i = 0; i < textNodes.length; i++) {
        const node = textNodes[i];
        const orig = node.textContent || '';
        if (!orig.trim()) continue;
        if (previewBefore.length < 12) previewBefore.push(orig);
        const converted = convDir === 'bijoy-to-uni' ? bijoyToUnicode(orig) : unicodeToBijoy(orig);
        node.textContent = converted;
        if (previewAfter.length < 12) previewAfter.push(converted);
      }

      const serializer = new XMLSerializer();
      zip.file('word/document.xml', serializer.serializeToString(xmlDoc));
      const outBlob = await zip.generateAsync({ type: 'blob' });
      setConvertedDocxBlob(outBlob);
      setConvInput(previewBefore.join(' '));
      setConvOutput(previewAfter.join(' '));
      setDocxStatus(
        `Converted ${file.name} while preserving Word styles & tables best-effort. Verify side-by-side preview before delivering.`
      );
    } catch (err) {
      setDocxStatus(err instanceof Error ? err.message : 'Failed to parse .docx file.');
    }
  };

  const downloadPlainDocx = async () => {
    const paragraphs = convOutput
      .split('\n')
      .map((line) => new Paragraph({ children: [new TextRun(line)] }));
    const doc = new DocxDocument({ sections: [{ children: paragraphs }] });
    const blob = await Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `converted-${convDir}.docx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (activeTool === 'cv-builder') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">CV &amp; Resume Builder</h2>
            <p className="text-xs text-[var(--cshop-text-muted)]">
              Switch between 4 studio CV designs without losing typed data. White-sheet print &amp; PDF export.
            </p>
          </div>
          <div className="flex gap-2">
            {(['classic', 'sidebar', 'biodata', 'compact'] as const).map((variant) => (
              <button
                key={variant}
                type="button"
                onClick={() => setCvDesign(variant)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize cursor-pointer ${
                  cvDesign === variant
                    ? 'bg-[var(--cshop-blue)] text-white'
                    : 'border border-[var(--cshop-border)] bg-[var(--cshop-surface)]'
                }`}
              >
                {variant}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3 p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold">Candidate Information</span>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cshop-border)] text-xs cursor-pointer">
                <Upload size={13} /> {cvPhoto ? 'Change Photo' : 'Optional Photo'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => setCvPhoto(String(reader.result));
                    reader.readAsDataURL(f);
                  }}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={cvForm.fullName}
                onChange={(e) => setCvForm((f) => ({ ...f, fullName: e.target.value }))}
                placeholder="Full Name"
                className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
              />
              <input
                type="text"
                value={cvForm.title}
                onChange={(e) => setCvForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Job Title"
                className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
              />
              <input
                type="text"
                value={cvForm.mobile}
                onChange={(e) => setCvForm((f) => ({ ...f, mobile: e.target.value }))}
                placeholder="Mobile"
                className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm font-mono-num"
              />
              <input
                type="text"
                value={cvForm.email}
                onChange={(e) => setCvForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="Email"
                className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
              />
            </div>

            <input
              type="text"
              value={cvForm.address}
              onChange={(e) => setCvForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="Address"
              className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            />

            {cvDesign === 'biodata' && (
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={cvForm.fatherName}
                  onChange={(e) => setCvForm((f) => ({ ...f, fatherName: e.target.value }))}
                  placeholder="Father's Name"
                  className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
                />
                <input
                  type="text"
                  value={cvForm.motherName}
                  onChange={(e) => setCvForm((f) => ({ ...f, motherName: e.target.value }))}
                  placeholder="Mother's Name"
                  className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
                />
                <input
                  type="text"
                  value={cvForm.dob}
                  onChange={(e) => setCvForm((f) => ({ ...f, dob: e.target.value }))}
                  placeholder="Date of Birth"
                  className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
                />
                <input
                  type="text"
                  value={cvForm.nid}
                  onChange={(e) => setCvForm((f) => ({ ...f, nid: e.target.value }))}
                  placeholder="NID Number"
                  className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs font-mono-num"
                />
              </div>
            )}

            <textarea
              rows={2}
              value={cvForm.summary}
              onChange={(e) => setCvForm((f) => ({ ...f, summary: e.target.value }))}
              placeholder="Career Objective"
              className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
            />
            <textarea
              rows={2}
              value={cvForm.education}
              onChange={(e) => setCvForm((f) => ({ ...f, education: e.target.value }))}
              placeholder="Education"
              className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
            />
            <textarea
              rows={2}
              value={cvForm.experience}
              onChange={(e) => setCvForm((f) => ({ ...f, experience: e.target.value }))}
              placeholder="Experience"
              className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
            />
            <input
              type="text"
              value={cvForm.skills}
              onChange={(e) => setCvForm((f) => ({ ...f, skills: e.target.value }))}
              placeholder="Skills"
              className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
            />

            <div className="flex gap-2">
              <button
                type="button"
                disabled={isLocked}
                onClick={exportCvPdf}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                <Download size={16} /> Export White A4 PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[var(--cshop-border)] text-sm cursor-pointer"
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
                const payload = JSON.stringify(cvForm);
                await onSaveOutput({
                  customerId: cid,
                  toolKey: 'cv-builder',
                  category: 'cv',
                  title: `CV · ${cvForm.fullName} (${cvDesign})`,
                  fileName: `${cvForm.fullName}-cv.json`,
                  mimeType: 'application/json',
                  sizeBytes: payload.length + (cvPhoto ? Math.round(cvPhoto.length * 0.75) : 0),
                  previewDataUrl: cvPhoto || undefined,
                  textPayload: payload,
                });
              }}
            />
          </div>

          {/* White-sheet live CV preview (FR-THEME-04) */}
          <div className="lg:col-span-7">
            <div
              className={`print-sheet-white rounded-2xl border border-slate-300 shadow-sm min-h-[600px] ${
                cvDesign === 'sidebar' ? 'grid grid-cols-12 overflow-hidden' : 'p-8 space-y-5'
              }`}
            >
              {cvDesign === 'sidebar' ? (
                <>
                  <div className="col-span-4 bg-blue-600 text-white p-6 space-y-4">
                    {cvPhoto && (
                      <img
                        src={cvPhoto}
                        alt={cvForm.fullName}
                        className="w-24 h-28 object-cover rounded-lg border-2 border-white"
                      />
                    )}
                    <div>
                      <h3 className="text-lg font-bold">{cvForm.fullName}</h3>
                      <p className="text-xs opacity-90">{cvForm.title}</p>
                    </div>
                    <div className="text-xs space-y-1 opacity-90 pt-2 border-t border-white/25">
                      <p>{cvForm.mobile}</p>
                      <p>{cvForm.email}</p>
                      <p>{cvForm.address}</p>
                    </div>
                    <div className="text-xs pt-2 border-t border-white/25">
                      <p className="font-bold mb-1">SKILLS</p>
                      <p>{cvForm.skills}</p>
                    </div>
                  </div>
                  <div className="col-span-8 p-6 space-y-4 text-slate-900">
                    <div>
                      <h4 className="text-xs font-bold text-blue-700 tracking-wider mb-1">PROFILE</h4>
                      <p className="text-xs leading-relaxed">{cvForm.summary}</p>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-blue-700 tracking-wider mb-1">EDUCATION</h4>
                      <p className="text-xs whitespace-pre-line leading-relaxed">{cvForm.education}</p>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-blue-700 tracking-wider mb-1">EXPERIENCE</h4>
                      <p className="text-xs whitespace-pre-line leading-relaxed">{cvForm.experience}</p>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-4 border-b border-slate-300 pb-4">
                    <div>
                      <h3 className="text-2xl font-bold">{cvForm.fullName}</h3>
                      <p className="text-sm font-medium text-blue-700">{cvForm.title}</p>
                      <p className="text-xs text-slate-600 mt-1">
                        {cvForm.mobile} · {cvForm.email} · {cvForm.address}
                      </p>
                    </div>
                    {cvPhoto && (
                      <img
                        src={cvPhoto}
                        alt={cvForm.fullName}
                        className="w-20 h-24 object-cover border border-slate-300"
                      />
                    )}
                  </div>
                  {cvDesign === 'biodata' && (
                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded border border-slate-200">
                      <p>Father: {cvForm.fatherName}</p>
                      <p>Mother: {cvForm.motherName}</p>
                      <p>DOB: {cvForm.dob}</p>
                      <p>NID: {cvForm.nid}</p>
                    </div>
                  )}
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold uppercase text-blue-700">Career Summary</h4>
                    <p className={cvDesign === 'compact' ? 'text-xs leading-snug' : 'text-sm leading-relaxed'}>
                      {cvForm.summary}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold uppercase text-blue-700">Education</h4>
                    <p className="text-xs whitespace-pre-line leading-relaxed">{cvForm.education}</p>
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold uppercase text-blue-700">Work Experience</h4>
                    <p className="text-xs whitespace-pre-line leading-relaxed">{cvForm.experience}</p>
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold uppercase text-blue-700">Key Skills</h4>
                    <p className="text-xs">{cvForm.skills}</p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeTool === 'ready-docs') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2">
              <FileCheck2 size={20} className="text-[var(--cshop-blue)]" />
              Ready-Made Documents (Dolil, Abedon, Prottoyon)
            </h2>
            <p className="text-xs text-[var(--cshop-text-muted)]">
              Select a Bangladeshi deed/application template, customize fields, and print immediately.
            </p>
          </div>
          <div className="flex gap-2">
            {(
              [
                ['prottoyon', 'Prottoyon Potro'],
                ['abedon', 'Abedon (Application)'],
                ['dolil', 'Dolil / Agreement'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => switchDocType(k)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  docType === k
                    ? 'bg-[var(--cshop-blue)] text-white'
                    : 'border border-[var(--cshop-border)] bg-[var(--cshop-surface)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3 p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
            <input
              type="text"
              value={docFields.heading}
              onChange={(e) => setDocFields((f) => ({ ...f, heading: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm font-semibold"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={docFields.recipient}
                onChange={(e) => setDocFields((f) => ({ ...f, recipient: e.target.value }))}
                placeholder="Applicant / Party Name"
                className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
              />
              <input
                type="text"
                value={docFields.guardian}
                onChange={(e) => setDocFields((f) => ({ ...f, guardian: e.target.value }))}
                placeholder="Father / Husband"
                className="px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
              />
            </div>
            <textarea
              rows={8}
              value={docFields.bodyText}
              onChange={(e) => setDocFields((f) => ({ ...f, bodyText: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer"
              >
                <Printer size={16} /> Print Clean White A4
              </button>
            </div>
            <SaveToCustomerBar
              customers={customers}
              selectedCustomerId={customerId}
              onChangeCustomerId={setCustomerId}
              disabled={isLocked}
              onSave={async (cid) => {
                await onSaveOutput({
                  customerId: cid,
                  toolKey: 'ready-docs',
                  category: 'document',
                  title: `${docFields.heading} — ${docFields.recipient}`,
                  fileName: `${docType}-${docFields.recipient}.txt`,
                  mimeType: 'text/plain',
                  sizeBytes: docFields.bodyText.length,
                  textPayload: `${docFields.heading}\nDate: ${docFields.date}\n\n${docFields.bodyText}`,
                });
              }}
            />
          </div>

          <div className="lg:col-span-7">
            <div className="print-sheet-white p-10 rounded-2xl border border-slate-300 shadow-sm min-h-[540px] flex flex-col justify-between">
              <div className="space-y-6">
                <div className="text-center border-b border-slate-300 pb-4">
                  <h3 className="text-xl font-bold">{docFields.heading}</h3>
                  <p className="text-xs text-slate-600 mt-1">তারিখ / Date: {docFields.date}</p>
                </div>
                <p className="text-sm leading-loose whitespace-pre-line">{docFields.bodyText}</p>
              </div>
              <div className="flex justify-between items-end pt-12 text-xs">
                <div>
                  <p className="border-t border-slate-400 pt-1">গ্রহীতা / আবেদনকারীর স্বাক্ষর</p>
                </div>
                <div className="text-right">
                  <p className="border-t border-slate-400 pt-1">{docFields.issuer}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeTool === 'templates') {
    const visibleSystem = systemTemplates.filter(
      (t) => t.active && (tplCategoryFilter === 'all' || t.categoryKey === tplCategoryFilter)
    );
    const visibleShop = shopTemplates.filter(
      (t) => tplCategoryFilter === 'all' || t.categoryKey === tplCategoryFilter
    );
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <LayoutTemplate size={20} className="text-[var(--cshop-blue)]" />
            10-Category Studio Template Library
          </h2>
          <p className="text-xs text-[var(--cshop-text-muted)]">
            Browse ready-made system layouts or save your shop&apos;s own private counter templates.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTplCategoryFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
              tplCategoryFilter === 'all'
                ? 'bg-[var(--cshop-blue)] text-white'
                : 'border border-[var(--cshop-border)] bg-[var(--cshop-surface)]'
            }`}
          >
            All Categories (10)
          </button>
          {TEMPLATE_CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setTplCategoryFilter(cat.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
                tplCategoryFilter === cat.key
                  ? 'bg-[var(--cshop-blue)] text-white'
                  : 'border border-[var(--cshop-border)] bg-[var(--cshop-surface)]'
              }`}
            >
              {language === 'bn' ? cat.nameBn : cat.nameEn}
            </button>
          ))}
        </div>

        {/* Create private shop template */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!customTplName.trim()) return;
            await onSaveShopTemplate({
              name: customTplName.trim(),
              categoryKey: customTplCat,
              layoutData: { notes: customTplNotes.trim() || 'Custom counter layout' },
            });
            setCustomTplName('');
            setCustomTplNotes('');
          }}
          className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-medium mb-1">New Private Shop Template</label>
            <input
              type="text"
              required
              value={customTplName}
              onChange={(e) => setCustomTplName(e.target.value)}
              placeholder="e.g. Local School Admit Card"
              className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Category</label>
            <select
              value={customTplCat}
              onChange={(e) => setCustomTplCat(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            >
              {TEMPLATE_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.nameEn}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Layout Spec / Notes</label>
            <input
              type="text"
              value={customTplNotes}
              onChange={(e) => setCustomTplNotes(e.target.value)}
              placeholder="Paper size, margin, copy count"
              className="w-full px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={isLocked}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            <Plus size={16} /> Save Shop Template
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleShop.map((tpl) => (
            <div
              key={tpl.id}
              className="p-4 rounded-2xl border border-[var(--cshop-blue)] bg-[var(--cshop-surface)] space-y-2"
            >
              <span className="text-xs font-semibold text-[var(--cshop-blue)]">SHOP PRIVATE TEMPLATE</span>
              <h3 className="font-bold text-sm">{tpl.name}</h3>
              <p className="text-xs text-[var(--cshop-text-muted)]">
                {String(tpl.layoutData?.notes || tpl.categoryKey)}
              </p>
            </div>
          ))}
          {visibleSystem.map((tpl) => (
            <div
              key={tpl.id}
              className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-2"
            >
              <span className="text-xs font-semibold text-[var(--cshop-text-muted)]">
                {tpl.categoryKey.toUpperCase()}
              </span>
              <h3 className="font-bold text-sm">{tpl.title}</h3>
              <p className="text-xs text-[var(--cshop-text-muted)]">{tpl.description}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // bijoy-unicode
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <ArrowLeftRight size={20} className="text-[var(--cshop-blue)]" />
            Bijoy–Unicode Converter &amp; Word (.docx) Tool
          </h2>
          <p className="text-xs text-[var(--cshop-text-muted)]">
            Convert Bangla text and Microsoft Word (.docx) files with side-by-side preview before delivering.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              const next = convDir === 'bijoy-to-uni' ? 'uni-to-bijoy' : 'bijoy-to-uni';
              setConvDir(next);
              handleRunTextConvert(convOutput, next);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--cshop-blue)] text-white text-xs font-semibold cursor-pointer"
          >
            <ArrowLeftRight size={14} />
            <span>{convDir === 'bijoy-to-uni' ? 'Bijoy → Unicode' : 'Unicode → Bijoy'}</span>
          </button>
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--cshop-orange)] text-white text-xs font-semibold cursor-pointer">
            <Upload size={14} /> Convert .docx File
            <input
              type="file"
              accept=".docx"
              disabled={isLocked}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleConvertDocxFile(f);
              }}
            />
          </label>
        </div>
      </div>

      {docxStatus && (
        <div className="p-3.5 rounded-xl border border-[var(--cshop-blue)] bg-[var(--cshop-blue-soft)] text-xs flex flex-wrap items-center justify-between gap-2">
          <span>{docxStatus}</span>
          {convertedDocxBlob && (
            <button
              type="button"
              onClick={() => {
                const url = URL.createObjectURL(convertedDocxBlob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `converted-${convDir}.docx`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="px-3 py-1.5 rounded-lg bg-[var(--cshop-blue)] text-white font-semibold cursor-pointer"
            >
              Download Preserved .docx
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="block text-xs font-semibold">
            {convDir === 'bijoy-to-uni' ? 'Input Bijoy (ANSI) Text' : 'Input Unicode Bangla Text'}
          </label>
          <textarea
            rows={8}
            value={convInput}
            onChange={(e) => handleRunTextConvert(e.target.value)}
            className="w-full p-3 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-sm"
          />
        </div>
        <div className="space-y-2">
          <label className="block text-xs font-semibold">
            {convDir === 'bijoy-to-uni' ? 'Converted Unicode Output' : 'Converted Bijoy Output'}
          </label>
          <textarea
            rows={8}
            value={convOutput}
            onChange={(e) => setConvOutput(e.target.value)}
            className="w-full p-3 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-sm"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void downloadPlainDocx()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-xs font-semibold cursor-pointer"
        >
          <Download size={14} /> Export Text as .docx
        </button>
      </div>

      <SaveToCustomerBar
        customers={customers}
        selectedCustomerId={customerId}
        onChangeCustomerId={setCustomerId}
        disabled={isLocked}
        onSave={async (cid) => {
          await onSaveOutput({
            customerId: cid,
            toolKey: 'bijoy-unicode',
            category: 'converted',
            title: `Bangla Conversion (${convDir})`,
            fileName: `bangla-${convDir}.txt`,
            mimeType: 'text/plain',
            sizeBytes: convOutput.length,
            textPayload: convOutput,
          });
        }}
      />
    </div>
  );
};
