import React, { useState } from 'react';
import { ExternalLink, Lock } from 'lucide-react';
import {
  GlobalSettings,
  Language,
  Shop,
  ToolRegistryEntry,
} from '../types/cshop';
import { IconResolver } from './IconResolver';

interface StudioToolsHomeProps {
  language: Language;
  shop: Shop;
  settings: GlobalSettings;
  tools: ToolRegistryEntry[];
  featureUsage: Record<string, number>;
  isLocked: boolean;
  onSelectTool: (tool: ToolRegistryEntry) => void;
  onUpgradeClick: () => void;
}

export const StudioToolsHome: React.FC<StudioToolsHomeProps> = ({
  language,
  shop,
  settings,
  tools,
  featureUsage,
  isLocked,
  onSelectTool,
  onUpgradeClick,
}) => {
  const [externalNoticeTool, setExternalNoticeTool] = useState<ToolRegistryEntry | null>(null);

  const publishedTools = [...tools]
    .filter((t) => t.published)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {language === 'bn' ? 'স্টুডিও টুলস' : 'Studio Tools Suite'}
          </h1>
          <p className="text-sm text-[var(--cshop-text-muted)]">
            {shop.subscriptionStatus === 'trial'
              ? `Free Trial active — ${settings.trialFeatureCap} completed exports per tool.`
              : `Active ${shop.planId.toUpperCase()} tools enabled for your shop counter.`}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {publishedTools.map((tool) => {
          const used = featureUsage[tool.key] ?? 0;
          const cap = settings.trialFeatureCap;
          const trialExhausted = shop.subscriptionStatus === 'trial' && (!tool.availableInTrial || used >= cap);
          const planRestricted =
            shop.subscriptionStatus === 'active' &&
            tool.plansIncluded.length > 0 &&
            !tool.plansIncluded.includes(shop.planId);
          const toolDisabled = isLocked || trialExhausted || planRestricted;

          return (
            <button
              key={tool.key}
              type="button"
              onClick={() => {
                if (toolDisabled) {
                  onUpgradeClick();
                  return;
                }
                if (tool.type === 'link' && tool.linkUrl) {
                  setExternalNoticeTool(tool);
                  return;
                }
                onSelectTool(tool);
              }}
              className={`text-left p-5 rounded-2xl border transition-colors flex flex-col justify-between gap-4 cursor-pointer ${
                toolDisabled
                  ? 'border-[var(--cshop-border)] bg-[var(--cshop-surface)] opacity-70'
                  : 'border-[var(--cshop-border)] bg-[var(--cshop-surface)] hover:border-[var(--cshop-blue)]'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[var(--cshop-blue-soft)] text-[var(--cshop-blue)]">
                    <IconResolver library={tool.iconLibrary} name={tool.iconName} size={20} />
                  </span>
                  {toolDisabled ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--cshop-orange)]">
                      <Lock size={13} /> Upgrade
                    </span>
                  ) : tool.type === 'link' ? (
                    <ExternalLink size={15} className="text-[var(--cshop-text-muted)]" />
                  ) : shop.subscriptionStatus === 'trial' ? (
                    <span className="text-xs font-mono-num text-[var(--cshop-text-muted)]">
                      {Math.max(0, cap - used)}/{cap} left
                    </span>
                  ) : null}
                </div>

                <div>
                  <h3 className="font-semibold text-base">
                    {language === 'bn' ? tool.nameBn : tool.nameEn}
                  </h3>
                  <p className="text-xs text-[var(--cshop-text-muted)] mt-1 leading-relaxed">
                    {language === 'bn' ? tool.descriptionBn || tool.descriptionEn : tool.descriptionEn}
                  </p>
                </div>
              </div>

              <div className="text-xs font-semibold text-[var(--cshop-blue)]">
                {toolDisabled ? 'Unlock with Subscription →' : tool.type === 'link' ? 'Open External Tool →' : 'Open Tool →'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Safe external link confirmation modal */}
      {externalNoticeTool && externalNoticeTool.linkUrl && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="max-w-sm w-full p-6 rounded-2xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] space-y-4">
            <h3 className="text-lg font-bold">Open External Resource?</h3>
            <p className="text-xs text-[var(--cshop-text-muted)]">
              You are opening <strong>{externalNoticeTool.nameEn}</strong> at{' '}
              <span className="break-all font-mono-num">{externalNoticeTool.linkUrl}</span>.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setExternalNoticeTool(null)}
                className="px-4 py-2 rounded-xl border border-[var(--cshop-border)] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <a
                href={externalNoticeTool.linkUrl}
                target={externalNoticeTool.openInNewTab !== false ? '_blank' : '_self'}
                rel="noopener noreferrer"
                onClick={() => setExternalNoticeTool(null)}
                className="px-4 py-2 rounded-xl bg-[var(--cshop-blue)] text-white text-xs font-semibold"
              >
                Continue
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
