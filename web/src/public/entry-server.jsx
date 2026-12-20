/** Renderização no servidor (usada pela API ao publicar). */
import { renderToString } from 'react-dom/server';
import { Site } from './Site.jsx';

export function render(model, lang) {
  return renderToString(<Site model={model} lang={lang} />);
}
