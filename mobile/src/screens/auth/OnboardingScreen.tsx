import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

export default function OnboardingScreen() {
  const { user, refreshProfile } = useAuth();
  const [loading, setLoading] = useState(false);

  const selectRole = async (role: 'driver' | 'rider') => {
    if (!user) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ role })
        .eq('user_id', user.id);
      if (error) throw error;
      await refreshProfile();
    } catch (err: unknown) {
      Alert.alert('Error', (err as Error).message || 'Failed to set role.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.emoji}>🚗</Text>
      <Text style={styles.title}>Welcome to Cruze!</Text>
      <Text style={styles.subtitle}>How will you be using the app?</Text>

      <TouchableOpacity
        style={[styles.card, styles.driverCard]}
        onPress={() => selectRole('driver')}
        disabled={loading}
      >
        <Text style={styles.cardIcon}>🧑‍✈️</Text>
        <Text style={styles.cardTitle}>I'm a Driver</Text>
        <Text style={styles.cardDesc}>Post trips and offer rides to students going your way.</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.card, styles.riderCard]}
        onPress={() => selectRole('rider')}
        disabled={loading}
      >
        <Text style={styles.cardIcon}>🙋</Text>
        <Text style={styles.cardTitle}>I'm a Rider</Text>
        <Text style={styles.cardDesc}>Find affordable rides with fellow students.</Text>
      </TouchableOpacity>

      {loading && (
        <ActivityIndicator size="large" color="#1e40af" style={{ marginTop: 24 }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emoji: { fontSize: 56, marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '700', color: '#111827', textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#6b7280', marginTop: 8, marginBottom: 40, textAlign: 'center' },
  card: {
    width: '100%',
    borderRadius: 14,
    padding: 24,
    marginBottom: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  driverCard: { backgroundColor: '#eff6ff', borderWidth: 2, borderColor: '#1e40af' },
  riderCard: { backgroundColor: '#f0fdf4', borderWidth: 2, borderColor: '#16a34a' },
  cardIcon: { fontSize: 40, marginBottom: 8 },
  cardTitle: { fontSize: 20, fontWeight: '700', color: '#111827', marginBottom: 6 },
  cardDesc: { fontSize: 14, color: '#6b7280', textAlign: 'center' },
});
