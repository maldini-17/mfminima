import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { supabase } from '../services/supabaseClient';

export default function GroupChatListScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const { currentUser } = route.params || {};

  const [chatRooms, setChatRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activityMap, setActivityMap] = useState({});

  useEffect(() => {
    if (!currentUser?.id) {
      Alert.alert('ไม่พบข้อมูลผู้ใช้', 'กรุณาเข้าสู่ระบบใหม่');
      return;
    }

    const fetchChats = async () => {
      setLoading(true);

      const { data: memberships, error } = await supabase
        .from('chat_members')
        .select('chat_id')
        .eq('user_id', currentUser.id);

      if (error) {
        Alert.alert('โหลดข้อมูลไม่สำเร็จ', error.message);
        setLoading(false);
        return;
      }

      const chatIds = memberships.map((m) => m.chat_id);

      const { data: chats } = await supabase
        .from('group_chats')
        .select('id, activity_id')
        .in('id', chatIds);

      const { data: activities } = await supabase
        .from('activities')
        .select('id, title, location, date')
        .in('id', chats.map((c) => c.activity_id));

      const map = {};
      activities?.forEach((a) => {
        map[a.id] = a;
      });

      setActivityMap(map);
      setChatRooms(chats);
      setLoading(false);
    };

    fetchChats();
  }, [currentUser]);

  const renderItem = ({ item }) => {
    const activity = activityMap[item.activity_id];
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() =>
          navigation.navigate('ChatScreen', {
            currentUser,
            chatId: item.id,
            isGroup: true,
          })
        }
      >
        <Text style={styles.title}>
          {activity?.title || 'กิจกรรมไม่ระบุ'}
        </Text>
        <Text style={styles.subtitle}>
          📍 {activity?.location || '-'} | 📅{' '}
          {activity?.date
            ? new Date(activity.date).toLocaleString('th-TH')
            : '-'}
        </Text>
        <Text style={styles.chatLabel}>💬 เข้าแชทกลุ่ม</Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>ห้องแชทกลุ่มของคุณ</Text>

      {loading ? (
        <ActivityIndicator size="large" color="#ff69b4" />
      ) : chatRooms.length === 0 ? (
        <Text style={styles.empty}>คุณยังไม่มีห้องแชทกลุ่ม</Text>
      ) : (
        <FlatList
          data={chatRooms}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: 20 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#fff' },
  header: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
    color: '#ff69b4',
  },
  card: {
    backgroundColor: '#ffe0f0',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
  },
  title: { fontSize: 18, fontWeight: 'bold', marginBottom: 5 },
  subtitle: { fontSize: 14, color: '#555', marginBottom: 5 },
  chatLabel: {
    fontSize: 14,
    color: '#fff',
    backgroundColor: '#ff69b4',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    alignSelf: 'flex-start',
    fontWeight: 'bold',
  },
  empty: {
    fontSize: 16,
    textAlign: 'center',
    color: '#888',
    marginTop: 50,
  },
});
