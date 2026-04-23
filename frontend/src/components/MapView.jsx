import { useEffect, useRef } from 'react';
import { useGoogleMaps } from '../hooks/useGoogleMaps';

/**
 * MapView – renders a Google Map.
 *
 * Props:
 *   trips        – array of trip objects with from_lat, from_lng, to_lat, to_lng
 *   selectedTrip – when provided, draws the Directions route
 *   height       – CSS height string (default '400px')
 */
export default function MapView({ trips = [], selectedTrip = null, height = '400px' }) {
  const mapsReady = useGoogleMaps();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const directionsRendererRef = useRef(null);

  // Initialise map once Maps is loaded
  useEffect(() => {
    if (!mapsReady || !containerRef.current || mapRef.current) return;

    mapRef.current = new window.google.maps.Map(containerRef.current, {
      center: { lat: 37.4275, lng: -122.1697 }, // Default: Stanford
      zoom: 11,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      styles: [
        { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
      ],
    });

    directionsRendererRef.current = new window.google.maps.DirectionsRenderer({
      suppressMarkers: false,
      polylineOptions: { strokeColor: '#4F46E5', strokeWeight: 4 },
    });
    directionsRendererRef.current.setMap(mapRef.current);
  }, [mapsReady]);

  // Update markers when trips change
  useEffect(() => {
    if (!mapRef.current) return;

    // Clear old markers
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];

    trips.forEach((trip) => {
      if (!trip.from_lat || !trip.from_lng) return;

      const marker = new window.google.maps.Marker({
        position: { lat: trip.from_lat, lng: trip.from_lng },
        map: mapRef.current,
        title: `${trip.from_address} → ${trip.to_address}`,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: '#4F46E5',
          fillOpacity: 0.9,
          strokeColor: '#fff',
          strokeWeight: 2,
        },
      });

      const infoWindow = new window.google.maps.InfoWindow({
        content: `<div style="font-family:Inter,sans-serif;font-size:12px;max-width:180px">
          <div style="font-weight:600;color:#1e293b;margin-bottom:4px">${trip.from_address}</div>
          <div style="color:#64748b">→ ${trip.to_address}</div>
          ${trip.seats_available ? `<div style="color:#4f46e5;margin-top:4px">${trip.seats_available} seats available</div>` : ''}
        </div>`,
      });

      marker.addListener('click', () => {
        infoWindow.open(mapRef.current, marker);
      });

      markersRef.current.push(marker);
    });

    // Auto-fit bounds to markers
    if (markersRef.current.length > 0) {
      const bounds = new window.google.maps.LatLngBounds();
      markersRef.current.forEach((m) => bounds.extend(m.getPosition()));
      mapRef.current.fitBounds(bounds);
      if (markersRef.current.length === 1) mapRef.current.setZoom(13);
    }
  }, [trips, mapsReady]);

  // Draw route for selected trip
  useEffect(() => {
    if (!mapRef.current || !directionsRendererRef.current) return;

    if (!selectedTrip) {
      directionsRendererRef.current.setDirections({ routes: [] });
      return;
    }

    const directionsService = new window.google.maps.DirectionsService();
    directionsService.route(
      {
        origin: { lat: selectedTrip.from_lat, lng: selectedTrip.from_lng },
        destination: { lat: selectedTrip.to_lat, lng: selectedTrip.to_lng },
        travelMode: window.google.maps.TravelMode.DRIVING,
      },
      (result, status) => {
        if (status === 'OK') {
          directionsRendererRef.current.setDirections(result);
        }
      }
    );
  }, [selectedTrip, mapsReady]);

  if (!mapsReady) {
    return (
      <div
        className="w-full rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center"
        style={{ height }}
      >
        <p className="text-sm text-slate-400">Loading map…</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="w-full rounded-xl overflow-hidden border border-slate-200 shadow-sm"
      style={{ height }}
    />
  );
}
