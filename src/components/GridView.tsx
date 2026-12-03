import {useKeyboardShortcuts} from '../hooks/useKeyboardShortcuts';
import {usePlayback} from '../hooks/usePlayback';
import {gridRate, useBoard, type Tool} from '../store/board';
import {Board} from './Board';
import {Legend} from './Legend';
import {PlaybackBar} from './PlaybackBar';
import {Sidebar} from './Sidebar';
import {StatsBar} from './StatsBar';

const TOOL_KEYS: Record<string, Tool> = {w: 'wall', e: 'weight', x: 'erase'};

const onToolKey = (key: string) => {
  const tool = TOOL_KEYS[key];
  if (tool) useBoard.getState().setTool(tool);
  return Boolean(tool);
};

export default function GridView() {
  usePlayback(useBoard, gridRate);
  useKeyboardShortcuts(useBoard, onToolKey);

  return (
    <div className="flex min-h-0 flex-1 flex-col-reverse lg:flex-row">
      <Sidebar />
      <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 sm:p-6 lg:overflow-y-auto">
        <StatsBar />
        <Board />
        <Legend />
        <PlaybackBar store={useBoard} />
      </main>
    </div>
  );
}
