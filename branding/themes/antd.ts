/**
 * Novalith Labs — Ant Design v5 Theme Tokens
 * Light + Dark algorithms. Map design tokens → Ant Design ConfigProvider theme.
 */

import type { ThemeConfig } from 'antd';
import { theme as antdTheme } from 'antd';
import { colors } from '../tokens/colors';
import { fontFamilies, fontWeights } from '../tokens/typography';
import { radius, motion } from '../tokens/foundation';

const sharedToken: ThemeConfig['token'] = {
  fontFamily: fontFamilies.body,
  fontFamilyCode: fontFamilies.mono,
  fontWeightStrong: fontWeights.semibold,
  borderRadius: 8,
  borderRadiusLG: 12,
  borderRadiusSM: 6,
  borderRadiusXS: 4,
  controlHeight: 40,
  controlHeightLG: 48,
  controlHeightSM: 32,
  lineWidth: 1,
  motionDurationFast: motion.duration.fast,
  motionDurationMid: motion.duration.normal,
  motionDurationSlow: motion.duration.slow,
  wireframe: false,
};

export const lightTheme: ThemeConfig = {
  algorithm: antdTheme.defaultAlgorithm,
  token: {
    ...sharedToken,
    colorPrimary: colors.brand.primary,
    colorInfo: colors.brand.primary,
    colorSuccess: colors.semantic.success,
    colorWarning: colors.semantic.warning,
    colorError: colors.semantic.danger,
    colorLink: colors.brand.primary,
    colorTextBase: colors.light.textPrimary,
    colorText: colors.light.textPrimary,
    colorTextSecondary: colors.light.textSecondary,
    colorTextTertiary: colors.light.textTertiary,
    colorTextQuaternary: colors.light.textTertiary,
    colorBgBase: colors.light.background,
    colorBgContainer: colors.light.surface,
    colorBgElevated: colors.light.surfaceElevated,
    colorBgLayout: colors.light.background,
    colorBorder: colors.light.border,
    colorBorderSecondary: colors.light.border,
    colorFillSecondary: colors.brand.primarySubtle,
    colorFillTertiary: colors.light.background,
    colorFillQuaternary: colors.light.background,
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.04)',
    boxShadowSecondary: '0 4px 12px rgba(15, 23, 42, 0.06), 0 2px 4px rgba(15, 23, 42, 0.04)',
  },
  components: {
    Button: {
      primaryShadow: '0 1px 2px rgba(37, 99, 235, 0.2)',
      fontWeight: fontWeights.medium,
      borderRadius: 8,
      controlHeight: 40,
      paddingInline: 16,
    },
    Input: {
      activeBorderColor: colors.brand.primary,
      hoverBorderColor: colors.light.borderStrong,
      activeShadow: '0 0 0 3px rgba(37, 99, 235, 0.25)',
      borderRadius: 8,
    },
    Select: {
      borderRadius: 8,
      controlHeight: 40,
      optionSelectedBg: colors.brand.primarySubtle,
    },
    Card: {
      borderRadiusLG: 12,
      paddingLG: 24,
    },
    Modal: {
      borderRadiusLG: 16,
      contentBg: colors.light.surface,
      headerBg: colors.light.surface,
    },
    Table: {
      headerBg: colors.light.background,
      headerColor: colors.light.textSecondary,
      rowHoverBg: colors.brand.primarySubtle,
      borderColor: colors.light.border,
      borderRadius: 12,
    },
    Menu: {
      itemBorderRadius: 8,
      itemSelectedBg: colors.brand.primarySubtle,
      itemSelectedColor: colors.brand.primary,
      itemHoverBg: colors.light.background,
    },
    Notification: {
      borderRadiusLG: 12,
    },
    Message: {
      borderRadiusLG: 8,
    },
    Tag: {
      borderRadiusSM: 6,
    },
    Tabs: {
      itemSelectedColor: colors.brand.primary,
      inkBarColor: colors.brand.primary,
      itemHoverColor: colors.brand.primaryHover,
    },
    Layout: {
      bodyBg: colors.light.background,
      headerBg: colors.light.surface,
      siderBg: colors.light.surface,
      triggerBg: colors.light.background,
    },
    Typography: {
      fontFamilyCode: fontFamilies.mono,
      titleMarginBottom: '0.5em',
      titleMarginTop: '0',
    },
  },
};

export const darkTheme: ThemeConfig = {
  algorithm: antdTheme.darkAlgorithm,
  token: {
    ...sharedToken,
    colorPrimary: colors.brand.primary,
    colorInfo: colors.brand.primary,
    colorSuccess: colors.semantic.success,
    colorWarning: colors.semantic.warning,
    colorError: colors.semantic.danger,
    colorLink: '#60A5FA',
    colorTextBase: colors.dark.textPrimary,
    colorText: colors.dark.textPrimary,
    colorTextSecondary: colors.dark.textSecondary,
    colorTextTertiary: colors.dark.textTertiary,
    colorTextQuaternary: colors.dark.textTertiary,
    colorBgBase: colors.dark.background,
    colorBgContainer: colors.dark.surface,
    colorBgElevated: colors.dark.surfaceElevated,
    colorBgLayout: colors.dark.background,
    colorBorder: colors.dark.border,
    colorBorderSecondary: colors.dark.border,
    colorFillSecondary: 'rgba(37, 99, 235, 0.16)',
    colorFillTertiary: colors.dark.surfaceElevated,
    colorFillQuaternary: colors.dark.border,
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.35), 0 1px 2px rgba(0, 0, 0, 0.25)',
    boxShadowSecondary: '0 4px 12px rgba(0, 0, 0, 0.4), 0 2px 4px rgba(0, 0, 0, 0.3)',
  },
  components: {
    Button: {
      primaryShadow: '0 1px 2px rgba(0, 0, 0, 0.3)',
      fontWeight: fontWeights.medium,
      borderRadius: 8,
      controlHeight: 40,
      paddingInline: 16,
    },
    Input: {
      activeBorderColor: colors.brand.primary,
      hoverBorderColor: colors.dark.borderStrong,
      activeShadow: '0 0 0 3px rgba(37, 99, 235, 0.4)',
      borderRadius: 8,
    },
    Select: {
      borderRadius: 8,
      controlHeight: 40,
      optionSelectedBg: 'rgba(37, 99, 235, 0.2)',
    },
    Card: {
      borderRadiusLG: 12,
      paddingLG: 24,
    },
    Modal: {
      borderRadiusLG: 16,
      contentBg: colors.dark.surface,
      headerBg: colors.dark.surface,
    },
    Table: {
      headerBg: colors.dark.background,
      headerColor: colors.dark.textSecondary,
      rowHoverBg: 'rgba(37, 99, 235, 0.12)',
      borderColor: colors.dark.border,
      borderRadius: 12,
    },
    Menu: {
      itemBorderRadius: 8,
      itemSelectedBg: 'rgba(37, 99, 235, 0.2)',
      itemSelectedColor: '#60A5FA',
      itemHoverBg: colors.dark.surfaceElevated,
      darkItemBg: colors.dark.surface,
      darkSubMenuItemBg: colors.dark.background,
    },
    Notification: {
      borderRadiusLG: 12,
    },
    Layout: {
      bodyBg: colors.dark.background,
      headerBg: colors.dark.surface,
      siderBg: colors.dark.surface,
      triggerBg: colors.dark.surfaceElevated,
    },
    Typography: {
      fontFamilyCode: fontFamilies.mono,
    },
  },
};

export type NovalithProduct = 'novalith' | 'novacart' | 'novaflow' | 'novahire';

const productPrimary: Record<NovalithProduct, string> = {
  novalith: colors.brand.primary,
  novacart: colors.brand.primary,
  novaflow: colors.brand.secondary,
  novahire: colors.brand.accent,
};

/** Clone light/dark theme with product primary accent */
export function createProductTheme(
  product: NovalithProduct,
  mode: 'light' | 'dark' = 'light',
): ThemeConfig {
  const base = mode === 'light' ? lightTheme : darkTheme;
  const primary = productPrimary[product];
  return {
    ...base,
    token: {
      ...base.token,
      colorPrimary: primary,
      colorInfo: primary,
      colorLink: mode === 'light' ? primary : primary,
    },
  };
}

export { radius, antdTheme };
