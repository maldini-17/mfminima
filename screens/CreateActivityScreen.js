import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Alert,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRoute, useNavigation } from '@react-navigation/native';
import { supabase } from '../services/supabaseClient';

export default function CreateActivityScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const user = route.params?.user;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [date, setDate] = useState(new Date());
  const [maxParticipants, setMaxParticipants] = useState('');
  const [showPicker, setShowPicker] = useState(false);
  const [category, setCategory] = useState('');

  const categories = [
    'กีฬา',
    'ผ่อนคลาย',
    'ความท้าทาย',
    'ภาษา',
    'เกมส์',
    'จินตนาการ',
  ];

  const handleCreate = async () => {
    if (
      !title.trim() ||
      !location.trim() ||
      !date ||
      !maxParticipants ||
      !category
    ) {
      Alert.alert('กรุณากรอกข้อมูลให้ครบ');
      return;
    }

    const max = parseInt(maxParticipants);
    if (isNaN(max) || max <= 0) {
      Alert.alert('จำนวนผู้เข้าร่วมต้องเป็นตัวเลขมากกว่า 0');
      return;
    }

    if (!user?.id) {
      Alert.alert('ไม่พบข้อมูลผู้ใช้', 'กรุณาเข้าสู่ระบบใหม่');
      return;
    }

    try {
      // แยกวันที่และเวลา
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      const seconds = String(date.getSeconds()).padStart(2, '0');
      
      const dateOnly = `${year}-${month}-${day}`; // สำหรับ column date
      const timeOnly = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`; // สำหรับ column start_time
      
      console.log('📅 Date only:', dateOnly);
      console.log('⏰ Start time:', timeOnly);
      
      const { data: activity, error: activityError } = await supabase
        .from('activities')
        .insert({
          title,
          description,
          location,
          date: dateOnly,           // บันทึกแค่วันที่
          start_time: timeOnly,     // บันทึกวันที่ + เวลา
          max_participants: max,
          created_by: user.id,
          participants: [],
          category,
        })
        .select()
        .single();

      if (activityError || !activity) {
        console.log('❌ ERROR:', activityError);
        Alert.alert('สร้างกิจกรรมไม่สำเร็จ', activityError?.message || 'เกิดข้อผิดพลาด');
        return;
      }

      const { data: chat, error: chatError } = await supabase
        .from('group_chats')
        .insert({
          activity_id: activity.id,
          created_by: user.id,
          name: title,
        })
        .select()
        .single();

      if (chatError || !chat) {
        console.log('❌ ERROR:', chatError);
        Alert.alert('สร้างห้องแชทไม่สำเร็จ', chatError?.message || 'เกิดข้อผิดพลาด');
        return;
      }

      if (chat?.id && user?.id) { //เพิ่มผู้สร้างกิจกรรมเข้าเเชท
        await supabase.from('chat_members').insert({
          chat_id: chat.id,
          user_id: user.id,
        });
      }

      Alert.alert('สำเร็จ!', 'กิจกรรมและห้องแชทถูกสร้างเรียบร้อย');
      navigation.goBack();
    } catch (err) {
      console.log('❌ EXCEPTION:', err);
      Alert.alert('เกิดข้อผิดพลาด', 'ไม่สามารถเชื่อมต่อกับระบบได้');
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerContainer}>
        <Text style={styles.header}>✨ สร้างกิจกรรมใหม่</Text>
        <Text style={styles.subHeader}>เริ่มต้นกิจกรรมและหาเพื่อนใหม่</Text>
      </View>

      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Form Card */}
        <View style={styles.formCard}>
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>🎯 ชื่อกิจกรรม</Text>
            <TextInput
              style={styles.input}
              placeholder="ระบุชื่อกิจกรรมที่น่าสนใจ"
              placeholderTextColor="#B0B0B0"
              value={title}
              onChangeText={setTitle}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>📝 รายละเอียด</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="เล่ารายละเอียดกิจกรรมให้น่าสนใจ..."
              placeholderTextColor="#B0B0B0"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={4}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>📍 สถานที่</Text>
            <TextInput
              style={styles.input}
              placeholder="ระบุสถานที่จัดกิจกรรม"
              placeholderTextColor="#B0B0B0"
              value={location}
              onChangeText={setLocation}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>📅 วันและเวลา</Text>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setShowPicker(true)}
            >
              <Text style={styles.dateButtonText}>
                {date.toLocaleString('th-TH', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </Text>
              <Text style={styles.dateButtonIcon}>📆</Text>
            </TouchableOpacity>
            {showPicker && (
              <DateTimePicker
                value={date}
                mode="datetime"
                display="default"
                onChange={(event, selectedDate) => {
                  setShowPicker(false);
                  if (selectedDate) setDate(selectedDate);
                }}
              />
            )}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>👥 จำนวนผู้เข้าร่วมสูงสุด</Text>
            <TextInput
              style={styles.input}
              placeholder="ระบุจำนวนคนที่รับได้"
              placeholderTextColor="#B0B0B0"
              value={maxParticipants}
              onChangeText={setMaxParticipants}
              keyboardType="numeric"
            />
          </View>

          <View style={styles.categorySection}>
            <Text style={styles.sectionTitle}>🏷️ ประเภทกิจกรรม</Text>
            <View style={styles.categoryContainer}>
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.categoryButton,
                    category === cat && styles.selectedCategory,
                  ]}
                  onPress={() => setCategory(cat)}
                >
                  <Text
                    style={[
                      styles.categoryText,
                      category === cat && styles.selectedCategoryText,
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* Create Button */}
        <TouchableOpacity
          style={styles.createButton}
          onPress={handleCreate}
        >
          <Text style={styles.createButtonText}>🎉 สร้างกิจกรรม</Text>
        </TouchableOpacity>

        {/* Info Card */}
        <View style={styles.infoCard}>
          <Text style={styles.infoIcon}>💡</Text>
          <View style={styles.infoContent}>
            <Text style={styles.infoTitle}>เคล็ดลับ</Text>
            <Text style={styles.infoText}>
              เขียนรายละเอียดที่ชัดเจนจะช่วยให้มีคนสนใจเข้าร่วมกิจกรรมของคุณมากขึ้น
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF5F7',
  },
  headerContainer: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    shadowColor: '#E94560',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  header: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#E94560',
    marginBottom: 4,
  },
  subHeader: {
    fontSize: 16,
    color: '#757575',
    fontWeight: '400',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 30,
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#424242',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#FFE5E9',
    backgroundColor: '#FFF5F7',
    padding: 14,
    borderRadius: 12,
    fontSize: 16,
    color: '#424242',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
    paddingTop: 14,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFF5F7',
    borderWidth: 1,
    borderColor: '#FFE5E9',
    padding: 14,
    borderRadius: 12,
  },
  dateButtonText: {
    fontSize: 16,
    color: '#424242',
    flex: 1,
  },
  dateButtonIcon: {
    fontSize: 20,
    marginLeft: 8,
  },
  categorySection: {
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#E94560',
    marginBottom: 12,
  },
  categoryContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  categoryButton: {
    backgroundColor: '#FFF5F7',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#FFE5E9',
  },
  selectedCategory: {
    backgroundColor: '#E94560',
    borderColor: '#E94560',
  },
  categoryText: {
    color: '#424242',
    fontWeight: '600',
    fontSize: 14,
  },
  selectedCategoryText: {
    color: '#FFFFFF',
  },
  createButton: {
    backgroundColor: '#E94560',
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: '#E94560',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
    marginBottom: 20,
  },
  createButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#FFB6B9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  infoIcon: {
    fontSize: 32,
    marginRight: 12,
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#E94560',
    marginBottom: 4,
  },
  infoText: {
    fontSize: 14,
    color: '#757575',
    lineHeight: 20,
  },
});