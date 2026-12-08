import React, { useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Camera,
  CheckCircle2,
  ChevronDown,
  FileText,
  FolderSearch,
  Laptop,
  Lock,
  Printer,
  Receipt,
  ShieldCheck,
  Smartphone,
  Store,
  Users,
  Zap,
} from 'lucide-react';
import { GlobalSettings, Language } from '../types/cshop';
import { STARTER_SERVICES } from '../lib/seedDefaults';
import { LandingDetailPageId } from './LandingDetailPages';

interface LandingSystemSectionsProps {
  language: Language;
  settings: GlobalSettings;
  onNavigate: (page: LandingDetailPageId) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

type SystemModuleKey = 'photo' | 'docs' | 'vault' | 'billing';

export const LandingSystemShowcase: React.FC<LandingSystemSectionsProps> = ({
  language,
  settings,
  onNavigate,
  onOpenAuth,
}) => {
  const isBn = language === 'bn';
  const [activeModule, setActiveModule] = useState<SystemModuleKey>('photo');

  const systemModules: Record<
    SystemModuleKey,
    {
      label: string;
      icon: React.FC<{ size?: number; className?: string }>;
      title: string;
      summary: string;
      features: string[];
      outputs: { label: string; meta: string }[];
      targetPage: LandingDetailPageId;
      ctaLabel: string;
    }
  > = {
    photo: {
      label: isBn ? 'ফটো ও সরকারি ল্যাব' : 'Photo & Govt Lab',
      icon: Camera,
      title: isBn
        ? 'পাসপোর্ট, এনআইডি ও সরকারি চাকরির ছবি-স্বাক্ষর অটোমেশন'
        : 'Passport, NID & Govt Job Photo-Signature Studio',
      summary: isBn
        ? 'ম্যানুয়াল ফটোশপ ছাড়াই কাস্টমারের ছবি ক্রপ করে ৩০০ ডিপিআই প্রিন্ট শিট বা সরকারি ৩০-১০০ কেবি জিপ তৈরি করুন।'
        : 'Crop customer portraits into 300 DPI A4/4R sheets with cut lines or batch-export 300×300 photos and 300×80 signatures under strict KB limits.',
      features: isBn
        ? [
            'পাসপোর্ট (৪০×৫০ মিমি) ও স্ট্যাম্প শিট A4/4R লেআউট',
            'এনআইডি ফ্রন্ট ও ব্যাক এক A4 পেজে প্রিন্ট সেটআপ',
            'Teletalk / BCS 300×300 ছবি ও 300×80 স্বাক্ষর ZIP',
            'ফোল্ডার/মাল্টিপল ইমেজ রিসাইজ ও কেবি কম্প্রেশন',
          ]
        : [
            'Bangladeshi passport & stamp sheets on white A4 / 4R paper',
            'Front-and-back NID card alignment onto one A4 photocopy sheet',
            'Teletalk / BCS 300×300 photo & 300×80 signature ZIP export',
            'Bulk resize, KB compression & format conversion in browser',
          ],
      outputs: [
        { label: isBn ? 'পাসপোর্ট A4 শিট (৮ কপি)' : 'Passport A4 Sheet (8 pcs)', meta: '300 DPI PDF' },
        { label: isBn ? 'এনআইডি ফ্রন্ট + ব্যাক' : 'NID Front + Back Pair', meta: 'A4 Ready' },
        { label: isBn ? 'সরকারি আবেদন প্যাকেজ' : 'Govt Photo + Sig ZIP', meta: '300×300 · 42 KB' },
      ],
      targetPage: 'tools',
      ctaLabel: isBn ? 'সব স্টুডিও টুলস দেখুন' : 'Explore Studio Tools',
    },
    docs: {
      label: isBn ? 'ডকুমেন্ট ও ৭টি PDF' : 'Docs & 7 PDF Tools',
      icon: FileText,
      title: isBn
        ? 'সিভি, দলিল, বিজয়–ইউনিকোড ও সম্পূর্ণ PDF স্যুট'
        : 'CVs, Ready-Made Deeds, Bijoy–Unicode & 7 PDF Utilities',
      summary: isBn
        ? 'বাংলা ও ইংরেজি অফিশিয়াল ফর্ম, দলিল, প্রত্যয়নপত্র ও ওয়ার্ড ফাইলের ফন্ট কনভার্সন সরাসরি ব্রাউজারে করুন।'
        : 'Fill Bangladeshi forms, build clean CVs, convert Bijoy ANSI Word (.docx) files to Unicode, and process PDFs without external desktop apps.',
      features: isBn
        ? [
            '৪+ প্রফেশনাল সিভি টেমপ্লেট ও তাৎক্ষণিক A4 প্রিন্ট',
            'দলিল, প্রত্যয়নপত্র ও আবেদনপত্রের রেডি ফর্ম',
            'বিজয় ↔ ইউনিকোড সরাসরি টেক্সট ও .docx কনভার্টার',
            'PDF মার্জ, স্প্লিট, রিঅর্ডার, কম্প্রেস ও পেজ নম্বর',
          ]
        : [
            '4+ clean CV layouts with instant white-sheet A4 export',
            'Ready-made Dolil, Prottoyon & Abedon Potro form fillers',
            'Bidirectional Bijoy ↔ Unicode text & Word (.docx) conversion',
            'Merge, split, reorder, compress, watermark & page-number PDFs',
          ],
      outputs: [
        { label: isBn ? 'বিজয় → ইউনিকোড Word' : 'Bijoy → Unicode .docx', meta: 'Instant Convert' },
        { label: isBn ? 'কাস্টম PDF মার্জ ও স্প্লিট' : 'Multi-File PDF Merge', meta: 'Local Engine' },
        { label: isBn ? 'দোকান সিল ও প্রিন্ট সিভি' : 'Clean A4 Resume PDF', meta: 'Print Ready' },
      ],
      targetPage: 'tools',
      ctaLabel: isBn ? 'ডকুমেন্ট ও PDF টুলস দেখুন' : 'View Document Tools',
    },
    vault: {
      label: isBn ? 'কাস্টমার ফাইল ভল্ট' : 'Customer File Vault',
      icon: FolderSearch,
      title: isBn
        ? 'প্রতিটি কাস্টমারের ছবি, স্বাক্ষর ও ফাইল এক পেজে সেভ রাখুন'
        : 'One Searchable Page Per Returning Customer',
      summary: isBn
        ? 'পুরোনো কাস্টমার ফিরে এলে নাম বা মোবাইল নম্বর লিখে সার্চ করুন—আগের পাসপোর্ট ছবি, স্বাক্ষর, সিভি ও অর্ডার হিস্ট্রি সাথে সাথে পাবেন।'
        : 'Look up any customer by name or mobile number to reuse their saved passport photo, signature, CVs, and past job records in seconds.',
      features: isBn
        ? [
            'নাম ও মোবাইল নম্বর দিয়ে তাৎক্ষণিক কাস্টমার সার্চ',
            'ছবি, স্বাক্ষর, সিভি ও PDF সরাসরি কাস্টমার ফাইলে সেভ',
            'এক ক্লিকে পুরোনো ছবি দিয়ে নতুন অর্ডার বা প্রিন্ট শিট',
            'মোট বাকি টাকা ও ভিজিট তারিখ অটোমেটিক আপডেট',
          ]
        : [
            'Instant search by customer name, mobile number, or recent work',
            'Auto-attach saved photos, signatures, CVs, and PDFs to profiles',
            'Reopen and reprint any saved file with zero re-scanning',
            'Track running customer dues and visit history automatically',
          ],
      outputs: [
        { label: isBn ? 'সেভড পাসপোর্ট ও স্বাক্ষর' : 'Saved Portrait & Signature', meta: 'Reusable Asset' },
        { label: isBn ? 'কাস্টমার ফাইল ইতিহাস' : 'Past CVs & Deed Drafts', meta: '1-Tap Reprint' },
        { label: isBn ? 'বাকি ও জমার হিসাব' : 'Running Customer Due', meta: 'Auto Synced' },
      ],
      targetPage: 'workspace',
      ctaLabel: isBn ? 'কাস্টমার ওয়ার্কস্পেস দেখুন' : 'Explore Workspace',
    },
    billing: {
      label: isBn ? 'অর্ডার, লেজার ও স্টাফ' : 'Jobs, Ledger & Staff',
      icon: Receipt,
      title: isBn
        ? '৫-ধাপের অর্ডার ট্র্যাকার, দৈনিক আয় ও মাল্টি-স্টাফ কাউন্টার'
        : '5-Stage Counter Job Workflow, Cash Ledger & Staff Roles',
      summary: isBn
        ? 'প্রতিদিনের ফটোকপি, ছবি ও প্রিন্টের অর্ডার, নগদ আদায় ও বকেয়া হিসাব রাখুন—এবং দোকানের স্টাফদের আলাদা অ্যাক্সেস দিন।'
        : 'Manage Pending-to-Delivered counter jobs with pre-loaded service prices, daily cash/due totals, and shop-isolated staff accounts.',
      features: isBn
        ? [
            'Pending → In Progress → Ready → Delivered লাইভ ট্র্যাকিং',
            'নতুন শপে ৯টি জনপ্রিয় বাংলাদেশি কাউন্টার সার্ভিস রেট রেডি',
            'দৈনিক মোট আয়, নগদ জমা ও বাকি খাতার স্পষ্ট হিসাব',
            'ভেরিফায়েড ইমেইল দিয়ে শপ স্টাফ ইনভাইট ও প্রাইভেসি',
          ]
        : [
            'Live 5-stage job status tracking from intake to customer delivery',
            '9 editable Bangladeshi counter service prices pre-loaded per shop',
            'Daily cash collection, due recovery & printable counter slips',
            'Owner-managed staff access with strict shop data isolation',
          ],
      outputs: [
        { label: isBn ? 'কাউন্টার অর্ডার স্লিপ' : 'Counter Receipt Slip', meta: 'Print / Email' },
        { label: isBn ? 'দৈনিক নগদ ও বাকি খাতা' : 'Daily Cash & Due Khata', meta: 'Real-Time Total' },
        { label: isBn ? 'শপ সার্ভিস রেট কার্ড' : 'Editable Shop Rate List', meta: '9+ Services' },
      ],
      targetPage: 'workspace',
      ctaLabel: isBn ? 'বিলিং ও লেজার দেখুন' : 'See Counter Workflow',
    },
  };

  const activeData = systemModules[activeModule];
  const ActiveModuleIcon = activeData.icon;

  return (
    <>
      {/* System Workflow Section: How One Counter Operates */}
      <section id="workflow" className="py-16 max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--cshop-blue)]">
              {isBn ? 'কাউন্টার সিস্টেম ওয়ার্কফ্লো' : 'End-to-End Counter System'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {isBn
                ? 'কাস্টমার কাউন্টারে আসা থেকে ফাইল ডেলিভারি—মাত্র ৩ ধাপে'
                : 'From customer intake to print delivery in 3 connected steps'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('workspace')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--cshop-blue)] hover:underline cursor-pointer self-start md:self-auto"
          >
            <span>{isBn ? 'ওয়ার্কস্পেস বিস্তারিত দেখুন' : 'See workspace architecture'}</span>
            <ArrowRight size={15} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              step: '01',
              icon: Zap,
              title: isBn ? 'টুল দিয়ে কাজ প্রসেস করুন' : 'Process Files at Counter Speed',
              desc: isBn
                ? 'পাসপোর্ট শিট, এনআইডি, সিভি, দলিল, বিজয়–ইউনিকোড বা PDF টুল দিয়ে সেকেন্ডের মধ্যে প্রিন্ট বা ডাউনলোড রেডি করুন।'
                : 'Crop 300 DPI passport sheets, pair NID sides, convert Bijoy Word files, or compress govt photos directly in the browser.',
            },
            {
              step: '02',
              icon: FolderSearch,
              title: isBn ? 'কাস্টমার ফাইলে সংরক্ষণ করুন' : 'Save to Customer File Vault',
              desc: isBn
                ? 'কাস্টমারের নাম ও মোবাইল দিয়ে আউটপুট সেভ করুন, যাতে পরের বার এলে আবার ছবি তোলা বা স্ক্যান না করতে হয়।'
                : 'Attach finished photos, signatures, CVs, and PDFs to the customer profile for instant one-tap reuse on future visits.',
            },
            {
              step: '03',
              icon: Briefcase,
              title: isBn ? 'অর্ডার, বিল ও বাকি খাতা ট্র্যাক' : 'Bill, Track Status & Collect Dues',
              desc: isBn
                ? 'অর্ডার স্লিপ প্রিন্ট করুন, Pending থেকে Delivered পর্যন্ত স্ট্যাটাস আপডেট রাখুন ও দৈনিক নগদ-বাকি হিসাব দেখুন।'
                : 'Generate itemized counter bills from your shop rate list, update job stages, and reconcile daily cash and due balances.',
            },
          ].map((item) => {
            const StepIcon = item.icon;
            return (
              <div
                key={item.step}
                className="p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[var(--cshop-blue-soft)] text-[var(--cshop-blue)]">
                    <StepIcon size={20} />
                  </span>
                  <span className="text-sm font-bold tabular-nums text-[var(--cshop-text-muted)]">
                    STEP {item.step}
                  </span>
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-lg font-bold text-[var(--cshop-text)]">{item.title}</h3>
                  <p className="text-sm text-[var(--cshop-text-muted)] leading-relaxed">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive System Modules Showcase */}
      <section
        id="system-modules"
        className="border-y border-[var(--cshop-border)] bg-[var(--cshop-surface)] py-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--cshop-blue)]">
                {isBn ? 'ইন্টিগ্রেটেড শপ অপারেটিং সিস্টেম' : 'Modular Counter Operating System'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                {isBn
                  ? 'প্রতিটি কাউন্টার কাজের জন্য আলাদা বিশেষায়িত মডিউল'
                  : 'Explore every module inside your shop dashboard'}
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {(Object.keys(systemModules) as SystemModuleKey[]).map((key) => {
                const mod = systemModules[key];
                const ModIcon = mod.icon;
                const active = activeModule === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveModule(key)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-[var(--cshop-blue)] bg-[var(--cshop-blue)] text-white'
                        : 'border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-[var(--cshop-text-muted)] hover:text-[var(--cshop-text)]'
                    }`}
                  >
                    <ModIcon size={15} />
                    <span>{mod.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2.5 text-[var(--cshop-blue)]">
                  <ActiveModuleIcon size={20} />
                  <span className="text-xs font-semibold uppercase tracking-wider">
                    {activeData.label}
                  </span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-[var(--cshop-text)]">
                  {activeData.title}
                </h3>
                <p className="text-sm text-[var(--cshop-text-muted)] leading-relaxed">
                  {activeData.summary}
                </p>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {activeData.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5 text-sm text-[var(--cshop-text)]">
                      <CheckCircle2 size={16} className="text-[var(--cshop-blue)] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate(activeData.targetPage)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--cshop-blue)] hover:opacity-95 text-white text-sm font-semibold transition-opacity cursor-pointer"
                >
                  <span>{activeData.ctaLabel}</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] hover:border-[var(--cshop-blue)] text-sm font-semibold text-[var(--cshop-text)] transition-colors cursor-pointer"
                >
                  <span>
                    {isBn
                      ? `${settings.trialDays} দিনের ফ্রি ট্রায়াল নিন`
                      : `Try Free for ${settings.trialDays} Days`}
                  </span>
                </button>
              </div>
            </div>

            {/* Right Panel: Live Counter Output & Starter Rates Snapshot */}
            <div className="lg:col-span-5 p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--cshop-border)]">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--cshop-text-muted)]">
                    {isBn ? 'মডিউল আউটপুট' : 'Saved System Outputs'}
                  </span>
                  <span className="text-xs font-semibold text-[var(--cshop-blue)]">
                    {isBn ? 'শপ ওয়ার্কস্পেস' : 'Shop Workspace'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {activeData.outputs.map((out) => (
                    <div
                      key={out.label}
                      className="p-3.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] flex items-center justify-between gap-3"
                    >
                      <span className="text-sm font-medium text-[var(--cshop-text)] truncate">
                        {out.label}
                      </span>
                      <span className="text-xs font-semibold tabular-nums text-[var(--cshop-blue)] whitespace-nowrap shrink-0">
                        {out.meta}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--cshop-border)] space-y-2.5">
                <div className="flex items-center justify-between text-xs text-[var(--cshop-text-muted)]">
                  <span>{isBn ? 'নতুন শপে অটো-লোডেড রেট তালিকা' : 'Pre-Loaded Counter Service Rates'}</span>
                  <span>{STARTER_SERVICES.length} {isBn ? 'সার্ভিস' : 'items'}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {STARTER_SERVICES.slice(0, 4).map((svc) => (
                    <div
                      key={svc.name}
                      className="px-3 py-2 rounded-lg border border-[var(--cshop-border)] bg-[var(--cshop-surface)] flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate text-[var(--cshop-text-muted)]">{svc.name}</span>
                      <span className="font-semibold tabular-nums text-[var(--cshop-text)] shrink-0">
                        {settings.currency}
                        {svc.defaultPrice}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Architecture & Device Readiness Strip */}
      <section className="py-14 max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--cshop-blue)]">
            {isBn ? 'রিলায়েবিলিটি ও শপ সিকিউরিটি' : 'Built for Busy Local Shops'}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {isBn
              ? 'ফোন, ট্যাবলেট বা কাউন্টার পিসি—সব ডিভাইসের জন্য প্রস্তুত'
              : 'Reliable across counter desktops, tablets & shop phones'}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: Smartphone,
              title: isBn ? 'মোবাইল ও পিসি সিঙ্ক' : 'Phone + PC Workflow',
              desc: isBn
                ? 'ফোন থেকে ছবি আপলোড করে কাউন্টার পিসি থেকে প্রিন্ট শিট নিন।'
                : 'Capture photos on mobile and print A4/4R sheets right from the shop PC.',
            },
            {
              icon: Printer,
              title: isBn ? 'সাদা পেপার প্রিন্ট প্রিসেট' : 'White-Sheet Print Output',
              desc: isBn
                ? 'সিস্টেম ডার্ক মোডে থাকলেও প্রিন্ট শিট সবসময় পরিষ্কার সাদা A4/4R-এ বের হয়।'
                : 'Even in dark theme, every printable passport, CV, or invoice prints on crisp white sheets.',
            },
            {
              icon: Users,
              title: isBn ? 'স্টাফ ও মাল্টি-কাউন্টার' : 'Multi-Staff Counter Access',
              desc: isBn
                ? 'মালিক ভেরিফায়েড স্টাফ ইমেইল যোগ করলে টিম একসাথে কাজ করতে পারে।'
                : 'Invite counter operators by verified email while keeping shop rate settings protected.',
            },
            {
              icon: Lock,
              title: isBn ? 'শপ-আলাদা ডেটা প্রাইভেসি' : 'Strict Shop Isolation',
              desc: isBn
                ? 'প্রতিটি দোকানের কাস্টমার ফাইল, টেমপ্লেট ও লেজার সম্পূর্ণ আলাদা ও সুরক্ষিত।'
                : 'Every shop’s customer vault, custom templates, and ledger are isolated per tenant.',
            },
          ].map((card) => {
            const CardIcon = card.icon;
            return (
              <div
                key={card.title}
                className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-2.5"
              >
                <div className="w-9 h-9 rounded-xl bg-[var(--cshop-blue-soft)] text-[var(--cshop-blue)] flex items-center justify-center">
                  <CardIcon size={18} />
                </div>
                <h3 className="text-base font-bold text-[var(--cshop-text)]">{card.title}</h3>
                <p className="text-xs text-[var(--cshop-text-muted)] leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
};

export const LandingSystemFaqCta: React.FC<LandingSystemSectionsProps> = ({
  language,
  settings,
  onNavigate,
  onOpenAuth,
}) => {
  const isBn = language === 'bn';
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const faqs = [
    {
      q: isBn
        ? 'দোকানের পিসি এবং অ্যান্ড্রয়েড মোবাইল—দুইটাতেই কি একসাথে ব্যবহার করা যাবে?'
        : 'Can I use C.shop on both an Android phone and a shop desktop computer?',
      a: isBn
        ? 'হ্যাঁ। C.shop মোবাইল-ফার্স্ট হিসেবে তৈরি। আপনি মোবাইল দিয়ে কাস্টমারের ছবি তুলে সাথে সাথেই কাউন্টার পিসি থেকে প্রিন্ট শিট বা PDF প্রিন্ট করতে পারবেন—সব ডেটা একই শপ ওয়ার্কস্পেসে সিঙ্ক থাকে।'
        : 'Yes. Capture a customer photo on an Android phone at the counter and print the finished 300 DPI sheet or invoice slip right from your shop desktop—everything syncs to your shop workspace.',
    },
    {
      q: isBn
        ? 'ফ্রি ট্রায়াল শেষে কীভাবে প্যাকেজ অ্যাক্টিভ করবো?'
        : 'How does subscription activation work after the free trial?',
      a: isBn
        ? `সাইন-আপ করার সাথে ${settings.trialDays} দিনের ফ্রি ট্রায়াল চালু হয়। এরপর ড্যাশবোর্ডের Subscription ট্যাব থেকে ৬ মাস বা ১ বছরের প্ল্যান বেছে নিয়ে bKash, Nagad, Upay বা Rocket-এ সেন্ড মানি করে TrxID সাবমিট করলেই অ্যাডমিন ভেরিফাই করে দেয়।`
        : `Every new shop starts with a ${settings.trialDays}-day free trial (${settings.trialFeatureCap} runs per tool). After that, pick a 6-month or 1-year plan in Billing, send payment via bKash, Nagad, Upay, or Rocket, and submit your TrxID for verification.`,
    },
    {
      q: isBn
        ? 'আমার দোকানের কাস্টমারের ছবি বা ডকুমেন্ট কি অন্য দোকান দেখতে পারবে?'
        : 'Are my customers’ saved photos, CVs, and files kept private to my shop?',
      a: isBn
        ? 'একদমই না। প্রতিটি শপের কাস্টমার, অর্ডার, ফাইল ও কাস্টম সার্ভিস রেট সম্পূর্ণ আলাদা ও সুরক্ষিত থাকে। শুধুমাত্র আপনি এবং আপনার অনুমোদিত স্টাফরা আপনার দোকানের ফাইল দেখতে পারবেন।'
        : 'Every shop is strictly isolated. Only you and the staff emails you explicitly authorize in Shop Settings can view or access your customers, saved files, jobs, and due ledger.',
    },
    {
      q: isBn
        ? 'বিজয় থেকে ইউনিকোড কনভার্সন ও PDF টুলস চালাতে কি বাড়তি সফটওয়্যার লাগবে?'
        : 'Do I need Photoshop or extra desktop software for Bijoy conversion and PDF tools?',
      a: isBn
        ? 'না, কোনো আলাদা সফটওয়্যার ইনস্টল করতে হবে না। পাসপোর্ট শিট, এনআইডি পেয়ারিং, ৭টি PDF টুলস এবং বিজয়–ইউনিকোড কনভার্টার সবই ব্রাউজারের ভেতর দ্রুত কাজ করে।'
        : 'No extra installations required. Passport grid export, NID A4 pairing, all 7 PDF utilities, and Bijoy–Unicode Word (.docx) conversion run directly inside your browser.',
    },
  ];

  return (
    <section className="border-t border-[var(--cshop-border)] bg-[var(--cshop-surface)]/50 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--cshop-blue)]">
                {isBn ? 'সিস্টেম সম্পর্কিত সাধারণ প্রশ্ন' : 'System FAQ'}
              </p>
              <h2 className="text-2xl font-bold tracking-tight">
                {isBn ? 'শুরু করার আগে যা জানা দরকার' : 'Common questions from shop owners'}
              </h2>
              <p className="text-sm text-[var(--cshop-text-muted)]">
                {isBn
                  ? 'আরও বিস্তারিত জানতে সাপোর্ট পেজ দেখুন অথবা সরাসরি হোয়াটসঅ্যাপে যোগাযোগ করুন।'
                  : 'Need setup guidance for your shop printer or staff onboarding? Visit our Support page anytime.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('support')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--cshop-blue)] hover:underline cursor-pointer pt-1"
              >
                <span>{isBn ? 'সাপোর্ট সেন্টার দেখুন' : 'Visit Support Center'}</span>
                <ArrowRight size={15} />
              </button>
            </div>

            <div className="lg:col-span-8 space-y-3">
              {faqs.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="text-sm font-semibold text-[var(--cshop-text)]">{item.q}</span>
                      <ChevronDown
                        size={17}
                        className={`text-[var(--cshop-text-muted)] shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-sm text-[var(--cshop-text-muted)] leading-relaxed border-t border-[var(--cshop-border)]/60 pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Final Shop Onboarding Banner */}
          <div className="p-6 sm:p-8 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--cshop-blue)]">
                <ShieldCheck size={16} />
                <span>
                  {isBn
                    ? `${settings.trialDays} দিনের ফ্রি ট্রায়াল · কার্ড ছাড়াই শুরু`
                    : `${settings.trialDays}-Day Free Trial · No Card Required`}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--cshop-text)]">
                {isBn
                  ? 'আজই আপনার ফটোকপি ও স্টুডিও কাউন্টার ডিজিটাল করুন'
                  : 'Ready to bring your photocopy & photo studio onto one counter?'}
              </h2>
              <p className="text-sm text-[var(--cshop-text-muted)]">
                {isBn
                  ? 'নতুন শপ অ্যাকাউন্ট খুললেই অটোমেটিক ৯টি সার্ভিস রেট, কাস্টমার ফাইল ওয়ার্কস্পেস ও সব স্টুডিও টুল চালু হয়ে যাবে।'
                  : 'Create your shop account to auto-provision 9 counter service rates, customer file storage, and all studio tools immediately.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[var(--cshop-orange)] hover:bg-[var(--cshop-orange-hover)] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Store size={16} />
                <span>{isBn ? 'ফ্রি শপ অ্যাকাউন্ট খুলুন' : 'Create Shop Account'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('tools')}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] hover:border-[var(--cshop-blue)] text-sm font-semibold text-[var(--cshop-text)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Laptop size={16} className="text-[var(--cshop-blue)]" />
                <span>{isBn ? 'সব টুলস দেখুন' : 'Explore Tools'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>
  );
};
