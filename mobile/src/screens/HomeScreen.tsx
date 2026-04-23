import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import { useAuth } from '../contexts/AuthContext';
import { getRankedTrips, getDriverHistory } from '../lib/api';
import TripCard, { Trip } from '../components/TripCard';
import { HomeStackParamList } from '../navigation/stacks/HomeStack';

type NavProp = NativeStackNavigationProp<HomeStackParamList, 'Home'>;

interface DriverTrip {
  id: string;
  from_address: string;
  to_address: string;
  depart_time: string;
  seats_available: number;
  seats_total: number;
  price_per_seat: number;
  distance_miles: number | null;
  status: string;
  pending_requests?: number;
}

export default function HomeScreen() {
  const { profile } = useAuth();
  const navigation = useNavigation<NavProp>();
  const isDriver = profile?.role === 'driver';

  const [trips, setTrips] = useState<Trip[]>([]);
  const [driverTrips, setDriverTrips] = useState<DriverTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);

  const requestLocation = useCallback(async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { lat: loc.coords.latitude, lng: loc.coords.longitude };
  }, []);

  const loadRiderTrips = useCallback(async (loc: { lat: number; lng: number } | null) => {
    try {
      const params: Record<string, unknown> = { radius_miles: 25 };
      if (loc) {
        params.from_lat = loc.lat;
        params.from_lng = loc.lng;
        params.rider_lat = loc.lat;
        params.rider_lng = loc.lng;
      }
      const data = (await getRankedTrips(params)) as { trips: Trip[] };
      setTrips(data.trips || []);
    } catch {
      // fallback: show empty
    }
  }, []);

  const loadDriverData = useCallback(async () => {
    try {
      const data = (await getDriverHistory({ limit: '10' })) as { trips: DriverTrip[] };
      const active = (data.trips || []).filter((t) => t.status === 'open');
      setDriverTrips(active);
    } catch {
      // ignore
    }
  }, []);

  const load = useCallback(async () => {
    const loc = await requestLocation();
    setLocation(loc);
    if (isDriver) {
      await loadDriverData();
    } else {
      await loadRiderTrips(loc);
    }
  }, [isDriver, loadDriverData, loadRiderTrips, requestLocation]);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1e40af" />
      </View>
    );
  }

  // Driver home: show their active trips
  if (isDriver) {
    return (
      <View style={styles.container}>
        <View style={styles.heroDriver}>
          <Text style={styles.greeting}>
            Hey, {profile?.full_name?.split(' ')[0] ?? 'Driver'} 👋
          </Text>
          <Text style={styles.heroSub}>Your active trips</Text>
          <TouchableOpacity
            style={styles.heroBtn}
            onPress={() => navigation.navigate('DriverDashboard')}
          >
            <Text style={styles.heroBtnText}>Open Dashboard →</Text>
          </TouchableOpacity>
        </View>

        <FlatList
          data={driverTrips}
          keyExtractor={(t) => t.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>🚗</Text>
              <Text style={styles.emptyText}>No active trips. Post a ride!</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TripCard
              trip={item as Trip}
              onPress={() => navigation.navigate('TripDetail', { tripId: item.id })}
            />
          )}
          contentContainerStyle={{ paddingBottom: 24 }}
        />
      </View>
    );
  }

  // Rider home: show recommended trips
  return (
    <View style={styles.container}>
      <View style={styles.hero}>
        <Text style={styles.greeting}>
          Hey, {profile?.full_name?.split(' ')[0] ?? 'Rider'} 👋
        </Text>
        <Text style={styles.heroSub}>
          {location ? 'Recommended rides near you' : 'Available rides'}
        </Text>
      </View>

      <FlatList
        data={trips}
        keyExtractor={(t) => t.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🔍</Text>
            <Text style={styles.emptyText}>No rides found near you.</Text>
            <Text style={styles.emptyHint}>Try the Search tab to find rides further away.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TripCard
            trip={item}
            onPress={() => navigation.navigate('TripDetail', { tripId: item.id })}
          />
        )}
        contentContainerStyle={{ paddingBottom: 24 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  hero: {
    backgroundColor: '#1e40af',
    padding: 24,
    paddingTop: 32,
  },
  heroDriver: {
    backgroundColor: '#1e40af',
    padding: 24,
    paddingTop: 32,
  },
  greeting: { fontSize: 22, fontWeight: '700', color: '#fff' },
  heroSub: { fontSize: 14, color: '#bfdbfe', marginTop: 4 },
  heroBtn: {
    marginTop: 12,
    alignSelf: 'flex-start',
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  heroBtnText: { color: '#1e40af', fontWeight: '600', fontSize: 14 },
  empty: { alignItems: 'center', marginTop: 60 },
  emptyEmoji: { fontSize: 48, marginBottom: 12 },
  emptyText: { fontSize: 16, color: '#374151', fontWeight: '500' },
  emptyHint: { fontSize: 14, color: '#9ca3af', marginTop: 6 },
});
