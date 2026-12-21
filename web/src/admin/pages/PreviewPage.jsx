/** Pré-visualização do rascunho com os mesmos componentes do site público (só no painel de administração). */
import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Center, Loader } from '@mantine/core';
import { buildSiteModel } from '@sm/shared/content.js';
import { UI, LANG_NAME_PT } from '@sm/shared/i18n.js';
import { withMarkdownHtml } from '@sm/shared/markdown.js';
import { useContent, useLangs } from '../ContentContext.jsx';
import { Site } from '../../public/Site.jsx';
import '../../public/site.css';
import '../../public/designs.css';

export function PreviewPage() {
  const { lang: param } = useParams();
  const { state } = useContent();
  const langs = useLangs();
  const lang = langs.includes(param) ? param : 'pt';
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
  return (
    <>
      <div className="preview-banner" role="status">
        <span>Pré-visualização do rascunho ({lang.toUpperCase()}) — não é o site publicado.</span>
        {langs
          .filter((l) => l !== lang)
          .map((l) => (
            <Link key={l} to={`/preview/${l}`}>
              Ver em {LANG_NAME_PT[l].toLowerCase()}
            </Link>
          ))}
        <Link to="/">Voltar ao painel de administração</Link>
      </div>
      <style>{`:root{--sm-accent-light:${state.draft.settings.accent.light};--sm-accent-dark:${state.draft.settings.accent.dark}}`}</style>
      <div data-testid="preview">
        <Site model={model} lang={lang} preview />
      </div>
    </>
  );
}
