import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Alert,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Image,
} from 'react-native';
import { supabase } from '../services/supabaseClient';
import * as SecureStore from 'expo-secure-store';

export default function LoginScreen({ navigation }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async () => {
    if (!username.trim() || !password) {
      Alert.alert('กรุณากรอกข้อมูล', 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน');
      return;
    }

    setLoading(true);

    const { data: user, error } = await supabase
      .from('users')
      .select('*')
      .eq('username', username)
      .eq('password', password)
      .single();

    if (error || !user) {
      setLoading(false);
      Alert.alert('เข้าสู่ระบบไม่สำเร็จ', 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
      return;
    }

    try {
      await SecureStore.setItemAsync('user_id', user.id);
      await SecureStore.setItemAsync('username', user.username);
      await SecureStore.setItemAsync('avatar_url', user.avatar_url || '');
      console.log('✅ Login success: user stored');
    } catch (err) {
      console.log('❌ SecureStore error:', err);
      setLoading(false);
      Alert.alert('เกิดข้อผิดพลาด', 'ไม่สามารถบันทึกข้อมูลผู้ใช้ได้');
      return;
    }

    setLoading(false);
    navigation.navigate('MainTabs', { user });
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardView}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView 
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Enhanced Header Section */}
        <View style={styles.headerSection}>
          {/* Decorative Circles */}
          <View style={styles.decorativeCircle1} />
          <View style={styles.decorativeCircle2} />
          
          {/* Logo Only - Large and Prominent */}
          <Image 
            source={require('../assets/logoapp.png')} 
            style={styles.logoImage}
            resizeMode="contain"
          />

          <Text style={styles.subtitle}>เข้าสู่ระบบเพื่อหาเพื่อนใหม่ 💕</Text>
        </View>

        {/* Form Section */}
        <View style={styles.formSection}>
          {/* Username Input */}
          <View style={styles.inputWrapper}>
            <Text style={styles.inputLabelText}>ชื่อผู้ใช้</Text>
            <View style={styles.inputContainer}>
              <View style={styles.inputIconContainer}>
                <Text style={styles.inputIcon}>👤</Text>
              </View>
              <TextInput
                style={styles.input}
                placeholder="กรอกชื่อผู้ใช้ของคุณ"
                placeholderTextColor="#B0B0B0"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          </View>

          {/* Password Input */}
          <View style={styles.inputWrapper}>
            <Text style={styles.inputLabelText}>รหัสผ่าน</Text>
            <View style={styles.inputContainer}>
              <View style={styles.inputIconContainer}>
                <Text style={styles.inputIcon}>🔒</Text>
              </View>
              <TextInput
                style={styles.input}
                placeholder="กรอกรหัสผ่านของคุณ"
                placeholderTextColor="#B0B0B0"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowPassword(!showPassword)}
              >
                <Text style={styles.eyeIcon}>{showPassword ? '👁️' : '🙈'}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Login Button */}
          <TouchableOpacity
            style={[styles.loginButton, loading && styles.loginButtonDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator color="#FFFFFF" />
                <Text style={styles.loginButtonText}> กำลังเข้าสู่ระบบ...</Text>
              </View>
            ) : (
              <>
                <Text style={styles.loginButtonText}>เข้าสู่ระบบ</Text>
                <Text style={styles.loginButtonIcon}>→</Text>
              </>
            )}
          </TouchableOpacity>

          {/* Divider */}
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <View style={styles.dividerTextContainer}>
              <Text style={styles.dividerText}>หรือ</Text>
            </View>
            <View style={styles.dividerLine} />
          </View>

          {/* Register Link */}
          <TouchableOpacity
            style={styles.registerButton}
            onPress={() => navigation.navigate('RegisterScreen')}
            activeOpacity={0.8}
          >
            <Text style={styles.registerButtonText}>
              ยังไม่มีบัญชี? <Text style={styles.registerButtonTextBold}>สมัครสมาชิก</Text>
            </Text>
          </TouchableOpacity>
        </View>


      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardView: {
    flex: 1,
    backgroundColor: '#FFF5F7',
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 30,
    paddingBottom: 20,
  },

  // Enhanced Header
  headerSection: {
    alignItems: 'center',
    marginBottom: 4,
    position: 'relative',
  },
  decorativeCircle1: {
    position: 'absolute',
    top: 0,
    right: 20,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#FFE5E9',
    opacity: 0.6,
  },
  decorativeCircle2: {
    position: 'absolute',
    top: 60,
    left: 10,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FFB6B9',
    opacity: 0.4,
  },
  logoImage: {
    width: 320,
    height: 320,
    marginBottom: 1,
    shadowColor: '#E94560',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 15,
  },
  // Form
  formSection: {
    marginBottom: 30,
  },
  inputWrapper: {
    marginBottom: 20,
  },
  inputLabelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#424242',
    marginBottom: 4,
    marginLeft: 4,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 2,
    borderColor: '#FFE5E9',
  },
  inputIconContainer: {
    marginRight: 12,
  },
  inputIcon: {
    fontSize: 22,
  },
  input: {
    flex: 1,
    paddingVertical: 16,
    fontSize: 16,
    color: '#424242',
  },
  eyeButton: {
    padding: 8,
  },
  eyeIcon: {
    fontSize: 22,
  },

  // Buttons
  loginButton: {
    backgroundColor: '#E94560',
    paddingVertical: 18,
    paddingHorizontal: 24,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    shadowColor: '#E94560',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  loginButtonDisabled: {
    backgroundColor: '#FFB3BA',
    shadowOpacity: 0.2,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  loginButtonIcon: {
    color: '#FFFFFF',
    fontSize: 20,
    marginLeft: 8,
    fontWeight: 'bold',
  },

  // Divider
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 28,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#FFE5E9',
  },
  dividerTextContainer: {
    backgroundColor: '#FFF5F7',
    paddingHorizontal: 16,
  },
  dividerText: {
    fontSize: 14,
    color: '#B0B0B0',
    fontWeight: '500',
  },

  // Register
  registerButton: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFE5E9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  registerButtonText: {
    fontSize: 16,
    color: '#757575',
    fontWeight: '500',
  },
  registerButtonTextBold: {
    fontWeight: 'bold',
    color: '#E94560',
  },


});
