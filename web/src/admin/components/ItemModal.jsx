import { useEffect, useState } from 'react';
import { Button, Group, Modal } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { validate } from '@sm/shared/schema.js';
import { errorMap } from '../useDraft.js';

/** Janela de edição de um item: valida com o schema do item antes de aplicar à lista. */
export function ItemModal({ opened, title, item, schema, onClose, onApply, children }) {
  const [value, setValue] = useState(item);
  const [errors, setErrors] = useState({});
  const mobile = useMediaQuery('(max-width: 48em)');
  useEffect(() => {
    setValue(item);
    setErrors({});
  }, [item]);
  if (!value) return null;
  const set = (patch) => setValue((v) => ({ ...v, ...patch }));
  function apply() {
    const r = validate(schema, value);
    if (!r.success) return setErrors(errorMap(r.errors));
    onApply(r.data);
  }
  return (
    <Modal opened={opened} onClose={onClose} title={title} size="xl" fullScreen={mobile}>
      {children({ item: value, set, errors })}
      <Group justify="flex-end" mt="lg">
        <Button variant="default" onClick={onClose}>
          Cancelar
        </Button>
        <Button onClick={apply}>Aplicar</Button>
      </Group>
    </Modal>
  );
}
