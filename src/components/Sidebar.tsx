import {BrickWall, Eraser, Info, Sparkles, Trash2, Weight} from 'lucide-react';
import {SHORTCUTS} from '../hooks/useKeyboardShortcuts';
import {getAlgorithm} from '../lib/algorithms';
import {WEIGHT_COST} from '../lib/grid';
import {MAZES} from '../lib/mazes';
import {Cell} from '../lib/types';
import {SIZES, useBoard, type SizeId, type Tool} from '../store/board';
import {AlgorithmPicker} from './AlgorithmPicker';
import {Button, Kbd, Panel, Segmented} from './ui';

function GridAlgorithmPicker() {
  const selected = useBoard(s => s.algorithm);
  const setAlgorithm = useBoard(s => s.setAlgorithm);
  const hasWeights = useBoard(s => s.cells.includes(Cell.Weight));
  const ignoresWeights = hasWeights && !getAlgorithm(selected).weighted;
  return (
    <AlgorithmPicker
      value={selected}
      onChange={setAlgorithm}
      warning={
        ignoresWeights
          ? 'The board has weights, but this algorithm treats them as normal cells.'
          : null
      }
    />
  );
}

const TOOLS = [
  {
    value: 'wall' as Tool,
    label: 'Wall',
    icon: <BrickWall className="size-4" />,
    title: 'Draw walls (W)',
  },
  {
    value: 'weight' as Tool,
    label: 'Weight',
    icon: <Weight className="size-4" />,
    title: 'Draw weights (E)',
  },
  {
    value: 'erase' as Tool,
    label: 'Erase',
    icon: <Eraser className="size-4" />,
    title: 'Erase (X)',
  },
];

function DrawPanel() {
  const tool = useBoard(s => s.tool);
  const setTool = useBoard(s => s.setTool);
  return (
    <Panel title="Draw">
      <Segmented
        label="Drawing tool"
        options={TOOLS}
        value={tool}
        onChange={setTool}
      />
      <p className="flex gap-1.5 text-xs leading-relaxed text-ink-400">
        <Info className="mt-px size-3.5 shrink-0" />
        <span>
          Click and drag on the board. Drag the start and end markers to move
          them. Weights cost {WEIGHT_COST}× a normal step.
        </span>
      </p>
    </Panel>
  );
}

function GeneratePanel() {
  const generateMaze = useBoard(s => s.generateMaze);
  return (
    <Panel title="Generate">
      <div className="grid grid-cols-2 gap-1.5">
        {MAZES.map(maze => (
          <Button
            key={maze.id}
            className="justify-start text-[13px]"
            onClick={() => generateMaze(maze.id)}>
            <Sparkles className="size-3.5 text-violet-300" />
            {maze.name}
          </Button>
        ))}
      </div>
    </Panel>
  );
}

const SIZE_OPTIONS = (Object.keys(SIZES) as SizeId[]).map(id => ({
  value: id,
  label: SIZES[id].label,
  title: `${SIZES[id].cols} × ${SIZES[id].rows}`,
}));

function BoardPanel() {
  const size = useBoard(s => s.size);
  const setSize = useBoard(s => s.setSize);
  const clearBoard = useBoard(s => s.clearBoard);
  return (
    <Panel title="Board">
      <Segmented
        label="Board size"
        options={SIZE_OPTIONS}
        value={size}
        onChange={setSize}
      />
      <Button className="w-full" onClick={clearBoard}>
        <Trash2 className="size-4" />
        Clear walls &amp; weights
      </Button>
    </Panel>
  );
}

function ShortcutsPanel() {
  return (
    <Panel title="Shortcuts" className="hidden lg:block">
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-xs text-ink-400">
        {SHORTCUTS.map(([keys, action]) => (
          <div key={keys} className="contents">
            <dt>
              <Kbd>{keys}</Kbd>
            </dt>
            <dd>{action}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

export function Sidebar() {
  return (
    <aside className="space-y-6 border-ink-800 p-4 sm:p-6 lg:w-[22rem] lg:shrink-0 lg:overflow-y-auto lg:border-r">
      <GridAlgorithmPicker />
      <DrawPanel />
      <GeneratePanel />
      <BoardPanel />
      <ShortcutsPanel />
    </aside>
  );
}
