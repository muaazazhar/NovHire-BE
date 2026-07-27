/**
 * Novalith Labs — Component style tokens
 * Buttons, forms, tables, modals, cards, notifications
 */

import { colors } from './colors';
import { radius, shadows, spacing, motion } from './foundation';
import { fontFamilies, fontWeights, typography } from './typography';

export const buttonTokens = {
  height: {
    sm: 32,
    md: 40,
    lg: 48,
  },
  paddingX: {
    sm: spacing[3],
    md: spacing[4],
    lg: spacing[6],
  },
  borderRadius: radius.md,
  fontWeight: fontWeights.medium,
  fontFamily: fontFamilies.body,
  transition: `all ${motion.duration.fast} ${motion.easing.standard}`,
  variants: {
    primary: {
      background: colors.brand.primary,
      color: colors.light.textInverse,
      border: 'transparent',
      hoverBackground: colors.brand.primaryHover,
      activeBackground: colors.brand.primaryActive,
      shadow: shadows.xs,
    },
    secondary: {
      background: colors.brand.secondary,
      color: colors.light.textInverse,
      border: 'transparent',
      hoverBackground: colors.brand.secondaryHover,
      activeBackground: colors.brand.secondaryActive,
      shadow: shadows.xs,
    },
    accent: {
      background: colors.brand.accent,
      color: colors.light.textInverse,
      border: 'transparent',
      hoverBackground: colors.brand.accentHover,
      activeBackground: colors.brand.accentActive,
      shadow: shadows.xs,
    },
    outline: {
      background: 'transparent',
      color: colors.light.textPrimary,
      border: colors.light.border,
      hoverBackground: colors.light.background,
      activeBackground: colors.light.border,
      shadow: 'none',
    },
    ghost: {
      background: 'transparent',
      color: colors.light.textSecondary,
      border: 'transparent',
      hoverBackground: colors.light.background,
      activeBackground: colors.light.border,
      shadow: 'none',
    },
    danger: {
      background: colors.semantic.danger,
      color: colors.light.textInverse,
      border: 'transparent',
      hoverBackground: colors.semantic.dangerHover,
      activeBackground: '#B91C1C',
      shadow: shadows.xs,
    },
  },
} as const;

export const formTokens = {
  controlHeight: {
    sm: 32,
    md: 40,
    lg: 48,
  },
  borderRadius: radius.md,
  borderColor: colors.light.border,
  borderColorHover: colors.light.borderStrong,
  borderColorFocus: colors.brand.primary,
  background: colors.light.surface,
  placeholderColor: colors.light.textTertiary,
  label: typography.label,
  helper: typography.caption,
  errorColor: colors.semantic.danger,
  focusShadow: shadows.focus,
  gap: spacing[2],
} as const;

export const tableTokens = {
  headerBackground: colors.light.background,
  headerColor: colors.light.textSecondary,
  headerFontWeight: fontWeights.medium,
  rowHoverBackground: colors.brand.primarySubtle,
  borderColor: colors.light.border,
  cellPadding: `${spacing[3]} ${spacing[4]}`,
  borderRadius: radius.lg,
  fontSize: typography.bodySm.fontSize,
} as const;

export const modalTokens = {
  borderRadius: radius.xl,
  shadow: shadows.xl,
  mask: colors.light.overlay,
  headerPadding: spacing[6],
  bodyPadding: spacing[6],
  footerPadding: spacing[4],
  width: {
    sm: 400,
    md: 560,
    lg: 720,
    xl: 960,
  },
  transition: motion.framer.scaleIn,
} as const;

export const cardTokens = {
  background: colors.light.surface,
  borderColor: colors.light.border,
  borderRadius: radius.lg,
  shadow: shadows.sm,
  shadowHover: shadows.md,
  padding: {
    sm: spacing[4],
    md: spacing[6],
    lg: spacing[8],
  },
  gap: spacing[4],
  transition: `box-shadow ${motion.duration.normal} ${motion.easing.standard}, transform ${motion.duration.normal} ${motion.easing.standard}`,
  hoverTransform: 'translateY(-1px)',
} as const;

export const notificationTokens = {
  borderRadius: radius.lg,
  shadow: shadows.lg,
  padding: spacing[4],
  gap: spacing[3],
  variants: {
    success: {
      background: colors.semantic.successSubtle,
      border: colors.semantic.success,
      color: colors.light.textPrimary,
    },
    warning: {
      background: colors.semantic.warningSubtle,
      border: colors.semantic.warning,
      color: colors.light.textPrimary,
    },
    danger: {
      background: colors.semantic.dangerSubtle,
      border: colors.semantic.danger,
      color: colors.light.textPrimary,
    },
    info: {
      background: colors.semantic.infoSubtle,
      border: colors.brand.primary,
      color: colors.light.textPrimary,
    },
  },
} as const;

export const skeletonTokens = {
  baseColor: colors.light.skeleton,
  shineColor: colors.light.skeletonShine,
  borderRadius: radius.md,
  animationDuration: motion.duration.slower,
} as const;
