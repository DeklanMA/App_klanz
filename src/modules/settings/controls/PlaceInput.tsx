import { useEffect, useState } from 'react';
import type { Place } from '@/ipc/types';
import { searchPlaces } from '@/lib/weather';
import { inputClass } from '.';

const TYPING_PAUSE = 300;

interface Props {
  value: Place | null;
  onChange: (place: Place) => void;
}

/** Finds a city by name. Nothing is sent before the user types. */
export function PlaceInput({ value, onChange }: Props) {
  const [query, setQuery] = useState<string | null>(null);
  const [found, setFound] = useState<{ query: string; places: Place[]; failed?: boolean }>();
  const name = query?.trim() ?? '';

  useEffect(() => {
    if (name.length < 2) return;
    const abort = new AbortController();
    const timer = window.setTimeout(() => {
      searchPlaces(name, abort.signal).then(
        (places) => setFound({ query: name, places }),
        (error: unknown) => {
          if (abort.signal.aborted) return;
          console.error(error);
          setFound({ query: name, places: [], failed: true });
        },
      );
    }, TYPING_PAUSE);
    return () => {
      window.clearTimeout(timer);
      abort.abort();
    };
  }, [name]);

  const results = name.length >= 2 && found?.query === name ? found : null;
  return (
    <div className="relative">
      <input
        type="text"
        aria-label="City"
        placeholder="Search for a city"
        className={`${inputClass} w-64`}
        value={query ?? value?.name ?? ''}
        onChange={(event) => setQuery(event.target.value)}
        onBlur={() => setQuery(null)}
      />
      {results && (
        <ul className="absolute inset-x-0 top-full z-10 mt-1 rounded-xl border border-line bg-raised p-1 shadow-xl">
          {results.places.map((place) => (
            <li key={`${place.latitude},${place.longitude}`}>
              <button
                type="button"
                className="w-full truncate rounded-lg px-2.5 py-1.5 text-left hover:bg-fill"
                // Before the input's blur, which would remove this list.
                onPointerDown={(event) => {
                  event.preventDefault();
                  onChange(place);
                  setQuery(null);
                }}
              >
                {place.name}
              </button>
            </li>
          ))}
          {results.places.length === 0 && (
            <li className="px-2.5 py-1.5 text-muted">
              {results.failed ? 'Could not reach the weather service' : 'No city found'}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
