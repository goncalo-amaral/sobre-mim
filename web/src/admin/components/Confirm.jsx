/**
 * Confirmação em janela do Mantine (substitui o confirm() do browser):
 *   const ask = useConfirm();
 *   if (!(await ask({ title, message, confirmLabel, danger: true }))) return;
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Button, Group, Modal, Text } from '@mantine/core';

const ConfirmContext = createContext(null);
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }) {
  const [opened, setOpened] = useState(false);
  // Ficam depois de fechar, para o texto não desaparecer durante a animação.
  const [options, setOptions] = useState({});
  const resolver = useRef(null);

  const answer = useCallback((ok) => {
    resolver.current?.(ok);
    resolver.current = null;
    setOpened(false);
  }, []);

  const ask = useCallback((next) => {
    resolver.current?.(false);
    setOptions(next);
    setOpened(true);
    return new Promise((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  // Voltar atrás no browser muda de página: a pergunta deixa de fazer sentido.
  useEffect(() => {
    const cancel = () => answer(false);
    window.addEventListener('popstate', cancel);
    return () => window.removeEventListener('popstate', cancel);
  }, [answer]);

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      <Modal opened={opened} onClose={() => answer(false)} title={options.title} centered>
        <Text size="sm" style={{ overflowWrap: 'anywhere' }}>
          {options.message}
        </Text>
        <Group justify="flex-end" mt="lg">
          {/* O foco começa em Cancelar: um Enter distraído não apaga nada. */}
          <Button variant="default" data-autofocus onClick={() => answer(false)}>
            Cancelar
          </Button>
          <Button color={options.danger ? 'red' : undefined} onClick={() => answer(true)}>
            {options.confirmLabel}
          </Button>
        </Group>
      </Modal>
    </ConfirmContext.Provider>
  );
}
