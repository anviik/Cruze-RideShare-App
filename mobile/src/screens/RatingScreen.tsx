import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { submitRating } from '../lib/api';
import { HomeStackParamList } from '../navigation/stacks/HomeStack';

type RouteType = RouteProp<HomeStackParamList, 'Rating'>;

export default function RatingScreen() {
  const route = useRoute<RouteType>();
  const navigation = useNavigation();
  const { tripId, driverId, driverName } = route.params;

  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (stars === 0) {
      Alert.alert('Select a Rating', 'Please select 1–5 stars.');
      return;
    }
    setLoading(true);
    try {
      await submitRating({ trip_id: tripId, rated_id: driverId, stars, comment: comment.trim() || undefined });
      Alert.alert('Rating Submitted!', 'Thanks for rating your driver.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err: unknown) {
      Alert.alert('Error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Rate {driverName}</Text>
        <Text style={styles.subtitle}>How was your ride?</Text>

        {/* Stars */}
        <View style={styles.starsRow}>
          {[1, 2, 3, 4, 5].map((s) => (
            <TouchableOpacity key={s} onPress={() => setStars(s)}>
              <Text style={[styles.star, s <= stars && styles.starFilled]}>★</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.starsLabel}>
          {stars === 0 ? 'Tap a star' : ['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent'][stars]}
        </Text>

        <TextInput
          style={styles.commentInput}
          placeholder="Leave a comment (optional)"
          value={comment}
          onChangeText={setComment}
          multiline
          numberOfLines={3}
          placeholderTextColor="#9ca3af"
        />

        <TouchableOpacity
          style={[styles.submitBtn, (loading || stars === 0) && { opacity: 0.6 }]}
          onPress={handleSubmit}
          disabled={loading || stars === 0}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitText}>Submit Rating</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6', justifyContent: 'center', padding: 20 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  title: { fontSize: 22, fontWeight: '700', color: '#111827', marginBottom: 4 },
  subtitle: { fontSize: 15, color: '#6b7280', marginBottom: 24 },
  starsRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  star: { fontSize: 48, color: '#d1d5db' },
  starFilled: { color: '#f59e0b' },
  starsLabel: { fontSize: 16, color: '#374151', fontWeight: '500', marginBottom: 20, height: 22 },
  commentInput: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
    color: '#111827',
    backgroundColor: '#f9fafb',
    textAlignVertical: 'top',
    marginBottom: 20,
    minHeight: 80,
  },
  submitBtn: { width: '100%', backgroundColor: '#1e40af', borderRadius: 12, padding: 15, alignItems: 'center' },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
