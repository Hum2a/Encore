import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AnalyticsRoot } from './components/analytics-root.js';
import { ProgressSyncRoot } from './components/progress-sync-root.js';
import { App } from './App.js';
import './app.css';

// Register only in production builds. Dev Vite HMR + a caching SW fight each other.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/sw.js').catch(() => {
    // PWA optional
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AnalyticsRoot>
        <ProgressSyncRoot>
          <App />
        </ProgressSyncRoot>
      </AnalyticsRoot>
    </BrowserRouter>
  </StrictMode>,
);
