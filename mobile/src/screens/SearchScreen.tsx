import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import MapView, { Marker, Region } from 'react-native-maps';
import { searchTrips, getRankedTrips } from '../lib/api';
import TripCard, { Trip } from '../components/TripCard';
import { SearchStackParamList } from '../navigation/stacks/SearchStack';

type NavProp = NativeStackNavigationProp<SearchStackParamList, 'Search'>;

type TripWithCoords = Trip & { from_lat?: number; from_lng?: number };

export default function SearchScreen() {
  const navigation = useNavigation<NavProp>();

  // Filter state
  const [fromText, setFromText] = useState('');
  const [toText, setToText] = useState('');
  const [date, setDate] = useState('');

  // Results
  const [allTrips, setAllTrips] = useState<Trip[]>([]);   // unfiltered from server
  const [trips, setTrips] = useState<Trip[]>([]);          // filtered for display
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Map
  const [showMap, setShowMap] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [mapRegion, setMapRegion] = useState<Region>({
    latitude: 37.7749,
    longitude: -122.4194,
    latitudeDelta: 0.5,
    longitudeDelta: 0.5,
  });

  // Try to get location silently on mount (for map + ranking, NOT required)
  useEffect(() => {
    Location.requestForegroundPermissionsAsync().then(({ status }) => {
      if (status === 'granted') {
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).then((loc) => {
          const coords = { lat: loc.coords.latitude, lng: loc.coords.longitude };
          setUserLocation(coords);
          setMapRegion({
            latitude: coords.lat,
            longitude: coords.lng,
            latitudeDelta: 0.5,
            longitudeDelta: 0.5,
          });
        });
      }
    });
  }, []);

  // Load all available trips on mount
  const loadAllTrips = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const params: Record<string, unknown> = { limit: 100 };
      if (date) params.date = date;

      // If we have location, use ranked endpoint so results are sorted by proximity
      let data: { trips: Trip[] };
      if (userLocation) {
        data = (await getRankedTrips({
          from_lat: userLocation.lat,
          from_lng: userLocation.lng,
          rider_lat: userLocation.lat,
          rider_lng: userLocation.lng,
          radius_miles: 999, // large radius = show everything, just sort by distance
          ...(date ? { date } : {}),
        })) as { trips: Trip[] };
      } else {
        data = (await searchTrips(params)) as { trips: Trip[] };
      }

      const results = data.trips || [];
      setAllTrips(results);
      applyTextFilter(results, fromText, toText);
    } catch (err: unknown) {
      Alert.alert('Error', (err as Error).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userLocation, date, fromText, toText]);

  useEffect(() => {
    loadAllTrips();
  }, []); // initial load only

  // Client-side text filter
  const applyTextFilter = (source: Trip[], from: string, to: string) => {
    const filtered = source.filter((t) => {
      const fromMatch = !from.trim() || t.from_address.toLowerCase().includes(from.toLowerCase());
      const toMatch = !to.trim() || t.to_address.toLowerCase().includes(to.toLowerCase());
      return fromMatch && toMatch;
    });
    setTrips(filtered);
  };

  // Re-filter whenever text changes (no server call needed)
  useEffect(() => {
    applyTextFilter(allTrips, fromText, toText);
  }, [fromText, toText, allTrips]);

  const handleSearch = async () => {
    setLoading(true);
    await loadAllTrips(false);
  };

  const tripsWithCoords = trips as TripWithCoords[];

  return (
    <View style={styles.container}>
      {/* Search filters */}
      <View style={styles.searchBox}>
        <View style={styles.inputRow}>
          <View style={styles.inputWithIcon}>
            <Text style={styles.inputIcon}>🟢</Text>
            <TextInput
              style={styles.inlineInput}
              placeholder="From (area, city, campus...)"
              value={fromText}
              onChangeText={setFromText}
              placeholderTextColor="#9ca3af"
              returnKeyType="search"
            />
          </View>
        </View>

        <View style={styles.inputRow}>
          <View style={styles.inputWithIcon}>
            <Text style={styles.inputIcon}>🔵</Text>
            <TextInput
              style={styles.inlineInput}
              placeholder="To (destination, city...)"
              value={toText}
              onChangeText={setToText}
              placeholderTextColor="#9ca3af"
              returnKeyType="search"
            />
          </View>
        </View>

        <View style={styles.inputRow}>
          <View style={styles.inputWithIcon}>
            <Text style={styles.inputIcon}>📅</Text>
            <TextInput
              style={styles.inlineInput}
              placeholder="Date (YYYY-MM-DD, optional)"
              value={date}
              onChangeText={setDate}
              placeholderTextColor="#9ca3af"
              keyboardType="numbers-and-punctuation"
            />
          </View>
        </View>

        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.searchBtn, loading && { opacity: 0.6 }]}
            onPress={handleSearch}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.searchBtnText}>🔍  Refresh</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.mapToggle}
            onPress={() => setShowMap((p) => !p)}
          >
            <Text style={styles.mapToggleText}>{showMap ? '📋 List' : '🗺 Map'}</Text>
          </TouchableOpacity>
        </View>

        {/* Result count */}
        {!loading && (
          <Text style={styles.resultCount}>
            {trips.length} ride{trips.length !== 1 ? 's' : ''} available
            {userLocation ? ' · sorted by proximity' : ''}
          </Text>
        )}
      </View>

      {/* Map view */}
      {showMap && (
        <MapView style={styles.map} region={mapRegion}>
          {userLocation && (
            <Marker
              coordinate={{ latitude: userLocation.lat, longitude: userLocation.lng }}
              title="You are here"
              pinColor="#1e40af"
            />
          )}
          {tripsWithCoords
            .filter((t) => t.from_lat && t.from_lng)
            .map((t) => (
              <Marker
                key={t.id}
                coordinate={{ latitude: t.from_lat!, longitude: t.from_lng! }}
                title={`${t.from_address.split(',')[0]} → ${t.to_address.split(',')[0]}`}
                description={`${t.seats_available} seat${t.seats_available !== 1 ? 's' : ''} · ${t.price_per_seat === 0 ? 'Free' : `$${Number(t.price_per_seat).toFixed(2)}`}`}
                onPress={() => navigation.navigate('TripDetail', { tripId: t.id })}
              />
            ))}
        </MapView>
      )}

      {/* List view */}
      {!showMap && (
        <FlatList
          data={trips}
          keyExtractor={(t) => t.id}
          onRefresh={() => {
            setRefreshing(true);
            loadAllTrips(false);
          }}
          refreshing={refreshing}
          ListEmptyComponent={
            loading ? null : (
              <View style={styles.empty}>
                <Text style={styles.emptyEmoji}>🔍</Text>
                <Text style={styles.emptyText}>No rides found.</Text>
                <Text style={styles.emptyHint}>
                  {fromText || toText
                    ? 'Try clearing the filters to see all available rides.'
                    : 'Check back later — no rides are posted yet.'}
                </Text>
                {(fromText || toText) && (
                  <TouchableOpacity
                    style={styles.clearBtn}
                    onPress={() => { setFromText(''); setToText(''); }}
                  >
                    <Text style={styles.clearBtnText}>Clear Filters</Text>
                  </TouchableOpacity>
                )}
              </View>
            )
          }
          renderItem={({ item }) => (
            <TripCard
              trip={item}
              onPress={() => navigation.navigate('TripDetail', { tripId: item.id })}
            />
          )}
          contentContainerStyle={{ paddingBottom: 24, paddingTop: 8 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  searchBox: {
    backgroundColor: '#fff',
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 3,
  },
  inputRow: { marginBottom: 8 },
  inputWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    backgroundColor: '#f9fafb',
    paddingHorizontal: 10,
  },
  inputIcon: { fontSize: 13, marginRight: 8 },
  inlineInput: {
    flex: 1,
    padding: 11,
    fontSize: 14,
    color: '#111827',
  },
  buttonRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  searchBtn: {
    flex: 1,
    backgroundColor: '#1e40af',
    borderRadius: 8,
    padding: 11,
    alignItems: 'center',
  },
  searchBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  mapToggle: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1e40af',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapToggleText: { color: '#1e40af', fontWeight: '600', fontSize: 13 },
  resultCount: { fontSize: 12, color: '#9ca3af', marginTop: 8, textAlign: 'center' },
  map: { height: 280 },
  empty: { alignItems: 'center', marginTop: 60, paddingHorizontal: 32 },
  emptyEmoji: { fontSize: 48, marginBottom: 12 },
  emptyText: { fontSize: 16, color: '#374151', fontWeight: '600' },
  emptyHint: { fontSize: 14, color: '#9ca3af', marginTop: 6, textAlign: 'center' },
  clearBtn: { marginTop: 16, backgroundColor: '#eff6ff', borderRadius: 8, paddingHorizontal: 20, paddingVertical: 10 },
  clearBtnText: { color: '#1e40af', fontWeight: '600' },
});
