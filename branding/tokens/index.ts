export * from './colors';
export * from './typography';
export * from './foundation';
export * from './components';
export * from './logo';

export const brand = {
  company: 'Novalith Labs',
  products: {
    novacart: {
      name: 'NovaCart',
      tagline: 'Commerce infrastructure',
      mark: 'logos/mark/novacart.svg',
      wordmark: 'logos/wordmark/novacart.svg',
      favicon: 'logos/favicon/novacart-favicon.svg',
    },
    novaflow: {
      name: 'NovaFlow',
      tagline: 'Workflow automation',
      mark: 'logos/mark/novaflow.svg',
      wordmark: 'logos/wordmark/novaflow.svg',
      favicon: 'logos/favicon/novaflow-favicon.svg',
    },
    novahire: {
      name: 'NovaHire',
      tagline: 'Hiring & ATS platform',
      mark: 'logos/mark/novahire.svg',
      wordmark: 'logos/wordmark/novahire.svg',
      favicon: 'logos/favicon/novahire-favicon.svg',
    },
  },
  companyMark: 'logos/mark/novalith-labs.svg',
  companyWordmark: 'logos/wordmark/novalith-labs.svg',
  favicon: 'logos/favicon/favicon.svg',
  loading: 'logos/loading.svg',
} as const;
