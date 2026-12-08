import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { GlobalSettings, Language, Plan } from '../types/cshop';

interface PricingPlansCarouselProps {
  plans: Plan[];
  settings: GlobalSettings;
  duration: '6m' | '1y';
  language: Language;
  onSelectPlan: () => void;
  headingTag?: 'h2' | 'h3';
}

export const PricingPlansCarousel: React.FC<PricingPlansCarouselProps> = ({
  plans,
  settings,
  duration,
  language,
  onSelectPlan,
  headingTag = 'h3',
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const isBn = language === 'bn';
  const activePlans = plans.filter((p) => p.active);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScroll - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    updateScrollState();
    const el = scrollRef.current;
    if (!el) return;

    const handleResize = () => updateScrollState();
    window.addEventListener('resize', handleResize);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateScrollState);
      observer.observe(el);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      observer?.disconnect();
    };
  }, [updateScrollState, activePlans.length, duration]);

  const scrollByCards = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(el.clientWidth * 0.85, 290);
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  return (
    <div className="space-y-4">
      <div
        ref={scrollRef}
        onScroll={updateScrollState}
        className="flex gap-4 sm:gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {activePlans.map((plan) => {
          const isPro = plan.id === 'pro';
          const price = duration === '6m' ? plan.price6m : plan.price1y;
          const storageLabel =
            plan.maxStorageMb >= 1024
              ? `${(plan.maxStorageMb / 1024).toFixed(0)} GB`
              : `${plan.maxStorageMb} MB`;
          const jobsLabel =
            plan.maxJobsPerMonth < 0
              ? isBn
                ? 'আনলিমিটেড অর্ডার'
                : 'Unlimited jobs'
              : `${plan.maxJobsPerMonth.toLocaleString()} ${isBn ? 'অর্ডার / মাস' : 'Jobs / month'}`;
          const customersLabel =
            plan.maxCustomers < 0
              ? isBn
                ? 'আনলিমিটেড কাস্টমার'
                : 'Unlimited customers'
              : `${plan.maxCustomers.toLocaleString()} ${isBn ? 'সেভড কাস্টমার' : 'Saved customers'}`;
          const supportLabel = plan.supportLevel || 'WhatsApp & Email Support';

          return (
            <div
              key={plan.id}
              className={`w-[86%] min-w-[272px] sm:w-[calc(50%-10px)] lg:w-[calc(33.333%-14px)] shrink-0 snap-start p-6 rounded-2xl border bg-[var(--cshop-surface)] flex flex-col justify-between gap-6 transition-colors ${
                isPro
                  ? 'border-[var(--cshop-blue)]'
                  : 'border-[var(--cshop-border)] hover:border-[var(--cshop-blue)]/60'
              }`}
            >
              <div className="space-y-4 min-w-0">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 whitespace-nowrap">
                    {headingTag === 'h2' ? (
                      <h2 className="text-xl font-bold text-[var(--cshop-text)] whitespace-nowrap truncate">
                        {plan.name}
                      </h2>
                    ) : (
                      <h3 className="text-xl font-bold text-[var(--cshop-text)] whitespace-nowrap truncate">
                        {plan.name}
                      </h3>
                    )}
                    {isPro && (
                      <span className="text-xs font-semibold text-[var(--cshop-blue)] whitespace-nowrap shrink-0">
                        {isBn ? 'জনপ্রিয়' : 'Popular'}
                      </span>
                    )}
                  </div>
                  <p
                    title={plan.targetAudience}
                    className="text-xs text-[var(--cshop-text-muted)] whitespace-nowrap truncate"
                  >
                    {plan.targetAudience}
                  </p>
                </div>

                <div className="flex items-baseline gap-1.5 whitespace-nowrap">
                  <span className="text-3xl font-bold tracking-tight tabular-nums text-[var(--cshop-text)]">
                    {settings.currency}
                    {price.toLocaleString()}
                  </span>
                  <span className="text-xs text-[var(--cshop-text-muted)]">
                    / {duration === '6m' ? (isBn ? '৬ মাস' : '6 months') : isBn ? '১ বছর' : '1 year'}
                  </span>
                  {duration === '1y' && plan.discountPercent > 0 && (
                    <span className="ml-auto text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {isBn ? `-${plan.discountPercent}%` : `Save ${plan.discountPercent}%`}
                    </span>
                  )}
                </div>

                <ul className="space-y-2.5 text-sm border-t border-[var(--cshop-border)] pt-4 min-w-0">
                  <li className="flex items-center gap-2.5 whitespace-nowrap overflow-hidden">
                    <Check size={15} className="text-[var(--cshop-blue)] shrink-0" />
                    <span className="truncate tabular-nums">
                      {plan.maxStaff} {isBn ? 'স্টাফ অ্যাকাউন্ট' : 'Staff accounts'}
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5 whitespace-nowrap overflow-hidden">
                    <Check size={15} className="text-[var(--cshop-blue)] shrink-0" />
                    <span className="truncate tabular-nums">
                      {storageLabel} {isBn ? 'স্টোরেজ' : 'Workspace storage'}
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5 whitespace-nowrap overflow-hidden">
                    <Check size={15} className="text-[var(--cshop-blue)] shrink-0" />
                    <span className="truncate tabular-nums">{jobsLabel}</span>
                  </li>
                  <li className="flex items-center gap-2.5 whitespace-nowrap overflow-hidden">
                    <Check size={15} className="text-[var(--cshop-blue)] shrink-0" />
                    <span className="truncate tabular-nums">{customersLabel}</span>
                  </li>
                  <li className="flex items-center gap-2.5 whitespace-nowrap overflow-hidden">
                    <Check size={15} className="text-[var(--cshop-blue)] shrink-0" />
                    <span className="truncate" title={supportLabel}>
                      {supportLabel}
                    </span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={onSelectPlan}
                className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  isPro
                    ? 'bg-[var(--cshop-orange)] hover:bg-[var(--cshop-orange-hover)] text-white'
                    : 'border border-[var(--cshop-border)] hover:border-[var(--cshop-blue)] text-[var(--cshop-text)]'
                }`}
              >
                <span className="whitespace-nowrap">
                  {isBn
                    ? `${settings.trialDays} দিনের ফ্রি ট্রায়াল`
                    : `Start ${settings.trialDays}-Day Free Trial`}
                </span>
                <ArrowRight size={15} className="shrink-0" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Horizontal Scroll Arrows */}
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => scrollByCards(-1)}
          disabled={!canScrollLeft}
          aria-label={isBn ? 'বামে স্ক্রল করুন' : 'Scroll plans left'}
          className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-[var(--cshop-text)] hover:border-[var(--cshop-blue)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          onClick={() => scrollByCards(1)}
          disabled={!canScrollRight}
          aria-label={isBn ? 'ডানে স্ক্রল করুন' : 'Scroll plans right'}
          className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[var(--cshop-border)] bg-[var(--cshop-surface)] text-[var(--cshop-text)] hover:border-[var(--cshop-blue)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
};
