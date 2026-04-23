/**
 * Google Maps API utilities (server-side).
 * Uses the Directions API and Distance Matrix API.
 */
const axios = require('axios');

const MAPS_KEY = process.env.GOOGLE_MAPS_API_KEY;
const DIRECTIONS_URL = 'https://maps.googleapis.com/maps/api/directions/json';
const DISTANCE_MATRIX_URL = 'https://maps.googleapis.com/maps/api/distancematrix/json';

/**
 * Get driving distance (miles) and duration (minutes) between two points.
 * @param {{lat: number, lng: number}|string} origin
 * @param {{lat: number, lng: number}|string} destination
 * @returns {Promise<{distance_miles: number, duration_minutes: number}|null>}
 */
async function getDistanceAndDuration(origin, destination) {
  if (!MAPS_KEY) {
    console.warn('GOOGLE_MAPS_API_KEY not set – skipping distance calculation');
    return null;
  }

  try {
    const originStr =
      typeof origin === 'string' ? origin : `${origin.lat},${origin.lng}`;
    const destStr =
      typeof destination === 'string' ? destination : `${destination.lat},${destination.lng}`;

    const response = await axios.get(DIRECTIONS_URL, {
      params: {
        origin: originStr,
        destination: destStr,
        mode: 'driving',
        key: MAPS_KEY,
      },
      timeout: 8000,
    });

    const data = response.data;

    if (data.status !== 'OK' || !data.routes || data.routes.length === 0) {
      console.warn('Maps Directions API returned no results:', data.status);
      return null;
    }

    const leg = data.routes[0].legs[0];
    const distanceMeters = leg.distance.value; // metres
    const durationSeconds = leg.duration.value; // seconds

    return {
      distance_miles: +(distanceMeters / 1609.344).toFixed(2),
      duration_minutes: Math.round(durationSeconds / 60),
    };
  } catch (err) {
    console.error('Maps Directions API error:', err.message);
    return null;
  }
}

/**
 * Get distance matrix between multiple origins and destinations.
 * @param {string[]} origins  - array of "lat,lng" strings or addresses
 * @param {string[]} destinations
 * @returns {Promise<object|null>}  raw Distance Matrix API response
 */
async function getDistanceMatrix(origins, destinations) {
  if (!MAPS_KEY) {
    console.warn('GOOGLE_MAPS_API_KEY not set – skipping distance matrix');
    return null;
  }

  try {
    const response = await axios.get(DISTANCE_MATRIX_URL, {
      params: {
        origins: origins.join('|'),
        destinations: destinations.join('|'),
        mode: 'driving',
        key: MAPS_KEY,
      },
      timeout: 8000,
    });

    if (response.data.status !== 'OK') {
      console.warn('Maps Distance Matrix API error:', response.data.status);
      return null;
    }

    return response.data;
  } catch (err) {
    console.error('Maps Distance Matrix API error:', err.message);
    return null;
  }
}

module.exports = { getDistanceAndDuration, getDistanceMatrix };
