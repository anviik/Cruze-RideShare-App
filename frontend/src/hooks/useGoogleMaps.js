import { useState, useEffect } from 'react';

let isLoaded = false;
let isLoading = false;
const callbacks = [];

/**
 * Hook to dynamically load the Google Maps JavaScript API.
 * Safe to call from multiple components – loads the script only once.
 */
export function useGoogleMaps() {
  const [ready, setReady] = useState(isLoaded);

  useEffect(() => {
    if (isLoaded) {
      setReady(true);
      return;
    }

    callbacks.push(() => setReady(true));

    if (isLoading) return;
    isLoading = true;

    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_KEY;
    if (!apiKey) {
      console.warn('VITE_GOOGLE_MAPS_KEY not set – Maps features disabled');
      return;
    }

    window._onGoogleMapsReady = () => {
      isLoaded = true;
      isLoading = false;
      callbacks.forEach((cb) => cb());
      callbacks.length = 0;
    };

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&loading=async&callback=_onGoogleMapsReady`;
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }, []);

  return ready;
}
