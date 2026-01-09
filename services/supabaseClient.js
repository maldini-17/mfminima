
import { createClient } from '@supabase/supabase-js';
import 'react-native-url-polyfill/auto'; // ✅ สำคัญมาก
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = 'https://kxpbimpbuvdccgygtfni.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt4cGJpbXBidXZkY2NneWd0Zm5pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg3MDYwODAsImV4cCI6MjA3NDI4MjA4MH0.A_pyPA1AuvwYMoViE3kaZsarBs97EEbgWAlwszxcsIQ'; // ย่อไว้เพื่อความปลอดภัย

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: AsyncStorage, // ✅ ใช้ AsyncStorage แทน localStorage
    persistSession: true,
    autoRefreshToken: true,
  },
});
