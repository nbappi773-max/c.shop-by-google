import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  Eye,
  EyeOff,
  FileText,
  FolderSearch,
  Layers,
  Lock,
  Mail,
  Menu,
  Moon,
  Printer,
  Smartphone,
  Sparkles,
  Store,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { GlobalSettings, Language, Plan, ThemePreference } from '../types/cshop';
import { applyThemePreference } from '../lib/theme';
import { CshopLogo } from './CshopLogo';
import { LandingDetailPageId, LandingDetailPages } from './LandingDetailPages';

export interface ManualRegisterInput {
  name: string;
  shopName: string;
  mobile: string;
  email: string;
  password: string;
}

interface LandingPageProps {
  plans: Plan[];
  settings: GlobalSettings;
  language: Language;
  setLanguage: (lang: Language) => void;
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
  onGoogleSignIn: () => Promise<void>;
  onManualLogin: (email: string, password: string) => Promise<void>;
  onManualRegister: (input: ManualRegisterInput) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onSendEmailLink: (email: string) => Promise<void>;
  onCompleteEmailLink: (email: string) => Promise<void>;
  pendingEmailLinkCompletion: boolean;
  onCancelEmailLinkCompletion: () => void;
  signingIn: boolean;
  authError: string | null;
  onClearAuthError: () => void;
}

type AuthModalMode = 'login' | 'register' | 'email_link' | 'reset';

export const LandingPage: React.FC<LandingPageProps> = ({
  plans,
  settings,
  language,
  setLanguage,
  theme,
  setTheme,
  onGoogleSignIn,
  onManualLogin,
  onManualRegister,
  onResetPassword,
  onSendEmailLink,
  onCompleteEmailLink,
  pendingEmailLinkCompletion,
  onCancelEmailLinkCompletion,
  signingIn,
  authError,
  onClearAuthError,
}) => {
  const [duration, setDuration] = useState<'6m' | '1y'>('6m');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [activePage, setActivePage] = useState<'home' | LandingDetailPageId>(() => {
    if (typeof window === 'undefined') return 'home';
    const hash = window.location.hash.replace('#', '');
    if (hash === 'tools' || hash === 'workspace' || hash === 'pricing' || hash === 'support') {
      return hash;
    }
    return 'home';
  });

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthModalMode>('login');
  const [showPassword, setShowPassword] = useState(false);

  const [fullName, setFullName] = useState('');
  const [shopName, setShopName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [statusSuccessMsg, setStatusSuccessMsg] = useState<string | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (pendingEmailLinkCompletion) {
      setAuthMode('email_link');
      setAuthModalOpen(true);
    }
  }, [pendingEmailLinkCompletion]);

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace('#', '');
      if (hash === 'tools' || hash === 'workspace' || hash === 'pricing' || hash === 'support') {
        setActivePage(hash);
      } else if (!hash || hash === 'top') {
        setActivePage('home');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateToPage = (target: 'home' | LandingDetailPageId) => {
    setActivePage(target);
    setMobileMenuOpen(false);
    if (typeof window !== 'undefined') {
      if (target === 'home') {
        window.history.pushState(null, '', window.location.pathname);
      } else {
        window.history.pushState(null, '', `#${target}`);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openAuthModal = (mode: AuthModalMode) => {
    setMobileMenuOpen(false);
    setAuthMode(mode);
    setLocalError(null);
    setStatusSuccessMsg(null);
    onClearAuthError();
    setAuthModalOpen(true);
  };

  const toggleQuickTheme = () => {
    const next: ThemePreference = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyThemePreference(next);
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setStatusSuccessMsg(null);
    onClearAuthError();

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setLocalError(language === 'bn' ? 'ইমেইল লিখুন।' : 'Please enter your email address.');
      return;
    }

    if (authMode === 'email_link') {
      if (pendingEmailLinkCompletion) {
        await onCompleteEmailLink(trimmedEmail);
        return;
      }
      try {
        await onSendEmailLink(trimmedEmail);
        setStatusSuccessMsg(
          language === 'bn'
            ? 'পাসওয়ার্ড ছাড়া লগইনের লিংক আপনার ইমেইলে পাঠানো হয়েছে। ওই লিংকে ক্লিক করুন।'
            : 'Sign-in link sent! Open the link in your email inbox (check spam too) to sign in automatically.'
        );
      } catch {
        // Handled via authError prop
      }
      return;
    }

    if (authMode === 'reset') {
      try {
        await onResetPassword(trimmedEmail);
        setStatusSuccessMsg(
          language === 'bn'
            ? 'পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে (স্প্যাম ফোল্ডারও দেখুন)।'
            : 'Password reset link sent to your email. Please check your inbox and spam folder.'
        );
      } catch {
        // Handled via authError prop
      }
      return;
    }

    if (authMode === 'login') {
      if (!password) {
        setLocalError(language === 'bn' ? 'পাসওয়ার্ড লিখুন।' : 'Please enter your password.');
        return;
      }
      await onManualLogin(trimmedEmail, password);
      return;
    }

    if (!fullName.trim()) {
      setLocalError(language === 'bn' ? 'আপনার পুরো নাম লিখুন।' : 'Please enter your full name.');
      return;
    }
    if (!shopName.trim()) {
      setLocalError(language === 'bn' ? 'দোকানের নাম লিখুন।' : 'Please enter your shop or studio name.');
      return;
    }
    if (password.length < 6) {
      setLocalError(
        language === 'bn'
          ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
          : 'Password must be at least 6 characters.'
      );
      return;
    }
    if (password !== confirmPassword) {
      setLocalError(
        language === 'bn' ? 'দুইবারের পাসওয়ার্ড মেলেনি।' : 'Passwords do not match.'
      );
      return;
    }

    await onManualRegister({
      name: fullName.trim(),
      shopName: shopName.trim(),
      mobile: mobile.trim(),
      email: trimmedEmail,
      password,
    });
  };

  const displayError = localError || authError;

  return (
    <div className="min-h-screen bg-[var(--cshop-canvas)] text-[var(--cshop-text)]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header
        className={`fixed top-0 inset-x-0 z-40 border-b border-[var(--cshop-border)] bg-[var(--cshop-canvas)]/95 backdrop-blur-md transition-shadow ${
          isScrolled ? 'shadow-sm' : ''
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Mobile menu button + single-line Brand wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={language === 'bn' ? 'মেনু খুলুন' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-[var(--cshop-text)] hover:border-[var(--cshop-blue)] transition-colors cursor-pointer shrink-0"
            >
              <Menu size={18} />
            </button>
            <button
              type="button"
              onClick={() => navigateToPage('home')}
              className="inline-flex items-center whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="C.shop Home"
            >
              <CshopLogo theme={theme} size="md" />
            </button>
          </div>

          {/* Zone 2: 4 concise single-line nav links opening dedicated detail pages */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--cshop-text-muted)]">
            <button
              type="button"
              onClick={() => navigateToPage('tools')}
              className={`hover:text-[var(--cshop-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === 'tools' ? 'text-[var(--cshop-blue)] font-semibold' : ''
              }`}
            >
              {language === 'bn' ? 'টুলস' : 'Studio Tools'}
            </button>
            <button
              type="button"
              onClick={() => navigateToPage('workspace')}
              className={`hover:text-[var(--cshop-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === 'workspace' ? 'text-[var(--cshop-blue)] font-semibold' : ''
              }`}
            >
              {language === 'bn' ? 'কাস্টমার ফাইল' : 'Workspace'}
            </button>
            <button
              type="button"
              onClick={() => navigateToPage('pricing')}
              className={`hover:text-[var(--cshop-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === 'pricing' ? 'text-[var(--cshop-blue)] font-semibold' : ''
              }`}
            >
              {language === 'bn' ? 'প্যাকেজ' : 'Pricing'}
            </button>
            <button
              type="button"
              onClick={() => navigateToPage('support')}
              className={`hover:text-[var(--cshop-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePage === 'support' ? 'text-[var(--cshop-blue)] font-semibold' : ''
              }`}
            >
              {language === 'bn' ? 'সাহায্য' : 'Support'}
            </button>
          </nav>

          {/* Zone 3: Desktop Theme Toggle + Primary Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label="Toggle Light/Dark theme"
              className="hidden md:inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-[var(--cshop-text)] hover:border-[var(--cshop-blue)] transition-colors cursor-pointer shrink-0"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              disabled={signingIn}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl bg-[var(--cshop-orange)] hover:bg-[var(--cshop-orange-hover)] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <span>
                {signingIn
                  ? language === 'bn'
                    ? 'অপেক্ষা করুন...'
                    : 'Signing in...'
                  : language === 'bn'
                    ? 'সাইন ইন'
                    : 'Sign In'}
              </span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Left Navigation Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={language === 'bn' ? 'মোবাইল নেভিগেশন মেনু' : 'Mobile navigation menu'}
        >
          <aside className="w-72 max-w-[85vw] h-full bg-[var(--cshop-surface)] border-r border-[var(--cshop-border)] p-5 flex flex-col justify-between shadow-2xl">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-[var(--cshop-border)]">
                <button
                  type="button"
                  onClick={() => navigateToPage('home')}
                  className="inline-flex items-center cursor-pointer"
                  aria-label="C.shop Home"
                >
                  <CshopLogo theme={theme} size="md" />
                </button>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label={language === 'bn' ? 'মেনু বন্ধ করুন' : 'Close menu'}
                  className="w-9 h-9 rounded-lg border border-[var(--cshop-border)] flex items-center justify-center text-[var(--cshop-text-muted)] hover:text-[var(--cshop-text)] cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <nav className="flex flex-col gap-1.5">
                {(
                  [
                    { id: 'home', labelBn: 'হোম', labelEn: 'Home' },
                    { id: 'tools', labelBn: 'টুলস', labelEn: 'Studio Tools' },
                    { id: 'workspace', labelBn: 'কাস্টমার ফাইল', labelEn: 'Workspace' },
                    { id: 'pricing', labelBn: 'প্যাকেজ', labelEn: 'Pricing' },
                    { id: 'support', labelBn: 'সাহায্য', labelEn: 'Support' },
                  ] as const
                ).map((item) => {
                  const isActive = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateToPage(item.id)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[var(--cshop-blue-soft)] text-[var(--cshop-blue)] font-semibold'
                          : 'text-[var(--cshop-text)] hover:bg-[var(--cshop-canvas)]'
                      }`}
                    >
                      {language === 'bn' ? item.labelBn : item.labelEn}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-3 pt-4 border-t border-[var(--cshop-border)]">
              <button
                type="button"
                onClick={toggleQuickTheme}
                aria-label="Toggle Light/Dark theme"
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm font-medium text-[var(--cshop-text)] hover:border-[var(--cshop-blue)] transition-colors cursor-pointer"
              >
                <span>
                  {language === 'bn'
                    ? theme === 'dark'
                      ? 'লাইট মোড'
                      : 'ডার্ক মোড'
                    : theme === 'dark'
                      ? 'Light Mode'
                      : 'Dark Mode'}
                </span>
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>

              <button
                type="button"
                onClick={() => openAuthModal('login')}
                disabled={signingIn}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-[var(--cshop-orange)] hover:bg-[var(--cshop-orange-hover)] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <span>
                  {signingIn
                    ? language === 'bn'
                      ? 'অপেক্ষা করুন...'
                      : 'Signing in...'
                    : language === 'bn'
                      ? 'লগইন / রেজিস্টার'
                      : 'Sign In / Register'}
                </span>
                <ArrowRight size={16} />
              </button>
            </div>
          </aside>
          <button
            type="button"
            aria-label={language === 'bn' ? 'মেনু বন্ধ করুন' : 'Close menu backdrop'}
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-black/60 backdrop-blur-xs"
          />
        </div>
      )}

      <main id="top" className="pt-16">
        {activePage !== 'home' ? (
          <LandingDetailPages
            page={activePage}
            plans={plans}
            settings={settings}
            language={language}
            onBackHome={() => navigateToPage('home')}
            onNavigate={(nextPage) => navigateToPage(nextPage)}
            onOpenAuth={(mode) => openAuthModal(mode)}
          />
        ) : (
          <>
        {/* Hero Split */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-16 lg:pt-16 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[var(--cshop-text-muted)]">
                  <span>OpenIntelix Studio Platform</span>
                  <span aria-hidden="true">·</span>
                  <span>Bangla &amp; English</span>
                  <span aria-hidden="true">·</span>
                  <span>Mobile-First Counter Suite</span>
                </div>

                <h1 className="text-[clamp(2.15rem,4vw,3.5rem)] leading-[1.1] font-extrabold tracking-tight text-balance">
                  {language === 'bn'
                    ? 'একই কাউন্টার থেকে ফটোকপি, ছবি ও প্রিন্ট স্টুডিও পরিচালনা করুন'
                    : 'Run your photocopy, print, and photo studio from one counter'}
                </h1>

                <p className="text-base sm:text-lg text-[var(--cshop-text-muted)] leading-relaxed max-w-xl">
                  {language === 'bn'
                    ? 'পাসপোর্ট শিট, এনআইডি লেআউট, সিভি, দলিল, সরকারি চাকরির ছবি-স্বাক্ষর, বিজয়–ইউনিকোড ও ৭টি PDF টুলস — সাথে প্রতিটি কাস্টমারের কাজ আলাদা ওয়ার্কস্পেসে সেভ রাখুন।'
                    : 'Passport photo sheets, NID layouts, CVs, ready-made deeds, government 300×300 photo & signature batches, Bijoy–Unicode Word conversion, and 7 PDF tools — with every returning customer’s files saved on one searchable page.'}
                </p>

                {authError && !authModalOpen && (
                  <div className="p-3.5 rounded-xl border border-red-500/40 bg-red-500/10 text-sm text-red-600 dark:text-red-300">
                    {authError}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {/* Primary Manual Registration CTA */}
                  <button
                    type="button"
                    onClick={() => openAuthModal('register')}
                    disabled={signingIn}
                    className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-[var(--cshop-orange)] hover:bg-[var(--cshop-orange-hover)] text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Store size={17} />
                    <span className="whitespace-nowrap">
                      {language === 'bn'
                        ? `নতুন শপ অ্যাকাউন্ট (${settings.trialDays} দিন ফ্রি)`
                        : `Create Shop Account · ${settings.trialDays}-Day Free Trial`}
                    </span>
                  </button>

                  {/* Manual Email Login CTA */}
                  <button
                    type="button"
                    onClick={() => openAuthModal('login')}
                    disabled={signingIn}
                    className="inline-flex items-center gap-2 px-4 py-3 min-h-[48px] rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] hover:border-[var(--cshop-blue)] text-[var(--cshop-text)] font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Mail size={16} className="text-[var(--cshop-blue)]" />
                    <span className="whitespace-nowrap">
                      {language === 'bn' ? 'ইমেইল দিয়ে লগইন' : 'Email Sign In'}
                    </span>
                  </button>

                  {/* Official Google Sign-In CTA */}
                  <button
                    type="button"
                    onClick={onGoogleSignIn}
                    disabled={signingIn}
                    className="inline-flex items-center gap-2.5 px-4 py-3 min-h-[48px] rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] hover:border-[var(--cshop-blue)] text-[var(--cshop-text)] font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 48 48" className="w-4 h-4">
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                      </svg>
                    </span>
                    <span className="whitespace-nowrap">
                      {language === 'bn' ? 'Google লগইন' : 'Google'}
                    </span>
                  </button>
                </div>
              </div>

              <p className="text-xs text-[var(--cshop-text-muted)] pt-2">
                {language === 'bn'
                  ? `ট্রায়ালে প্রতিটি ফিচার ${settings.trialFeatureCap} বার ব্যবহার করা যাবে। পেমেন্ট bKash, Nagad, Upay ও Rocket-এ।`
                  : `Includes ${settings.trialFeatureCap} completed exports per tool during trial. Manual bKash, Nagad, Upay & Rocket verification.`}
              </p>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-2xl overflow-hidden border border-[var(--cshop-border)] bg-[var(--cshop-surface)] min-h-[300px] lg:min-h-[420px] flex">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_studio_counter_1796715880812.jpg"
                    alt="C.shop photocopy and photo studio counter desk with passport sheets"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[var(--cshop-blue-soft)] to-transparent">
                    <Printer size={40} className="text-[var(--cshop-blue)] mb-3" />
                    <p className="font-semibold">C.shop Counter Suite</p>
                    <p className="text-sm text-[var(--cshop-text-muted)]">
                      Print-ready passport sheets, IDs, CVs, and customer workspace
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4-Column Outcome Strip Below Hero Split */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-[var(--cshop-border)] pt-8">
            <div>
              <p className="text-2xl font-bold font-mono-num text-[var(--cshop-blue)]">
                {settings.trialDays} Days
              </p>
              <p className="text-sm text-[var(--cshop-text-muted)]">
                Instant activation free trial, {settings.trialFeatureCap} runs per tool
              </p>
            </div>
            <div>
              <p className="text-2xl font-bold font-mono-num text-[var(--cshop-text)]">16+ Tools</p>
              <p className="text-sm text-[var(--cshop-text-muted)]">
                Passport, NID, CV, Dolil, Bijoy, 7 PDF tools &amp; Bulk ZIP
              </p>
            </div>
            <div>
              <p className="text-2xl font-bold font-mono-num text-[var(--cshop-text)]">300 DPI</p>
              <p className="text-sm text-[var(--cshop-text-muted)]">
                Print-ready white-sheet A4/4R PDFs &amp; 300×300 govt exports
              </p>
            </div>
            <div>
              <p className="text-2xl font-bold font-mono-num text-[var(--cshop-text)]">1 Page</p>
              <p className="text-sm text-[var(--cshop-text-muted)]">
                Per-customer workspace saving photos, signatures &amp; dues
              </p>
            </div>
          </div>
        </section>

        {/* Capabilities Bento */}
        <section id="capabilities" className="border-t border-[var(--cshop-border)] bg-[var(--cshop-surface)] py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                {language === 'bn'
                  ? 'দৈনন্দিন ফটোকপি ও স্টুডিও কাজের সব টুলস এক জায়গায়'
                  : 'Built for counter speed on Android phones and shop desktops'}
              </h2>
              <p className="text-[var(--cshop-text-muted)]">
                {language === 'bn'
                  ? 'ছবি ও ফাইল ব্রাউজারেই প্রসেস হয়, তাই স্লো নেটওয়ার্কেও দ্রুত কাজ হয়।'
                  : 'Image layout, cropping, KB compression, and OCR run locally in the browser so your counter never stalls on slow 4G connections.'}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="md:col-span-2 p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] space-y-3">
                <div className="flex items-center gap-3 text-[var(--cshop-blue)]">
                  <Camera size={22} />
                  <h3 className="text-lg font-semibold text-[var(--cshop-text)]">
                    01. Photo, NID &amp; Government Application Suite
                  </h3>
                </div>
                <p className="text-sm text-[var(--cshop-text-muted)] leading-relaxed">
                  Guided Bangladeshi passport &amp; stamp ratio cropping onto A4/4R grids with cut marks,
                  front-and-back NID photocopying onto a single A4 page, and bulk 300×300 photo + 300×80
                  signature KB compression exported as one clean ZIP.
                </p>
              </div>

              <div className="p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] space-y-3">
                <div className="flex items-center gap-3 text-[var(--cshop-blue)]">
                  <FileText size={22} />
                  <h3 className="text-lg font-semibold text-[var(--cshop-text)]">
                    02. CVs, Dolil &amp; 7 PDF Tools
                  </h3>
                </div>
                <p className="text-sm text-[var(--cshop-text-muted)] leading-relaxed">
                  4+ CV templates, fill-and-print Dolil/Abedon/Prottoyon Potro forms, bidirectional
                  Bijoy–Unicode Word conversion, and merge, split, reorder, compress, and page-number PDF utilities.
                </p>
              </div>

              <div id="workspace" className="p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] space-y-3">
                <div className="flex items-center gap-3 text-[var(--cshop-blue)]">
                  <FolderSearch size={22} />
                  <h3 className="text-lg font-semibold text-[var(--cshop-text)]">
                    03. Customer Workspace &amp; Smart Match
                  </h3>
                </div>
                <p className="text-sm text-[var(--cshop-text-muted)] leading-relaxed">
                  Search any returning customer by name, mobile, or semantic vector match to reuse their
                  saved photo, signature, CVs, and dues in one tap.
                </p>
              </div>

              <div className="p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] space-y-3">
                <div className="flex items-center gap-3 text-[var(--cshop-blue)]">
                  <Layers size={22} />
                  <h3 className="text-lg font-semibold text-[var(--cshop-text)]">
                    04. 10-Category Template Library
                  </h3>
                </div>
                <p className="text-sm text-[var(--cshop-text-muted)] leading-relaxed">
                  Ready-made certificates, business cards, banners, invitations, and legal layouts, plus
                  private custom templates saved per shop.
                </p>
              </div>

              <div className="p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] space-y-3">
                <div className="flex items-center gap-3 text-[var(--cshop-blue)]">
                  <Smartphone size={22} />
                  <h3 className="text-lg font-semibold text-[var(--cshop-text)]">
                    05. Counter Billing, Email &amp; Live Voice
                  </h3>
                </div>
                <p className="text-sm text-[var(--cshop-text-muted)] leading-relaxed">
                  Track job statuses (Pending to Delivered), shop dues, daily totals, send customer receipts,
                  and bridge languages live at the counter.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Live Pricing Section */}
        <section id="pricing" className="py-16 max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                {language === 'bn' ? 'সহজ ও সাশ্রয়ী প্যাকেজ' : 'Transparent 6-Month & 1-Year Plans'}
              </h2>
              <p className="text-sm text-[var(--cshop-text-muted)]">
                {language === 'bn'
                  ? 'কোনো মাসিক ঝামেলা নেই। bKash, Nagad, Upay বা Rocket-এ ম্যানুয়াল পেমেন্টে সরাসরি অ্যাকাউন্ট সক্রিয় হয়।'
                  : 'Live prices managed in Admin. Pay manually via bKash, Nagad, Upay, or Rocket after your free trial.'}
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] self-start">
              <button
                type="button"
                onClick={() => setDuration('6m')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  duration === '6m'
                    ? 'bg-[var(--cshop-blue)] text-white'
                    : 'text-[var(--cshop-text-muted)] hover:text-[var(--cshop-text)]'
                }`}
              >
                6 Months
              </button>
              <button
                type="button"
                onClick={() => setDuration('1y')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  duration === '1y'
                    ? 'bg-[var(--cshop-blue)] text-white'
                    : 'text-[var(--cshop-text-muted)] hover:text-[var(--cshop-text)]'
                }`}
              >
                1 Year (Save {plans[0]?.discountPercent ?? 15}%)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {plans
              .filter((p) => p.active)
              .map((plan) => {
                const isPro = plan.id === 'pro';
                const price = duration === '6m' ? plan.price6m : plan.price1y;
                const months = duration === '6m' ? 6 : 12;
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
                          <h3 className="text-xl font-bold text-[var(--cshop-text)]">{plan.name}</h3>
                          {isPro ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-[var(--cshop-blue)] text-white text-[11px] font-semibold whitespace-nowrap">
                              {language === 'bn' ? 'সবচেয়ে জনপ্রিয়' : 'Most Popular'}
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-[var(--cshop-text-muted)] text-[11px] font-medium whitespace-nowrap">
                              {plan.id === 'business'
                                ? language === 'bn'
                                  ? 'মাল্টি-কাউন্টার'
                                  : 'Multi-Counter'
                                : language === 'bn'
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
                              / {duration === '6m' ? (language === 'bn' ? '৬ মাস' : '6 months') : language === 'bn' ? '১ বছর' : '1 year'}
                            </span>
                          </div>
                          {duration === '1y' && plan.discountPercent > 0 && (
                            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                              {language === 'bn' ? `${plan.discountPercent}% সাশ্রয়` : `Save ${plan.discountPercent}%`}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--cshop-text-muted)] tabular-nums">
                          {language === 'bn'
                            ? `মাসিক প্রায় ${settings.currency}${monthlyApprox} · ${settings.trialDays} দিন ফ্রি ট্রায়াল`
                            : `~${settings.currency}${monthlyApprox}/mo · Includes ${settings.trialDays}-day free trial`}
                        </p>
                      </div>

                      <ul className="space-y-3 text-sm pt-1">
                        <li className="flex items-center justify-between gap-3 py-1 border-b border-[var(--cshop-border)]/60">
                          <span className="flex items-center gap-2 text-[var(--cshop-text-muted)]">
                            <Check size={15} className="text-[var(--cshop-blue)] shrink-0" />
                            <span>{language === 'bn' ? 'স্টাফ অ্যাকাউন্ট' : 'Staff accounts'}</span>
                          </span>
                          <span className="font-semibold tabular-nums text-[var(--cshop-text)]">
                            {plan.maxStaff}
                          </span>
                        </li>
                        <li className="flex items-center justify-between gap-3 py-1 border-b border-[var(--cshop-border)]/60">
                          <span className="flex items-center gap-2 text-[var(--cshop-text-muted)]">
                            <Check size={15} className="text-[var(--cshop-blue)] shrink-0" />
                            <span>{language === 'bn' ? 'কাস্টমার স্টোরেজ' : 'Workspace storage'}</span>
                          </span>
                          <span className="font-semibold tabular-nums text-[var(--cshop-text)]">
                            {storageLabel}
                          </span>
                        </li>
                        <li className="flex items-center justify-between gap-3 py-1 border-b border-[var(--cshop-border)]/60">
                          <span className="flex items-center gap-2 text-[var(--cshop-text-muted)]">
                            <Check size={15} className="text-[var(--cshop-blue)] shrink-0" />
                            <span>{language === 'bn' ? 'মাসিক অর্ডার' : 'Jobs / month'}</span>
                          </span>
                          <span className="font-semibold tabular-nums text-[var(--cshop-text)]">
                            {plan.maxJobsPerMonth < 0
                              ? language === 'bn'
                                ? 'আনলিমিটেড'
                                : 'Unlimited'
                              : plan.maxJobsPerMonth.toLocaleString()}
                          </span>
                        </li>
                        <li className="flex items-center justify-between gap-3 py-1 border-b border-[var(--cshop-border)]/60">
                          <span className="flex items-center gap-2 text-[var(--cshop-text-muted)]">
                            <Check size={15} className="text-[var(--cshop-blue)] shrink-0" />
                            <span>{language === 'bn' ? 'সেভড কাস্টমার' : 'Saved customers'}</span>
                          </span>
                          <span className="font-semibold tabular-nums text-[var(--cshop-text)]">
                            {plan.maxCustomers < 0
                              ? language === 'bn'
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
                      onClick={() => openAuthModal('register')}
                      className={`w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                        isPro
                          ? 'bg-[var(--cshop-orange)] hover:bg-[var(--cshop-orange-hover)] text-white shadow-xs'
                          : 'border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] hover:bg-[var(--cshop-blue)] hover:border-[var(--cshop-blue)] hover:text-white text-[var(--cshop-text)]'
                      }`}
                    >
                      <span>
                        {language === 'bn'
                          ? `${settings.trialDays} দিনের ফ্রি ট্রায়াল শুরু করুন`
                          : `Start ${settings.trialDays}-Day Free Trial`}
                      </span>
                      <ArrowRight size={15} />
                    </button>
                  </div>
                );
              })}
          </div>
        </section>
          </>
        )}
      </main>

      {/* Quiet Footer */}
      <footer id="support" className="border-t border-[var(--cshop-border)] bg-[var(--cshop-surface)] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-sm text-[var(--cshop-text-muted)]">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 text-sm font-medium text-[var(--cshop-text-muted)]">
              <CshopLogo theme={theme} size="sm" />
              <span>· Presented by OpenIntelix</span>
            </div>
            <p className="text-xs">
              Support WhatsApp: <span className="font-mono-num">{settings.supportWhatsapp || '+880 1700-000000'}</span> · Email: {settings.supportEmail || 'support@cshop.studio'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div
              className="inline-flex items-center gap-1 p-1 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)]"
              role="group"
              aria-label={language === 'bn' ? 'ভাষা নির্বাচন' : 'Language selector'}
            >
              <button
                type="button"
                onClick={() => setLanguage('bn')}
                className={`px-3 py-1.5 min-h-[32px] text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  language === 'bn'
                    ? 'bg-[var(--cshop-blue)] text-white'
                    : 'text-[var(--cshop-text-muted)] hover:text-[var(--cshop-text)]'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-3 py-1.5 min-h-[32px] text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  language === 'en'
                    ? 'bg-[var(--cshop-blue)] text-white'
                    : 'text-[var(--cshop-text-muted)] hover:text-[var(--cshop-text)]'
                }`}
              >
                English
              </button>
            </div>
            <a
              href="https://x.com/openIntelix"
              target="_blank"
              rel="noreferrer"
              aria-label="X"
              title="X"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-[var(--cshop-text-muted)] hover:text-[var(--cshop-text)] hover:border-[var(--cshop-blue)] transition-colors"
            >
              <i className="fa-brands fa-x-twitter text-sm" aria-hidden="true" />
            </a>
            <span>bKash · Nagad · Upay · Rocket</span>
          </div>
        </div>
      </footer>

      {/* Manual Login / Registration Modal */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Shop account login and registration"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-[var(--cshop-text)] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--cshop-border)]">
              <div>
                <h2 className="text-base font-bold">
                  {authMode === 'register'
                    ? language === 'bn'
                      ? 'নতুন শপ অ্যাকাউন্ট তৈরি করুন'
                      : 'Create Your Shop Account'
                    : authMode === 'email_link'
                      ? pendingEmailLinkCompletion
                        ? language === 'bn'
                          ? 'ইমেইল দিয়ে লগইন সম্পূর্ণ করুন'
                          : 'Confirm Email to Complete Sign In'
                        : language === 'bn'
                          ? 'পাসওয়ার্ড ছাড়া ইমেইল লিংক'
                          : 'Passwordless Email Link'
                      : authMode === 'reset'
                        ? language === 'bn'
                          ? 'পাসওয়ার্ড রিসেট করুন'
                          : 'Reset Password'
                        : language === 'bn'
                          ? 'C.shop-এ লগইন করুন'
                          : 'Sign In to C.shop'}
                </h2>
                <p className="text-xs text-[var(--cshop-text-muted)]">
                  {authMode === 'register'
                    ? language === 'bn'
                      ? `${settings.trialDays} দিনের ফ্রি ট্রায়াল সাথে সাথেই শুরু হবে`
                      : `Starts your ${settings.trialDays}-day free trial immediately`
                    : authMode === 'email_link'
                      ? language === 'bn'
                        ? 'এক ক্লিকে ইমেইল ম্যাজিক লিংকে প্রবেশ'
                        : 'Sign in with a one-time link sent to your email'
                      : authMode === 'reset'
                        ? language === 'bn'
                          ? 'ইমেইলে রিসেট লিংক পাঠানো হবে'
                          : 'We will email you a password reset link'
                        : language === 'bn'
                          ? 'ইমেইল ও পাসওয়ার্ড দিয়ে প্রবেশ করুন'
                          : 'Access your studio counter & customer files'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAuthModalOpen(false);
                  if (pendingEmailLinkCompletion) onCancelEmailLinkCompletion();
                }}
                aria-label="Close sign in dialog"
                className="p-2 rounded-lg text-[var(--cshop-text-muted)] hover:text-[var(--cshop-text)] hover:bg-[var(--cshop-canvas)] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[85vh] overflow-y-auto">
              {authMode !== 'reset' && (
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)]">
                  {(
                    [
                      ['login', language === 'bn' ? 'লগইন' : 'Sign In'],
                      ['register', language === 'bn' ? 'রেজিস্টার' : 'Register'],
                      ['email_link', language === 'bn' ? 'ইমেইল লিংক' : 'Email Link'],
                    ] as const
                  ).map(([tabKey, tabLabel]) => (
                    <button
                      key={tabKey}
                      type="button"
                      onClick={() => {
                        setAuthMode(tabKey);
                        setLocalError(null);
                        setStatusSuccessMsg(null);
                        onClearAuthError();
                      }}
                      className={`py-2 px-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer truncate ${
                        authMode === tabKey
                          ? 'bg-[var(--cshop-blue)] text-white'
                          : 'text-[var(--cshop-text-muted)] hover:text-[var(--cshop-text)]'
                      }`}
                    >
                      {tabLabel}
                    </button>
                  ))}
                </div>
              )}

              {displayError && (
                <div className="p-3 rounded-xl border border-red-500/40 bg-red-500/10 text-xs text-red-600 dark:text-red-300">
                  {displayError}
                </div>
              )}

              {statusSuccessMsg && (
                <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300">
                  {statusSuccessMsg}
                </div>
              )}

              <form onSubmit={(e) => void handleManualSubmit(e)} className="space-y-3">
                {authMode === 'register' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        {language === 'bn' ? 'আপনার নাম *' : 'Full Name *'}
                      </label>
                      <div className="relative">
                        <UserIcon
                          size={15}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cshop-text-muted)]"
                        />
                        <input
                          type="text"
                          required
                          maxLength={120}
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Md. Karim Uddin"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          {language === 'bn' ? 'দোকান / স্টুডিওর নাম *' : 'Shop / Studio Name *'}
                        </label>
                        <div className="relative">
                          <Store
                            size={15}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cshop-text-muted)]"
                          />
                          <input
                            type="text"
                            required
                            maxLength={140}
                            value={shopName}
                            onChange={(e) => setShopName(e.target.value)}
                            placeholder="Mayer Doa Studio"
                            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          {language === 'bn' ? 'মোবাইল নম্বর' : 'Mobile Number'}
                        </label>
                        <input
                          type="tel"
                          maxLength={30}
                          value={mobile}
                          onChange={(e) => setMobile(e.target.value)}
                          placeholder="017XXXXXXXX"
                          className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm font-mono-num"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-medium mb-1">
                    {language === 'bn' ? 'ইমেইল ঠিকানা *' : 'Email Address *'}
                  </label>
                  <div className="relative">
                    <Mail
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cshop-text-muted)]"
                    />
                    <input
                      type="email"
                      required
                      maxLength={180}
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@example.com"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
                    />
                  </div>
                </div>

                {(authMode === 'login' || authMode === 'register') && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-medium">
                        {language === 'bn' ? 'পাসওয়ার্ড *' : 'Password *'}
                      </label>
                      {authMode === 'login' && (
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('reset');
                            setLocalError(null);
                            setStatusSuccessMsg(null);
                            onClearAuthError();
                          }}
                          className="text-[11px] font-semibold text-[var(--cshop-blue)] hover:underline cursor-pointer"
                        >
                          {language === 'bn' ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?'}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock
                        size={15}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cshop-text-muted)]"
                      />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={authMode === 'register' ? 'Minimum 6 characters' : '••••••••'}
                        className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--cshop-text-muted)] hover:text-[var(--cshop-text)] cursor-pointer"
                      >
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                )}

                {authMode === 'register' && (
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {language === 'bn' ? 'পাসওয়ার্ড নিশ্চিত করুন *' : 'Confirm Password *'}
                    </label>
                    <div className="relative">
                      <Lock
                        size={15}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cshop-text-muted)]"
                      />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={signingIn}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 min-h-[44px] rounded-xl bg-[var(--cshop-orange)] hover:bg-[var(--cshop-orange-hover)] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {authMode === 'email_link' && <Sparkles size={15} />}
                  <span>
                    {signingIn
                      ? language === 'bn'
                        ? 'প্রসেস হচ্ছে...'
                        : 'Please wait...'
                      : authMode === 'register'
                        ? language === 'bn'
                          ? 'অ্যাকাউন্ট তৈরি ও ট্রায়াল শুরু করুন'
                          : 'Create Account & Start Free Trial'
                        : authMode === 'email_link'
                          ? pendingEmailLinkCompletion
                            ? language === 'bn'
                              ? 'ইমেইল নিশ্চিত করে প্রবেশ করুন'
                              : 'Confirm Email & Sign In'
                            : language === 'bn'
                              ? 'ইমেইলে ম্যাজিক লিংক পাঠান'
                              : 'Send Passwordless Sign-In Link'
                          : authMode === 'reset'
                            ? language === 'bn'
                              ? 'রিসেট লিংক পাঠান'
                              : 'Send Reset Link'
                            : language === 'bn'
                              ? 'লগইন করুন'
                              : 'Sign In'}
                  </span>
                </button>

                {authMode === 'reset' && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setLocalError(null);
                      setStatusSuccessMsg(null);
                      onClearAuthError();
                    }}
                    className="w-full py-2 text-xs font-semibold text-[var(--cshop-blue)] hover:underline cursor-pointer"
                  >
                    {language === 'bn' ? 'লগইনে ফিরে যান' : 'Back to Sign In'}
                  </button>
                )}
              </form>

              {authMode !== 'reset' && (
                <>
                  <div className="relative py-1">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-[var(--cshop-border)]" />
                    </div>
                    <div className="relative flex justify-center text-[11px] uppercase">
                      <span className="px-2 bg-[var(--cshop-surface)] text-[var(--cshop-text-muted)]">
                        {language === 'bn' ? 'অথবা' : 'Or continue with'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void onGoogleSignIn()}
                    disabled={signingIn}
                    className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 min-h-[44px] rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] hover:border-[var(--cshop-blue)] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <svg viewBox="0 0 48 48" className="w-4 h-4 shrink-0">
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                    </svg>
                    <span>
                      {language === 'bn' ? 'Google দিয়ে লগইন করুন' : 'Continue with Google'}
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
