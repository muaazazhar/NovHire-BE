/**
 * Novalith Labs — Typography tokens
 * Headings: Manrope | Body: Inter | Numbers: JetBrains Mono
 */

export const fontFamilies = {
  heading: "'Manrope', 'Inter', system-ui, -apple-system, sans-serif",
  body: "'Inter', system-ui, -apple-system, sans-serif",
  mono: "'JetBrains Mono', 'SF Mono', ui-monospace, monospace",
} as const;

export const fontWeights = {
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
} as const;

/** Type scale — rem based on 16px root */
export const typography = {
  display: {
    fontFamily: fontFamilies.heading,
    fontSize: '2.5rem', // 40
    lineHeight: 1.2,
    fontWeight: fontWeights.bold,
    letterSpacing: '-0.03em',
  },
  h1: {
    fontFamily: fontFamilies.heading,
    fontSize: '2rem', // 32
    lineHeight: 1.25,
    fontWeight: fontWeights.bold,
    letterSpacing: '-0.025em',
  },
  h2: {
    fontFamily: fontFamilies.heading,
    fontSize: '1.5rem', // 24
    lineHeight: 1.3,
    fontWeight: fontWeights.semibold,
    letterSpacing: '-0.02em',
  },
  h3: {
    fontFamily: fontFamilies.heading,
    fontSize: '1.25rem', // 20
    lineHeight: 1.35,
    fontWeight: fontWeights.semibold,
    letterSpacing: '-0.015em',
  },
  h4: {
    fontFamily: fontFamilies.heading,
    fontSize: '1.125rem', // 18
    lineHeight: 1.4,
    fontWeight: fontWeights.semibold,
    letterSpacing: '-0.01em',
  },
  bodyLg: {
    fontFamily: fontFamilies.body,
    fontSize: '1.125rem', // 18
    lineHeight: 1.6,
    fontWeight: fontWeights.regular,
    letterSpacing: '-0.01em',
  },
  body: {
    fontFamily: fontFamilies.body,
    fontSize: '0.9375rem', // 15
    lineHeight: 1.55,
    fontWeight: fontWeights.regular,
    letterSpacing: '-0.005em',
  },
  bodySm: {
    fontFamily: fontFamilies.body,
    fontSize: '0.875rem', // 14
    lineHeight: 1.5,
    fontWeight: fontWeights.regular,
    letterSpacing: '0',
  },
  caption: {
    fontFamily: fontFamilies.body,
    fontSize: '0.75rem', // 12
    lineHeight: 1.45,
    fontWeight: fontWeights.medium,
    letterSpacing: '0.01em',
  },
  label: {
    fontFamily: fontFamilies.body,
    fontSize: '0.8125rem', // 13
    lineHeight: 1.4,
    fontWeight: fontWeights.medium,
    letterSpacing: '0.01em',
  },
  mono: {
    fontFamily: fontFamilies.mono,
    fontSize: '0.875rem',
    lineHeight: 1.5,
    fontWeight: fontWeights.regular,
    letterSpacing: '0',
  },
  monoSm: {
    fontFamily: fontFamilies.mono,
    fontSize: '0.75rem',
    lineHeight: 1.45,
    fontWeight: fontWeights.regular,
    letterSpacing: '0',
  },
} as const;

/** Google Fonts import URL for apps */
export const fontImportUrl =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Manrope:wght@500;600;700&display=swap';
