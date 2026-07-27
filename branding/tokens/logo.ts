/**
 * Logo geometry constants — keep all product marks aligned.
 * Stroke, radius, and hexagon path are identical across the family.
 */

export const logoGeometry = {
  viewBox: '0 0 32 32',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  /** Favicon app-icon corner radius (px at 32) */
  appIconRadius: 8,
  /** Shared outer hexagon path (32×32) */
  hexagon:
    'M16 3.25 L26.25 9.05 V22.95 L16 28.75 L5.75 22.95 V9.05 Z',
  /** Favicon-scaled hexagon (inset for solid tile) */
  hexagonFavicon:
    'M16 5.5 L24.5 10.4 V21.6 L16 26.5 L7.5 21.6 V10.4 Z',
  primary: '#2563EB',
  onPrimary: '#FFFFFF',
} as const;

export const logoAssets = {
  marks: {
    novalith: '/branding/logos/mark/novalith-labs.svg',
    novacart: '/branding/logos/mark/novacart.svg',
    novaflow: '/branding/logos/mark/novaflow.svg',
    novahire: '/branding/logos/mark/novahire.svg',
  },
  wordmarks: {
    novalith: '/branding/logos/wordmark/novalith-labs.svg',
    novacart: '/branding/logos/wordmark/novacart.svg',
    novaflow: '/branding/logos/wordmark/novaflow.svg',
    novahire: '/branding/logos/wordmark/novahire.svg',
  },
  favicons: {
    novalith: '/branding/logos/favicon/favicon.svg',
    novacart: '/branding/logos/favicon/novacart-favicon.svg',
    novaflow: '/branding/logos/favicon/novaflow-favicon.svg',
    novahire: '/branding/logos/favicon/novahire-favicon.svg',
  },
  loading: '/branding/logos/loading.svg',
} as const;
