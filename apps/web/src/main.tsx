import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AnalyticsRoot } from './components/analytics-root.js';
import { App } from './App.js';
import './app.css';

if ('serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/sw.js').catch(() => {
    // PWA optional in dev
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AnalyticsRoot>
        <App />
      </AnalyticsRoot>
    </BrowserRouter>
  </StrictMode>,
);
