import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SecurityProvider } from './context/SecurityContext';
import { ThemeProvider } from './context/ThemeContext';
import './index.css';
import App from './App.tsx';

function dismissAppSplash(): void {
  try {
    const win = window as unknown as { __DAFTARCHA_SPLASH_TIMER__?: number };
    if (typeof win.__DAFTARCHA_SPLASH_TIMER__ === 'number') {
      window.clearTimeout(win.__DAFTARCHA_SPLASH_TIMER__);
      delete win.__DAFTARCHA_SPLASH_TIMER__;
    }
    const splash = document.getElementById('app-splash');
    if (!splash) return;
    if (document.documentElement.classList.contains('reduce-motion')) {
      splash.remove();
      return;
    }
    splash.classList.add('splash-hidden');
    window.setTimeout(() => {
      splash.remove();
    }, 240);
  } catch {
    // ignore DOM cleanup errors
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <SecurityProvider>
        <App />
      </SecurityProvider>
    </ThemeProvider>
  </StrictMode>,
);

// Fade out and remove the HTML splash right after the first React paint
window.requestAnimationFrame(() => {
  window.requestAnimationFrame(dismissAppSplash);
});
