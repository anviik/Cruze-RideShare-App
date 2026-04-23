import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { createTrip } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';

/**
 * CreateTripScreen lets drivers post a new ride.
 * Location fields use plain text input — autocomplete can be added later
 * with the Google Places SDK when API keys are configured.
 */
export default function CreateTripScreen() {
  const navigation = useNavigation();
  const { profile } = useAuth();

  const [fromAddress, setFromAddress] = useState('');
  const [fromLat, setFromLat] = useState('');
  const [fromLng, setFromLng] = useState('');
  const [toAddress, setToAddress] = useState('');
  const [toLat, setToLat] = useState('');
  const [toLng, setToLng] = useState('');
  const [departDate, setDepartDate] = useState(''); // YYYY-MM-DD
  const [departTime, setDepartTime] = useState(''); // HH:MM
  const [seats, setSeats] = useState('2');
  const [price, setPrice] = useState('0');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  const validate = () => {
    if (!fromAddress.trim()) return 'From address is required';
    if (!toAddress.trim()) return 'To address is required';
    if (!departDate.trim() || !departTime.trim()) return 'Departure date and time are required';
    const seatNum = parseInt(seats);
    if (isNaN(seatNum) || seatNum < 1 || seatNum > 8) return 'Seats must be 1–8';
    const priceNum = parseFloat(price);
    if (isNaN(priceNum) || priceNum < 0) return 'Price must be 0 or more';
    // Validate date
    const dt = new Date(`${departDate}T${departTime}`);
    if (isNaN(dt.getTime())) return 'Invalid date or time format';
    if (dt < new Date()) return 'Departure time must be in the future';
    return null;
  };

  const handleSubmit = async () => {
    const err = validate();
    if (err) {
      Alert.alert('Validation Error', err);
      return;
    }

    setLoading(true);
    try {
      const departISO = new Date(`${departDate}T${departTime}`).toISOString();

      // Use provided coordinates or fallback to 0,0
      // In production integrate Google Places autocomplete to fill lat/lng
      const payload = {
        from_address: fromAddress.trim(),
        from_lat: parseFloat(fromLat) || 0,
        from_lng: parseFloat(fromLng) || 0,
        to_address: toAddress.trim(),
        to_lat: parseFloat(toLat) || 0,
        to_lng: parseFloat(toLng) || 0,
        depart_time: departISO,
        seats_total: parseInt(seats),
        price_per_seat: parseFloat(price) || 0,
        notes: notes.trim() || undefined,
      };

      await createTrip(payload);
      Alert.alert('Trip Posted!', 'Your ride has been posted successfully.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err: unknown) {
      Alert.alert('Error', (err as Error).message || 'Failed to create trip.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <Section title="From">
          <TextInput
            style={styles.input}
            placeholder="Pickup address"
            value={fromAddress}
            onChangeText={setFromAddress}
            placeholderTextColor="#9ca3af"
          />
          <View style={styles.coordRow}>
            <TextInput
              style={[styles.input, styles.half]}
              placeholder="Latitude (optional)"
              value={fromLat}
              onChangeText={setFromLat}
              keyboardType="numbers-and-punctuation"
              placeholderTextColor="#9ca3af"
            />
            <TextInput
              style={[styles.input, styles.half]}
              placeholder="Longitude (optional)"
              value={fromLng}
              onChangeText={setFromLng}
              keyboardType="numbers-and-punctuation"
              placeholderTextColor="#9ca3af"
            />
          </View>
        </Section>

        <Section title="To">
          <TextInput
            style={styles.input}
            placeholder="Drop-off address"
            value={toAddress}
            onChangeText={setToAddress}
            placeholderTextColor="#9ca3af"
          />
          <View style={styles.coordRow}>
            <TextInput
              style={[styles.input, styles.half]}
              placeholder="Latitude (optional)"
              value={toLat}
              onChangeText={setToLat}
              keyboardType="numbers-and-punctuation"
              placeholderTextColor="#9ca3af"
            />
            <TextInput
              style={[styles.input, styles.half]}
              placeholder="Longitude (optional)"
              value={toLng}
              onChangeText={setToLng}
              keyboardType="numbers-and-punctuation"
              placeholderTextColor="#9ca3af"
            />
          </View>
        </Section>

        <Section title="Departure">
          <View style={styles.coordRow}>
            <TextInput
              style={[styles.input, styles.half]}
              placeholder="Date (YYYY-MM-DD)"
              value={departDate}
              onChangeText={setDepartDate}
              keyboardType="numbers-and-punctuation"
              placeholderTextColor="#9ca3af"
            />
            <TextInput
              style={[styles.input, styles.half]}
              placeholder="Time (HH:MM)"
              value={departTime}
              onChangeText={setDepartTime}
              keyboardType="numbers-and-punctuation"
              placeholderTextColor="#9ca3af"
            />
          </View>
        </Section>

        <Section title="Seats & Price">
          <View style={styles.coordRow}>
            <View style={[{ flex: 1 }]}>
              <Text style={styles.label}>Available Seats (1–8)</Text>
              <TextInput
                style={[styles.input]}
                value={seats}
                onChangeText={setSeats}
                keyboardType="number-pad"
                placeholderTextColor="#9ca3af"
              />
            </View>
            <View style={{ width: 12 }} />
            <View style={[{ flex: 1 }]}>
              <Text style={styles.label}>Price per Seat ($)</Text>
              <TextInput
                style={[styles.input]}
                value={price}
                onChangeText={setPrice}
                keyboardType="decimal-pad"
                placeholderTextColor="#9ca3af"
              />
            </View>
          </View>
        </Section>

        <Section title="Notes (optional)">
          <TextInput
            style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
            placeholder="Any additional info for riders..."
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholderTextColor="#9ca3af"
          />
        </Section>

        <TouchableOpacity
          style={[styles.submitBtn, loading && { opacity: 0.6 }]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitText}>Post Ride</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  section: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  label: { fontSize: 13, color: '#6b7280', marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#f9fafb',
    marginBottom: 8,
  },
  coordRow: { flexDirection: 'row', gap: 8 },
  half: { flex: 1 },
  submitBtn: {
    backgroundColor: '#1e40af',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  submitText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});
