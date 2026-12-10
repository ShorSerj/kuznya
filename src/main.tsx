import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { initSound, playEvent } from './audio/sound';
import { onGameEvent } from './game/events';
// CSS split by area; the order matters (later files override earlier ones)
import './styles/layout.css';
import './styles/toolbar.css';
import './styles/workshop.css';
import './styles/orders.css';
import './styles/workers.css';
import './styles/controls.css';
import './styles/tree.css';
import './styles/blueprints.css';
import './styles/locations.css';

initSound();
onGameEvent(playEvent);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
