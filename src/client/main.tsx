import '@fontsource-variable/bricolage-grotesque/standard.css';
import '@fontsource/dm-serif-display/400-italic.css';
import './design/tokens.css';
import './design/ui.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { brand } from '../config/brand';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

document.title = `${brand.showName} — ${brand.edition}`;
