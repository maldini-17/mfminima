// MapScreen.js
import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, Alert, StyleSheet } from 'react-native';
import MapView from 'react-native-maps';
import * as Location from 'expo-location';
import { supabase } from '../services/supabaseClient';
import FriendMarker from '../components/FriendMarker';

export default function MapScreen() {
  const [locations, setLocations] = useState([]);
  const [userLocation, setUserLocation] = useState(null);
  const [loading, setLoading] = useState(true);

  // Fetch เพื่อนทั้งหมด
  const fetchLocations = async () => {
    const { data, error } = await supabase.from('friends_location').select('*');
    if (error) console.log('❌ Fetch error:', error);
    else setLocations(data);
    setLoading(false);
  };

  // Update ตัวเอง
  const updateOwnLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('ต้องอนุญาตการเข้าถึงตำแหน่ง');
        return;
      }

      const loc = await Location.getCurrentPositionAsync({});
      setUserLocation(loc.coords);

      // Insert หรือ update ตัวเอง
      await supabase.from('friends_location').upsert({
        user_id: 'self',
        username: 'Me',
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        updated_at: new Date().toISOString(),
      });
    } catch (err) {
      console.log('❌ Location error:', err);
    }
  };

  useEffect(() => {
    fetchLocations();
    updateOwnLocation();
  }, []);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2196F3" />
        <Text>Loading map...</Text>
      </View>
    );
  }

  // initialRegion
  const initialRegion = {
    latitude: userLocation?.latitude || 13.7563,
    longitude: userLocation?.longitude || 100.5018,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  };

  return (
    <MapView style={{ flex: 1 }} initialRegion={initialRegion} showsUserLocation={true}>
      {locations.map((loc, index) => (
        <FriendMarker key={loc.user_id + index} location={loc} userLocation={userLocation} />
      ))}
    </MapView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
