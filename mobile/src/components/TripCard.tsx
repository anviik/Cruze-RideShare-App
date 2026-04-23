import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export interface Trip {
  id: string;
  from_address: string;
  to_address: string;
  depart_time: string;
  seats_available: number;
  seats_total: number;
  price_per_seat: number;
  distance_miles: number | null;
  status: string;
  driver?: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
    avg_rating?: number | null;
  };
  score?: number;
  pickup_miles?: number;
}

interface Props {
  trip: Trip;
  onPress: () => void;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export default function TripCard({ trip, onPress }: Props) {
  const isFull = trip.seats_available === 0;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      {/* Route */}
      <View style={styles.routeRow}>
        <View style={styles.routeIconCol}>
          <View style={styles.dotGreen} />
          <View style={styles.routeLine} />
          <View style={styles.dotBlue} />
        </View>
        <View style={styles.routeText}>
          <Text style={styles.address} numberOfLines={1}>{trip.from_address}</Text>
          <View style={{ height: 12 }} />
          <Text style={styles.address} numberOfLines={1}>{trip.to_address}</Text>
        </View>
      </View>

      {/* Meta row */}
      <View style={styles.metaRow}>
        <View style={styles.metaItem}>
          <Ionicons name="time-outline" size={14} color="#6b7280" />
          <Text style={styles.metaText}>{formatTime(trip.depart_time)}</Text>
        </View>
        <View style={styles.metaItem}>
          <Ionicons name="people-outline" size={14} color="#6b7280" />
          <Text style={[styles.metaText, isFull && { color: '#ef4444' }]}>
            {isFull ? 'Full' : `${trip.seats_available} seat${trip.seats_available !== 1 ? 's' : ''}`}
          </Text>
        </View>
        {trip.price_per_seat != null && (
          <View style={styles.metaItem}>
            <Ionicons name="cash-outline" size={14} color="#6b7280" />
            <Text style={styles.metaText}>
              {trip.price_per_seat === 0 ? 'Free' : `$${Number(trip.price_per_seat).toFixed(2)}`}
            </Text>
          </View>
        )}
        {trip.distance_miles != null && (
          <View style={styles.metaItem}>
            <Ionicons name="navigate-outline" size={14} color="#6b7280" />
            <Text style={styles.metaText}>{trip.distance_miles.toFixed(1)} mi</Text>
          </View>
        )}
      </View>

      {/* Driver + status */}
      <View style={styles.footer}>
        <Text style={styles.driverName}>
          {trip.driver?.full_name ?? 'Unknown Driver'}
          {trip.driver?.avg_rating != null && (
            <Text style={styles.rating}> ⭐ {trip.driver.avg_rating.toFixed(1)}</Text>
          )}
        </Text>
        {trip.pickup_miles != null && (
          <Text style={styles.pickup}>{trip.pickup_miles.toFixed(1)} mi away</Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  routeRow: { flexDirection: 'row', marginBottom: 12 },
  routeIconCol: { width: 20, alignItems: 'center', marginRight: 12 },
  dotGreen: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#16a34a' },
  routeLine: { flex: 1, width: 2, backgroundColor: '#d1d5db', marginVertical: 2 },
  dotBlue: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#1e40af' },
  routeText: { flex: 1 },
  address: { fontSize: 14, color: '#111827', fontWeight: '500' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 13, color: '#6b7280' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  driverName: { fontSize: 13, color: '#374151', fontWeight: '500' },
  rating: { color: '#f59e0b' },
  pickup: { fontSize: 12, color: '#9ca3af' },
});
