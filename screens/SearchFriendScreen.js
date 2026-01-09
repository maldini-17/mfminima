import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRoute } from '@react-navigation/native';
import { supabase } from '../services/supabaseClient';

export default function SearchFriendScreen() {
  const route = useRoute();
  const currentUser = route.params?.currentUser;
  const [users, setUsers] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(false);
  const [outgoing, setOutgoing] = useState([]);

  useEffect(() => {
    if (!currentUser?.id) return;
    fetchOutgoing();
  }, [currentUser]);

  const fetchOutgoing = async () => {
    const { data } = await supabase
      .from('friend_requests')
      .select('receiver_id')
      .eq('sender_id', currentUser.id)
      .eq('status', 'pending');

    setOutgoing(data?.map(r => r.receiver_id) || []);
  };

  const handleSearch = async (text) => {
    setSearchText(text);
    if (!text.trim()) {
      setUsers([]);
      return;
    }

    setLoading(true);
    const { data, error } = await supabase
      .from('users')
      .select('id, username, name')
      .neq('id', currentUser.id)
      .ilike('username', `%${text.trim()}%`);

    if (!error) setUsers(data);
    setLoading(false);
  };

  const sendFriendRequest = async (targetId) => {
    const { error } = await supabase.from('friend_requests').insert({
      sender_id: currentUser.id,
      receiver_id: targetId,
      status: 'pending',
    });

    if (!error) {
      alert('✅ ส่งคำขอแล้ว');
      fetchOutgoing();
    } else {
      alert('❌ ส่งคำขอไม่สำเร็จ');
    }
  };

  const renderItem = ({ item }) => {
    const isPending = outgoing.includes(item.id);
    return (
      <View style={styles.userItem}>
        <Text style={styles.username}>{item.username}</Text>
        <Text style={styles.name}>{item.name || '-'}</Text>
        {isPending ? (
          <Text style={styles.pending}>⏳ รอการยืนยัน</Text>
        ) : (
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => sendFriendRequest(item.id)}
          >
            <Text style={styles.addText}>➕ เพิ่มเพื่อน</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>ค้นหาเพื่อนใหม่</Text>
      <TextInput
        style={styles.searchInput}
        value={searchText}
        onChangeText={handleSearch}
        placeholder="🔍 พิมพ์ชื่อผู้ใช้"
      />
      {loading ? (
        <ActivityIndicator size="large" color="#ff69b4" />
      ) : (
        <FlatList
          data={users}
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
  searchInput: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  userItem: {
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 8,
    marginBottom: 10,
  },
  username: { fontSize: 16, fontWeight: 'bold', color: '#333' },
  name: { fontSize: 14, color: '#666', marginTop: 2 },
  pending: { fontSize: 14, color: '#999', marginTop: 6 },
  addButton: {
    marginTop: 6,
    backgroundColor: '#87ceeb',
    padding: 8,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  addText: {
    color: '#fff',
    fontWeight: 'bold',
  },
});
