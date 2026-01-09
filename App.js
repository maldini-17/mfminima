import 'react-native-gesture-handler';
import React, { useEffect, useState } from 'react';
import { NavigationContainer, useRoute } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { View, StyleSheet, Platform, Text } from 'react-native';
import { supabase } from './services/supabaseClient';

// Screens
import LoginScreen from './screens/LoginScreen';
import RegisterScreen from './screens/RegisterScreen';
import HomeScreen from './screens/HomeScreen';
import ChatScreen from './screens/ChatScreen';
import ExploreScreen from './screens/ExploreScreen';
import ScheduleScreen from './screens/ScheduleScreen';
import ProfileScreen from './screens/ProfileScreen';
import CreateActivityScreen from './screens/CreateActivityScreen';
import EditActivityScreen from './screens/EditActivityScreen';
import EditProfileScreen from './screens/EditProfileScreen';
import MapScreen from './screens/MapScreen';
import UserListScreen from './screens/UserListScreen';
import AddFriendScreen from './screens/AddFriendScreen';
import GroupChatScreen from './screens/GroupChatScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs() {
  const route = useRoute();
  const user = route.params?.user;

  // State สำหรับนับจำนวนแจ้งเตือน
  const [chatUnreadCount, setChatUnreadCount] = useState(0);
  const [notificationCount, setNotificationCount] = useState(0);

  // ดึงจำนวนข้อความที่ยังไม่ได้อ่าน
  const fetchUnreadMessages = async () => {
    if (!user?.id) return;

    const { data, error } = await supabase
      .from('messages')
      .select('id')
      .eq('receiver_id', user.id)
      .eq('is_read', false);

    if (!error && data) {
      setChatUnreadCount(data.length);
    }
  };

  // ดึงจำนวนการแจ้งเตือนทั้งหมด
  const fetchNotifications = async () => {
    if (!user?.id) return;

    // นับคำขอเพิ่มเพื่อน
    const { data: friendRequests } = await supabase
      .from('friend_requests')
      .select('id')
      .eq('receiver_id', user.id)
      .eq('status', 'pending');

    // นับคำขอเข้าร่วมกิจกรรม
    const { data: myActivities } = await supabase
      .from('activities')
      .select('id')
      .eq('created_by', user.id);

    const myActivityIds = myActivities?.map((a) => a.id) || [];

    const { data: activityRequests } = await supabase
      .from('activity_requests')
      .select('id')
      .in('activity_id', myActivityIds)
      .eq('status', 'pending');

    // นับการแจ้งเตือนที่ยังไม่ได้อ่าน
    const { data: notifications } = await supabase
      .from('notifications')
      .select('id')
      .eq('user_id', user.id)
      .eq('is_read', false);

    const totalCount =
      (friendRequests?.length || 0) +
      (activityRequests?.length || 0) +
      (notifications?.length || 0);

    setNotificationCount(totalCount);
  };

  useEffect(() => {
    if (!user?.id) return;

    // ดึงข้อมูลทันทีที่โหลด
    fetchUnreadMessages();
    fetchNotifications();

    // ตั้ง interval ให้อัปเดตทุก 5 วินาที
    const interval = setInterval(() => {
      fetchUnreadMessages();
      fetchNotifications();
    }, 5000);

    // Realtime subscription สำหรับข้อความใหม่
    const messageChannel = supabase
      .channel('messages-updates')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${user.id}`,
        },
        () => {
          fetchUnreadMessages();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${user.id}`,
        },
        () => {
          fetchUnreadMessages();
        }
      )
      .subscribe();

    // Realtime subscription สำหรับการแจ้งเตือน
    const notificationChannel = supabase
      .channel('notifications-updates')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'friend_requests',
        },
        () => {
          fetchNotifications();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'activity_requests',
        },
        () => {
          fetchNotifications();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
        },
        () => {
          fetchNotifications();
        }
      )
      .subscribe();

    return () => {
      clearInterval(interval);
      supabase.removeChannel(messageChannel);
      supabase.removeChannel(notificationChannel);
    };
  }, [user?.id]);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: '#E94560',
        tabBarInactiveTintColor: '#D3D3D3',
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopWidth: 0,
          height: Platform.OS === 'ios' ? 88 : 70,
          paddingBottom: Platform.OS === 'ios' ? 20 : 10,
          paddingTop: 10,
          position: 'absolute',
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.1,
          shadowRadius: 12,
          elevation: 20,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 4,
        },
        tabBarItemStyle: {
          paddingVertical: 4,
        },
        tabBarIcon: ({ focused, color }) => {
          let iconName;
          let iconSize = focused ? 28 : 24;
          let badgeCount = 0;

          switch (route.name) {
            case 'หน้าหลัก':
              iconName = focused ? 'home' : 'home-outline';
              break;
            case 'แชท':
              iconName = focused ? 'chatbubble-ellipses' : 'chatbubble-ellipses-outline';
              badgeCount = chatUnreadCount;
              break;
            case 'สำรวจ':
              iconName = focused ? 'compass' : 'compass-outline';
              break;
            case 'กิจกรรม':
              iconName = focused ? 'calendar' : 'calendar-outline';
              break;
            case 'การแจ้งเตือน':
              iconName = focused ? 'notifications' : 'notifications-outline';
              badgeCount = notificationCount;
              break;
            case 'โปรไฟล์':
              iconName = focused ? 'person-circle' : 'person-circle-outline';
              break;
            default:
              iconName = 'ellipse-outline';
          }

          return (
            <View style={[styles.iconContainer, focused && styles.iconContainerActive]}>
              <Icon name={iconName} size={iconSize} color={color} />
              {focused && <View style={styles.activeDot} />}
              
              {/* Badge แจ้งเตือน */}
              {badgeCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </Text>
                </View>
              )}
            </View>
          );
        },
      })}
    >
      <Tab.Screen name="หน้าหลัก" component={HomeScreen} initialParams={{ user }} />
      <Tab.Screen name="แชท" component={UserListScreen} initialParams={{ currentUser: user }} />
      <Tab.Screen name="สำรวจ" component={ExploreScreen} initialParams={{ user }} />
      <Tab.Screen name="กิจกรรม" component={ScheduleScreen} initialParams={{ user }} />
      <Tab.Screen name="การแจ้งเตือน" component={AddFriendScreen} initialParams={{ currentUser: user }} />
      <Tab.Screen name="โปรไฟล์" component={ProfileScreen} initialParams={{ user, currentUser: user }} />
    </Tab.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Stack.Navigator 
          initialRouteName="LoginScreen"
          screenOptions={{
            headerStyle: {
              backgroundColor: '#FFFFFF',
            },
            headerTintColor: '#E94560',
            headerTitleStyle: {
              fontWeight: 'bold',
              fontSize: 18,
            },
            headerShadowVisible: true,
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen 
            name="LoginScreen" 
            component={LoginScreen} 
            options={{ 
              title: 'เข้าสู่ระบบ',
              headerShown: false 
            }} 
          />
          <Stack.Screen 
            name="RegisterScreen" 
            component={RegisterScreen} 
            options={{ 
              title: 'สมัครสมาชิก',
              headerBackTitle: 'กลับ'
            }} 
          />
          <Stack.Screen 
            name="MainTabs" 
            component={MainTabs} 
            options={{ headerShown: false }} 
            initialParams={{ user: null }} 
          />
          <Stack.Screen 
            name="CreateActivityScreen" 
            component={CreateActivityScreen} 
            options={{ 
              title: 'สร้างกิจกรรม',
              headerBackTitle: 'กลับ'
            }} 
          />
          <Stack.Screen 
            name="EditActivityScreen" 
            component={EditActivityScreen} 
            options={{ 
              title: 'แก้ไขกิจกรรม',
              headerBackTitle: 'กลับ'
            }} 
          />
          <Stack.Screen 
            name="ScheduleScreen" 
            component={ScheduleScreen} 
            options={{ 
              title: 'ดูรายละเอียดกิจกรรม',
              headerBackTitle: 'กลับ'
            }} 
          />
          <Stack.Screen 
            name="EditProfileScreen" 
            component={EditProfileScreen} 
            options={{ 
              title: 'แก้ไขโปรไฟล์',
              headerBackTitle: 'กลับ'
            }} 
          />
          <Stack.Screen 
            name="MapScreen" 
            component={MapScreen} 
            options={{ 
              title: 'แผนที่เพื่อน',
              headerBackTitle: 'กลับ'
            }} 
          />
          <Stack.Screen 
            name="UserListScreen" 
            component={UserListScreen} 
            options={{ 
              title: 'เลือกผู้ใช้เพื่อแชท',
              headerBackTitle: 'กลับ'
            }} 
          />
          <Stack.Screen 
            name="ChatScreen" 
            component={ChatScreen} 
            options={{ 
              title: 'แชทกับเพื่อน',
              headerBackTitle: 'กลับ'
            }} 
          />
          <Stack.Screen 
            name="AddFriendScreen" 
            component={AddFriendScreen} 
            options={{ 
              title: 'เพิ่มเพื่อน',
              headerBackTitle: 'กลับ'
            }} 
          />
          <Stack.Screen 
            name="ProfileScreen" 
            component={ProfileScreen} 
            options={{ 
              title: 'โปรไฟล์ผู้ใช้',
              headerBackTitle: 'กลับ'
            }} 
          />
          <Stack.Screen 
            name="GroupChatScreen" 
            component={GroupChatScreen} 
            options={{ 
              title: 'แชทกลุ่ม',
              headerBackTitle: 'กลับ'
            }} 
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 16,
    minWidth: 60,
    position: 'relative',
  },
  iconContainerActive: {
    backgroundColor: '#FFE5E9',
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E94560',
    marginTop: 4,
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 8,
    backgroundColor: '#E94560',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
});