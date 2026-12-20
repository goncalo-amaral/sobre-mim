/** Hidratação do HTML pré-renderizado (dados no <script type="application/json" id="site-data">). */
import { hydrateRoot } from 'react-dom/client';
import '@fontsource-variable/inter/wght.css';
import '@sm/shared/tokens.css';
import './site.css';
import { Site } from './Site.jsx';

const el = document.getElementById('site-data');
if (el) {
  const model = JSON.parse(el.textContent);
  hydrateRoot(document.getElementById('root'), <Site model={model} lang={model.lang} />);
}
