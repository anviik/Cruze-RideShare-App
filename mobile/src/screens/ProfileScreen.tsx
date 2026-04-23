import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../contexts/AuthContext';
import { updateMe } from '../lib/api';
import { supabase } from '../lib/supabase';

export default function ProfileScreen() {
  const { profile, user, signOut, refreshProfile } = useAuth();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [aboutMe, setAboutMe] = useState(profile?.about_me ?? '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? '');
  const [newEmail, setNewEmail] = useState(user?.email ?? '');
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const handlePickPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to your photo library.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (result.canceled || !result.assets[0]) return;

    setUploadingPhoto(true);
    try {
      const asset = result.assets[0];
      const ext = asset.uri.split('.').pop() ?? 'jpg';
      const fileName = `avatars/${profile?.id}.${ext}`;

      // Upload to Supabase Storage
      const response = await fetch(asset.uri);
      const blob = await response.blob();
      const arrayBuffer = await new Response(blob).arrayBuffer();

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(fileName, arrayBuffer, {
          contentType: `image/${ext}`,
          upsert: true,
        });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(fileName);

      const publicUrl = urlData.publicUrl;
      setAvatarUrl(publicUrl);
      await updateMe({ avatar_url: publicUrl });
      await refreshProfile();
      Alert.alert('Photo updated!');
    } catch (err: unknown) {
      Alert.alert('Upload failed', (err as Error).message);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Update profile fields
      await updateMe({
        full_name: fullName.trim(),
        phone: phone.trim(),
        about_me: aboutMe.trim(),
      });

      // Update email if changed
      if (newEmail.trim() && newEmail.trim() !== user?.email) {
        const { error: emailError } = await supabase.auth.updateUser({
          email: newEmail.trim().toLowerCase(),
        });
        if (emailError) throw emailError;
        Alert.alert(
          'Email update requested',
          'Check both your old and new email to confirm the change.',
        );
      }

      await refreshProfile();
      Alert.alert('Saved!', 'Your profile has been updated.');
    } catch (err: unknown) {
      Alert.alert('Error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: signOut },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>

      {/* Avatar */}
      <View style={styles.avatarSection}>
        <TouchableOpacity onPress={handlePickPhoto} disabled={uploadingPhoto}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarText}>
                {(profile?.full_name || '?')[0].toUpperCase()}
              </Text>
            </View>
          )}
          <View style={styles.cameraIcon}>
            {uploadingPhoto ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={{ color: '#fff', fontSize: 14 }}>📷</Text>
            )}
          </View>
        </TouchableOpacity>

        <Text style={styles.userName}>{profile?.full_name ?? 'Your Name'}</Text>

        <View style={[styles.roleBadge, profile?.role === 'driver' ? styles.driverBadge : styles.riderBadge]}>
          <Text style={styles.roleText}>{profile?.role ?? 'No role'}</Text>
        </View>

        {profile?.avg_rating != null && (
          <Text style={styles.rating}>⭐ {profile.avg_rating.toFixed(1)} rating</Text>
        )}
      </View>

      {/* Edit form */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Edit Profile</Text>

        <Text style={styles.label}>Full Name</Text>
        <TextInput
          style={styles.input}
          value={fullName}
          onChangeText={setFullName}
          placeholder="Your full name"
          placeholderTextColor="#9ca3af"
        />

        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          value={newEmail}
          onChangeText={setNewEmail}
          placeholder="your@email.com"
          keyboardType="email-address"
          autoCapitalize="none"
          placeholderTextColor="#9ca3af"
        />

        <Text style={styles.label}>Phone Number</Text>
        <TextInput
          style={styles.input}
          value={phone}
          onChangeText={setPhone}
          placeholder="+1 555 000 0000"
          keyboardType="phone-pad"
          placeholderTextColor="#9ca3af"
        />

        <Text style={styles.label}>About Me <Text style={styles.charCount}>({aboutMe.length}/300)</Text></Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          value={aboutMe}
          onChangeText={(t) => t.length <= 300 && setAboutMe(t)}
          placeholder="Tell riders/drivers a bit about yourself..."
          multiline
          numberOfLines={3}
          placeholderTextColor="#9ca3af"
        />

        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.6 }]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Save Changes</Text>}
        </TouchableOpacity>
      </View>

      {/* Account info */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Account</Text>
        <InfoRow label="Role" value={profile?.role ?? 'Not set'} />
        <InfoRow
          label="Member since"
          value={profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : '—'}
        />
      </View>

      <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  avatarSection: { alignItems: 'center', paddingVertical: 24 },
  avatarImage: { width: 90, height: 90, borderRadius: 45 },
  avatarPlaceholder: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#1e40af',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 36, fontWeight: '700' },
  cameraIcon: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#374151',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userName: { fontSize: 20, fontWeight: '700', color: '#111827', marginTop: 10, marginBottom: 6 },
  roleBadge: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4 },
  driverBadge: { backgroundColor: '#dbeafe' },
  riderBadge: { backgroundColor: '#dcfce7' },
  roleText: { fontWeight: '600', fontSize: 14, color: '#374151', textTransform: 'capitalize' },
  rating: { marginTop: 6, fontSize: 14, color: '#f59e0b', fontWeight: '500' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 5,
    elevation: 2,
  },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: '#9ca3af', marginBottom: 14, textTransform: 'uppercase', letterSpacing: 0.5 },
  label: { fontSize: 13, color: '#6b7280', marginBottom: 4 },
  charCount: { color: '#9ca3af', fontWeight: '400' },
  input: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    color: '#111827',
    backgroundColor: '#f9fafb',
    marginBottom: 14,
  },
  multiline: { height: 80, textAlignVertical: 'top' },
  saveBtn: { backgroundColor: '#1e40af', borderRadius: 10, padding: 14, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  infoLabel: { fontSize: 14, color: '#6b7280' },
  infoValue: { fontSize: 14, color: '#111827', fontWeight: '500', textTransform: 'capitalize' },
  signOutBtn: { borderWidth: 1, borderColor: '#ef4444', borderRadius: 12, padding: 14, alignItems: 'center' },
  signOutText: { color: '#ef4444', fontSize: 16, fontWeight: '600' },
});
