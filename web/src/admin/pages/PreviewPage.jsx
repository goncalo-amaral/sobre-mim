/** Pré-visualização do rascunho com os mesmos componentes do site público (só no painel de administração). */
import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Center, Loader } from '@mantine/core';
import { buildSiteModel } from '@sm/shared/content.js';
import { UI } from '@sm/shared/i18n.js';
import { withMarkdownHtml } from '@sm/shared/markdown.js';
import { useContent } from '../ContentContext.jsx';
import { Site } from '../../public/Site.jsx';
import '../../public/site.css';
import '../../public/designs.css';

export function PreviewPage() {
  const { lang: param } = useParams();
  const lang = param === 'en' ? 'en' : 'pt';
  const { state } = useContent();
  useEffect(() => {
    document.title = `Pré-visualização (${lang.toUpperCase()}) · Painel de administração`;
    document.documentElement.lang = UI[lang].htmlLang;
    return () => {
      document.documentElement.lang = 'pt-PT';
    };
  }, [lang]);
  if (!state) {
    return (
      <Center h={200}>
        <Loader />
      </Center>
    );
  }
  const model = { ...withMarkdownHtml(buildSiteModel(state.draft, state.media)), lang, cv: null };
  const other = lang === 'pt' ? 'en' : 'pt';
  return (
    <>
      <div className="preview-banner" role="status">
        <span>Pré-visualização do rascunho ({lang.toUpperCase()}) — não é o site publicado.</span>
        <Link to={`/preview/${other}`}>Ver em {other === 'en' ? 'inglês' : 'português'}</Link>
        <Link to="/">Voltar ao painel de administração</Link>
      </div>
      <style>{`:root{--sm-accent-light:${state.draft.settings.accent.light};--sm-accent-dark:${state.draft.settings.accent.dark}}`}</style>
      <div data-testid="preview">
        <Site model={model} lang={lang} preview />
      </div>
    </>
  );
}
