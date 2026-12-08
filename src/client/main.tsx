import '@fontsource-variable/bricolage-grotesque/standard.css';
import '@fontsource/dm-serif-display/400-italic.css';
import '@fontsource/dm-serif-display/400.css';
import './design/tokens.css';
import './design/ui.css';
import { StrictMode } from 'react';
import { MotionConfig } from 'motion/react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { brand } from '../config/brand';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Respect the OS "reduce motion" setting everywhere. Animations never drive scoring. */}
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>,
);

document.title = `${brand.shortName} · ${brand.abbreviation}`;
