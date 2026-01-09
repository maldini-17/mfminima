import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Icon from 'react-native-vector-icons/Ionicons';
import { useRoute } from '@react-navigation/native';

import HomeScreen from './screens/HomeScreen';
import UserListScreen from './screens/UserListScreen'; // ✅ ใช้แทน ChatScreen
import ExploreScreen from './screens/ExploreScreen';
import ScheduleScreen from './screens/ScheduleScreen';
import ProfileScreen from './screens/ProfileScreen';

const Tab = createBottomTabNavigator();

export default function MainTabs() {
  const route = useRoute();
  const user = route.params?.user;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: '#fff',
        tabBarInactiveTintColor: '#ffe0f0',
        tabBarStyle: {
          backgroundColor: '#ff69b4',
          borderTopWidth: 0,
          height: 70,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: 'bold',
        },
        tabBarIcon: ({ color }) => {
          let iconName;

          switch (route.name) {
            case 'HomeScreen':
              iconName = 'home-outline';
              break;
            case 'UserListScreen':
              iconName = 'chatbubble-ellipses-outline';
              break;
            case 'ExploreScreen':
              iconName = 'globe-outline';
              break;
            case 'ScheduleScreen':
              iconName = 'calendar-outline';
              break;
            case 'ProfileScreen':
              iconName = 'person-outline';
              break;
            default:
              iconName = 'ellipse-outline';
          }

          return <Icon name={iconName} size={26} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="HomeScreen"
        component={HomeScreen}
        initialParams={{ user }}
        options={{ tabBarLabel: 'หน้าหลัก' }}
      />
      <Tab.Screen
        name="UserListScreen"
        component={UserListScreen}
        initialParams={{ currentUser: user }}
        options={{ tabBarLabel: 'แชท' }}
      />
      <Tab.Screen
        name="ExploreScreen"
        component={ExploreScreen}
        initialParams={{ user }}
        options={{ tabBarLabel: 'สำรวจ' }}
      />
      <Tab.Screen
        name="ScheduleScreen"
        component={ScheduleScreen}
        initialParams={{ user }}
        options={{ tabBarLabel: 'กิจกรรม' }}
      />
      <Tab.Screen
        name="ProfileScreen"
        component={ProfileScreen}
        initialParams={{ user }}
        options={{ tabBarLabel: 'โปรไฟล์' }}
      />
    </Tab.Navigator>
  );
}
