import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import ExtraToolsApp from './ExtraToolsApp.tsx';
import './index.css';

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

const extraToolsRootElement = document.getElementById('extraToolsRoot');
if (extraToolsRootElement) {
  createRoot(extraToolsRootElement).render(
    <StrictMode>
      <ExtraToolsApp />
    </StrictMode>,
  );
}
