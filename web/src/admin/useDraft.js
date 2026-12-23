/** Cópia local do rascunho de um domínio, com validação zod e aviso de alterações por guardar. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { CONTENT_SCHEMAS, validate } from '@sm/shared/schema.js';
import { useContent } from './ContentContext.jsx';

/** Erros por caminho ("items.0.start" → mensagem). */
export function errorMap(errors) {
  return Object.fromEntries((errors ?? []).map((e) => [e.path, e.message]));
}

export function useDraft(domain) {
  const { state, saveDraft, discard } = useContent();
  const saved = state.draft[domain];
  const [local, setLocal] = useState(saved);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Quando o rascunho guardado muda (gravar, descartar, recarregar), recomeça a partir dele.
  useEffect(() => {
    setLocal(saved);
    setErrors({});
  }, [saved]);

  const changed = useMemo(() => JSON.stringify(local) !== JSON.stringify(saved), [local, saved]);

  useEffect(() => {
    if (!changed) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changed]);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      changed && currentLocation.pathname !== nextLocation.pathname,
  );

  // Com erros à vista, volta a validar a cada alteração: um erro desaparece quando é corrigido e
  // acompanha o seu item se a ordem mudar.
  const setValue = useCallback(
    (next) => {
      setLocal(next);
      setErrors((prev) =>
        Object.keys(prev).length ? errorMap(validate(CONTENT_SCHEMAS[domain], next).errors) : prev,
      );
    },
    [domain],
  );

  const save = useCallback(async () => {
    const checked = validate(CONTENT_SCHEMAS[domain], local);
    if (!checked.success) {
      setErrors(errorMap(checked.errors));
      return false;
    }
    setErrors({});
    setSaving(true);
    const ok = await saveDraft(domain, checked.data);
    setSaving(false);
    return ok;
  }, [domain, local, saveDraft]);

  return {
    value: local,
    setValue,
    errors,
    changed,
    saving,
    save,
    reset: () => {
      setLocal(saved);
      setErrors({});
    },
    discardDraft: () => discard(domain),
    isDirty: state.dirty.includes(domain),
    blocker,
  };
}
