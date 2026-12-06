import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { useJogo } from './store';
import './ui/estilo.css';

useJogo.getState().carregar();

const raiz = document.getElementById('root');
if (!raiz) throw new Error('Elemento #root ausente');
createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
