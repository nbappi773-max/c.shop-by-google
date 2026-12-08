import React, { useEffect, useState } from 'react';
import { ThemePreference } from '../types/cshop';
import { resolveEffectiveTheme } from '../lib/theme';

interface CshopLogoProps {
  theme?: ThemePreference;
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

const LIGHT_COLORS = {
  bg: '#ffffff',
  border: '#e2e8f0',
  ink: '#0b0f19',
  accent: '#f97316',
};

const DARK_COLORS = {
  bg: '#121622',
  border: '#273248',
  ink: '#f1f5f9',
  accent: '#ff6b2c',
};

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { icon: string; text: string; gap: string }> = {
  sm: { icon: 'w-7 h-7', text: 'text-lg', gap: 'gap-2' },
  md: { icon: 'w-8 h-8', text: 'text-xl', gap: 'gap-2.5' },
  lg: { icon: 'w-10 h-10', text: 'text-2xl', gap: 'gap-3' },
};

export const CshopLogo: React.FC<CshopLogoProps> = ({
  theme = 'system',
  size = 'md',
  showWordmark = true,
  className = '',
}) => {
  const [effectiveTheme, setEffectiveTheme] = useState<'light' | 'dark'>(() =>
    resolveEffectiveTheme(theme)
  );

  useEffect(() => {
    setEffectiveTheme(resolveEffectiveTheme(theme));
    if (theme !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setEffectiveTheme(resolveEffectiveTheme('system'));
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);

  const colors = effectiveTheme === 'dark' ? DARK_COLORS : LIGHT_COLORS;
  const dims = SIZE_CLASSES[size];

  return (
    <span className={`inline-flex items-center ${dims.gap} select-none ${className}`}>
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${dims.icon} shrink-0`}
        aria-hidden="true"
      >
        <rect
          x="1.5"
          y="1.5"
          width="33"
          height="33"
          rx="9"
          fill={colors.bg}
          stroke={colors.border}
          strokeWidth="1.5"
        />
        <path
          d="M 20 12.64 A 7 7 0 1 0 20 23.36"
          stroke={colors.ink}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <circle cx="25.6" cy="22.8" r="2.4" fill={colors.accent} />
      </svg>

      {showWordmark && (
        <span
          className={`font-display font-bold tracking-tight leading-none ${dims.text}`}
          style={{ color: colors.ink }}
        >
          C<span style={{ color: colors.accent }}>.</span>shop
        </span>
      )}
    </span>
  );
};
