import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Alert,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRoute, useNavigation } from '@react-navigation/native';
import { supabase } from '../services/supabaseClient';

export default function EditActivityScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const { activity } = route.params;

  const [title, setTitle] = useState(activity.title || '');
  const [description, setDescription] = useState(activity.description || '');
  const [location, setLocation] = useState(activity.location || '');
  const [date, setDate] = useState(new Date(activity.date));
  const [maxParticipants, setMaxParticipants] = useState(
    activity.max_participants?.toString() || ''
  );
  const [category, setCategory] = useState(activity.category || '');
  const [showPicker, setShowPicker] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const categories = [
    'กีฬา',
    'ผ่อนคลาย',
    'ความท้าทาย',
    'ภาษา',
    'เกมส์',
    'จินตนาการ',
  ];

  // Subscribe realtime update + delete
  useEffect(() => {
    const channel = supabase
      .channel('realtime-activity')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'activities',
          filter: `id=eq.${activity.id}`,
        },
        (payload) => {
          const updated = payload.new;
          console.log('📡 Realtime update received:', updated);
          setTitle(updated.title || '');
          setDescription(updated.description || '');
          setLocation(updated.location || '');
          setDate(new Date(updated.date));
          setMaxParticipants(updated.max_participants?.toString() || '');
          setCategory(updated.category || '');
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'activities',
          filter: `id=eq.${activity.id}`,
        },
        (payload) => {
          console.log('🗑️ Realtime delete received:', payload);
          Alert.alert('กิจกรรมนี้ถูกลบแล้ว', '', [
            {
              text: 'ตกลง',
              onPress: () => {
                navigation.replace('ScheduleScreen');
              },
            },
          ]);
        }
      )
      .subscribe((status) => {
        console.log('📡 Realtime channel status:', status);
        if (status !== 'SUBSCRIBED') {
          console.warn('⚠️ Realtime subscription failed or delayed');
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activity.id]);

  const handleUpdate = async () => {
    if (!title.trim() || !location.trim() || !date || !maxParticipants || !category) {
      Alert.alert('กรุณากรอกข้อมูลให้ครบ');
      return;
    }

    const max = parseInt(maxParticipants);
    if (isNaN(max) || max <= 0) {
      Alert.alert('จำนวนผู้เข้าร่วมต้องเป็นตัวเลขมากกว่า 0');
      return;
    }

    setIsSaving(true);

    const { error } = await supabase
      .from('activities')
      .update({
        title,
        description,
        location,
        date: date.toISOString(),
        max_participants: max,
        category,
      })
      .eq('id', activity.id);

    setIsSaving(false);

    if (error) {
      console.log('❌ UPDATE ERROR:', error);
      Alert.alert('แก้ไขไม่สำเร็จ', error.message);
    } else {
      Alert.alert('สำเร็จ!', 'บันทึกการแก้ไขเรียบร้อย');
      navigation.goBack();
    }
  };

  const handleDelete = async () => {
    Alert.alert('ยืนยันการลบ', 'คุณต้องการลบกิจกรรมนี้ใช่หรือไม่?', [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ลบ',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase
            .from('activities')
            .delete()
            .eq('id', activity.id);

          if (error) {
            console.log('❌ DELETE ERROR:', error);
            Alert.alert('ลบไม่สำเร็จ', error.message);
          } else {
            Alert.alert('ลบสำเร็จ', 'กิจกรรมถูกลบแล้ว');
            navigation.replace('ScheduleScreen');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerContainer}>
        <Text style={styles.header}>✏️ แก้ไขกิจกรรม</Text>
        <Text style={styles.subHeader}>ปรับปรุงข้อมูลกิจกรรมของคุณ</Text>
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

        {/* Action Buttons */}
        <TouchableOpacity
          style={[styles.saveButton, isSaving && styles.disabledButton]}
          onPress={handleUpdate}
          disabled={isSaving}
        >
          {isSaving ? (
            <View style={styles.savingContainer}>
              <ActivityIndicator color="#FFFFFF" />
              <Text style={styles.saveButtonText}> กำลังบันทึก...</Text>
            </View>
          ) : (
            <Text style={styles.saveButtonText}>💾 บันทึกการแก้ไข</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.deleteButton}
          onPress={handleDelete}
        >
          <Text style={styles.deleteButtonText}>🗑️ ลบกิจกรรม</Text>
        </TouchableOpacity>

        {/* Warning Card */}
        <View style={styles.warningCard}>
          <Text style={styles.warningIcon}>⚠️</Text>
          <View style={styles.warningContent}>
            <Text style={styles.warningTitle}>คำเตือน</Text>
            <Text style={styles.warningText}>
              การลบกิจกรรมจะไม่สามารถกู้คืนได้ และจะส่งผลกับผู้เข้าร่วมทั้งหมด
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
  saveButton: {
    backgroundColor: '#E94560',
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: '#E94560',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
    marginBottom: 12,
  },
  disabledButton: {
    backgroundColor: '#FFB6B9',
    shadowColor: '#FFB6B9',
  },
  savingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  deleteButton: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E94560',
    marginBottom: 20,
  },
  deleteButtonText: {
    color: '#E94560',
    fontSize: 16,
    fontWeight: 'bold',
  },
  warningCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#E94560',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  warningIcon: {
    fontSize: 32,
    marginRight: 12,
  },
  warningContent: {
    flex: 1,
  },
  warningTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#E94560',
    marginBottom: 4,
  },
  warningText: {
    fontSize: 14,
    color: '#757575',
    lineHeight: 20,
  },
});