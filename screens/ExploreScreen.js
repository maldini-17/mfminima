import React, { useEffect, useState } from 'react';
import { Alert, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import MapView from 'react-native-maps';
import { supabase } from '../services/supabaseClient';
import FriendMarker from '../components/FriendMarker';
import * as Location from 'expo-location';

export default function ExploreScreen({ route }) {
  const [locations, setLocations] = useState([]);
  const [userLocation, setUserLocation] = useState(null);
  const [shareLocation, setShareLocation] = useState(true);
  const [friendCount, setFriendCount] = useState(0);

  const currentUserId = String(route?.params?.user?.id || '');

  // ดึงตำแหน่งล่าสุดของแต่ละผู้ใช้
  const fetchLocations = async () => {
    const { data, error } = await supabase
      .from('friends_location')
      .select(`
        user_id,
        latitude,
        longitude,
        updated_at,
        users!inner(username, avatar_url)
      `);

    if (error) {
      console.log('❌ Fetch error:', error);
      return;
    }

    const latestByUser = new Map();
    data.forEach((item) => {
      const uid = String(item.user_id);
      const existing = latestByUser.get(uid);
      if (!existing || new Date(item.updated_at) > new Date(existing.updated_at)) {
        latestByUser.set(uid, {
          user_id: uid,
          username: item.users.username,
          avatar_url: item.users.avatar_url,
          latitude: item.latitude,
          longitude: item.longitude,
          updated_at: item.updated_at,
        });
      }
    });

    const locationArray = Array.from(latestByUser.values());
    setLocations(locationArray);
    setFriendCount(locationArray.filter(loc => loc.user_id !== currentUserId).length);
  };

  // อัปเดตตำแหน่งตัวเอง
  const updateOwnLocation = async () => {
    if (!currentUserId || !shareLocation) return;

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('ต้องอนุญาตการเข้าถึงตำแหน่งเพื่อใช้งานฟีเจอร์นี้');
        return;
      }

      const loc = await Location.getCurrentPositionAsync({});
      setUserLocation(loc.coords);

      const { error } = await supabase.from('friends_location').upsert({
        user_id: currentUserId,
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        updated_at: new Date().toISOString(),
      });

      if (error) console.log('❌ Upsert error:', error);
    } catch (err) {
      console.log('❌ Location error:', err);
    }
  };

  // ลบตำแหน่งตัวเองเมื่อปิดแชร์
  const removeOwnLocation = async () => {
    if (!currentUserId) return;
    const { error } = await supabase
      .from('friends_location')
      .delete()
      .eq('user_id', currentUserId);
    if (error) console.log('❌ Delete error:', error);
  };

  // Toggle แชร์ตำแหน่ง
  useEffect(() => {
    if (!currentUserId) return;
    if (shareLocation) updateOwnLocation();
    else {
      removeOwnLocation();
      setUserLocation(null);
    }
  }, [shareLocation]);

  // Subscribe realtime
  useEffect(() => {
    if (!currentUserId) return;

    const channel = supabase
      .channel('friends-location')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'friends_location',
        },
        async (payload) => {
          const { user_id, latitude, longitude, updated_at } = payload.new;
          const { data: user, error } = await supabase
            .from('users')
            .select('username, avatar_url')
            .eq('id', user_id)
            .single();

          if (error) return;

          const updatedFriend = {
            user_id: String(user_id),
            username: user?.username,
            avatar_url: user?.avatar_url,
            latitude,
            longitude,
            updated_at,
          };

          setLocations((prev) => {
            const others = prev.filter((f) => f.user_id !== updatedFriend.user_id);
            return [...others, updatedFriend];
          });
        }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [currentUserId]);

  // ดึงข้อมูลทุก 15 วิ
  useEffect(() => {
    if (!currentUserId || !shareLocation) return;
    updateOwnLocation();
    fetchLocations();

    const interval = setInterval(() => {
      updateOwnLocation();
      fetchLocations();
    }, 15000);

    return () => clearInterval(interval);
  }, [currentUserId, shareLocation]);

  const initialRegion = {
    latitude: userLocation?.latitude || 13.7563,
    longitude: userLocation?.longitude || 100.5018,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  };

  return (
    <>
      <MapView
        style={{ flex: 1 }}
        showsUserLocation={true}
        followsUserLocation={true}
        initialRegion={initialRegion}
      >
        {locations.map((loc) => (
          <FriendMarker
            key={`${loc.user_id}-${loc.updated_at}`}
            location={loc}
            userLocation={userLocation}
            currentUserId={currentUserId}
            size={60}
          />
        ))}
      </MapView>

      {/* Header Info Card */}
      <View style={styles.headerCard}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>🗺️ แผนที่เพื่อน</Text>
          <View style={styles.friendCountBadge}>
            <Text style={styles.friendCountText}>{friendCount}</Text>
          </View>
        </View>
        <Text style={styles.headerSubtitle}>
          {shareLocation ? 'กำลังแชร์ตำแหน่งของคุณ' : 'ไม่ได้แชร์ตำแหน่ง'}
        </Text>
      </View>

      {/* Toggle Button */}
      <View style={styles.toggleContainer}>
        <TouchableOpacity
          activeOpacity={0.8}
          style={[
            styles.toggleButton,
            shareLocation ? styles.toggleButtonActive : styles.toggleButtonInactive,
          ]}
          onPress={() => setShareLocation((prev) => !prev)}
        >
          <View style={styles.toggleContent}>
            <Text style={styles.toggleIcon}>
              {shareLocation ? '📍' : '🔒'}
            </Text>
            <Text style={[
              styles.toggleLabel,
              shareLocation ? styles.toggleLabelActive : styles.toggleLabelInactive
            ]}>
              {shareLocation ? 'แชร์ตำแหน่ง' : 'ปิดการแชร์'}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Info Panel */}
      {shareLocation && (
        <View style={styles.infoPanel}>
          <View style={styles.infoPanelContent}>
            <Text style={styles.infoPanelIcon}>💡</Text>
            <Text style={styles.infoPanelText}>
              ตำแหน่งของคุณจะอัปเดตทุก 15 วินาที
            </Text>
          </View>
        </View>
      )}

      {/* Legend */}
      <View style={styles.legendContainer}>
        <View style={styles.legendCard}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#E94560' }]} />
            <Text style={styles.legendText}>ตำแหน่งเพื่อน</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#4A90E2' }]} />
            <Text style={styles.legendText}>ตำแหน่งคุณ</Text>
          </View>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  headerCard: {
    position: 'absolute',
    top: 60,
    left: 20,
    right: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    shadowColor: '#E94560',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
    zIndex: 10,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#E94560',
  },
  friendCountBadge: {
    backgroundColor: '#FFB6B9',
    borderRadius: 12,
    minWidth: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  friendCountText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#757575',
  },
  toggleContainer: {
    position: 'absolute',
    top: 160,
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 10,
  },
  toggleButton: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
    minWidth: 200,
  },
  toggleButtonActive: {
    backgroundColor: '#E94560',
  },
  toggleButtonInactive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFE5E9',
  },
  toggleContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleIcon: {
    fontSize: 20,
    marginRight: 8,
  },
  toggleLabel: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  toggleLabelActive: {
    color: '#FFFFFF',
  },
  toggleLabelInactive: {
    color: '#E94560',
  },
  infoPanel: {
    position: 'absolute',
    bottom: 100,
    left: 20,
    right: 20,
    zIndex: 10,
  },
  infoPanelContent: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
    borderLeftWidth: 4,
    borderLeftColor: '#FFB6B9',
  },
  infoPanelIcon: {
    fontSize: 24,
    marginRight: 10,
  },
  infoPanelText: {
    fontSize: 14,
    color: '#424242',
    flex: 1,
  },
  legendContainer: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    zIndex: 10,
  },
  legendCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  legendText: {
    fontSize: 14,
    color: '#424242',
    fontWeight: '500',
  },
});