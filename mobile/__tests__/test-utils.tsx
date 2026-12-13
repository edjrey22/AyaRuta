import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import React from 'react';
import { ApiClient } from '../src/api/client';
import { AuthProvider } from '../src/auth/AuthContext';

export function renderWithProviders(ui: React.ReactElement, client: Partial<ApiClient>) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider client={client as ApiClient}>{ui}</AuthProvider>
    </QueryClientProvider>,
  );
}

it('utilidad de pruebas', () => expect(renderWithProviders).toBeDefined());
