/**
 * Lista reordenável: arrastar (rato, toque ou teclado: espaço para pegar, setas, espaço para largar)
 * e, em alternativa, botões ↑/↓ — sempre visíveis, para o telemóvel e para quem prefere.
 */
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ActionIcon, Group, Paper, Stack } from '@mantine/core';
import { IconArrowDown, IconArrowUp, IconGripVertical } from '@tabler/icons-react';

/** Instruções e anúncios em português para leitores de ecrã. */
export const sortableAccessibility = (ids, labelOf) => ({
  screenReaderInstructions: {
    draggable:
      'Para mover, carrega em espaço, usa as setas e carrega outra vez em espaço para largar. Escape cancela.',
  },
  announcements: {
    onDragStart: ({ active }) => `A mover ${labelOf(active.id)}.`,
    onDragOver: ({ over }) => (over ? `Posição ${ids.indexOf(over.id) + 1} de ${ids.length}.` : ''),
    onDragEnd: ({ over }) =>
      over ? `Largado na posição ${ids.indexOf(over.id) + 1}.` : 'Largado.',
    onDragCancel: () => 'Cancelado.',
  },
});

function Row({ id, index, count, onMove, children, label, stacked, actions }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });
  return (
    <Paper
      ref={setNodeRef}
      withBorder
      p="xs"
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.7 : 1,
        position: 'relative',
        zIndex: isDragging ? 5 : undefined,
      }}
    >
      <Group
        wrap="nowrap"
        gap="xs"
        align="center"
        className={stacked ? 'sortable-row--stacked' : undefined}
      >
        <ActionIcon
          variant="subtle"
          color="gray"
          className="sortable-handle"
          aria-label={`Arrastar ${label}`}
          {...attributes}
          {...listeners}
        >
          <IconGripVertical size={18} />
        </ActionIcon>
        <div className="sortable-row__content">{children}</div>
        <Group gap={2} wrap="nowrap" className="sortable-row__move">
          {actions}
          <ActionIcon
            variant="subtle"
            aria-label={`Subir ${label}`}
            disabled={index === 0}
            onClick={() => onMove(index, index - 1)}
            size="lg"
          >
            <IconArrowUp size={18} />
          </ActionIcon>
          <ActionIcon
            variant="subtle"
            aria-label={`Descer ${label}`}
            disabled={index === count - 1}
            onClick={() => onMove(index, index + 1)}
            size="lg"
          >
            <IconArrowDown size={18} />
          </ActionIcon>
        </Group>
      </Group>
    </Paper>
  );
}

/**
 * `renderActions`: botões do item, ao lado das setas.
 * `stacked`: no telemóvel, o conteúdo fica por baixo dos botões, a toda a largura.
 * @param {{ items: any[], getId?: (x:any)=>string, getLabel: (x:any)=>string,
 *           onChange: (items:any[])=>void, renderItem: (x:any, i:number)=>any,
 *           renderActions?: (x:any, i:number)=>any, stacked?: boolean }} props
 */
export function SortableList({
  items,
  getId = (x) => x.id,
  getLabel,
  onChange,
  renderItem,
  renderActions,
  stacked,
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = items.map(getId);
  const move = (from, to) => onChange(arrayMove(items, from, to));

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={({ active, over }) => {
        if (over && active.id !== over.id) move(ids.indexOf(active.id), ids.indexOf(over.id));
      }}
      accessibility={sortableAccessibility(ids, (id) => getLabel(items[ids.indexOf(id)]))}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <Stack gap="xs">
          {items.map((item, i) => (
            <Row
              key={getId(item)}
              id={getId(item)}
              index={i}
              count={items.length}
              onMove={move}
              label={getLabel(item)}
              stacked={stacked}
              actions={renderActions?.(item, i)}
            >
              {renderItem(item, i)}
            </Row>
          ))}
        </Stack>
      </SortableContext>
    </DndContext>
  );
}
