import { useState, useRef, useEffect, useCallback } from 'react';
import { useGoogleMaps } from '../hooks/useGoogleMaps';

const PIN_ICON = (
  <svg className="w-3.5 h-3.5 text-slate-400 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
);

async function nominatimSearch(query) {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=6&addressdetails=1`,
    { headers: { 'Accept-Language': 'en' } }
  );
  const data = await res.json();
  return data.map((r) => {
    const a = r.address || {};
    const main = a.road || a.amenity || a.building || r.display_name.split(',')[0];
    const secondary = [a.city || a.town || a.village, a.state, a.country].filter(Boolean).join(', ');
    return { key: String(r.place_id), main, secondary, address: r.display_name, lat: parseFloat(r.lat), lng: parseFloat(r.lon), _type: 'nominatim' };
  });
}

async function googleSearch(query, sessionToken) {
  const { suggestions } = await window.google.maps.places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
    input: query,
    sessionToken,
  });
  return (suggestions || []).map((s) => ({
    key: s.placePrediction?.placeId ?? Math.random().toString(),
    main: s.placePrediction?.mainText?.text ?? s.placePrediction?.text?.text ?? '',
    secondary: s.placePrediction?.secondaryText?.text ?? '',
    _type: 'google',
    _raw: s,
  }));
}

export default function PlacesAutocomplete({ value, onChange, placeholder = 'Enter address', className = '', id }) {
  const mapsReady = useGoogleMaps();
  const [inputValue, setInputValue] = useState(value || '');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef(null);
  const debounceRef = useRef(null);
  const sessionTokenRef = useRef(null);
  // Once Google fails once, skip it for the rest of the session
  const googleFailedRef = useRef(false);

  useEffect(() => {
    if (mapsReady && window.google?.maps?.places?.AutocompleteSessionToken) {
      sessionTokenRef.current = new window.google.maps.places.AutocompleteSessionToken();
    }
  }, [mapsReady]);

  useEffect(() => { setInputValue(value || ''); }, [value]);

  const fetchSuggestions = useCallback(async (query) => {
    if (query.length < 2) { setResults([]); setOpen(false); return; }
    setLoading(true);
    try {
      let items = [];
      const canUseGoogle = mapsReady
        && !googleFailedRef.current
        && !!window.google?.maps?.places?.AutocompleteSuggestion;

      if (canUseGoogle) {
        try {
          items = await googleSearch(query, sessionTokenRef.current);
          if (items.length === 0) throw new Error('empty');
        } catch {
          // Google blocked or returned nothing — fall back permanently
          googleFailedRef.current = true;
          items = await nominatimSearch(query);
        }
      } else {
        items = await nominatimSearch(query);
      }

      setResults(items);
      setOpen(items.length > 0);
      setActiveIndex(-1);
    } catch {
      setResults([]);
      setOpen(false);
    } finally {
      setLoading(false);
    }
  }, [mapsReady]);

  async function selectResult(result) {
    let resolved;
    if (result._type === 'google') {
      try {
        const place = result._raw.placePrediction.toPlace();
        await place.fetchFields({ fields: ['location', 'formattedAddress'] });
        resolved = { address: place.formattedAddress, lat: place.location.lat(), lng: place.location.lng() };
        if (window.google?.maps?.places?.AutocompleteSessionToken) {
          sessionTokenRef.current = new window.google.maps.places.AutocompleteSessionToken();
        }
      } catch {
        // If resolving fails, fall back to Nominatim data if available
        resolved = { address: result.main, lat: null, lng: null };
      }
    } else {
      resolved = { address: result.address, lat: result.lat, lng: result.lng };
    }
    setInputValue(resolved.address);
    setResults([]);
    setOpen(false);
    setActiveIndex(-1);
    onChange(resolved);
  }

  function handleChange(e) {
    const val = e.target.value;
    setInputValue(val);
    if (!val) {
      onChange({ address: '', lat: null, lng: null });
      setResults([]);
      setOpen(false);
      return;
    }
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(val), 300);
  }

  function handleKeyDown(e) {
    if (!open || results.length === 0) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIndex((i) => Math.min(i + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIndex((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && activeIndex >= 0) { e.preventDefault(); selectResult(results[activeIndex]); }
    else if (e.key === 'Escape') setOpen(false);
  }

  useEffect(() => {
    function onMouseDown(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <input
        id={id}
        type="text"
        value={inputValue}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onFocus={() => results.length > 0 && setOpen(true)}
        placeholder={placeholder}
        className={`input ${className}`}
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={open}
      />

      {loading && (
        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
          <span className="w-3.5 h-3.5 border-2 border-slate-200 border-t-blue-500 rounded-full animate-spin block" />
        </div>
      )}

      {open && results.length > 0 && (
        <ul
          className="absolute z-[9999] w-full mt-1 bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden"
          style={{ top: '100%' }}
        >
          {results.map((r, i) => (
            <li key={r.key}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => selectResult(r)}
                className={`w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 transition-colors border-b border-slate-50 last:border-0 ${
                  i === activeIndex ? 'bg-sky-50' : 'hover:bg-sky-50'
                }`}
              >
                {PIN_ICON}
                <div className="min-w-0">
                  <p className="text-sm text-slate-900 font-medium truncate">{r.main}</p>
                  {r.secondary && <p className="text-xs text-slate-400 truncate">{r.secondary}</p>}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
