import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SecurityProvider } from './context/SecurityContext';
import { ThemeProvider } from './context/ThemeContext';
import './index.css';
import App from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <SecurityProvider>
        <App />
      </SecurityProvider>
    </ThemeProvider>
  </StrictMode>,
);
