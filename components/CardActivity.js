import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { supabase } from '../services/supabaseClient';

export default function CardActivity({ activity, onRefresh }) {
  const handleJoin = async () => {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData?.user?.id) {
      Alert.alert('กรุณาเข้าสู่ระบบก่อนใช้งาน');
      return;
    }

    const userId = userData.user.id;
    console.log('LOG 🔑 userId:', userId);
    console.log('LOG 📌 activity.id:', activity.id);

    const currentParticipants = Array.isArray(activity.participants)
      ? activity.participants.filter((id) => typeof id === 'string' && id.length === 36)
      : [];

    if (currentParticipants.includes(userId)) {
      Alert.alert('คุณเข้าร่วมกิจกรรมนี้แล้ว');
      return;
    }

    const updatedParticipants = [...currentParticipants, userId];
    console.log('LOG 🧩 updated participants:', updatedParticipants);

    // 🔧 อัปเดต Supabase โดยไม่ใช้ .select() ทันที
    const { error: updateError } = await supabase
      .from('activities')
      .update({ participants: updatedParticipants })
      .eq('id', activity.id);

    if (updateError) {
      console.error('❌ Join failed:', updateError);
      Alert.alert('ไม่สามารถเข้าร่วมกิจกรรมได้');
      return;
    }

    // ✅ SELECT หลัง update เพื่อให้ RLS match แล้ว
    const { data, error: selectError } = await supabase
      .from('activities')
      .select('*')
      .eq('id', activity.id);

    console.log('LOG 🎉 update result:', data);

    if (selectError) {
      console.error('❌ Select failed:', selectError);
      Alert.alert('เข้าร่วมแล้ว แต่ไม่สามารถโหลดข้อมูลกิจกรรมได้');
    } else {
      Alert.alert('เข้าร่วมกิจกรรมสำเร็จ!');
      if (typeof onRefresh === 'function') {
        onRefresh(); // ✅ รีโหลดกิจกรรมถ้ามี callback
      }
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{activity.title}</Text>
      <Text>{activity.description}</Text>
      <Text>สถานที่: {activity.location}</Text>
      <Text>เวลา: {new Date(activity.time).toLocaleString('th-TH')}</Text>

      <TouchableOpacity onPress={handleJoin} style={styles.button}>
        <Text style={styles.buttonText}>เข้าร่วมกิจกรรม</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#f2f2f2',
    padding: 15,
    marginVertical: 10,
    borderRadius: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  button: {
    marginTop: 10,
    backgroundColor: '#4CAF50',
    paddingVertical: 10,
    borderRadius: 5,
  },
  buttonText: {
    color: '#fff',
    textAlign: 'center',
    fontWeight: 'bold',
  },
});
