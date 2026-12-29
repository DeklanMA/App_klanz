import { getCurrentWindow } from '@tauri-apps/api/window';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { loadSettings } from '@/settings/store';
import '@/theme/index.css';

if (import.meta.env.PROD) {
  // The browser's own menu has no place in a desktop overlay.
  document.addEventListener('contextmenu', (event) => event.preventDefault());
}

const container = document.getElementById('root');
if (!container) throw new Error('index.html has no #root element');

await loadSettings();
createRoot(container).render(
  <StrictMode>
    <App label={getCurrentWindow().label} />
  </StrictMode>,
);
