import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { supabase } from '../services/supabaseClient';
import * as Location from 'expo-location';

export default function ProfileScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const initialUser = route.params?.user;
  const currentUser = route.params?.currentUser;
  const [user, setUser] = useState(initialUser);
  const [friendStatus, setFriendStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [interests, setInterests] = useState([]);
  const [locations, setLocations] = useState([]);

  const isOwnProfile = currentUser?.id === initialUser?.id;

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

  useEffect(() => {
    const fetchUser = async () => {
      if (!initialUser?.id) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', initialUser.id)
        .single();

      if (error) {
        console.log('❌ Error fetching user:', error);
      } else {
        setUser(data);
        if (Array.isArray(data.interests)) {
          setInterests(data.interests);
        }
        if (!isOwnProfile) {
          await checkFriendStatus();
        }
      }
      setLoading(false);
    };

    const unsubscribe = navigation.addListener('focus', fetchUser);
    return unsubscribe;
  }, [navigation]);

  const checkFriendStatus = async () => {
    const { data: accepted } = await supabase
      .from('friend_requests')
      .select('sender_id, receiver_id')
      .or(`sender_id.eq.${currentUser.id},receiver_id.eq.${currentUser.id}`)
      .eq('status', 'accepted');

    const isFriend = accepted.some(
      req =>
        (req.sender_id === currentUser.id && req.receiver_id === initialUser.id) ||
        (req.receiver_id === currentUser.id && req.sender_id === initialUser.id)
    );

    if (isFriend) {
      setFriendStatus('accepted');
      return;
    }

    const { data: pending } = await supabase
      .from('friend_requests')
      .select('sender_id, receiver_id')
      .or(`sender_id.eq.${currentUser.id},receiver_id.eq.${currentUser.id}`)
      .eq('status', 'pending');

    const isPending = pending.some(
      req =>
        (req.sender_id === currentUser.id && req.receiver_id === initialUser.id) ||
        (req.receiver_id === currentUser.id && req.sender_id === initialUser.id)
    );

    setFriendStatus(isPending ? 'pending' : 'none');
  };

  const sendFriendRequest = async () => {
    const { error } = await supabase.from('friend_requests').insert({
      sender_id: currentUser.id,
      receiver_id: initialUser.id,
      status: 'pending',
    });

    if (!error) {
      Alert.alert('✅ ส่งคำขอแล้ว');
      setFriendStatus('pending');
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'ออกจากระบบ',
      'คุณแน่ใจหรือไม่ว่าต้องการออกจากระบบ?',
      [
        { text: 'ยกเลิก', style: 'cancel' },
        {
          text: 'ยืนยัน',
          style: 'destructive',
          onPress: async () => {
            const { error } = await supabase.auth.signOut();
            if (error) {
              Alert.alert('ออกจากระบบไม่สำเร็จ', error.message);
            } else {
              navigation.reset({
                index: 0,
                routes: [{ name: 'LoginScreen' }],
              });
            }
          },
        },
      ],
      { cancelable: true }
    );
  };

  if (loading || !user?.id) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#E94560" />
        <Text style={styles.loadingText}>กำลังโหลดโปรไฟล์...</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Header with Username Badge */}
      <View style={styles.headerContainer}>
        <View style={styles.usernameBadge}>
          <Text style={styles.usernameLabel}>@{user.username}</Text>
        </View>
        {isOwnProfile && (
          <TouchableOpacity
            style={styles.editIconButton}
            onPress={() => navigation.navigate('EditProfileScreen', { user })}
          >
            <Text style={styles.editIcon}>✏️</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Profile Card */}
      <View style={styles.profileCard}>
        <View style={styles.avatarContainer}>
          {user.avatar_url ? (
            <Image 
              source={{ uri: `${user.avatar_url}?t=${Date.now()}` }} 
              style={styles.avatar} 
            />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarPlaceholderText}>
                {(user.name || user.username || '?').charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
          {isOwnProfile && (
            <View style={styles.myProfileBadge}>
              <Text style={styles.myProfileText}>คุณ</Text>
            </View>
          )}
        </View>

        <Text style={styles.name}>{user.name || 'ไม่ระบุชื่อ'}</Text>

        {/* Interests */}
        {Array.isArray(interests) && interests.length > 0 && (
          <View style={styles.interestsBox}>
            <Text style={styles.interestsLabel}>🎯 สนใจประเภทกิจกรรม</Text>
            <View style={styles.interestsList}>
              {interests.map((cat, index) => (
                <View key={`${cat}-${index}`} style={styles.interestTag}>
                  <Text style={styles.interestText}>{cat}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </View>

      {/* Info Section */}
      <View style={styles.infoSection}>
        <Text style={styles.sectionTitle}>📋 ข้อมูลส่วนตัว</Text>
        <InfoRow icon="📍" label="ที่อยู่" value={user.location} />
        
        <InfoRow icon="🎓" label="การศึกษา" value={user.education} />
        <InfoRow icon="❤️" label="ความสนใจ" value={user.attribute1} />
        <InfoRow icon="💭" label="รายละเอียดเพิ่มเติม" value={user.attribute2} />
      </View>

      {/* Action Buttons */}
      <View style={styles.actionsContainer}>
        {isOwnProfile ? (
          <>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => navigation.navigate('EditProfileScreen', { user })}
            >
              <Text style={styles.primaryButtonText}>✏️ แก้ไขโปรไฟล์</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.logoutButton} 
              onPress={handleLogout}
            >
              <Text style={styles.logoutButtonText}>🚪 ออกจากระบบ</Text>
            </TouchableOpacity>
          </>
        ) : friendStatus === 'accepted' ? (
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() =>
              navigation.navigate('ChatScreen', {
                currentUser,
                targetUser: user,
              })
            }
          >
            <Text style={styles.primaryButtonText}>💬 เริ่มแชท</Text>
          </TouchableOpacity>
        ) : friendStatus === 'pending' ? (
          <View style={styles.pendingContainer}>
            <Text style={styles.pendingIcon}>⏳</Text>
            <Text style={styles.pendingText}>รอการยืนยันคำขอเป็นเพื่อน</Text>
          </View>
        ) : (
          <TouchableOpacity 
            style={styles.primaryButton} 
            onPress={sendFriendRequest}
          >
            <Text style={styles.primaryButtonText}>➕ เพิ่มเพื่อน</Text>
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
  );
}

function InfoRow({ icon, label, value }) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoLabelContainer}>
        <Text style={styles.infoIcon}>{icon}</Text>
        <Text style={styles.infoLabel}>{label}</Text>
      </View>
      <Text style={styles.infoValue}>{value || '-'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 100,
    backgroundColor: '#FFF5F7',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFF5F7',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: '#757575',
  },

  // Header
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  usernameBadge: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  usernameLabel: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#E94560',
  },
  editIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  editIcon: {
    fontSize: 20,
  },

  // Profile Card
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    borderColor: '#FFE5E9',
  },
  avatarPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#FFB6B9',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#FFE5E9',
  },
  avatarPlaceholderText: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  myProfileBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#E94560',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  myProfileText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 8,
  },

  // Interests
  interestsBox: {
    marginTop: 16,
    alignItems: 'center',
    width: '100%',
  },
  interestsLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#757575',
    marginBottom: 12,
  },
  interestsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  interestTag: {
    backgroundColor: '#FFE5E9',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    margin: 4,
  },
  interestText: {
    fontSize: 13,
    color: '#E94560',
    fontWeight: '600',
  },

  // Info Section
  infoSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 16,
  },
  infoRow: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  infoLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  infoIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  infoLabel: {
    fontSize: 14,
    color: '#757575',
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 16,
    color: '#2C3E50',
    marginLeft: 24,
  },

  // Actions
  actionsContainer: {
    gap: 12,
  },
  primaryButton: {
    backgroundColor: '#E94560',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#E94560',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: 'bold',
  },
  logoutButton: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E0E0E0',
  },
  logoutButtonText: {
    color: '#757575',
    fontSize: 17,
    fontWeight: 'bold',
  },
  pendingContainer: {
    backgroundColor: '#FFF9E6',
    paddingVertical: 20,
    paddingHorizontal: 16,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFE5B4',
  },
  pendingIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  pendingText: {
    fontSize: 15,
    color: '#B8860B',
    fontWeight: '600',
    textAlign: 'center',
  },
});