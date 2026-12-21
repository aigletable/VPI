import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/playwrite-fr-moderne/400.css';
import '@fontsource/andika/400.css';
import '@fontsource/andika/700.css';
import './index.css';
import App from './App';
import { VpiStudentWindow } from './components/vpi/VpiStudentWindow';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

const isVpiWindow =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('view') === 'vpi';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary scopeLabel={isVpiWindow ? 'Écran VPI' : 'Application'}>
      {isVpiWindow ? <VpiStudentWindow /> : <App />}
    </ErrorBoundary>
  </StrictMode>
);
