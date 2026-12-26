import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import '@/styles/globals.css';
import './style.css';
import { createQueryClient } from '@/lib/query/client';
import { SettingsProvider } from '@/features/settings/SettingsContext';
import { ToastProvider } from '@/components/ui/Toast';
import { AppShell } from '@/features/library/AppShell';

const queryClient = createQueryClient();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <SettingsProvider>
        <ToastProvider>
          <AppShell />
        </ToastProvider>
      </SettingsProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
