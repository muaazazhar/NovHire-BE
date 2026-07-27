/**
 * Example Ant Design ConfigProvider wiring for Novalith products.
 * Copy into each frontend app (or import when @novalith/branding is linked).
 */

import React, { useEffect, useMemo } from 'react';
import { ConfigProvider, App as AntApp } from 'antd';
import {
  lightTheme,
  darkTheme,
  createProductTheme,
  type NovalithProduct,
} from '../themes';
import { fontImportUrl } from '../tokens/typography';

export type ThemeMode = 'light' | 'dark';

export interface NovalithThemeProviderProps {
  product?: NovalithProduct;
  mode?: ThemeMode;
  children: React.ReactNode;
}

export function NovalithThemeProvider({
  product = 'novalith',
  mode = 'light',
  children,
}: NovalithThemeProviderProps) {
  const theme = useMemo(
    () =>
      product === 'novalith'
        ? mode === 'light'
          ? lightTheme
          : darkTheme
        : createProductTheme(product, mode),
    [product, mode],
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', mode);
    document.documentElement.setAttribute('data-product', product);

    const id = 'novalith-fonts';
    if (!document.getElementById(id)) {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href = fontImportUrl;
      document.head.appendChild(link);
    }
  }, [mode, product]);

  return (
    <ConfigProvider theme={theme}>
      <AntApp>{children}</AntApp>
    </ConfigProvider>
  );
}
