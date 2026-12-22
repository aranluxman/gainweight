import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App';
import { StoreProvider } from './state/store';
import { ToastProvider } from './state/toast';
import { CelebrationProvider } from './state/celebrate';

registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <ToastProvider>
        <CelebrationProvider>
          <App />
        </CelebrationProvider>
      </ToastProvider>
    </StoreProvider>
  </StrictMode>,
);
