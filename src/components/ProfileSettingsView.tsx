import React, { useState } from 'react';
import { Moon, Settings, Sun, Monitor, Users, Check, MailCheck } from 'lucide-react';
import {
  Language,
  Plan,
  Shop,
  ThemePreference,
  UserAccount,
} from '../types/cshop';
import { applyThemePreference } from '../lib/theme';

interface ProfileSettingsViewProps {
  account: UserAccount;
  shop: Shop | null;
  currentPlan?: Plan;
  language: Language;
  theme: ThemePreference;
  authEmailVerified?: boolean;
  onResendVerification?: () => Promise<void>;
  onSaveProfile: (updates: {
    name: string;
    mobile: string;
    language: Language;
    themePreference: ThemePreference;
  }) => Promise<void>;
  onSaveShopDetails?: (updates: {
    name: string;
    address: string;
    phone: string;
    staffEmails: string[];
  }) => Promise<void>;
}

export const ProfileSettingsView: React.FC<ProfileSettingsViewProps> = ({
  account,
  shop,
  currentPlan,
  language,
  theme,
  authEmailVerified = true,
  onResendVerification,
  onSaveProfile,
  onSaveShopDetails,
}) => {
  const [userName, setUserName] = useState(account.name);
  const [userMobile, setUserMobile] = useState(account.mobile || '');
  const [lang, setLang] = useState<Language>(language);
  const [themePref, setThemePref] = useState<ThemePreference>(theme);
  const [savedMsg, setSavedMsg] = useState(false);

  const [shopName, setShopName] = useState(shop?.name || '');
  const [shopAddress, setShopAddress] = useState(shop?.address || '');
  const [shopPhone, setShopPhone] = useState(shop?.phone || '');
  const [staffEmails, setStaffEmails] = useState<string[]>(shop?.staffEmails || []);
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [shopSavedMsg, setShopSavedMsg] = useState(false);

  const [verifySending, setVerifySending] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);

  const handleThemeSelect = async (next: ThemePreference) => {
    setThemePref(next);
    applyThemePreference(next);
    await onSaveProfile({
      name: userName.trim() || account.name,
      mobile: userMobile.trim(),
      language: lang,
      themePreference: next,
    });
  };

  const handleResendVerification = async () => {
    if (!onResendVerification) return;
    setVerifySending(true);
    setVerifyMsg(null);
    try {
      await onResendVerification();
      setVerifyMsg('Verification link sent to your email. Refresh after confirming.');
    } catch (err) {
      setVerifyMsg(err instanceof Error ? err.message : 'Failed to send verification email.');
    } finally {
      setVerifySending(false);
    }
  };

  const maxStaff = currentPlan?.maxStaff ?? 2;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Settings size={22} className="text-[var(--cshop-blue)]" />
          Profile, Theme &amp; Shop Settings
        </h1>
        <p className="text-sm text-[var(--cshop-text-muted)]">
          Theme preference, language, personal profile, and counter staff access.
        </p>
      </div>

      {Boolean(account.email) && !authEmailVerified && (
        <div className="p-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-sm font-bold flex items-center gap-2 text-amber-700 dark:text-amber-300">
              <MailCheck size={16} /> Email Verification Pending
            </p>
            <p className="text-xs text-[var(--cshop-text-muted)]">
              Signed in as {account.email}. Verify your email address to secure your account and accept staff invites.
            </p>
            {verifyMsg && (
              <p className="text-xs font-medium text-[var(--cshop-blue)] pt-1">{verifyMsg}</p>
            )}
          </div>
          {onResendVerification && (
            <button
              type="button"
              disabled={verifySending}
              onClick={() => void handleResendVerification()}
              className="px-4 py-2 rounded-xl bg-[var(--cshop-blue)] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {verifySending ? 'Sending...' : 'Resend Verification Email'}
            </button>
          )}
        </div>
      )}

      {/* Appearance & Language */}
      <div className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-5">
        <div className="space-y-2">
          <h3 className="text-sm font-bold">Theme Preference (Persisted to Your Account)</h3>
          <div className="grid grid-cols-3 gap-3 max-w-md">
            {(
              [
                ['system', 'System', Monitor],
                ['light', 'Light', Sun],
                ['dark', 'Dark', Moon],
              ] as const
            ).map(([val, label, Icon]) => (
              <button
                key={val}
                type="button"
                onClick={() => void handleThemeSelect(val)}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 min-h-[44px] rounded-xl border text-sm font-medium cursor-pointer transition-colors ${
                  themePref === val
                    ? 'border-[var(--cshop-blue)] bg-[var(--cshop-blue-soft)] text-[var(--cshop-blue)] font-semibold'
                    : 'border-[var(--cshop-border)] bg-[var(--cshop-canvas)]'
                }`}
              >
                <Icon size={16} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await onSaveProfile({
              name: userName.trim() || account.name,
              mobile: userMobile.trim(),
              language: lang,
              themePreference: themePref,
            });
            setSavedMsg(true);
            setTimeout(() => setSavedMsg(false), 2500);
          }}
          className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-[var(--cshop-border)] items-end"
        >
          <div>
            <label className="block text-xs font-medium mb-1">Full Name</label>
            <input
              type="text"
              required
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Mobile Number</label>
            <input
              type="tel"
              value={userMobile}
              onChange={(e) => setUserMobile(e.target.value)}
              placeholder="017XXXXXXXX"
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Interface Language</label>
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as Language)}
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
            >
              <option value="en">English</option>
              <option value="bn">বাংলা (Bangla)</option>
            </select>
          </div>
          <div className="md:col-span-3 flex items-center gap-3">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[var(--cshop-orange)] text-white text-sm font-semibold cursor-pointer"
            >
              Save Personal Settings
            </button>
            {savedMsg && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-semibold">
                <Check size={14} /> Saved
              </span>
            )}
          </div>
        </form>
      </div>

      {/* Shop Settings (Owner Only) */}
      {shop && account.role === 'shop_owner' && onSaveShopDetails && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await onSaveShopDetails({
              name: shopName.trim() || shop.name,
              address: shopAddress.trim(),
              phone: shopPhone.trim(),
              staffEmails,
            });
            setShopSavedMsg(true);
            setTimeout(() => setShopSavedMsg(false), 2500);
          }}
          className="p-5 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-4"
        >
          <h3 className="text-base font-bold flex items-center gap-2">
            <Users size={18} className="text-[var(--cshop-blue)]" /> Shop Details &amp; Staff Invites
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Shop Name</label>
              <input
                type="text"
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Shop Address</label>
              <input
                type="text"
                value={shopAddress}
                onChange={(e) => setShopAddress(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Counter Phone</label>
              <input
                type="tel"
                value={shopPhone}
                onChange={(e) => setShopPhone(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm font-mono-num"
              />
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[var(--cshop-border)]">
            <label className="block text-xs font-semibold">
              Staff Emails · Verified Accounts ({staffEmails.length}/{maxStaff} allowed by plan)
            </label>
            <div className="flex gap-2">
              <input
                type="email"
                value={newStaffEmail}
                onChange={(e) => setNewStaffEmail(e.target.value)}
                placeholder="staff.member@example.com"
                className="flex-1 max-w-sm px-3 py-2 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-sm"
              />
              <button
                type="button"
                disabled={staffEmails.length >= maxStaff || !newStaffEmail.trim()}
                onClick={() => {
                  const email = newStaffEmail.trim().toLowerCase();
                  if (email && !staffEmails.includes(email)) {
                    setStaffEmails((prev) => [...prev, email]);
                    setNewStaffEmail('');
                  }
                }}
                className="px-4 py-2 rounded-xl bg-[var(--cshop-blue)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Add Staff
              </button>
            </div>
            {staffEmails.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {staffEmails.map((em) => (
                  <span
                    key={em}
                    className="inline-flex items-center gap-2 px-3 py-1 rounded-lg border border-[var(--cshop-border)] bg-[var(--cshop-canvas)] text-xs"
                  >
                    {em}
                    <button
                      type="button"
                      onClick={() => setStaffEmails((prev) => prev.filter((x) => x !== em))}
                      className="text-red-500 font-bold cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[var(--cshop-blue)] text-white text-sm font-semibold cursor-pointer"
            >
              Save Shop Settings
            </button>
            {shopSavedMsg && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-semibold">
                <Check size={14} /> Updated
              </span>
            )}
          </div>
        </form>
      )}
    </div>
  );
};
