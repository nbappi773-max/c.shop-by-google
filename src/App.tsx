import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  CreditCard,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Moon,
  Receipt,
  Settings,
  Shield,
  Sun,
  Tag,
  Users,
  Wrench,
} from 'lucide-react';
import { CshopLogo } from './components/CshopLogo';
import {
  Customer,
  GlobalSettings,
  Job,
  JobStatus,
  Language,
  Notice,
  PaymentMethod,
  PaymentSubmission,
  Plan,
  ServiceItem,
  Shop,
  ShopTemplate,
  SystemTemplate,
  ThemePreference,
  ToolRegistryEntry,
  UserAccount,
  WorkOutput,
} from './types/cshop';
import {
  attachOutputToCustomer,
  createJobRecord,
  createOrUpdateCustomer,
  ensureUserAndShop,
  fetchPublicPlatformConfig,
  fetchShopNotices,
  fetchShopPayments,
  fetchSignedInPlatformData,
  loadShopWorkspaceData,
  recordWorkOutputAndUsage,
  removeCustomer,
  saveServiceItem,
  saveShopCustomTemplate,
  saveUserPreferences,
  setPendingManualSignupProfile,
  submitManualPayment,
  tsToMillis,
  updateJobStatusAndPayment,
} from './lib/cshopStore';
import {
  checkIsEmailSignInLink,
  completeEmailLinkSignIn,
  db,
  EMAIL_LINK_STORAGE_KEY,
  formatAuthError,
  loginWithEmail,
  logoutUser,
  registerWithEmail,
  resendVerificationEmail,
  resetPasswordEmail,
  sendPasswordlessEmailLink,
  signInWithGoogle,
  subscribeAuth,
} from './lib/firebase';
import {
  DEFAULT_GLOBAL_SETTINGS,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PLANS,
  DEFAULT_SYSTEM_TEMPLATES,
  DEFAULT_TOOLS,
} from './lib/seedDefaults';
import { applyThemePreference } from './lib/theme';
import { t } from './lib/i18n';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage, ManualRegisterInput } from './components/LandingPage';
import { CustomerWorkspaceView } from './components/CustomerWorkspaceView';
import { JobsAndLedgerView } from './components/JobsAndLedgerView';
import { StudioToolsHome } from './components/StudioToolsHome';
import { PhotoStudioTools } from './components/tools/PhotoStudioTools';
import { DocumentAndTemplateTools } from './components/tools/DocumentAndTemplateTools';
import { PdfAndImageBulkTools } from './components/tools/PdfAndImageBulkTools';
import { AiAndOcrTools } from './components/tools/AiAndOcrTools';
import { ToolSavePayload } from './components/tools/SaveToCustomerBar';
import { SubscriptionAndGmailView } from './components/SubscriptionAndGmailView';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { SuperAdminPanel } from './components/SuperAdminPanel';

type ShopView =
  | 'dashboard'
  | 'customers'
  | 'jobs'
  | 'tools'
  | 'active-tool'
  | 'templates'
  | 'services'
  | 'ledger'
  | 'subscription'
  | 'profile';

function getInitialTheme(): ThemePreference {
  try {
    const saved = localStorage.getItem('cshop_theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    // ignore
  }
  return 'system';
}

function getInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem('cshop_lang');
    if (saved === 'bn' || saved === 'en') return saved;
  } catch {
    // ignore
  }
  return 'en';
}

function CshopRoot() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [pendingEmailLinkCompletion, setPendingEmailLinkCompletion] = useState(false);

  const [language, setLanguageState] = useState<Language>(getInitialLanguage);
  const [theme, setThemeState] = useState<ThemePreference>(getInitialTheme);

  const [plans, setPlans] = useState<Plan[]>(DEFAULT_PLANS);
  const [settings, setSettings] = useState<GlobalSettings>(DEFAULT_GLOBAL_SETTINGS);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>(DEFAULT_PAYMENT_METHODS);
  const [tools, setTools] = useState<ToolRegistryEntry[]>(DEFAULT_TOOLS);
  const [systemTemplates, setSystemTemplates] = useState<SystemTemplate[]>(DEFAULT_SYSTEM_TEMPLATES);

  const [account, setAccount] = useState<UserAccount | null>(null);
  const [shop, setShop] = useState<Shop | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [workOutputs, setWorkOutputs] = useState<WorkOutput[]>([]);
  const [shopTemplates, setShopTemplates] = useState<ShopTemplate[]>([]);
  const [featureUsage, setFeatureUsage] = useState<Record<string, number>>({});
  const [payments, setPayments] = useState<PaymentSubmission[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);

  const [activeView, setActiveView] = useState<ShopView>('dashboard');
  const [activeToolKey, setActiveToolKey] = useState<string>('passport-sheet');
  const [toolPrefillCustomerId, setToolPrefillCustomerId] = useState<string>('');
  const [toolPrefillOutput, setToolPrefillOutput] = useState<WorkOutput | null>(null);
  const [jobPreselectedCustomer, setJobPreselectedCustomer] = useState<Customer | null>(null);
  const [adminViewShopMode, setAdminViewShopMode] = useState(false);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem('cshop_lang', lang);
    } catch {
      // ignore
    }
  };

  const setTheme = (next: ThemePreference) => {
    setThemeState(next);
    applyThemePreference(next);
  };

  // System theme live listener when themePreference === 'system'
  useEffect(() => {
    applyThemePreference(theme);
    if (theme !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyThemePreference('system');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme]);

  // Public platform data (live landing pricing + settings)
  const refreshPlatformData = useCallback(async () => {
    const pub = await fetchPublicPlatformConfig();
    setPlans(pub.plans);
    setSettings(pub.settings);
    if (authUser) {
      const signed = await fetchSignedInPlatformData();
      setTools(signed.tools);
      setPaymentMethods(signed.paymentMethods);
      setSystemTemplates(signed.systemTemplates);
    }
  }, [authUser]);

  useEffect(() => {
    void fetchPublicPlatformConfig().then((pub) => {
      setPlans(pub.plans);
      setSettings(pub.settings);
    });
  }, []);

  // Auth subscription & full shop workspace loading
  useEffect(() => {
    const unsub = subscribeAuth((user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Complete passwordless email sign-in link if user clicked one
  useEffect(() => {
    if (typeof window === 'undefined' || !checkIsEmailSignInLink(window.location.href)) return;
    let storedEmail = '';
    try {
      storedEmail = localStorage.getItem(EMAIL_LINK_STORAGE_KEY) || '';
    } catch {
      storedEmail = '';
    }
    if (!storedEmail) {
      setPendingEmailLinkCompletion(true);
      return;
    }
    setSigningIn(true);
    void completeEmailLinkSignIn(storedEmail, window.location.href)
      .then(() => {
        window.history.replaceState({}, document.title, window.location.pathname);
      })
      .catch((err) => {
        setAuthError(formatAuthError(err));
        setPendingEmailLinkCompletion(true);
      })
      .finally(() => {
        setSigningIn(false);
      });
  }, []);

  const hydrateUserWorkspace = useCallback(async (user: User) => {
    setWorkspaceLoading(true);
    try {
      const [pub, signed, identity] = await Promise.all([
        fetchPublicPlatformConfig(),
        fetchSignedInPlatformData(),
        ensureUserAndShop(user),
      ]);
      setPlans(pub.plans);
      setSettings(pub.settings);
      setTools(signed.tools);
      setPaymentMethods(signed.paymentMethods);
      setSystemTemplates(signed.systemTemplates);
      setAccount(identity.account);
      setShop(identity.shop);
      setLanguage(identity.account.language || 'en');
      setTheme(identity.account.themePreference || 'system');

      if (identity.shop) {
        const [ws, pays, ntc] = await Promise.all([
          loadShopWorkspaceData(identity.shop.id),
          fetchShopPayments(identity.shop.ownerId),
          fetchShopNotices(identity.shop.id),
        ]);
        setCustomers(ws.customers);
        setServices(ws.services);
        setJobs(ws.jobs);
        setWorkOutputs(ws.workOutputs);
        setShopTemplates(ws.shopTemplates);
        setFeatureUsage(ws.featureUsage);
        setPayments(pays);
        setNotices(ntc);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to load workspace.');
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authUser) {
      void hydrateUserWorkspace(authUser);
    } else {
      setAccount(null);
      setShop(null);
    }
  }, [authUser, hydrateUserWorkspace]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleManualLogin = async (emailInput: string, passwordInput: string) => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await loginWithEmail(emailInput, passwordInput);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleManualRegister = async (input: ManualRegisterInput) => {
    setSigningIn(true);
    setAuthError(null);
    setPendingManualSignupProfile({
      name: input.name,
      shopName: input.shopName,
      mobile: input.mobile,
    });
    try {
      await registerWithEmail({
        name: input.name,
        email: input.email,
        password: input.password,
      });
    } catch (err) {
      setPendingManualSignupProfile(null);
      setAuthError(formatAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleResetPassword = async (emailInput: string) => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await resetPasswordEmail(emailInput);
    } catch (err) {
      setAuthError(formatAuthError(err));
      throw err;
    } finally {
      setSigningIn(false);
    }
  };

  const handleSendEmailLink = async (emailInput: string) => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await sendPasswordlessEmailLink(emailInput);
    } catch (err) {
      setAuthError(formatAuthError(err));
      throw err;
    } finally {
      setSigningIn(false);
    }
  };

  const handleCompleteEmailLink = async (emailInput: string) => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await completeEmailLinkSignIn(emailInput, window.location.href);
      setPendingEmailLinkCompletion(false);
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  // Subscription / Trial lock computation
  const { isLocked, trialDaysLeft, activePlan } = useMemo(() => {
    if (!shop) return { isLocked: false, trialDaysLeft: 0, activePlan: plans[0] };
    const foundPlan = plans.find((p) => p.id === shop.planId) || plans[0];
    const now = Date.now();
    const trialEndMs = tsToMillis(shop.trialEndsAt);
    const subEndMs = tsToMillis(shop.subscriptionEndsAt);
    const days = Math.max(0, Math.ceil((trialEndMs - now) / 86400000));

    const expiredByDate =
      (shop.subscriptionStatus === 'trial' && trialEndMs > 0 && now > trialEndMs) ||
      (shop.subscriptionStatus === 'active' && subEndMs > 0 && now > subEndMs);

    const locked =
      shop.subscriptionStatus === 'expired' ||
      expiredByDate ||
      shop.status === 'suspended' ||
      shop.status === 'banned';

    return { isLocked: locked, trialDaysLeft: days, activePlan: foundPlan };
  }, [shop, plans]);

  const handleSaveOutput = async (
    payload: ToolSavePayload & { customerId?: string },
    countTrialUse = true
  ): Promise<WorkOutput> => {
    if (!shop || !account) throw new Error('Shop session unavailable.');
    const saved = await recordWorkOutputAndUsage(shop.id, account.uid, payload, countTrialUse);
    setWorkOutputs((prev) => [saved, ...prev]);
    if (countTrialUse) {
      setFeatureUsage((prev) => ({
        ...prev,
        [payload.toolKey]: (prev[payload.toolKey] ?? 0) + 1,
      }));
    }
    setShop((prev) =>
      prev ? { ...prev, storageUsedBytes: prev.storageUsedBytes + Math.round(payload.sizeBytes) } : prev
    );
    return saved;
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[var(--cshop-canvas)] text-[var(--cshop-text)]">
        <CshopLogo theme={theme} size="lg" />
        <div className="text-sm font-medium text-[var(--cshop-text-muted)]">Loading workspace...</div>
      </div>
    );
  }

  // Signed-out visitors see public Landing Page with live Firestore pricing
  if (!authUser) {
    return (
      <LandingPage
        plans={plans}
        settings={settings}
        language={language}
        setLanguage={setLanguage}
        theme={theme}
        setTheme={setTheme}
        onGoogleSignIn={handleGoogleSignIn}
        onManualLogin={handleManualLogin}
        onManualRegister={handleManualRegister}
        onResetPassword={handleResetPassword}
        onSendEmailLink={handleSendEmailLink}
        onCompleteEmailLink={handleCompleteEmailLink}
        pendingEmailLinkCompletion={pendingEmailLinkCompletion}
        onCancelEmailLinkCompletion={() => {
          setPendingEmailLinkCompletion(false);
          window.history.replaceState({}, document.title, window.location.pathname);
        }}
        signingIn={signingIn}
        authError={authError}
        onClearAuthError={() => setAuthError(null)}
      />
    );
  }

  if (workspaceLoading || !account) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--cshop-canvas)] text-[var(--cshop-text)]">
        <div className="text-sm font-medium text-[var(--cshop-text-muted)]">
          Preparing your studio workspace...
        </div>
      </div>
    );
  }

  // Super Admin Shell
  if (account.role === 'super_admin' && !adminViewShopMode) {
    return (
      <div className="min-h-screen bg-[var(--cshop-canvas)] text-[var(--cshop-text)]">
        <header className="sticky top-0 z-30 h-16 border-b border-[var(--cshop-border)] bg-[var(--cshop-surface)] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CshopLogo theme={theme} size="md" />
            <span className="text-xs font-semibold text-[var(--cshop-orange)]">Super Admin</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle theme"
              className="p-2.5 rounded-xl border border-[var(--cshop-border)] cursor-pointer"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              type="button"
              onClick={() => void logoutUser()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--cshop-border)] text-xs font-semibold cursor-pointer"
            >
              <LogOut size={15} /> Sign Out
            </button>
          </div>
        </header>
        <main className="max-w-7xl mx-auto p-4 sm:p-6">
          <SuperAdminPanel
            account={account}
            plans={plans}
            paymentMethods={paymentMethods}
            tools={tools}
            settings={settings}
            onRefreshPlatformData={refreshPlatformData}
          />
        </main>
      </div>
    );
  }

  // Banned / Suspended notice screen if banned
  if (shop?.status === 'banned') {
    const banNotice = notices.find((n) => n.type === 'ban' && n.active);
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--cshop-canvas)] text-[var(--cshop-text)]">
        <div className="max-w-md w-full p-6 rounded-2xl border border-red-500/40 bg-[var(--cshop-surface)] space-y-4">
          <div className="flex items-center gap-2 text-red-500">
            <AlertTriangle size={22} />
            <h2 className="text-lg font-bold">Shop Account Suspended / Banned</h2>
          </div>
          <p className="text-sm text-[var(--cshop-text-muted)]">
            {banNotice?.reason || 'Contact C.shop support for account review.'}
          </p>
          <p className="text-xs font-mono-num text-[var(--cshop-text-muted)]">
            Support: {settings.supportWhatsapp} · {settings.supportEmail}
          </p>
          <button
            type="button"
            onClick={() => void logoutUser()}
            className="px-4 py-2 rounded-xl border border-[var(--cshop-border)] text-sm cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (!shop) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--cshop-canvas)] text-[var(--cshop-text)]">
        <div className="max-w-sm w-full p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-3 text-center">
          <p className="font-semibold">No Shop Assigned</p>
          <p className="text-xs text-[var(--cshop-text-muted)]">
            Signed in as {account.email}. Ask your shop owner to add your email in Staff Invites.
          </p>
          <button
            type="button"
            onClick={() => void logoutUser()}
            className="px-4 py-2 rounded-xl bg-[var(--cshop-blue)] text-white text-xs font-semibold cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayJobs = jobs.filter((j) => {
    const ms = tsToMillis(j.createdAt);
    return ms > 0 && new Date(ms).toISOString().slice(0, 10) === todayStr;
  });
  const pendingCount = jobs.filter((j) => j.status === 'pending' || j.status === 'in_progress').length;
  const readyCount = jobs.filter((j) => j.status === 'ready').length;
  const todayIncome = todayJobs.reduce((acc, j) => acc + j.paid, 0);

  const canViewMoney =
    account.role !== 'staff' || (settings.staffCanViewMoney ?? true);
  const canDelete =
    account.role !== 'staff' || (settings.staffCanDelete ?? false);

  const openTool = (toolKey: string, custId = '', output: WorkOutput | null = null) => {
    setActiveToolKey(toolKey);
    setToolPrefillCustomerId(custId);
    setToolPrefillOutput(output);
    setActiveView('active-tool');
  };

  const navItems: Array<{ id: ShopView; label: string; icon: React.ComponentType<{ size?: number }> }> = [
    { id: 'dashboard', label: t(language, 'dashboard'), icon: LayoutDashboard },
    { id: 'customers', label: t(language, 'customers'), icon: Users },
    { id: 'tools', label: t(language, 'tools'), icon: Wrench },
    { id: 'jobs', label: t(language, 'jobs'), icon: Briefcase },
    { id: 'templates', label: t(language, 'templates'), icon: LayoutTemplate },
    { id: 'services', label: t(language, 'services'), icon: Tag },
    { id: 'ledger', label: t(language, 'ledger'), icon: Receipt },
    { id: 'subscription', label: t(language, 'subscription'), icon: CreditCard },
    { id: 'profile', label: t(language, 'profile'), icon: Settings },
  ];

  const renderActiveTool = () => {
    if (
      activeToolKey === 'passport-sheet' ||
      activeToolKey === 'id-card' ||
      activeToolKey === 'a4-doc' ||
      activeToolKey === 'govt-photo-sig'
    ) {
      return (
        <PhotoStudioTools
          activeTool={activeToolKey}
          language={language}
          customers={customers}
          initialCustomerId={toolPrefillCustomerId}
          initialOutput={toolPrefillOutput}
          isLocked={isLocked}
          onSaveOutput={handleSaveOutput}
        />
      );
    }

    if (
      activeToolKey === 'cv-builder' ||
      activeToolKey === 'ready-docs' ||
      activeToolKey === 'bijoy-unicode'
    ) {
      return (
        <DocumentAndTemplateTools
          activeTool={activeToolKey}
          language={language}
          customers={customers}
          systemTemplates={systemTemplates}
          shopTemplates={shopTemplates}
          initialCustomerId={toolPrefillCustomerId}
          initialOutput={toolPrefillOutput}
          isLocked={isLocked}
          onSaveOutput={handleSaveOutput}
          onSaveShopTemplate={async (tpl) => {
            const saved = await saveShopCustomTemplate(shop.id, account.uid, tpl);
            setShopTemplates((prev) => [saved, ...prev]);
            return saved;
          }}
        />
      );
    }

    if (
      activeToolKey === 'pdf-suite' ||
      activeToolKey === 'image-resize' ||
      activeToolKey === 'image-compress' ||
      activeToolKey === 'image-convert' ||
      activeToolKey === 'image-to-pdf'
    ) {
      return (
        <PdfAndImageBulkTools
          activeTool={activeToolKey}
          language={language}
          customers={customers}
          initialCustomerId={toolPrefillCustomerId}
          isLocked={isLocked}
          onSaveOutput={handleSaveOutput}
        />
      );
    }

    if (
      activeToolKey === 'ocr-tool' ||
      activeToolKey === 'doc-analyst' ||
      activeToolKey === 'studio-image-gen' ||
      activeToolKey === 'live-translate'
    ) {
      return (
        <AiAndOcrTools
          activeTool={activeToolKey}
          language={language}
          customers={customers}
          initialCustomerId={toolPrefillCustomerId}
          isLocked={isLocked}
          onSaveOutput={handleSaveOutput}
        />
      );
    }

    return (
      <div className="p-8 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
        Tool unavailable.
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[var(--cshop-canvas)] text-[var(--cshop-text)] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar (256px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-[var(--cshop-border)] bg-[var(--cshop-surface)] p-4 justify-between no-print">
        <div className="space-y-6">
          <div className="px-2">
            <div className="flex items-center justify-between gap-2">
              <CshopLogo theme={theme} size="md" />
              <span className="text-[11px] font-mono-num uppercase text-[var(--cshop-blue)] font-semibold">
                {shop.subscriptionStatus}
              </span>
            </div>
            <p className="text-xs text-[var(--cshop-text-muted)] truncate mt-1">{shop.name}</p>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const selected =
                activeView === item.id || (activeView === 'active-tool' && item.id === 'tools');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--cshop-blue)] text-white'
                      : 'text-[var(--cshop-text-muted)] hover:text-[var(--cshop-text)] hover:bg-[var(--cshop-canvas)]'
                  }`}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-[var(--cshop-border)] pt-3">
          {account.role === 'super_admin' && (
            <button
              type="button"
              onClick={() => setAdminViewShopMode(false)}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--cshop-orange)] text-white text-xs font-semibold cursor-pointer"
            >
              <Shield size={15} /> Back to Super Admin
            </button>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next: ThemePreference = theme === 'dark' ? 'light' : 'dark';
                setTheme(next);
                void saveUserPreferences(account.uid, { themePreference: next });
              }}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border border-[var(--cshop-border)] text-xs cursor-pointer"
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={() => void logoutUser()}
              aria-label="Sign out"
              className="p-2 rounded-xl border border-[var(--cshop-border)] text-[var(--cshop-text-muted)] hover:text-red-500 cursor-pointer"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Compact Header (56px) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 border-b border-[var(--cshop-border)] bg-[var(--cshop-surface)]/95 backdrop-blur px-4 flex items-center justify-between no-print">
        <div className="flex items-center gap-2 min-w-0">
          <CshopLogo theme={theme} size="sm" />
          <span className="text-xs text-[var(--cshop-text-muted)] truncate">· {shop.name}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLanguage(language === 'bn' ? 'en' : 'bn')}
            className="px-2.5 py-1 rounded-lg border border-[var(--cshop-border)] text-xs font-semibold cursor-pointer"
          >
            {language === 'bn' ? 'EN' : 'বাং'}
          </button>
          <button
            type="button"
            onClick={() => setActiveView('profile')}
            aria-label="Settings"
            className="p-2 rounded-lg border border-[var(--cshop-border)] cursor-pointer"
          >
            <Settings size={16} />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-64 pb-20 lg:pb-8">
        <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
          {/* Trial / Locked / Notice Banners */}
          {isLocked && (
            <div className="p-4 rounded-2xl border border-[var(--cshop-orange)] bg-[var(--cshop-orange)]/10 flex flex-wrap items-center justify-between gap-3 no-print">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-[var(--cshop-orange)]">
                  {t(language, 'lockedTitle')}
                </p>
                <p className="text-xs text-[var(--cshop-text-muted)]">{t(language, 'lockedDesc')}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveView('subscription')}
                className="px-4 py-2 rounded-xl bg-[var(--cshop-orange)] text-white text-xs font-semibold cursor-pointer"
              >
                {t(language, 'goToBilling')}
              </button>
            </div>
          )}

          {notices
            .filter((n) => n.active)
            .slice(0, 2)
            .map((ntc) => (
              <div
                key={ntc.id}
                className="p-3.5 rounded-xl border border-[var(--cshop-blue)] bg-[var(--cshop-blue-soft)] text-xs flex items-center justify-between gap-3 no-print"
              >
                <div>
                  <strong>{ntc.title}:</strong> {ntc.reason}
                </div>
                {ntc.effectiveDate && (
                  <span className="font-mono-num shrink-0">{ntc.effectiveDate}</span>
                )}
              </div>
            ))}

          {activeView === 'dashboard' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight">
                    {language === 'bn' ? 'কাউন্টার ড্যাশবোর্ড' : `${shop.name} Counter`}
                  </h1>
                  <p className="text-sm text-[var(--cshop-text-muted)]">
                    {shop.subscriptionStatus === 'trial'
                      ? `${trialDaysLeft} days left in Free Trial (${settings.trialFeatureCap} uses per tool)`
                      : `${activePlan?.name || shop.planId} Plan · ${customers.length} saved customers`}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveView('customers')}
                    className="px-3.5 py-2 min-h-[42px] rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-xs font-semibold cursor-pointer"
                  >
                    + Customer
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setJobPreselectedCustomer(null);
                      setActiveView('jobs');
                    }}
                    className="px-4 py-2 min-h-[42px] rounded-xl bg-[var(--cshop-orange)] text-white text-xs font-semibold cursor-pointer"
                  >
                    + New Job
                  </button>
                </div>
              </div>

              {/* 4 KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
                  <p className="text-xs text-[var(--cshop-text-muted)]">{t(language, 'todayJobs')}</p>
                  <p className="text-2xl font-bold font-mono-num mt-1">{todayJobs.length}</p>
                </div>
                <div className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
                  <p className="text-xs text-[var(--cshop-text-muted)]">{t(language, 'pendingJobs')}</p>
                  <p className="text-2xl font-bold font-mono-num mt-1 text-[var(--cshop-orange)]">
                    {pendingCount}
                  </p>
                </div>
                <div className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
                  <p className="text-xs text-[var(--cshop-text-muted)]">{t(language, 'readyJobs')}</p>
                  <p className="text-2xl font-bold font-mono-num mt-1 text-[var(--cshop-blue)]">
                    {readyCount}
                  </p>
                </div>
                <div className="p-4 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)]">
                  <p className="text-xs text-[var(--cshop-text-muted)]">
                    {canViewMoney ? t(language, 'todayIncome') : t(language, 'storageUsed')}
                  </p>
                  <p className="text-2xl font-bold font-mono-num mt-1">
                    {canViewMoney
                      ? `${settings.currency}${todayIncome}`
                      : `${(shop.storageUsedBytes / (1024 * 1024)).toFixed(1)} MB`}
                  </p>
                </div>
              </div>

              {/* Quick Studio Tools Launchpad */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold">{t(language, 'allTools')}</h2>
                  <button
                    type="button"
                    onClick={() => setActiveView('tools')}
                    className="text-xs font-semibold text-[var(--cshop-blue)] cursor-pointer"
                  >
                    View all →
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {tools
                    .filter((tl) => tl.published)
                    .slice(0, 8)
                    .map((tl) => (
                      <button
                        key={tl.key}
                        type="button"
                        onClick={() => openTool(tl.route)}
                        className="p-3.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] hover:border-[var(--cshop-blue)] text-left transition-colors cursor-pointer"
                      >
                        <p className="font-semibold text-xs truncate">
                          {language === 'bn' ? tl.nameBn : tl.nameEn}
                        </p>
                        <p className="text-[11px] text-[var(--cshop-text-muted)] mt-0.5 truncate">
                          {shop.subscriptionStatus === 'trial'
                            ? `${Math.max(0, settings.trialFeatureCap - (featureUsage[tl.key] ?? 0))} left`
                            : 'Ready'}
                        </p>
                      </button>
                    ))}
                </div>
              </div>
            </div>
          )}

          {activeView === 'customers' && (
            <CustomerWorkspaceView
              language={language}
              currency={settings.currency}
              customers={customers}
              jobs={jobs}
              workOutputs={workOutputs}
              isLocked={isLocked}
              canDelete={canDelete}
              onSaveCustomer={async (cInput) => {
                const saved = await createOrUpdateCustomer(shop.id, account.uid, cInput);
                setCustomers((prev) => {
                  const exists = prev.some((x) => x.id === saved.id);
                  return exists
                    ? prev.map((x) => (x.id === saved.id ? saved : x))
                    : [saved, ...prev];
                });
                return saved;
              }}
              onDeleteCustomer={async (cid) => {
                await removeCustomer(shop.id, cid);
                setCustomers((prev) => prev.filter((c) => c.id !== cid));
              }}
              onStartJobForCustomer={(cust) => {
                setJobPreselectedCustomer(cust);
                setActiveView('jobs');
              }}
              onAttachOutputToCustomer={async (outId, custId) => {
                await attachOutputToCustomer(shop.id, outId, custId);
                setWorkOutputs((prev) =>
                  prev.map((w) => (w.id === outId ? { ...w, customerId: custId } : w))
                );
              }}
              onUploadFileToCustomer={async (cust, file) => {
                const isImage = file.type.startsWith('image/');
                let previewDataUrl: string | undefined;
                if (isImage) {
                  previewDataUrl = await new Promise<string>((resolve) => {
                    const r = new FileReader();
                    r.onload = () => resolve(String(r.result));
                    r.readAsDataURL(file);
                  });
                }
                await handleSaveOutput(
                  {
                    customerId: cust.id,
                    toolKey: 'customer-upload',
                    category: isImage ? 'photo' : 'pdf',
                    title: file.name,
                    fileName: file.name,
                    mimeType: file.type || 'application/octet-stream',
                    sizeBytes: file.size,
                    previewDataUrl,
                  },
                  false
                );
              }}
              onOpenToolWithOutput={(toolRoute, output, cust) => {
                openTool(toolRoute, cust.id, output);
              }}
            />
          )}

          {(activeView === 'jobs' || activeView === 'services' || activeView === 'ledger') && (
            <JobsAndLedgerView
              mode={activeView}
              language={language}
              currency={settings.currency}
              shop={shop}
              customers={customers}
              services={services}
              jobs={jobs}
              isLocked={isLocked}
              canViewMoney={canViewMoney}
              preselectedCustomer={jobPreselectedCustomer}
              onCreateJob={async (jobInput) => {
                const created = await createJobRecord(shop.id, account.uid, jobInput);
                setJobs((prev) => [created, ...prev]);
                setCustomers((prev) =>
                  prev.map((c) =>
                    c.id === created.customerId
                      ? { ...c, totalDue: Math.max(0, c.totalDue + created.due) }
                      : c
                  )
                );
                setJobPreselectedCustomer(null);
                return created;
              }}
              onUpdateJobStatus={async (job: Job, nextStatus: JobStatus, paid?: number) => {
                await updateJobStatusAndPayment(shop.id, job, nextStatus, paid);
                const newPaid = paid !== undefined ? paid : job.paid;
                const newDue = Math.max(0, job.total - newPaid);
                setJobs((prev) =>
                  prev.map((j) =>
                    j.id === job.id ? { ...j, status: nextStatus, paid: newPaid, due: newDue } : j
                  )
                );
              }}
              onSaveService={async (svc) => {
                const saved = await saveServiceItem(shop.id, svc);
                setServices((prev) => {
                  const exists = prev.some((s) => s.id === saved.id);
                  return exists
                    ? prev.map((s) => (s.id === saved.id ? saved : s))
                    : [saved, ...prev];
                });
                return saved;
              }}
              onEmailReceipt={(job) => {
                const sub = `Receipt #${job.jobNumber} from ${shop.name}`;
                const txt = `Hello ${job.customerName},\n\nYour order #${job.jobNumber} at ${shop.name} is ${job.status.replace('_', ' ')}.\nTotal: ${settings.currency}${job.total}\nPaid: ${settings.currency}${job.paid}\nDue: ${settings.currency}${job.due}\n\nThank you!`;
                const a = document.createElement('a');
                a.href = `mailto:?subject=${encodeURIComponent(sub)}&body=${encodeURIComponent(txt)}`;
                a.click();
              }}
            />
          )}

          {activeView === 'tools' && (
            <StudioToolsHome
              language={language}
              shop={shop}
              settings={settings}
              tools={tools}
              featureUsage={featureUsage}
              isLocked={isLocked}
              onSelectTool={(tl) => openTool(tl.route)}
              onUpgradeClick={() => setActiveView('subscription')}
            />
          )}

          {activeView === 'active-tool' && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setActiveView('tools')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-xs font-semibold cursor-pointer no-print"
              >
                <ArrowLeft size={14} /> All Studio Tools
              </button>
              {renderActiveTool()}
            </div>
          )}

          {activeView === 'templates' && (
            <DocumentAndTemplateTools
              activeTool="templates"
              language={language}
              customers={customers}
              systemTemplates={systemTemplates}
              shopTemplates={shopTemplates}
              isLocked={isLocked}
              onSaveOutput={handleSaveOutput}
              onSaveShopTemplate={async (tpl) => {
                const saved = await saveShopCustomTemplate(shop.id, account.uid, tpl);
                setShopTemplates((prev) => [saved, ...prev]);
                return saved;
              }}
            />
          )}

          {activeView === 'subscription' && (
            <SubscriptionAndGmailView
              mode="subscription"
              language={language}
              shop={shop}
              plans={plans}
              paymentMethods={paymentMethods}
              payments={payments}
              settings={settings}
              tools={tools}
              featureUsage={featureUsage}
              onSubmitPayment={async (input) => {
                const submitted = await submitManualPayment(input);
                setPayments((prev) => [submitted, ...prev]);
              }}
            />
          )}

          {activeView === 'profile' && (
            <ProfileSettingsView
              account={account}
              shop={shop}
              currentPlan={activePlan}
              language={language}
              theme={theme}
              authEmailVerified={Boolean(authUser.emailVerified)}
              onResendVerification={resendVerificationEmail}
              onSaveProfile={async (updates) => {
                await saveUserPreferences(account.uid, updates);
                setAccount((prev) => (prev ? { ...prev, ...updates } : prev));
                setLanguage(updates.language);
                setTheme(updates.themePreference);
              }}
              onSaveShopDetails={async (updates) => {
                await updateDoc(doc(db, 'shops', shop.id), {
                  ...updates,
                  updatedAt: serverTimestamp(),
                });
                setShop((prev) => (prev ? { ...prev, ...updates } : prev));
              }}
            />
          )}
        </div>
      </main>

      {/* Mobile Bottom Thumb Nav (64px) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 border-t border-[var(--cshop-border)] bg-[var(--cshop-surface)] grid grid-cols-5 no-print">
        {(
          [
            ['dashboard', 'Home', LayoutDashboard],
            ['customers', 'Customers', Users],
            ['tools', 'Tools', Wrench],
            ['jobs', 'Jobs', Briefcase],
            ['subscription', 'Billing', CreditCard],
          ] as const
        ).map(([id, label, Icon]) => {
          const active = activeView === id || (activeView === 'active-tool' && id === 'tools');
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveView(id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                active ? 'text-[var(--cshop-blue)]' : 'text-[var(--cshop-text-muted)]'
              }`}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CshopRoot />
    </ErrorBoundary>
  );
}
