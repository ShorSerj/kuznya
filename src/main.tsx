import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { initSound, playEvent } from './audio/sound';
import { onGameEvent } from './game/events';
import './styles.css';

initSound();
onGameEvent(playEvent);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
