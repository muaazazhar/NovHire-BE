/**
 * Novalith Labs — Color tokens
 * Shared across NovaCart, NovaFlow, NovaHire.
 * Never hardcode hex values in product UI; import from here or CSS vars.
 */

export const colors = {
  brand: {
    primary: '#2563EB',
    primaryHover: '#1D4ED8',
    primaryActive: '#1E40AF',
    primarySubtle: '#EFF6FF',
    secondary: '#7C3AED',
    secondaryHover: '#6D28D9',
    secondaryActive: '#5B21B6',
    secondarySubtle: '#F5F3FF',
    accent: '#06B6D4',
    accentHover: '#0891B2',
    accentActive: '#0E7490',
    accentSubtle: '#ECFEFF',
  },
  semantic: {
    success: '#10B981',
    successHover: '#059669',
    successSubtle: '#ECFDF5',
    warning: '#F59E0B',
    warningHover: '#D97706',
    warningSubtle: '#FFFBEB',
    danger: '#EF4444',
    dangerHover: '#DC2626',
    dangerSubtle: '#FEF2F2',
    info: '#2563EB',
    infoSubtle: '#EFF6FF',
  },
  light: {
    background: '#F8FAFC',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    border: '#E2E8F0',
    borderStrong: '#CBD5E1',
    textPrimary: '#0F172A',
    textSecondary: '#64748B',
    textTertiary: '#94A3B8',
    textInverse: '#FFFFFF',
    overlay: 'rgba(15, 23, 42, 0.45)',
    skeleton: '#E2E8F0',
    skeletonShine: '#F1F5F9',
  },
  dark: {
    background: '#0F172A',
    surface: '#1E293B',
    surfaceElevated: '#334155',
    border: '#334155',
    borderStrong: '#475569',
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
    textTertiary: '#64748B',
    textInverse: '#0F172A',
    overlay: 'rgba(0, 0, 0, 0.55)',
    skeleton: '#334155',
    skeletonShine: '#475569',
  },
} as const;

export type ColorTokens = typeof colors;

/** Product accent overrides (same ecosystem, subtle product identity) */
export const productAccents = {
  novalith: colors.brand.primary,
  novacart: colors.brand.primary,
  novaflow: colors.brand.secondary,
  novahire: colors.brand.accent,
} as const;
