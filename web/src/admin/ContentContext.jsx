/**
 * Estado do conteúdo no painel de administração: rascunhos, versões, o que falta publicar e a biblioteca de media.
 * Cada página edita uma cópia local e grava o domínio com a versão (409 se mudou entretanto).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { notifications } from '@mantine/notifications';
import { siteLangs } from '@sm/shared/schema.js';
import { api, ApiError } from './api.js';

const Ctx = createContext(null);

export function ContentProvider({ children }) {
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    try {
      setState(await api.get('/content'));
      setError(null);
    } catch (err) {
      setError(err);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  /** Grava o rascunho de um domínio. Devolve true se correu bem. */
  const saveDraft = useCallback(
    async (domain, draft) => {
      try {
        const out = await api.put(`/content/${domain}`, { version: state.versions[domain], draft });
        setState((s) => ({
          ...s,
          versions: { ...s.versions, [domain]: out.version },
          draft: { ...s.draft, [domain]: out.draft },
          dirty: out.dirty
            ? [...new Set([...s.dirty, domain])]
            : s.dirty.filter((d) => d !== domain),
        }));
        notifications.show({ color: 'teal', message: 'Rascunho guardado' });
        return true;
      } catch (err) {
        reportError(err, reload);
        return false;
      }
    },
    [state, reload],
  );

  const discard = useCallback(
    async (domain) => {
      try {
        await api.post(`/content/${domain}/discard`, { version: state.versions[domain] });
        await reload();
        notifications.show({ message: 'Alterações descartadas' });
        return true;
      } catch (err) {
        reportError(err, reload);
        return false;
      }
    },
    [state, reload],
  );

  const setMedia = useCallback((updater) => {
    setState((s) => ({ ...s, media: typeof updater === 'function' ? updater(s.media) : updater }));
  }, []);

  const setSiteStatus = useCallback((siteStatus) => {
    setState((s) => ({ ...s, siteStatus }));
  }, []);

  const value = useMemo(
    () => ({ state, error, reload, saveDraft, discard, setMedia, setSiteStatus }),
    [state, error, reload, saveDraft, discard, setMedia, setSiteStatus],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useContent = () => useContext(Ctx);

/** Línguas ativas no rascunho das configurações (PT primeiro): são as que os formulários mostram. */
export function useLangs() {
  const ctx = useContext(Ctx);
  return siteLangs(ctx?.state?.draft?.settings);
}

/** Mostra o erro de um pedido; no 409 oferece recarregar. */
export function reportError(err, reload) {
  if (err instanceof ApiError && err.status === 409 && err.body?.currentVersion) {
    notifications.show({
      color: 'orange',
      title: 'Conflito',
      message: 'Os dados foram alterados noutro separador. A recarregar a versão atual…',
    });
    reload?.();
    return;
  }
  const details = err?.body?.details
    ?.slice(0, 3)
    .map((d) => `${d.path}: ${d.message}`)
    .join('\n');
  notifications.show({
    color: 'red',
    title: err?.message || 'Erro',
    message: details || 'Tenta outra vez.',
    autoClose: 8000,
  });
}
