import {Flag, ChevronsRight} from 'lucide-react';
import {memo, useRef, useState, type PointerEvent} from 'react';
import {Mark} from '../lib/trace';
import {Cell} from '../lib/types';
import {useBoard, type Tool} from '../store/board';

const START = -1;
const END = -2;

const MARK_CLASS: Record<number, string> = {
  [Mark.None]: '',
  [Mark.Frontier]: 'cell-frontier',
  [Mark.Visited]: 'cell-visited',
  [Mark.Path]: 'cell-path',
};

/**
 * One square. It subscribes to a single number that encodes everything it
 * needs to draw, so only cells whose state changed re-render.
 */
const CellView = memo(function CellView({index}: {index: number}) {
  const code = useBoard(s =>
    s.start === index
      ? START
      : s.end === index
        ? END
        : s.cells[index] * 4 + s.marks[index],
  );

  if (code === START || code === END) {
    const Icon = code === START ? ChevronsRight : Flag;
    return (
      <div
        data-i={index}
        className={code === START ? 'cell cell-start' : 'cell cell-end'}>
        <Icon
          className={code === START ? 'size-[62%]' : 'size-[62%]'}
          strokeWidth={2.75}
          aria-hidden
        />
      </div>
    );
  }

  const cell = code >> 2;
  const mark = code & 3;
  const className =
    cell === Cell.Wall
      ? 'cell cell-wall'
      : `cell ${MARK_CLASS[mark]} ${cell === Cell.Weight ? 'cell-weight' : ''}`;
  return <div data-i={index} className={className} />;
});

const TOOL_VALUE: Record<Tool, Cell> = {
  wall: Cell.Wall,
  weight: Cell.Weight,
  erase: Cell.Empty,
};

/** Every cell on the straight line between two cells (Bresenham). */
function cellsBetween(cols: number, from: number, to: number): number[] {
  let r0 = Math.floor(from / cols);
  let c0 = from % cols;
  const r1 = Math.floor(to / cols);
  const c1 = to % cols;
  const dr = Math.abs(r1 - r0);
  const dc = Math.abs(c1 - c0);
  const sr = r0 < r1 ? 1 : -1;
  const sc = c0 < c1 ? 1 : -1;
  let err = dc - dr;
  const result = [from];
  while (r0 !== r1 || c0 !== c1) {
    const e2 = 2 * err;
    if (e2 > -dr) {
      err -= dr;
      c0 += sc;
    }
    if (e2 < dc) {
      err += dc;
      r0 += sr;
    }
    result.push(r0 * cols + c0);
  }
  return result;
}

type Drag =
  {kind: 'paint'; value: Cell; last: number} | {kind: 'start' | 'end'};

export function Board() {
  const rows = useBoard(s => s.rows);
  const cols = useBoard(s => s.cols);
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [movingEndpoint, setMovingEndpoint] = useState(false);

  const cellAt = (x: number, y: number) => {
    const el = document
      .elementFromPoint(x, y)
      ?.closest<HTMLElement>('[data-i]');
    return el && ref.current?.contains(el) ? Number(el.dataset.i) : -1;
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const index = cellAt(event.clientX, event.clientY);
    if (index < 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);

    const board = useBoard.getState();
    if (index === board.start || index === board.end) {
      drag.current = {kind: index === board.start ? 'start' : 'end'};
      setMovingEndpoint(true);
      return;
    }
    // Clicking a cell that already has the tool's value toggles it off.
    const toolValue = TOOL_VALUE[board.tool];
    const value =
      toolValue !== Cell.Empty && board.cells[index] === toolValue
        ? Cell.Empty
        : toolValue;
    drag.current = {kind: 'paint', value, last: index};
    board.paint([index], value);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current) return;
    const index = cellAt(event.clientX, event.clientY);
    if (index < 0) return;
    const board = useBoard.getState();
    if (current.kind === 'paint') {
      if (index === current.last) return;
      board.paint(cellsBetween(board.cols, current.last, index), current.value);
      current.last = index;
    } else {
      board.moveEndpoint(current.kind, index);
    }
  };

  const endDrag = () => {
    drag.current = null;
    setMovingEndpoint(false);
  };

  return (
    <div
      ref={ref}
      className="board mx-auto rounded-lg"
      data-dragging={movingEndpoint || undefined}
      role="img"
      aria-label={`Pathfinding board, ${rows} rows by ${cols} columns. Draw walls and weights with the pointer.`}
      style={{
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        width: `min(100%, calc((100dvh - 15rem) * ${cols / rows}))`,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onContextMenu={event => event.preventDefault()}>
      {Array.from({length: rows * cols}, (_, i) => (
        <CellView key={i} index={i} />
      ))}
    </div>
  );
}
