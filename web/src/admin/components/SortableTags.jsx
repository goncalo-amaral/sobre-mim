/**
 * Etiquetas reordenáveis: escreve-se e carrega-se em Enter (ou vírgula) para acrescentar; arrasta-se a etiqueta
 * com o rato, com o dedo (toque longo) ou com o teclado (espaço, setas, espaço). Delete apaga a etiqueta focada.
 */
import { useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CloseButton, Pill, PillsInput } from '@mantine/core';
import { sortableAccessibility } from './SortableList.jsx';

function Tag({ id, label, onRemove }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    attributes: { roleDescription: 'etiqueta que se pode mover' },
  });
  return (
    <Pill
      ref={setNodeRef}
      className="sortable-tag"
      withRemoveButton
      onRemove={onRemove}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        opacity: isDragging ? 0.7 : 1,
        position: 'relative',
        zIndex: isDragging ? 5 : undefined,
      }}
      {...attributes}
      {...listeners}
      // Escape a meio do movimento cancela só o movimento, não fecha a janela.
      data-mantine-stop-propagation={isDragging}
      // Sem isto, tocar numa etiqueta punha o foco no campo de texto (e abria o teclado do telemóvel).
      onMouseDown={(e) => {
        listeners?.onMouseDown?.(e);
        e.stopPropagation();
      }}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (!isDragging && (e.key === 'Delete' || e.key === 'Backspace')) {
          e.preventDefault();
          onRemove();
        } else listeners?.onKeyDown?.(e);
      }}
    >
      {label}
    </Pill>
  );
}

/**
 * @param {{ label: string, value: string[], onChange: (tags: string[]) => void,
 *           maxTags?: number, maxLength?: number }} props
 */
export function SortableTags({ label, value, onChange, maxTags = 30, maxLength = 40 }) {
  const [text, setText] = useState('');
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  // O id é o próprio texto; um repetido (dados antigos) leva a posição.
  const ids = value.map((t, i) => (value.indexOf(t) === i ? t : `${t}#${i}`));

  function add(raw) {
    const next = [...value];
    for (const part of raw.split(/[,\n]/)) {
      const tag = part.trim().slice(0, maxLength).trim();
      const repeated = next.some((t) => t.toLowerCase() === tag.toLowerCase());
      if (tag && !repeated && next.length < maxTags) next.push(tag);
    }
    if (next.length !== value.length) onChange(next);
    setText('');
  }
  const remove = (i) => onChange(value.filter((_, j) => j !== i));

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={({ active, over }) => {
        if (over && active.id !== over.id) {
          onChange(arrayMove(value, ids.indexOf(active.id), ids.indexOf(over.id)));
        }
      }}
      accessibility={sortableAccessibility(ids, (id) => value[ids.indexOf(id)])}
    >
      <PillsInput
        label={label}
        description="Enter para acrescentar; arrasta para mudar a ordem"
        rightSection={
          value.length > 0 && (
            <CloseButton
              size="sm"
              aria-label={`Limpar ${label.toLowerCase()}`}
              onClick={() => onChange([])}
            />
          )
        }
      >
        <Pill.Group>
          <SortableContext items={ids} strategy={rectSortingStrategy}>
            {value.map((t, i) => (
              <Tag key={ids[i]} id={ids[i]} label={t} onRemove={() => remove(i)} />
            ))}
          </SortableContext>
          <PillsInput.Field
            value={text}
            maxLength={maxLength}
            onChange={(e) => setText(e.currentTarget.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text');
              if (!/[,\n]/.test(pasted)) return;
              e.preventDefault();
              add(`${text}${pasted}`);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                add(text);
              } else if (e.key === 'Backspace' && !text && value.length > 0) {
                e.preventDefault();
                remove(value.length - 1);
              }
            }}
            onBlur={() => add(text)}
          />
        </Pill.Group>
      </PillsInput>
    </DndContext>
  );
}
