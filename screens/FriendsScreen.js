import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { supabase } from '../services/supabaseClient';

export default function FriendsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const currentUser = route.params?.currentUser;
  const [friends, setFriends] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser?.id) return;
    fetchFriends();
  }, [currentUser]);

  const fetchFriends = async () => {
    setLoading(true);
    const { data: requests, error } = await supabase
      .from('friend_requests')
      .select('sender_id, receiver_id')
      .or(`sender_id.eq.${currentUser.id},receiver_id.eq.${currentUser.id}`)
      .eq('status', 'accepted');

    if (error) return;

    const friendIds = requests.map(req =>
      req.sender_id === currentUser.id ? req.receiver_id : req.sender_id
    );

    const { data: users } = await supabase
      .from('users')
      .select('id, username, name, avatar_url')
      .in('id', friendIds);

    setFriends(users);
    setLoading(false);
  };

  const viewProfile = (targetUser) => {
    navigation.navigate('ProfileScreen', {
      user: targetUser,
      currentUser: currentUser,
    });
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity style={styles.friendItem} onPress={() => viewProfile(item)}>
      <View style={styles.row}>
        {item.avatar_url ? (
          <Image source={{ uri: item.avatar_url }} style={styles.avatar} />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <Text style={{ color: '#888' }}>ไม่มีรูป</Text>
          </View>
        )}
        <View>
          <Text style={styles.username}>{item.username}</Text>
          <Text style={styles.name}>{item.name || '-'}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>เพื่อนของคุณ</Text>
      {loading ? (
        <ActivityIndicator size="large" color="#ff69b4" />
      ) : (
        <FlatList
          data={friends}
          renderItem={renderItem}
          keyExtractor={item => item.id}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#fff' },
  title: { fontSize: 18, fontWeight: 'bold', marginBottom: 10 },
  friendItem: {
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 8,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#eee',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  username: { fontSize: 16, fontWeight: 'bold', color: '#333' },
  name: { fontSize: 14, color: '#666', marginTop: 2 },
});
