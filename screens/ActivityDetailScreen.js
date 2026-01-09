import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Button,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { supabase } from '../services/supabaseClient';

export default function ActivityDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const { activityId, currentUser } = route.params || {};

  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [requestStatus, setRequestStatus] = useState(null); // pending, approved, rejected, null
  const [chatId, setChatId] = useState(null);

  useEffect(() => {
    if (!activityId) return;
    fetchActivity();
  }, [activityId]);

  const fetchActivity = async () => {
    const { data, error } = await supabase
      .from('activities')
      .select('*')
      .eq('id', activityId)
      .single();

    if (error || !data) {
      Alert.alert('ไม่พบกิจกรรม', error?.message || 'เกิดข้อผิดพลาด');
      return;
    }

    setActivity(data);
    setLoading(false);

    if (currentUser?.id && data.created_by !== currentUser.id) {
      checkRequestStatus(data.id, currentUser.id);
    }

    // ✅ ดึง chatId จาก group_chats
    const { data: chatData } = await supabase
      .from('group_chats')
      .select('id')
      .eq('activity_id', data.id)
      .single();

    if (chatData?.id) {
      setChatId(chatData.id);
    }
  };

  const checkRequestStatus = async (activityId, userId) => {
    const { data, error } = await supabase
      .from('activity_requests')
      .select('status')
      .eq('activity_id', activityId)
      .eq('user_id', userId)
      .single();

    if (data?.status === 'approved') {
      setRequestStatus('approved');

      // ✅ เพิ่มเข้า chat_members อัตโนมัติ
      if (chatId) {
        const { data: existing } = await supabase
          .from('chat_members')
          .select('user_id')
          .eq('chat_id', chatId)
          .eq('user_id', userId)
          .single();

        if (!existing) {
          await supabase.from('chat_members').insert({
            chat_id: chatId,
            user_id: userId,
          });
        }
      }
    } else if (data?.status) {
      setRequestStatus(data.status);
    }
  };

  const handleJoinRequest = async () => {
    if (!activity?.allow_requests) {
      Alert.alert('กิจกรรมนี้ไม่เปิดให้ขอเข้าร่วม');
      return;
    }

    const { error } = await supabase.from('activity_requests').insert({
      activity_id: activity.id,
      user_id: currentUser.id,
      status: 'pending',
    });

    if (error) {
      Alert.alert('ส่งคำขอไม่สำเร็จ', error.message);
    } else {
      Alert.alert('ส่งคำขอแล้ว', 'รอการอนุมัติจากเจ้าของกิจกรรม');
      setRequestStatus('pending');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {loading ? (
        <ActivityIndicator size="large" color="#ff69b4" />
      ) : !activity ? (
        <Text style={styles.error}>ไม่พบกิจกรรม</Text>
      ) : (
        <View style={styles.card}>
          <Text style={styles.title}>{activity.title}</Text>
          <Text style={styles.label}>📍 สถานที่: {activity.location}</Text>
          <Text style={styles.label}>
            📅 วันที่: {new Date(activity.date).toLocaleString('th-TH')}
          </Text>
          <Text style={styles.label}>
            👥 จำนวนผู้เข้าร่วมสูงสุด: {activity.max_participants}
          </Text>
          <Text style={styles.label}>
            🧑‍💼 ผู้สร้างกิจกรรม:{' '}
            {activity.created_by === currentUser.id ? 'คุณ' : activity.created_by}
          </Text>

          {activity.created_by !== currentUser.id && activity.allow_requests && (
            <>
              {requestStatus === 'pending' ? (
                <Text style={styles.status}>⏳ รอการอนุมัติ</Text>
              ) : requestStatus === 'approved' ? (
                <>
                  <Text style={styles.status}>✅ คุณได้รับอนุมัติแล้ว</Text>
                  {chatId && (
                    <Button
                      title="เข้าแชทกลุ่ม"
                      onPress={() =>
                        navigation.navigate('GroupChatScreen', { chatId })
                      }
                      color="#ff69b4"
                    />
                  )}
                </>
              ) : requestStatus === 'rejected' ? (
                <Text style={styles.status}>❌ คำขอถูกปฏิเสธ</Text>
              ) : (
                <Button
                  title="ขอเข้าร่วมกิจกรรมนี้"
                  onPress={handleJoinRequest}
                  color="#ff69b4"
                />
              )}
            </>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    flexGrow: 1,
    backgroundColor: '#fff',
  },
  card: {
    backgroundColor: '#ffe0f0',
    padding: 20,
    borderRadius: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#ff69b4',
    textAlign: 'center',
  },
  label: {
    fontSize: 16,
    marginBottom: 8,
    color: '#333',
  },
  status: {
    marginTop: 20,
    fontSize: 16,
    color: '#555',
    fontStyle: 'italic',
    textAlign: 'center',
    marginBottom: 10,
  },
  error: {
    fontSize: 18,
    color: '#f00',
    textAlign: 'center',
    marginTop: 50,
  },
});
