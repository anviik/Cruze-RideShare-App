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
  SectionList,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getDriverHistory, updateTrip } from '../lib/api';
import RequestCard, { RideRequest } from '../components/RequestCard';
import { HomeStackParamList } from '../navigation/stacks/HomeStack';

type NavProp = NativeStackNavigationProp<HomeStackParamList, 'DriverDashboard'>;

interface DriverTrip {
  id: string;
  from_address: string;
  to_address: string;
  depart_time: string;
  seats_available: number;
  seats_total: number;
  price_per_seat: number;
  status: string;
  requests: RideRequest[];
}

export default function DriverDashboardScreen() {
  const navigation = useNavigation<NavProp>();
  const [trips, setTrips] = useState<DriverTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedTrip, setExpandedTrip] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = (await getDriverHistory({ limit: '50' })) as { trips: DriverTrip[] };
      setTrips(data.trips || []);
    } catch (err: unknown) {
      Alert.alert('Error', (err as Error).message);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const handleCancelTrip = (tripId: string) => {
    Alert.alert('Cancel Trip?', 'Are you sure you want to cancel this trip?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: async () => {
          try {
            await updateTrip(tripId, { status: 'cancelled' });
            await load();
          } catch (err: unknown) {
            Alert.alert('Error', (err as Error).message);
          }
        },
      },
    ]);
  };

  const activeTrips = trips.filter((t) => t.status === 'open');
  const pastTrips = trips.filter((t) => t.status !== 'open');

  const pendingTotal = activeTrips.reduce(
    (sum, t) => sum + (t.requests?.filter((r) => r.status === 'pending').length ?? 0),
    0,
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1e40af" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Stats header */}
      <View style={styles.statsRow}>
        <StatBox label="Active Trips" value={activeTrips.length} />
        <StatBox label="Pending Requests" value={pendingTotal} highlight={pendingTotal > 0} />
        <StatBox label="Total Trips" value={trips.length} />
      </View>

      <FlatList
        data={[...activeTrips, ...pastTrips]}
        keyExtractor={(t) => t.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🚗</Text>
            <Text style={styles.emptyText}>No trips yet. Post a ride!</Text>
          </View>
        }
        renderItem={({ item: trip }) => {
          const pendingReqs = trip.requests?.filter((r) => r.status === 'pending') ?? [];
          const isExpanded = expandedTrip === trip.id;
          const isPast = trip.status !== 'open';

          return (
            <View style={[styles.tripCard, isPast && styles.tripCardPast]}>
              {/* Trip header */}
              <TouchableOpacity
                onPress={() => setExpandedTrip(isExpanded ? null : trip.id)}
                activeOpacity={0.8}
              >
                <View style={styles.tripHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tripRoute} numberOfLines={1}>
                      {trip.from_address.split(',')[0]} → {trip.to_address.split(',')[0]}
                    </Text>
                    <Text style={styles.tripMeta}>
                      {new Date(trip.depart_time).toLocaleString()} · {trip.seats_available}/{trip.seats_total} seats
                    </Text>
                  </View>
                  <View style={styles.tripStatus}>
                    <View style={[styles.statusDot, { backgroundColor: trip.status === 'open' ? '#16a34a' : '#9ca3af' }]} />
                    <Text style={styles.statusText}>{trip.status}</Text>
                  </View>
                </View>

                {pendingReqs.length > 0 && (
                  <View style={styles.pendingBadge}>
                    <Text style={styles.pendingBadgeText}>{pendingReqs.length} pending request{pendingReqs.length !== 1 ? 's' : ''}</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Actions */}
              <View style={styles.tripActions}>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => navigation.navigate('TripDetail', { tripId: trip.id })}
                >
                  <Text style={styles.actionBtnText}>View Details</Text>
                </TouchableOpacity>
                {trip.status === 'open' && (
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.cancelTripBtn]}
                    onPress={() => handleCancelTrip(trip.id)}
                  >
                    <Text style={styles.cancelTripText}>Cancel Trip</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Expanded: show requests */}
              {isExpanded && trip.requests && trip.requests.length > 0 && (
                <View style={styles.requestsList}>
                  <Text style={styles.requestsLabel}>Requests</Text>
                  {trip.requests.map((req) => (
                    <RequestCard key={req.id} request={req} onUpdated={load} />
                  ))}
                </View>
              )}
            </View>
          );
        }}
        contentContainerStyle={{ paddingBottom: 24 }}
      />
    </View>
  );
}

function StatBox({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <View style={[styles.statBox, highlight && styles.statBoxHighlight]}>
      <Text style={[styles.statValue, highlight && styles.statValueHighlight]}>{value}</Text>
      <Text style={[styles.statLabel, highlight && styles.statLabelHighlight]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  statsRow: {
    flexDirection: 'row',
    padding: 16,
    gap: 10,
    backgroundColor: '#1e40af',
    paddingTop: 20,
    paddingBottom: 20,
  },
  statBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },
  statBoxHighlight: { backgroundColor: '#f59e0b' },
  statValue: { fontSize: 24, fontWeight: '700', color: '#fff' },
  statValueHighlight: { color: '#fff' },
  statLabel: { fontSize: 11, color: 'rgba(255,255,255,0.8)', textAlign: 'center', marginTop: 2 },
  statLabelHighlight: { color: '#fff' },
  tripCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 3,
  },
  tripCardPast: { opacity: 0.7 },
  tripHeader: { flexDirection: 'row', alignItems: 'flex-start' },
  tripRoute: { fontSize: 15, fontWeight: '600', color: '#111827' },
  tripMeta: { fontSize: 13, color: '#6b7280', marginTop: 3 },
  tripStatus: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 8 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 12, color: '#6b7280', textTransform: 'capitalize' },
  pendingBadge: {
    backgroundColor: '#fef3c7',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  pendingBadgeText: { fontSize: 12, color: '#92400e', fontWeight: '600' },
  tripActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  actionBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#1e40af',
    borderRadius: 8,
    padding: 8,
    alignItems: 'center',
  },
  actionBtnText: { color: '#1e40af', fontWeight: '600', fontSize: 13 },
  cancelTripBtn: { borderColor: '#ef4444' },
  cancelTripText: { color: '#ef4444', fontWeight: '600', fontSize: 13 },
  requestsList: { marginTop: 12, borderTopWidth: 1, borderTopColor: '#f3f4f6', paddingTop: 12 },
  requestsLabel: { fontSize: 13, fontWeight: '600', color: '#9ca3af', marginBottom: 8, textTransform: 'uppercase' },
  empty: { alignItems: 'center', marginTop: 60 },
  emptyEmoji: { fontSize: 48, marginBottom: 12 },
  emptyText: { fontSize: 16, color: '#374151', fontWeight: '500' },
});
