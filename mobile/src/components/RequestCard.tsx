import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { acceptRequest, denyRequest } from '../lib/api';

export interface RideRequest {
  id: string;
  status: 'pending' | 'accepted' | 'denied' | 'cancelled';
  created_at: string;
  rider: {
    id: string;
    full_name: string | null;
    phone: string | null;
    avatar_url: string | null;
  };
}

interface Props {
  request: RideRequest;
  onUpdated: () => void;
}

const STATUS_COLORS: Record<string, string> = {
  pending: '#f59e0b',
  accepted: '#16a34a',
  denied: '#ef4444',
  cancelled: '#9ca3af',
};

export default function RequestCard({ request, onUpdated }: Props) {
  const [loading, setLoading] = React.useState(false);

  const handle = async (action: 'accept' | 'deny') => {
    Alert.alert(
      action === 'accept' ? 'Accept Request?' : 'Deny Request?',
      `${action === 'accept' ? 'Accept' : 'Deny'} ${request.rider.full_name || 'this rider'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: action === 'accept' ? 'Accept' : 'Deny',
          style: action === 'deny' ? 'destructive' : 'default',
          onPress: async () => {
            setLoading(true);
            try {
              if (action === 'accept') await acceptRequest(request.id);
              else await denyRequest(request.id);
              onUpdated();
            } catch (err: unknown) {
              Alert.alert('Error', (err as Error).message);
            } finally {
              setLoading(false);
            }
          },
        },
      ],
    );
  };

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(request.rider.full_name || '?')[0].toUpperCase()}
          </Text>
        </View>
        <View style={styles.info}>
          <Text style={styles.name}>{request.rider.full_name || 'Unknown'}</Text>
          {request.rider.phone && (
            <Text style={styles.phone}>{request.rider.phone}</Text>
          )}
          <View style={[styles.badge, { backgroundColor: STATUS_COLORS[request.status] + '22' }]}>
            <Text style={[styles.badgeText, { color: STATUS_COLORS[request.status] }]}>
              {request.status.charAt(0).toUpperCase() + request.status.slice(1)}
            </Text>
          </View>
        </View>

        {request.status === 'pending' && (
          <View style={styles.actions}>
            {loading ? (
              <ActivityIndicator size="small" color="#1e40af" />
            ) : (
              <>
                <TouchableOpacity style={styles.acceptBtn} onPress={() => handle('accept')}>
                  <Text style={styles.acceptText}>✓</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.denyBtn} onPress={() => handle('deny')}>
                  <Text style={styles.denyText}>✕</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginVertical: 4,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1e40af',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 18 },
  info: { flex: 1 },
  name: { fontWeight: '600', fontSize: 15, color: '#111827' },
  phone: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 4,
  },
  badgeText: { fontSize: 12, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 8 },
  acceptBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptText: { color: '#16a34a', fontWeight: '700', fontSize: 16 },
  denyBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#fee2e2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  denyText: { color: '#ef4444', fontWeight: '700', fontSize: 16 },
});
