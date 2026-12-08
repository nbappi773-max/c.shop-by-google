import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Camera,
  Check,
  CheckCircle2,
  Cpu,
  CreditCard,
  FileText,
  FolderSearch,
  HelpCircle,
  Layers,
  Lock,
  Mail,
  MessageCircle,
  Printer,
  Receipt,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { GlobalSettings, Language, Plan } from '../types/cshop';
import {
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_SYSTEM_TEMPLATES,
  DEFAULT_TOOLS,
  STARTER_SERVICES,
  TEMPLATE_CATEGORIES,
} from '../lib/seedDefaults';

export type LandingDetailPageId = 'tools' | 'workspace' | 'pricing' | 'support';

interface LandingDetailPagesProps {
  page: LandingDetailPageId;
  plans: Plan[];
  settings: GlobalSettings;
  language: Language;
  onBackHome: () => void;
  onNavigate: (page: LandingDetailPageId) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

export const LandingDetailPages: React.FC<LandingDetailPagesProps> = ({
  page,
  plans,
  settings,
  language,
  onBackHome,
  onNavigate,
  onOpenAuth,
}) => {
  const [toolSearch, setToolSearch] = useState('');
  const [toolGroup, setToolGroup] = useState<'all' | 'photo' | 'docs' | 'pdf' | 'ai'>('all');
  const [billingDuration, setBillingDuration] = useState<'6m' | '1y'>('6m');

  const isBn = language === 'bn';

  const getToolCategory = (key: string): 'photo' | 'docs' | 'pdf' | 'ai' => {
    if (['passport-sheet', 'id-card', 'a4-doc', 'govt-photo-sig'].includes(key)) return 'photo';
    if (['cv-builder', 'ready-docs', 'bijoy-unicode'].includes(key)) return 'docs';
    if (['pdf-suite', 'image-resize', 'image-compress', 'image-convert', 'image-to-pdf'].includes(key)) {
      return 'pdf';
    }
    return 'ai';
  };

  const filteredTools = DEFAULT_TOOLS.filter((tool) => {
    const matchesGroup = toolGroup === 'all' || getToolCategory(tool.key) === toolGroup;
    const q = toolSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      tool.nameEn.toLowerCase().includes(q) ||
      tool.nameBn.toLowerCase().includes(q) ||
      (tool.descriptionEn || '').toLowerCase().includes(q) ||
      (tool.descriptionBn || '').toLowerCase().includes(q);
    return matchesGroup && matchesSearch;
  });

  const activePlans = plans.filter((p) => p.active);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      {/* Breadcrumb & Page Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--cshop-border)] pb-5">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] hover:border-[var(--cshop-blue)] text-xs font-semibold cursor-pointer transition-colors"
        >
          <ArrowLeft size={15} />
          <span>{isBn ? 'হোম পেজে ফিরুন' : 'Back to Overview'}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['tools', isBn ? 'স্টুডিও টুলস' : 'Studio Tools'],
              ['workspace', isBn ? 'ওয়ার্কস্পেস ও খাতা' : 'Workspace'],
              ['pricing', isBn ? 'প্যাকেজ ও মূল্য' : 'Pricing'],
              ['support', isBn ? 'সাপোর্ট ও FAQ' : 'Support'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                page === id
                  ? 'bg-[var(--cshop-blue)] text-white'
                  : 'border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-[var(--cshop-text-muted)] hover:text-[var(--cshop-text)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. STUDIO TOOLS DETAIL PAGE */}
      {page === 'tools' && (
        <div className="space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-8 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--cshop-blue)]">
                {isBn ? 'সম্পূর্ণ ১৬+ কাউন্টার টুলস গাইড' : 'Complete 16+ Studio & Photocopy Suite'}
              </p>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                {isBn
                  ? 'স্টুডিও, প্রিন্ট ও অনলাইন আবেদন কাজের প্রতিটি টুলস বিস্তারিত'
                  : 'Every Counter Tool Explained in Detail'}
              </h1>
              <p className="text-sm sm:text-base text-[var(--cshop-text-muted)] leading-relaxed max-w-2xl">
                {isBn
                  ? `পাসপোর্ট শিট, এনআইডি, সিভি, দলিল, বিজয়–ইউনিকোড, ৭টি PDF টুলস এবং এআই ওসিআর—সবগুলোই একই ড্যাশবোর্ডে। ফ্রি ট্রায়ালে প্রতিটি টুলে ${settings.trialFeatureCap}টি কাজ সম্পন্ন করতে পারবেন।`
                  : `Built for fast Bangladeshi photocopy and digital studio counters. Image cropping, A4 layout grids, ZIP batching, and OCR run directly in the browser, backed by ${settings.trialFeatureCap} trial runs per tool.`}
              </p>
            </div>
            <div className="lg:col-span-4 flex lg:justify-end">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[var(--cshop-orange)] hover:bg-[var(--cshop-orange-hover)] text-white text-sm font-semibold cursor-pointer"
              >
                <span>{isBn ? 'ফ্রি ট্রায়াল শুরু করুন' : `Start ${settings.trialDays}-Day Free Trial`}</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>

          {/* Search & Group Filter */}
          <div className="flex flex-col md:flex-row gap-3 justify-between">
            <div className="relative flex-1 max-w-md">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cshop-text-muted)]"
              />
              <input
                type="text"
                value={toolSearch}
                onChange={(e) => setToolSearch(e.target.value)}
                placeholder={isBn ? 'টুল খুঁজুন (যেমন Passport, NID, PDF, Bijoy)...' : 'Search tools (Passport, NID, PDF, Bijoy, OCR)...'}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 p-1 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] self-start">
              {(
                [
                  ['all', isBn ? 'সব টুলস (১৬)' : 'All Tools (16)'],
                  ['photo', isBn ? 'ছবি ও এনআইডি' : 'Photo & ID'],
                  ['docs', isBn ? 'সিভি, দলিল ও বিজয়' : 'Docs, CV & Bijoy'],
                  ['pdf', isBn ? 'PDF ও বাল্ক ইমেজ' : 'PDF & Bulk Images'],
                  ['ai', isBn ? 'OCR ও এআই' : 'OCR & AI'],
                ] as const
              ).map(([groupId, label]) => (
                <button
                  key={groupId}
                  type="button"
                  onClick={() => setToolGroup(groupId)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    toolGroup === groupId
                      ? 'bg-[var(--cshop-blue)] text-white'
                      : 'text-[var(--cshop-text-muted)] hover:text-[var(--cshop-text)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Detailed Tool Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredTools.map((tool, index) => {
              const cat = getToolCategory(tool.key);
              const Icon =
                cat === 'photo'
                  ? Camera
                  : cat === 'docs'
                    ? FileText
                    : cat === 'pdf'
                      ? Printer
                      : Cpu;
              return (
                <div
                  key={tool.key}
                  className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[var(--cshop-blue-soft)] text-[var(--cshop-blue)] flex items-center justify-center shrink-0">
                        <Icon size={20} />
                      </div>
                      <span className="text-[11px] font-mono-num text-[var(--cshop-text-muted)]">
                        #{String(index + 1).padStart(2, '0')}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-bold">
                        {isBn ? tool.nameBn : tool.nameEn}
                      </h3>
                      <p className="text-xs text-[var(--cshop-text-muted)] mt-0.5">
                        {isBn ? tool.nameEn : tool.nameBn}
                      </p>
                    </div>

                    <p className="text-sm text-[var(--cshop-text-muted)] leading-relaxed">
                      {isBn ? tool.descriptionBn : tool.descriptionEn}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[var(--cshop-border)] flex items-center justify-between gap-2 text-xs">
                    <span className="text-[var(--cshop-text-muted)]">
                      {isBn ? 'প্যাকেজ:' : 'Plans:'}{' '}
                      <strong className="text-[var(--cshop-text)] capitalize">
                        {tool.plansIncluded.join(', ')}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('register')}
                      className="text-[var(--cshop-blue)] font-semibold hover:underline cursor-pointer"
                    >
                      {isBn ? 'ব্যবহার করুন →' : 'Try Tool →'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 10 Template Categories & System Layouts */}
          <div className="p-6 sm:p-8 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Layers size={20} className="text-[var(--cshop-blue)]" />
                  {isBn ? '১০টি ক্যাটাগরির রেডি টেমপ্লেট লাইব্রেরি' : '10-Category Ready Template Library'}
                </h2>
                <p className="text-sm text-[var(--cshop-text-muted)] mt-1">
                  {isBn
                    ? 'সার্টিফিকেট, ভিজিটিং কার্ড, দলিল, সিভি ও পোস্টার টেমপ্লেটের পাশাপাশি দোকানের নিজস্ব টেমপ্লেট সেভ করা যায়।'
                    : 'Includes pre-configured Bangladeshi legal, ID, certificate, and studio print templates plus private per-shop custom templates.'}
                </p>
              </div>
              <span className="text-xs font-mono-num font-semibold text-[var(--cshop-blue)]">
                {DEFAULT_SYSTEM_TEMPLATES.length} Built-in Layouts
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {TEMPLATE_CATEGORIES.map((cat) => (
                <div
                  key={cat.key}
                  className="p-3.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] space-y-1"
                >
                  <p className="text-xs font-bold">{isBn ? cat.nameBn : cat.nameEn}</p>
                  <p className="text-[11px] text-[var(--cshop-text-muted)]">
                    {isBn ? cat.nameEn : cat.nameBn}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. WORKSPACE DETAIL PAGE */}
      {page === 'workspace' && (
        <div className="space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-8 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--cshop-blue)]">
                {isBn ? 'কাস্টমার ফাইল, অর্ডার ও বকেয়া খাতা' : 'Customer Workspace, Jobs & Counter Ledger'}
              </p>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                {isBn
                  ? 'প্রতিটি কাস্টমারের ছবি, স্বাক্ষর, কাজ ও হিসাব এক পেজে'
                  : 'One Searchable Workspace for Every Returning Customer'}
              </h1>
              <p className="text-sm sm:text-base text-[var(--cshop-text-muted)] leading-relaxed max-w-2xl">
                {isBn
                  ? 'পুরোনো গ্রাহক দোকানে ফিরে এলে নাম বা মোবাইল দিয়ে সার্চ করেই তাঁর আগের পাসপোর্ট ছবি, ৩০০×৮০ স্বাক্ষর, সিভি, দলিল এবং বকেয়া টাকার হিসাব সাথে সাথে বের করুন।'
                  : 'Stop digging through desktop folders. Every exported passport sheet, 300×80 signature, NID photocopy, CV, and Dolil attaches directly to the customer’s profile for instant one-tap reuse.'}
              </p>
            </div>
            <div className="lg:col-span-4 flex lg:justify-end">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[var(--cshop-orange)] hover:bg-[var(--cshop-orange-hover)] text-white text-sm font-semibold cursor-pointer"
              >
                <span>{isBn ? 'আপনার শপ ওয়ার্কস্পেস খুলুন' : 'Create Your Shop Workspace'}</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>

          {/* 4 Core Workspace Pillars */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-3">
              <div className="flex items-center gap-2.5 text-[var(--cshop-blue)]">
                <FolderSearch size={20} />
                <h2 className="text-lg font-bold text-[var(--cshop-text)]">
                  {isBn ? '১. কাস্টমার ফোল্ডার ও স্মার্ট সার্চ' : '1. Per-Customer File Vault & Smart Search'}
                </h2>
              </div>
              <ul className="space-y-2 text-sm text-[var(--cshop-text-muted)]">
                <li className="flex items-start gap-2">
                  <Check size={16} className="text-[var(--cshop-blue)] shrink-0 mt-0.5" />
                  <span>{isBn ? 'নাম, মোবাইল নম্বর বা কাজের ধরন দিয়ে ১ সেকেন্ডে খুঁজুন।' : 'Instant search by customer name, phone number, or past job title.'}</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check size={16} className="text-[var(--cshop-blue)] shrink-0 mt-0.5" />
                  <span>{isBn ? 'যেকোনো টুল থেকে সরাসরি কাস্টমারের প্রোফাইলে ফাইল সেভ করুন।' : 'Save outputs directly from Passport, Govt Photo, CV, PDF, and OCR tools.'}</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check size={16} className="text-[var(--cshop-blue)] shrink-0 mt-0.5" />
                  <span>{isBn ? 'পুরোনো ছবি বা সিভি এক ক্লিকে এডিটরে ওপেন করে প্রিন্ট দিন।' : 'Reopen any saved asset in the studio editor in one tap when the customer returns.'}</span>
                </li>
              </ul>
            </div>

            <div className="p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-3">
              <div className="flex items-center gap-2.5 text-[var(--cshop-blue)]">
                <Briefcase size={20} />
                <h2 className="text-lg font-bold text-[var(--cshop-text)]">
                  {isBn ? '২. ৫-ধাপের অর্ডার ও ডেলিভারি ট্র্যাকার' : '2. 5-Stage Counter Job Workflow'}
                </h2>
              </div>
              <ul className="space-y-2 text-sm text-[var(--cshop-text-muted)]">
                <li className="flex items-start gap-2">
                  <Check size={16} className="text-[var(--cshop-blue)] shrink-0 mt-0.5" />
                  <span>{isBn ? 'স্ট্যাটাস: Pending → In Progress → Ready → Delivered / Cancelled।' : 'Track status from Pending → In Progress → Ready → Delivered / Cancelled.'}</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check size={16} className="text-[var(--cshop-blue)] shrink-0 mt-0.5" />
                  <span>{isBn ? 'একই অর্ডারে একাধিক সার্ভিস যোগ করে মোট বিল, জমা ও বকেয়া হিসাব।' : 'Multi-line service billing with automatic total, paid, and remaining due calculation.'}</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check size={16} className="text-[var(--cshop-blue)] shrink-0 mt-0.5" />
                  <span>{isBn ? 'কাস্টমারকে রিসিট প্রিন্ট বা ইমেইলে পাঠানোর সুবিধা।' : 'Print counter slips or dispatch itemized email receipts cleanly.'}</span>
                </li>
              </ul>
            </div>

            <div className="p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-3">
              <div className="flex items-center gap-2.5 text-[var(--cshop-blue)]">
                <Receipt size={20} />
                <h2 className="text-lg font-bold text-[var(--cshop-text)]">
                  {isBn ? '৩. দৈনিক আয় ও বাকি খাতা (Ledger)' : '3. Daily Counter Cash & Due Ledger'}
                </h2>
              </div>
              <ul className="space-y-2 text-sm text-[var(--cshop-text-muted)]">
                <li className="flex items-start gap-2">
                  <Check size={16} className="text-[var(--cshop-blue)] shrink-0 mt-0.5" />
                  <span>{isBn ? 'আজকের মোট কাজ, নগদ আদায় ও মোট বকেয়া টাকার লাইভ ড্যাশবোর্ড।' : 'Live daily job count, collected cash total, and outstanding customer dues.'}</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check size={16} className="text-[var(--cshop-blue)] shrink-0 mt-0.5" />
                  <span>{isBn ? 'বকেয়া পরিশোধ আপডেট করলে কাস্টমার খাতা স্বয়ংক্রিয়ভাবে আপডেট হয়।' : 'Collecting partial or full dues automatically updates the customer’s running balance.'}</span>
                </li>
              </ul>
            </div>

            <div className="p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-3">
              <div className="flex items-center gap-2.5 text-[var(--cshop-blue)]">
                <Users size={20} />
                <h2 className="text-lg font-bold text-[var(--cshop-text)]">
                  {isBn ? '৪. শপ স্টাফ অ্যাকাউন্ট ও প্রাইভেসি' : '4. Multi-Staff Access & Shop Isolation'}
                </h2>
              </div>
              <ul className="space-y-2 text-sm text-[var(--cshop-text-muted)]">
                <li className="flex items-start gap-2">
                  <Check size={16} className="text-[var(--cshop-blue)] shrink-0 mt-0.5" />
                  <span>{isBn ? 'দোকান মালিক ভেরিফায়েড ইমেইলের মাধ্যমে স্টাফদের যোগ করতে পারেন।' : 'Shop owners invite verified staff emails directly from Profile & Shop Settings.'}</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check size={16} className="text-[var(--cshop-blue)] shrink-0 mt-0.5" />
                  <span>{isBn ? 'প্রতিটি দোকানের কাস্টমার ডেটা ও ফাইল সম্পূর্ণ আলাদা ও সুরক্ষিত।' : 'Strict multi-tenant isolation keeps every shop’s customer files private.'}</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Starter Services Rate Table */}
          <div className="p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-4">
            <div>
              <h2 className="text-lg font-bold">
                {isBn ? 'ডিফল্ট সার্ভিস ও রেট তালিকা (নতুন শপে অটো সেট হয়)' : 'Pre-Loaded Counter Service & Rate Catalog'}
              </h2>
              <p className="text-xs text-[var(--cshop-text-muted)] mt-0.5">
                {isBn
                  ? 'প্রতিটি নতুন শপের জন্য নিচের ৯টি রেট রেডি থাকে—দোকানের প্রয়োজন অনুযায়ী যেকোনো সময় পরিবর্তন বা নতুন সার্ভিস যোগ করা যায়।'
                  : 'Every new shop starts with these 9 customizable Bangladeshi counter services and prices:'}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {STARTER_SERVICES.map((svc) => (
                <div
                  key={svc.name}
                  className="p-3.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{svc.name}</p>
                    <p className="text-[11px] text-[var(--cshop-text-muted)]">per {svc.unit}</p>
                  </div>
                  <span className="font-mono-num text-sm font-bold text-[var(--cshop-blue)] shrink-0">
                    {settings.currency}
                    {svc.defaultPrice}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. PRICING DETAIL PAGE */}
      {page === 'pricing' && (
        <div className="space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--cshop-blue)]">
                {isBn ? 'লাইভ সাবস্ক্রিপশন ও পেমেন্ট তথ্য' : 'Plans, Quotas & Payment Guide'}
              </p>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                {isBn ? '৬ মাস ও ১ বছরের স্বচ্ছ প্যাকেজ' : 'Transparent 6-Month & 1-Year Pricing'}
              </h1>
              <p className="text-sm text-[var(--cshop-text-muted)]">
                {isBn
                  ? `সাইন-আপ করার সাথে সাথেই ${settings.trialDays} দিনের ফ্রি ট্রায়াল চালু হয়। এরপর bKash, Nagad, Upay বা Rocket-এ ম্যানুয়াল পেমেন্ট করে সাবস্ক্রিপশন অ্যাক্টিভ করুন।`
                  : `Start with a ${settings.trialDays}-day free trial (${settings.trialFeatureCap} runs per tool). Upgrade anytime via bKash, Nagad, Upay, or Rocket.`}
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] self-start">
              <button
                type="button"
                onClick={() => setBillingDuration('6m')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  billingDuration === '6m'
                    ? 'bg-[var(--cshop-blue)] text-white'
                    : 'text-[var(--cshop-text-muted)] hover:text-[var(--cshop-text)]'
                }`}
              >
                6 Months
              </button>
              <button
                type="button"
                onClick={() => setBillingDuration('1y')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  billingDuration === '1y'
                    ? 'bg-[var(--cshop-blue)] text-white'
                    : 'text-[var(--cshop-text-muted)] hover:text-[var(--cshop-text)]'
                }`}
              >
                1 Year (Save {activePlans[0]?.discountPercent ?? 15}%)
              </button>
            </div>
          </div>

          {/* Plan Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {activePlans.map((plan) => {
              const isPro = plan.id === 'pro';
              const price = billingDuration === '6m' ? plan.price6m : plan.price1y;
              const months = billingDuration === '6m' ? 6 : 12;
              const monthlyApprox = Math.round(price / months);
              const storageLabel =
                plan.maxStorageMb >= 1024
                  ? `${(plan.maxStorageMb / 1024).toFixed(0)} GB`
                  : `${plan.maxStorageMb} MB`;
              return (
                <div
                  key={plan.id}
                  className={`relative p-6 rounded-2xl border bg-[var(--cshop-surface)] flex flex-col justify-between gap-6 transition-all ${
                    isPro
                      ? 'border-[var(--cshop-blue)] ring-1 ring-[var(--cshop-blue)]/25 shadow-lg shadow-[var(--cshop-blue)]/5'
                      : 'border-[var(--cshop-border)] hover:border-[var(--cshop-blue)]/50 shadow-xs'
                  }`}
                >
                  <div className="space-y-5">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xl font-bold text-[var(--cshop-text)]">{plan.name}</h2>
                        {isPro ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-[var(--cshop-blue)] text-white text-[11px] font-semibold whitespace-nowrap">
                            {isBn ? 'সবচেয়ে জনপ্রিয়' : 'Most Popular'}
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-[var(--cshop-text-muted)] text-[11px] font-medium whitespace-nowrap">
                            {plan.id === 'business'
                              ? isBn
                                ? 'মাল্টি-কাউন্টার'
                                : 'Multi-Counter'
                              : isBn
                                ? 'শুরু করুন'
                                : 'Essential'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--cshop-text-muted)] leading-relaxed min-h-[32px]">
                        {plan.targetAudience}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-3xl font-bold tracking-tight tabular-nums text-[var(--cshop-text)]">
                            {settings.currency}
                            {price.toLocaleString()}
                          </span>
                          <span className="text-xs font-medium text-[var(--cshop-text-muted)]">
                            / {billingDuration === '6m' ? (isBn ? '৬ মাস' : '6 months') : isBn ? '১ বছর' : '1 year'}
                          </span>
                        </div>
                        {billingDuration === '1y' && plan.discountPercent > 0 && (
                          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                            {isBn ? `${plan.discountPercent}% সাশ্রয়` : `Save ${plan.discountPercent}%`}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--cshop-text-muted)] tabular-nums">
                        {isBn
                          ? `মাসিক প্রায় ${settings.currency}${monthlyApprox} · ${settings.trialDays} দিন ফ্রি ট্রায়াল`
                          : `~${settings.currency}${monthlyApprox}/mo · Includes ${settings.trialDays}-day free trial`}
                      </p>
                    </div>

                    <ul className="space-y-3 text-sm pt-1">
                      <li className="flex items-center justify-between gap-3 py-1 border-b border-[var(--cshop-border)]/60">
                        <span className="flex items-center gap-2 text-[var(--cshop-text-muted)]">
                          <Check size={15} className="text-[var(--cshop-blue)] shrink-0" />
                          <span>{isBn ? 'স্টাফ অ্যাকাউন্ট' : 'Staff accounts'}</span>
                        </span>
                        <span className="font-semibold tabular-nums text-[var(--cshop-text)]">
                          {plan.maxStaff}
                        </span>
                      </li>
                      <li className="flex items-center justify-between gap-3 py-1 border-b border-[var(--cshop-border)]/60">
                        <span className="flex items-center gap-2 text-[var(--cshop-text-muted)]">
                          <Check size={15} className="text-[var(--cshop-blue)] shrink-0" />
                          <span>{isBn ? 'কাস্টমার স্টোরেজ' : 'Workspace storage'}</span>
                        </span>
                        <span className="font-semibold tabular-nums text-[var(--cshop-text)]">
                          {storageLabel}
                        </span>
                      </li>
                      <li className="flex items-center justify-between gap-3 py-1 border-b border-[var(--cshop-border)]/60">
                        <span className="flex items-center gap-2 text-[var(--cshop-text-muted)]">
                          <Check size={15} className="text-[var(--cshop-blue)] shrink-0" />
                          <span>{isBn ? 'মাসিক অর্ডার' : 'Jobs / month'}</span>
                        </span>
                        <span className="font-semibold tabular-nums text-[var(--cshop-text)]">
                          {plan.maxJobsPerMonth < 0
                            ? isBn
                              ? 'আনলিমিটেড'
                              : 'Unlimited'
                            : plan.maxJobsPerMonth.toLocaleString()}
                        </span>
                      </li>
                      <li className="flex items-center justify-between gap-3 py-1 border-b border-[var(--cshop-border)]/60">
                        <span className="flex items-center gap-2 text-[var(--cshop-text-muted)]">
                          <Check size={15} className="text-[var(--cshop-blue)] shrink-0" />
                          <span>{isBn ? 'সেভড কাস্টমার' : 'Saved customers'}</span>
                        </span>
                        <span className="font-semibold tabular-nums text-[var(--cshop-text)]">
                          {plan.maxCustomers < 0
                            ? isBn
                              ? 'আনলিমিটেড'
                              : 'Unlimited'
                            : plan.maxCustomers.toLocaleString()}
                        </span>
                      </li>
                      <li className="flex items-center gap-2 text-xs text-[var(--cshop-text-muted)] pt-0.5">
                        <Check size={15} className="text-[var(--cshop-blue)] shrink-0" />
                        <span>{plan.supportLevel || 'WhatsApp & Email Support'}</span>
                      </li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className={`w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                      isPro
                        ? 'bg-[var(--cshop-orange)] hover:bg-[var(--cshop-orange-hover)] text-white shadow-xs'
                        : 'border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] hover:bg-[var(--cshop-blue)] hover:border-[var(--cshop-blue)] hover:text-white text-[var(--cshop-text)]'
                    }`}
                  >
                    <span>
                      {isBn
                        ? `${settings.trialDays} দিনের ফ্রি ট্রায়াল শুরু করুন`
                        : `Start ${settings.trialDays}-Day Free Trial`}
                    </span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Full Plan Comparison Matrix */}
          <div className="rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] overflow-hidden">
            <div className="p-5 border-b border-[var(--cshop-border)]">
              <h2 className="text-lg font-bold">
                {isBn ? 'বিস্তারিত ফিচার তুলনা' : 'Complete Plan & Tool Comparison'}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs text-[var(--cshop-text-muted)]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Feature / Tool</th>
                    {activePlans.map((p) => (
                      <th key={p.id} className="py-3 px-4 font-semibold text-center">
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--cshop-border)]">
                  {[
                    ['Passport, NID, A4 Doc & Govt 300×300 Photo/Sig', ['starter', 'pro', 'business']],
                    ['CV Builder & Ready-Made Dolil / Prottoyon', ['starter', 'pro', 'business']],
                    ['Bulk Image Resize, KB Compress & Format Convert', ['starter', 'pro', 'business']],
                    ['Bijoy–Unicode Text & Word (.docx) Converter', ['pro', 'business']],
                    ['7-in-1 PDF Suite (Merge, Split, Compress, Page #)', ['pro', 'business']],
                    ['Handwriting & Document OCR', ['pro', 'business']],
                    ['AI Doc Analyst, Design Generator & Live Translate', ['pro', 'business']],
                    ['Customer File Workspace & Due Ledger', ['starter', 'pro', 'business']],
                  ].map(([label, included]) => (
                    <tr key={String(label)}>
                      <td className="py-3 px-4 font-medium">{label}</td>
                      {activePlans.map((p) => {
                        const ok = (included as string[]).includes(p.id);
                        return (
                          <td key={p.id} className="py-3 px-4 text-center">
                            {ok ? (
                              <CheckCircle2 size={16} className="inline text-emerald-500" />
                            ) : (
                              <Lock size={14} className="inline text-[var(--cshop-text-muted)] opacity-50" />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Payment Methods Breakdown */}
          <div className="p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-4">
            <div className="flex items-center gap-2">
              <Wallet size={20} className="text-[var(--cshop-blue)]" />
              <h2 className="text-lg font-bold">
                {isBn ? 'ম্যানুয়াল মোবাইল ব্যাংকিং পেমেন্ট নির্দেশিকা' : 'Accepted Manual Payment Channels'}
              </h2>
            </div>
            <p className="text-xs text-[var(--cshop-text-muted)]">
              {isBn
                ? 'অ্যাকাউন্টের Subscription পেজ থেকে আপনার পছন্দের প্ল্যান বেছে নিয়ে Send Money করে Sender Number ও TrxID সাবমিট করুন।'
                : 'Inside your dashboard Billing tab, choose your plan duration, Send Money to any enabled wallet below, and submit your TrxID.'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {DEFAULT_PAYMENT_METHODS.map((pm) => (
                <div
                  key={pm.id}
                  className="p-4 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">{pm.name}</span>
                    <CreditCard size={15} className="text-[var(--cshop-blue)]" />
                  </div>
                  <p className="text-xs text-[var(--cshop-text-muted)] leading-relaxed">
                    {pm.instructions}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. SUPPORT DETAIL PAGE */}
      {page === 'support' && (
        <div className="space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-8 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--cshop-blue)]">
                {isBn ? 'কাউন্টার সাপোর্ট ও ব্যবহার নির্দেশিকা' : 'Support Center, Onboarding & FAQ'}
              </p>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                {isBn ? 'সাহায্য, গাইড ও সরাসরি যোগাযোগ' : 'We Help You Set Up Your Counter Fast'}
              </h1>
              <p className="text-sm sm:text-base text-[var(--cshop-text-muted)] leading-relaxed max-w-2xl">
                {isBn
                  ? 'নতুন অ্যাকাউন্ট সেটআপ, পেমেন্ট ভেরিফিকেশন, স্টাফ অ্যাক্সেস বা প্রিন্টার লেআউট সংক্রান্ত যেকোনো সহায়তার জন্য নিচের মাধ্যমে যোগাযোগ করুন।'
                  : 'Need help verifying a payment, setting up 300 DPI passport printing, inviting counter staff, or configuring shop rates? Reach OpenIntelix support directly.'}
              </p>
            </div>
            <div className="lg:col-span-4 flex lg:justify-end">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[var(--cshop-orange)] hover:bg-[var(--cshop-orange-hover)] text-white text-sm font-semibold cursor-pointer"
              >
                <span>{isBn ? 'অ্যাকাউন্টে প্রবেশ করুন' : 'Sign In to Dashboard'}</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>

          {/* Direct Contact Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                <MessageCircle size={20} />
              </div>
              <h2 className="text-base font-bold">WhatsApp Counter Desk</h2>
              <p className="text-sm font-mono-num font-semibold text-[var(--cshop-text)]">
                {settings.supportWhatsapp || '+880 1700-000000'}
              </p>
              <p className="text-xs text-[var(--cshop-text-muted)]">
                {isBn ? 'পেমেন্ট ভেরিফিকেশন ও দ্রুত সাপোর্টের জন্য (সকাল ৯টা – রাত ১০টা)।' : 'Fast assistance for payment verification and counter setup (9 AM – 10 PM BST).'}
              </p>
            </div>

            <div className="p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-[var(--cshop-blue-soft)] text-[var(--cshop-blue)] flex items-center justify-center">
                <Mail size={20} />
              </div>
              <h2 className="text-base font-bold">Email Support</h2>
              <p className="text-sm font-semibold text-[var(--cshop-text)]">
                {settings.supportEmail || 'support@cshop.studio'}
              </p>
              <p className="text-xs text-[var(--cshop-text-muted)]">
                {isBn ? 'অ্যাকাউন্ট রিকভারি, বিলিং বা কাস্টম টেমপ্লেট অনুরোধের জন্য।' : 'For account recovery, billing queries, and custom template requests.'}
              </p>
            </div>

            <div className="p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-[var(--cshop-orange)]/10 text-[var(--cshop-orange)] flex items-center justify-center">
                <ShieldCheck size={20} />
              </div>
              <h2 className="text-base font-bold">OpenIntelix Official</h2>
              <p className="text-sm font-semibold text-[var(--cshop-text)]">@openIntelix</p>
              <p className="text-xs text-[var(--cshop-text-muted)]">
                {isBn ? 'সিস্টেম আপডেট ও নতুন স্টুডিও টুলস রিলিজ জানতে।' : 'Product updates, new studio template packs, and service announcements.'}
              </p>
            </div>
          </div>

          {/* 4-Step Setup Guide */}
          <div className="p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-5">
            <h2 className="text-lg font-bold">
              {isBn ? '৪ ধাপে দোকান চালু করার গাইড' : '4-Step Quick Counter Setup'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                [
                  '01',
                  isBn ? 'রেজিস্টার করুন' : 'Create Shop Account',
                  isBn
                    ? `ইমেইল বা Google দিয়ে রেজিস্ট্রেশন করলেই ${settings.trialDays} দিনের ফ্রি ট্রায়াল চালু হয়।`
                    : `Register with Email/Password, Email Link, or Google for an instant ${settings.trialDays}-day trial.`,
                ],
                [
                  '02',
                  isBn ? 'দোকানের রেট ও স্টাফ সেট করুন' : 'Configure Rates & Staff',
                  isBn
                    ? 'Profile থেকে দোকানের নাম, ঠিকানা, সার্ভিস মূল্য ও স্টাফদের ইমেইল যোগ করুন।'
                    : 'Set your shop name, default service rates, and invite counter staff emails.',
                ],
                [
                  '03',
                  isBn ? 'টুলস ও কাস্টমার সেভ' : 'Process & Save Files',
                  isBn
                    ? 'পাসপোর্ট, NID, সিভি বা সরকারি ছবি বানিয়ে সরাসরি কাস্টমারের প্রোফাইলে সেভ করুন।'
                    : 'Export Passport grids, 300×300 photos, CVs, and PDFs straight into customer folders.',
                ],
                [
                  '04',
                  isBn ? 'প্যাকেজ অ্যাক্টিভ করুন' : 'Upgrade Anytime',
                  isBn
                    ? 'ট্রায়াল শেষে bKash/Nagad/Upay/Rocket-এ TrxID সাবমিট করে ৬ মাস বা ১ বছর চালু করুন।'
                    : 'Submit a bKash, Nagad, Upay, or Rocket TrxID from Billing to unlock 6m or 1y.',
                ],
              ].map(([num, title, desc]) => (
                <div
                  key={num}
                  className="p-4 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] space-y-2"
                >
                  <span className="text-xs font-mono-num font-bold text-[var(--cshop-blue)]">
                    STEP {num}
                  </span>
                  <h3 className="text-sm font-bold">{title}</h3>
                  <p className="text-xs text-[var(--cshop-text-muted)] leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Detailed FAQ */}
          <div className="space-y-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <HelpCircle size={19} className="text-[var(--cshop-blue)]" />
              {isBn ? 'সচরাচর জিজ্ঞাসিত প্রশ্ন (FAQ)' : 'Frequently Asked Questions'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                [
                  isBn ? 'ছবি ও PDF প্রসেসিং কি স্লো নেটে কাজ করে?' : 'Do Passport, NID & PDF tools work on slow internet?',
                  isBn
                    ? 'হ্যাঁ। ছবি ক্রপ, KB কম্প্রেশন, পিন/গ্রিড লেআউট, ZIP তৈরি, বিজয় কনভার্শন ও PDF মার্জ-স্প্লিট আপনার ব্রাউজারেই প্রসেস হয়।'
                    : 'Yes. Passport grids, NID cards, 300×300 compression, ZIP packaging, Bijoy conversion, and PDF tools run locally in your browser.',
                ],
                [
                  isBn ? 'সরকারি চাকরির ৩০০×৩০০ ছবি ও ৩০০×৮০ স্বাক্ষর কি অটো KB-তে নামে?' : 'Does Govt Photo & Signature hit exact dimensions and KB limits?',
                  isBn
                    ? 'হ্যাঁ। টুলটি স্বয়ংক্রিয়ভাবে ৩০০×৩০০ (১০০ KB-এর নিচে) ও ৩০০×৮০ স্বাক্ষর (৬০ KB-এর নিচে, সাদা ব্যাকগ্রাউন্ড সহ) করে ZIP দেয়।'
                    : 'Yes. It crops exact 300×300 photos (<100 KB) and 300×80 signatures (<60 KB with white cleanup), ready individually or as a bulk ZIP.',
                ],
                [
                  isBn ? 'ভেরিফিকেশন ইমেইল বা পাসওয়ার্ড রিসেট না পেলে কী করব?' : 'What if I miss my verification or password reset email?',
                  isBn
                    ? 'স্প্যাম ফোল্ডার চেক করুন, অথবা Profile Settings থেকে "Resend Verification Email" বা Login থেকে "Forgot password?" ব্যবহার করুন।'
                    : 'Check your Spam/Promotions folder, use "Forgot password?" on the Sign In modal, or click "Resend Verification Email" inside Profile Settings.',
                ],
                [
                  isBn ? 'অন্য দোকানের মানুষ কি আমার কাস্টমার ফাইল দেখতে পারবে?' : 'Is my shop customer data isolated from other shops?',
                  isBn
                    ? 'না। প্রতিটি শপের ডেটা আলাদা tenant হিসেবে Firestore সিকিউরিটি রুলস দিয়ে সুরক্ষিত; কেবল আপনার শপের মালিক ও স্টাফ দেখতে পারবেন।'
                    : 'Never. Every shop is isolated by Firestore security rules so only your shop owner and verified staff can access your customers and files.',
                ],
              ].map(([q, a]) => (
                <div
                  key={q}
                  className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-1.5"
                >
                  <h3 className="text-sm font-bold flex items-start gap-2">
                    <Sparkles size={15} className="text-[var(--cshop-blue)] shrink-0 mt-0.5" />
                    <span>{q}</span>
                  </h3>
                  <p className="text-xs text-[var(--cshop-text-muted)] leading-relaxed pl-6">{a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
