import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  Alert,
  Image,
  TouchableOpacity,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { decode as atob } from 'base-64';
import { useRoute, useNavigation } from '@react-navigation/native';
import { supabase } from '../services/supabaseClient';

export default function EditProfileScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const user = route.params?.user;

  const [name, setName] = useState(user.name || '');
  const [location, setLocation] = useState(user.location || '');
  const [education, setEducation] = useState(user.education || '');
  const [attribute1, setAttribute1] = useState(user.attribute1 || '');
  const [attribute2, setAttribute2] = useState(user.attribute2 || '');
  const [avatar, setAvatar] = useState(user.avatar_url || null);
  const [interests, setInterests] = useState(user.interests || []);
  const [uploading, setUploading] = useState(false);

  const categories = ['กีฬา', 'ผ่อนคลาย', 'ความท้าทาย', 'ภาษา', 'เกมส์', 'จินตนาการ'];

  const uploadAvatar = async (uri) => {
    if (!uri || uri.startsWith('https://')) return uri;

    try {
      setUploading(true);
      const fileExt = uri.split('.').pop();
      const fileName = `${user.id}.${fileExt}`;
      const mimeType = uri.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';

      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const binaryString = atob(base64);
      const byteArray = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        byteArray[i] = binaryString.charCodeAt(i);
      }

      const { error } = await supabase.storage
        .from('avatars')
        .upload(fileName, byteArray, {
          upsert: true,
          contentType: mimeType,
        });

      if (error) {
        Alert.alert('อัปโหลดรูปสำเร็จ');
        console.log(' Upload ');
        return null;
      }

      const { data } = supabase.storage
        .from('avatars')
        .getPublicUrl(fileName);

      return data.publicUrl;
    } catch (err) {
      Alert.alert('เกิดข้อผิดพลาดในการอัปโหลดรูป');
      console.log('❌ Upload error:', err);
      return null;
    } finally {
      setUploading(false);
    }
  };

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('ไม่สามารถเข้าถึงรูปภาพ', 'กรุณาอนุญาตให้แอปเข้าถึงรูปภาพของคุณ');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: 'Images',
        quality: 0.7,
        allowsEditing: true,
      });

      if (result.canceled || !result.assets?.length) {
        Alert.alert('ไม่พบรูปภาพ', 'กรุณาเลือกรูปจากแกลเลอรี');
        return;
      }

      const file = result.assets[0];
      setAvatar(file.uri);

      const uploadedUrl = await uploadAvatar(file.uri);
      if (uploadedUrl) {
        setAvatar(uploadedUrl);
      }
    } catch (err) {
      Alert.alert('เกิดข้อผิดพลาดในการเลือกรูปภาพ');
      console.log('❌ Image picker error:', err);
    }
  };

  const handleSave = async () => {
    const { error } = await supabase
      .from('users')
      .update({
        name,
        location,
        education,
        attribute1,
        attribute2,
        avatar_url: avatar,
        interests,
      })
      .eq('id', user.id);

    if (error) {
      Alert.alert('บันทึกไม่สำเร็จ', error.message);
    } else {
      Alert.alert('บันทึกสำเร็จ', 'ข้อมูลโปรไฟล์ถูกอัปเดตแล้ว');
      navigation.goBack();     
     // navigation.navigate('HomeScreen');
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerContainer}>
        <Text style={styles.header}>✏️ แก้ไขโปรไฟล์</Text>
        <Text style={styles.subHeader}>อัปเดตข้อมูลของคุณ</Text>
      </View>

      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Avatar Section */}
        <View style={styles.avatarSection}>
          {avatar ? (
            <Image source={{ uri: avatar }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarPlaceholderIcon}>👤</Text>
            </View>
          )}
          
          <TouchableOpacity 
            style={styles.pickButton} 
            onPress={pickImage}
            disabled={uploading}
          >
            <Text style={styles.pickButtonText}>
              {uploading ? '⏳ กำลังอัปโหลด...' : '📷 เลือกรูปโปรไฟล์'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Form Card */}
        <View style={styles.formCard}>
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>👤 ชื่อจริง</Text>
            <TextInput 
              style={styles.input} 
              placeholder="กรอกชื่อของคุณ" 
              placeholderTextColor="#B0B0B0"
              value={name} 
              onChangeText={setName} 
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>📍 ที่อยู่</Text>
            <TextInput 
              style={styles.input} 
              placeholder="กรอกที่อยู่ของคุณ" 
              placeholderTextColor="#B0B0B0"
              value={location} 
              onChangeText={setLocation} 
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>🎓 การศึกษา</Text>
            <TextInput 
              style={styles.input} 
              placeholder="กรอกระดับการศึกษา" 
              placeholderTextColor="#B0B0B0"
              value={education} 
              onChangeText={setEducation} 
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>💡 ความสนใจ</Text>
            <TextInput 
              style={styles.input} 
              placeholder="กรอกความสนใจของคุณ" 
              placeholderTextColor="#B0B0B0"
              value={attribute1} 
              onChangeText={setAttribute1} 
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>📝 รายละเอียดเพิ่มเติม</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="เล่าเพิ่มเติมเกี่ยวกับตัวคุณ"
              placeholderTextColor="#B0B0B0"
              value={attribute2}
              onChangeText={setAttribute2}
              multiline
              numberOfLines={4}
            />
          </View>

          {/* Interests Section */}
          <View style={styles.interestsSection}>
            <Text style={styles.sectionTitle}>🎯 ประเภทกิจกรรมที่สนใจ</Text>
            <View style={styles.categoryContainer}>
              {categories.map((cat) => {
                const selected = interests.includes(cat);
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.categoryButton,
                      selected && styles.selectedCategory,
                    ]}
                    onPress={() => {
                      if (selected) {
                        setInterests(interests.filter((c) => c !== cat));
                      } else {
                        setInterests([...interests, cat]);
                      }
                    }}
                  >
                    <Text style={[
                      styles.categoryText,
                      selected && styles.selectedCategoryText
                    ]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        {/* Save Button */}
        <TouchableOpacity
          style={[styles.saveButton, uploading && styles.disabledButton]}
          onPress={handleSave}
          disabled={uploading}
        >
          <Text style={styles.saveButtonText}>
            {uploading ? '⏳ กำลังบันทึก...' : '💾 บันทึกข้อมูล'}
          </Text>
        </TouchableOpacity>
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
  avatarSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    marginBottom: 16,
    borderWidth: 4,
    borderColor: '#FFB6B9',
    shadowColor: '#E94560',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  avatarPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#FFE5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 3,
    borderColor: '#FFB6B9',
    borderStyle: 'dashed',
  },
  avatarPlaceholderIcon: {
    fontSize: 48,
    color: '#FFB6B9',
  },
  pickButton: {
    backgroundColor: '#FFB6B9',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 14,
    shadowColor: '#FFB6B9',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  pickButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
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
  interestsSection: {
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
    marginBottom: 20,
  },
  disabledButton: {
    backgroundColor: '#D3D3D3',
    shadowColor: '#D3D3D3',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});