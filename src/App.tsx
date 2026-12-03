import {lazy, Suspense, useCallback, useState} from 'react';
import GridView from './components/GridView';
import {Header, type Mode} from './components/Header';
import {buildCityHash, isCityHash} from './lib/map/share';
import {buildShareHash} from './lib/share';
import {currentGrid, useBoard} from './store/board';
import {useCity} from './store/city';

// The map pulls in MapLibre and deck.gl, so only load it when needed.
const CityView = lazy(() => import('./components/city/CityView'));

function MapLoading() {
  return (
    <div className="grid flex-1 place-items-center text-sm text-ink-400">
      <span className="animate-pulse">Loading the 3D map…</span>
    </div>
  );
}

export default function App() {
  const [mode, setMode] = useState<Mode>(() =>
    isCityHash(window.location.hash) ? 'map' : 'grid',
  );

  const changeMode = (next: Mode) => {
    // Pause whatever was playing and drop the now stale link.
    useBoard.getState().pause();
    useCity.getState().pause();
    window.history.replaceState(
      null,
      '',
      next === 'map'
        ? '#map'
        : window.location.pathname + window.location.search,
    );
    setMode(next);
  };

  const getShareHash = useCallback(() => {
    if (mode === 'grid')
      return buildShareHash(currentGrid(), useBoard.getState().algorithm);
    const {start, end, profile, algorithm} = useCity.getState();
    return buildCityHash({start, end, profile, algorithm});
  }, [mode]);

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      <Header
        mode={mode}
        onModeChange={changeMode}
        getShareHash={getShareHash}
      />
      {mode === 'grid' ? (
        <GridView />
      ) : (
        <Suspense fallback={<MapLoading />}>
          <CityView />
        </Suspense>
      )}
    </div>
  );
}
