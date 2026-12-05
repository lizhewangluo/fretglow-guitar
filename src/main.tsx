import './polyfills';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { guitarSynth } from './audio/guitarSynth';

// Persistent iOS Safari / WKWebView Web Audio & Media Playback Channel Unlocker
// Handles initial touchend/click gesture AND recovery after iOS background 'interrupted' state
const ensureAudioUnlocked = () => {
  if (!guitarSynth.isRunning()) {
    guitarSynth.unlock();
  }
};

window.addEventListener('touchend', ensureAudioUnlocked, { passive: true, capture: true });
window.addEventListener('click', ensureAudioUnlocked, { passive: true, capture: true });
window.addEventListener('touchstart', ensureAudioUnlocked, { passive: true, capture: true });
window.addEventListener('pointerdown', ensureAudioUnlocked, { passive: true, capture: true });
window.addEventListener('keydown', ensureAudioUnlocked, { passive: true, capture: true });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    ensureAudioUnlocked();
  }
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
