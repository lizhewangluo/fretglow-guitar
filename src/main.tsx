import './polyfills';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { guitarSynth } from './audio/guitarSynth';

// Unlock iOS Safari / WKWebView Web Audio reliably on the very first touch
const unlockAudioOnce = () => {
  guitarSynth.unlock();
};
window.addEventListener('touchstart', unlockAudioOnce, { passive: true, once: true });
window.addEventListener('pointerdown', unlockAudioOnce, { passive: true, once: true });

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
