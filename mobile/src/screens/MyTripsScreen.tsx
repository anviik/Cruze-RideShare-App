import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../contexts/AuthContext';
import { getRiderHistory, getDriverHistory } from '../lib/api';
import { MyTripsStackParamList } from '../navigation/stacks/MyTripsStack';

type NavProp = NativeStackNavigationProp<MyTripsStackParamList, 'MyTrips'>;

type Filter = 'all' | 'upcoming' | 'past' | 'cancelled';

interface RiderHistoryItem {
  id: string; // request id
  status: string;
  created_at: string;
  trip: {
    id: string;
    from_address: string;
    to_address: string;
    depart_time: string;
    price_per_seat: number;
    status: string;
    driver?: { full_name: string | null };
  };
}

interface DriverHistoryItem {
  id: string;
  from_address: string;
  to_address: string;
  depart_time: string;
  seats_available: number;
  seats_total: number;
  price_per_seat: number;
  status: string;
  requests?: Array<{ status: string }>;
}

const STATUS_COLORS: Record<string, string> = {
  pending: '#f59e0b',
  accepted: '#16a34a',
  denied: '#ef4444',
  cancelled: '#9ca3af',
  open: '#1e40af',
  closed: '#6b7280',
};

export default function MyTripsScreen() {
  const { profile } = useAuth();
  const navigation = useNavigation<NavProp>();
  const isDriver = profile?.role === 'driver';

  const [items, setItems] = useState<RiderHistoryItem[] | DriverHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async () => {
    try {
      if (isDriver) {
        const data = (await getDriverHistory({ limit: '100' })) as { trips: DriverHistoryItem[] };
        setItems(data.trips || []);
      } else {
        const data = (await getRiderHistory({ limit: '100' })) as { requests: RiderHistoryItem[] };
        setItems(data.requests || []);
      }
    } catch {
      // silent
    }
  }, [isDriver]);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const now = new Date();

  const filtered = items.filter((item) => {
    if (filter === 'all') return true;
    if (isDriver) {
      const t = item as DriverHistoryItem;
      if (filter === 'upcoming') return t.status === 'open' && new Date(t.depart_time) > now;
      if (filter === 'past') return t.status === 'closed';
      if (filter === 'cancelled') return t.status === 'cancelled';
    } else {
      const r = item as RiderHistoryItem;
      if (filter === 'upcoming') return r.status === 'accepted' && new Date(r.trip.depart_time) > now;
      if (filter === 'past') return r.status === 'accepted' && new Date(r.trip.depart_time) <= now;
      if (filter === 'cancelled') return ['cancelled', 'denied'].includes(r.status);
    }
    return true;
  });

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1e40af" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Filter tabs */}
      <View style={styles.filters}>
        {(['all', 'upcoming', 'past', 'cancelled'] as Filter[]).map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterTab, filter === f && styles.filterTabActive]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>📋</Text>
            <Text style={styles.emptyText}>No trips here yet.</Text>
          </View>
        }
        renderItem={({ item }) => {
          if (isDriver) {
            const t = item as DriverHistoryItem;
            const pendingCount = t.requests?.filter((r) => r.status === 'pending').length ?? 0;
            return (
              <TouchableOpacity
                style={styles.card}
                onPress={() => navigation.navigate('TripDetail', { tripId: t.id })}
              >
                <View style={styles.cardTop}>
                  <Text style={styles.route} numberOfLines={1}>
                    {t.from_address.split(',')[0]} → {t.to_address.split(',')[0]}
                  </Text>
                  <View style={[styles.badge, { backgroundColor: (STATUS_COLORS[t.status] ?? '#9ca3af') + '22' }]}>
                    <Text style={[styles.badgeText, { color: STATUS_COLORS[t.status] ?? '#9ca3af' }]}>
                      {t.status}
                    </Text>
                  </View>
                </View>
                <Text style={styles.meta}>{new Date(t.depart_time).toLocaleString()}</Text>
                <Text style={styles.meta}>{t.seats_available}/{t.seats_total} seats · {t.price_per_seat === 0 ? 'Free' : `$${Number(t.price_per_seat).toFixed(2)}/seat`}</Text>
                {pendingCount > 0 && (
                  <Text style={styles.pending}>{pendingCount} pending request{pendingCount !== 1 ? 's' : ''}</Text>
                )}
              </TouchableOpacity>
            );
          }

          const r = item as RiderHistoryItem;
          return (
            <TouchableOpacity
              style={styles.card}
              onPress={() => navigation.navigate('TripDetail', { tripId: r.trip.id })}
            >
              <View style={styles.cardTop}>
                <Text style={styles.route} numberOfLines={1}>
                  {r.trip.from_address.split(',')[0]} → {r.trip.to_address.split(',')[0]}
                </Text>
                <View style={[styles.badge, { backgroundColor: (STATUS_COLORS[r.status] ?? '#9ca3af') + '22' }]}>
                  <Text style={[styles.badgeText, { color: STATUS_COLORS[r.status] ?? '#9ca3af' }]}>
                    {r.status}
                  </Text>
                </View>
              </View>
              <Text style={styles.meta}>{new Date(r.trip.depart_time).toLocaleString()}</Text>
              {r.trip.driver && (
                <Text style={styles.meta}>Driver: {r.trip.driver.full_name ?? 'Unknown'}</Text>
              )}
              {r.trip.price_per_seat != null && (
                <Text style={styles.meta}>
                  {Number(r.trip.price_per_seat) === 0 ? 'Free ride' : `$${Number(r.trip.price_per_seat).toFixed(2)}/seat`}
                </Text>
              )}
            </TouchableOpacity>
          );
        }}
        contentContainerStyle={{ paddingBottom: 24 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  filters: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 2,
  },
  filterTab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
  },
  filterTabActive: { backgroundColor: '#1e40af' },
  filterText: { fontSize: 13, color: '#6b7280', fontWeight: '500' },
  filterTextActive: { color: '#fff' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    marginHorizontal: 16,
    marginTop: 10,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 5,
    elevation: 2,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  route: { fontSize: 15, fontWeight: '600', color: '#111827', flex: 1, marginRight: 8 },
  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  meta: { fontSize: 13, color: '#6b7280', marginTop: 3 },
  pending: { fontSize: 13, color: '#92400e', fontWeight: '600', marginTop: 6, backgroundColor: '#fef3c7', alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  empty: { alignItems: 'center', marginTop: 60 },
  emptyEmoji: { fontSize: 48, marginBottom: 12 },
  emptyText: { fontSize: 16, color: '#374151', fontWeight: '500' },
});
