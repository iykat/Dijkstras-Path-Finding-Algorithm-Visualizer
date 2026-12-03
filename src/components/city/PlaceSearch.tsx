import {Loader2, MapPin, Search} from 'lucide-react';
import type {Map as MapLibreMap} from 'maplibre-gl';
import {useEffect, useId, useState} from 'react';
import {searchPlaces, type Place} from '../../lib/map/geocode';
import {useCity} from '../../store/city';

export function PlaceSearch({map}: {map: MapLibreMap | null}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const picking = useCity(s => s.picking);
  const listId = useId();

  useEffect(() => {
    const text = query.trim();
    if (text.length < 3) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const center = map?.getCenter();
        const places = await searchPlaces(
          text,
          center ? [center.lng, center.lat] : null,
          controller.signal,
        );
        setResults(places);
        setActive(0);
        setError(null);
      } catch (e) {
        if (!controller.signal.aborted) setError(String(e));
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, map]);

  const choose = (place: Place) => {
    useCity.getState().setPoint(picking, place.position);
    setQuery('');
    setResults([]);
  };

  return (
    <div className="relative">
      <label className="flex items-center gap-2 rounded-xl bg-ink-900/80 px-3 py-2 ring-1 ring-ink-700 focus-within:ring-cyan-400/70">
        {searching ? (
          <Loader2 className="size-4 animate-spin text-ink-400" />
        ) : (
          <Search className="size-4 text-ink-400" />
        )}
        <span className="sr-only">Search for a place</span>
        <input
          value={query}
          onChange={e => {
            setQuery(e.target.value);
            if (e.target.value.trim().length < 3) setResults([]);
          }}
          onKeyDown={e => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive(a => Math.min(a + 1, results.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive(a => Math.max(a - 1, 0));
            } else if (e.key === 'Enter' && results[active]) {
              choose(results[active]);
            } else if (e.key === 'Escape') {
              setResults([]);
            }
          }}
          placeholder={`Search a place to set the ${picking === 'start' ? 'start' : 'destination'}`}
          className="w-full bg-transparent text-sm text-white placeholder:text-ink-400 focus:outline-none"
          role="combobox"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
        />
      </label>
      {error && <p className="mt-1 text-xs text-rose-300">{error}</p>}
      {results.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl bg-ink-850 py-1 shadow-2xl ring-1 ring-ink-600">
          {results.map((place, i) => (
            <li
              key={`${place.name}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onMouseDown={e => {
                e.preventDefault();
                choose(place);
              }}
              className={`flex cursor-pointer gap-2 px-3 py-2 text-sm ${i === active ? 'bg-ink-700' : ''}`}>
              <MapPin className="mt-0.5 size-4 shrink-0 text-ink-400" />
              <span className="min-w-0">
                <span className="block truncate text-white">{place.name}</span>
                {place.detail && (
                  <span className="block truncate text-xs text-ink-400">
                    {place.detail}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
