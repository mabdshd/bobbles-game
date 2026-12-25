import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/nunito';
import '@fontsource-variable/bricolage-grotesque';
import './styles.css';
import { App } from './App';
import { listenBack, listenPause, restoreSaved } from './native';
import { setPaused } from './sound';

listenBack();
listenPause(setPaused);

// On the phone, bring back any saved progress first, then start the game.
void restoreSaved().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
