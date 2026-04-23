import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StripeProvider, useStripe } from '@stripe/stripe-react-native';
import { useAuth } from '../contexts/AuthContext';
import { getTripById, requestRide, cancelRequest, createPaymentIntent } from '../lib/api';
import { HomeStackParamList } from '../navigation/stacks/HomeStack';

type RouteType = RouteProp<HomeStackParamList, 'TripDetail'>;
type NavProp = NativeStackNavigationProp<HomeStackParamList, 'TripDetail'>;

const STRIPE_PK = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY || '';

interface TripDetail {
  id: string;
  from_address: string;
  to_address: string;
  depart_time: string;
  seats_available: number;
  seats_total: number;
  price_per_seat: number;
  distance_miles: number | null;
  duration_minutes: number | null;
  notes: string | null;
  status: string;
  driver: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
    phone: string | null;
    avg_rating?: number | null;
  };
  requests: Array<{
    id: string;
    status: string;
    rider: { id: string; full_name: string | null };
  }>;
}

function TripDetailContent() {
  const route = useRoute<RouteType>();
  const navigation = useNavigation<NavProp>();
  const { profile } = useAuth();
  const { tripId } = route.params;
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const myRequest = trip?.requests?.find((r) => r.rider?.id === profile?.id);

  const loadTrip = useCallback(async () => {
    try {
      const data = (await getTripById(tripId)) as { trip: TripDetail };
      setTrip(data.trip);
    } catch (err: unknown) {
      Alert.alert('Error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    loadTrip();
  }, [loadTrip]);

  const handleJoin = async () => {
    if (!trip) return;
    const price = Number(trip.price_per_seat) || 0;

    Alert.alert(
      'Request Ride',
      price > 0
        ? `This ride costs $${price.toFixed(2)}. You'll pay after requesting.`
        : 'Request a free seat on this trip?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: price > 0 ? 'Request & Pay' : 'Request',
          onPress: async () => {
            setActionLoading(true);
            try {
              // 1. Create a ride request
              const reqData = (await requestRide(tripId)) as { request: { id: string } };
              const requestId = reqData.request.id;

              if (price > 0) {
                // 2. Create Stripe payment intent
                const intentData = (await createPaymentIntent(tripId, requestId)) as {
                  client_secret?: string;
                  free?: boolean;
                };

                if (!intentData.free && intentData.client_secret) {
                  // 3. Init payment sheet
                  const { error: initError } = await initPaymentSheet({
                    paymentIntentClientSecret: intentData.client_secret,
                    merchantDisplayName: 'Cruze',
                  });
                  if (initError) throw new Error(initError.message);

                  // 4. Present payment sheet
                  const { error: payError } = await presentPaymentSheet();
                  if (payError) {
                    if (payError.code === 'Canceled') {
                      Alert.alert('Payment Canceled', 'Your request was created but not paid. It will be auto-cancelled.');
                    } else {
                      throw new Error(payError.message);
                    }
                  } else {
                    Alert.alert('Success!', 'Payment complete. Your seat is reserved!');
                  }
                }
              } else {
                Alert.alert('Requested!', 'Your ride request has been sent to the driver.');
              }

              await loadTrip();
            } catch (err: unknown) {
              Alert.alert('Error', (err as Error).message);
            } finally {
              setActionLoading(false);
            }
          },
        },
      ],
    );
  };

  const handleCancel = async () => {
    if (!myRequest) return;
    Alert.alert('Cancel Request?', 'Are you sure you want to cancel?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: async () => {
          setActionLoading(true);
          try {
            await cancelRequest(myRequest.id);
            Alert.alert('Cancelled', 'Your request has been cancelled.');
            await loadTrip();
          } catch (err: unknown) {
            Alert.alert('Error', (err as Error).message);
          } finally {
            setActionLoading(false);
          }
        },
      },
    ]);
  };

  if (loading || !trip) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1e40af" />
      </View>
    );
  }

  const isDriver = profile?.id === trip.driver.id;
  const isFull = trip.seats_available === 0;
  const price = Number(trip.price_per_seat) || 0;

  const acceptedCount = trip.requests?.filter((r) => r.status === 'accepted').length ?? 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      {/* Route Card */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Route</Text>
        <View style={styles.routeRow}>
          <View style={styles.routeIconCol}>
            <View style={styles.dotGreen} />
            <View style={styles.routeLine} />
            <View style={styles.dotBlue} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.addressText}>{trip.from_address}</Text>
            <View style={{ height: 14 }} />
            <Text style={styles.addressText}>{trip.to_address}</Text>
          </View>
        </View>
      </View>

      {/* Details */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Trip Details</Text>
        <DetailRow label="Departure" value={new Date(trip.depart_time).toLocaleString()} />
        <DetailRow label="Seats Available" value={`${trip.seats_available} / ${trip.seats_total}`} />
        <DetailRow label="Price" value={price === 0 ? 'Free' : `$${price.toFixed(2)} per seat`} />
        {trip.distance_miles && (
          <DetailRow label="Distance" value={`${trip.distance_miles.toFixed(1)} miles`} />
        )}
        {trip.duration_minutes && (
          <DetailRow label="Duration" value={`~${trip.duration_minutes} min`} />
        )}
        {trip.notes && <DetailRow label="Notes" value={trip.notes} />}
      </View>

      {/* Driver Info */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Driver</Text>
        <View style={styles.driverRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(trip.driver.full_name || '?')[0].toUpperCase()}
            </Text>
          </View>
          <View>
            <Text style={styles.driverName}>{trip.driver.full_name ?? 'Unknown'}</Text>
            {trip.driver.avg_rating != null && (
              <Text style={styles.rating}>⭐ {trip.driver.avg_rating.toFixed(1)} rating</Text>
            )}
            {trip.driver.phone && (
              <Text style={styles.phone}>{trip.driver.phone}</Text>
            )}
          </View>
          {myRequest?.status === 'accepted' && (
            <TouchableOpacity
              style={styles.rateBtn}
              onPress={() =>
                navigation.navigate('Rating', {
                  tripId: trip.id,
                  driverId: trip.driver.id,
                  driverName: trip.driver.full_name || 'Driver',
                })
              }
            >
              <Text style={styles.rateBtnText}>Rate</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Riders accepted */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Accepted Riders ({acceptedCount})</Text>
        {trip.requests
          ?.filter((r) => r.status === 'accepted')
          .map((r) => (
            <Text key={r.id} style={styles.riderName}>• {r.rider.full_name || 'Rider'}</Text>
          ))}
        {acceptedCount === 0 && (
          <Text style={styles.noRiders}>No riders confirmed yet</Text>
        )}
      </View>

      {/* Action Buttons */}
      {!isDriver && (
        <View style={styles.actionArea}>
          {!myRequest && !isFull && (
            <TouchableOpacity
              style={[styles.joinBtn, actionLoading && { opacity: 0.6 }]}
              onPress={handleJoin}
              disabled={actionLoading}
            >
              {actionLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.joinBtnText}>
                  {price > 0 ? `Request & Pay $${price.toFixed(2)}` : 'Request a Seat'}
                </Text>
              )}
            </TouchableOpacity>
          )}

          {!myRequest && isFull && (
            <View style={styles.fullBadge}>
              <Text style={styles.fullText}>This trip is full</Text>
            </View>
          )}

          {myRequest && (
            <View style={styles.myRequestBox}>
              <Text style={styles.myRequestStatus}>
                Your request: <Text style={[styles.statusBold, { color: statusColor(myRequest.status) }]}>
                  {myRequest.status}
                </Text>
              </Text>
              {['pending', 'accepted'].includes(myRequest.status) && (
                <TouchableOpacity
                  style={[styles.cancelBtn, actionLoading && { opacity: 0.6 }]}
                  onPress={handleCancel}
                  disabled={actionLoading}
                >
                  <Text style={styles.cancelBtnText}>Cancel Request</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

function statusColor(status: string) {
  const colors: Record<string, string> = {
    pending: '#f59e0b',
    accepted: '#16a34a',
    denied: '#ef4444',
    cancelled: '#9ca3af',
  };
  return colors[status] ?? '#6b7280';
}

export default function TripDetailScreen() {
  return (
    <StripeProvider publishableKey={STRIPE_PK}>
      <TripDetailContent />
    </StripeProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    margin: 16,
    marginBottom: 0,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: '#9ca3af', marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.5 },
  routeRow: { flexDirection: 'row' },
  routeIconCol: { width: 20, alignItems: 'center', marginRight: 12 },
  dotGreen: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#16a34a' },
  routeLine: { flex: 1, width: 2, backgroundColor: '#d1d5db', marginVertical: 2 },
  dotBlue: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#1e40af' },
  addressText: { fontSize: 15, color: '#111827', fontWeight: '500' },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  detailLabel: { fontSize: 14, color: '#6b7280' },
  detailValue: { fontSize: 14, color: '#111827', fontWeight: '500', flex: 1, textAlign: 'right' },
  driverRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#1e40af', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 20 },
  driverName: { fontSize: 16, fontWeight: '600', color: '#111827' },
  rating: { fontSize: 13, color: '#f59e0b', marginTop: 2 },
  phone: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  rateBtn: { marginLeft: 'auto', backgroundColor: '#fef3c7', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  rateBtnText: { color: '#92400e', fontWeight: '600', fontSize: 13 },
  riderName: { fontSize: 14, color: '#374151', paddingVertical: 4 },
  noRiders: { fontSize: 14, color: '#9ca3af' },
  actionArea: { margin: 16 },
  joinBtn: { backgroundColor: '#1e40af', borderRadius: 12, padding: 16, alignItems: 'center' },
  joinBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  fullBadge: { backgroundColor: '#fee2e2', borderRadius: 12, padding: 16, alignItems: 'center' },
  fullText: { color: '#dc2626', fontSize: 16, fontWeight: '600' },
  myRequestBox: { gap: 12 },
  myRequestStatus: { fontSize: 16, color: '#374151', textAlign: 'center' },
  statusBold: { fontWeight: '700' },
  cancelBtn: { borderWidth: 1, borderColor: '#ef4444', borderRadius: 12, padding: 14, alignItems: 'center' },
  cancelBtnText: { color: '#ef4444', fontWeight: '600', fontSize: 15 },
});
