import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { supabase } from '../services/supabaseClient';
import dayjs from 'dayjs';

export default function AddFriendScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const currentUser = route.params?.currentUser;

  const [activeTab, setActiveTab] = useState('friend');
  const [incomingWithNames, setIncomingWithNames] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [activityRequests, setActivityRequests] = useState([]);

  useEffect(() => {
    if (!currentUser?.id) return;
    fetchRequests();
    fetchNotifications();
    fetchActivityRequests();
  }, [currentUser]);

  // ---------------------- Fetch ----------------------
  const fetchRequests = async () => {
    const { data: incomingData } = await supabase
      .from('friend_requests')
      .select('id, sender_id')
      .eq('receiver_id', currentUser.id)
      .eq('status', 'pending');

    const enriched = await Promise.all(
      (incomingData || []).map(async (req) => {
        const { data: user } = await supabase
          .from('users')
          .select('name, avatar_url, username')
          .eq('id', req.sender_id)
          .single();

        return {
          ...req,
          sender_name: user?.name || 'ไม่ทราบชื่อ',
          sender_avatar: user?.avatar_url || null,
          sender_username: user?.username || '',
        };
      })
    );

    setIncomingWithNames(enriched);
  };

  const fetchNotifications = async () => {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', currentUser.id)
      .order('created_at', { ascending: false });

    if (!error) {
      setNotifications(data);
      const unread = data.filter((n) => !n.is_read).length;
      setUnreadCount(unread);
    }
  };

  const fetchActivityRequests = async () => {
    const { data: allRequests } = await supabase
      .from('activity_requests')
      .select('id, requester_id, activity_id, status')
      .eq('status', 'pending');

    const { data: myActivities } = await supabase
      .from('activities')
      .select('id, title')
      .eq('created_by', currentUser.id);

    const myActivityIds = myActivities?.map((a) => a.id) || [];

    const filtered = (allRequests || []).filter((r) =>
      myActivityIds.includes(r.activity_id)
    );

    const enriched = await Promise.all(
      filtered.map(async (r) => {
        const { data: user } = await supabase
          .from('users')
          .select('name')
          .eq('id', r.requester_id)
          .single();

        const activity = myActivities.find((a) => a.id === r.activity_id);

        return {
          ...r,
          requester_name: user?.name || 'ไม่ทราบชื่อ',
          activity_title: activity?.title || 'กิจกรรมไม่พบ',
        };
      })
    );

    setActivityRequests(enriched);
  };

  // ---------------------- Search ----------------------
  const handleSearch = async (text) => {
    setSearchText(text);

    if (!text.trim()) {
      setSearchResults([]);
      return;
    }

    setLoadingSearch(true);

    const [userRes, activityRes] = await Promise.all([
      supabase
        .from('users')
        .select('id, username, name')
        .ilike('name', `%${text.trim()}%`),
      supabase
        .from('activities')
        .select('id, title, date')
        .ilike('title', `%${text.trim()}%`),
    ]);

    const users =
      userRes.data?.map((u) => ({
        type: 'user',
        id: u.id,
        title: u.name,
        subtitle: `@${u.username}`,
      })) || [];

    const activities =
      activityRes.data?.map((a) => ({
        type: 'activity',
        id: a.id,
        title: a.title,
        subtitle: dayjs(a.date).format('DD MMM YYYY'),
      })) || [];

    setSearchResults([...users, ...activities]);
    setLoadingSearch(false);
  };

  // ---------------------- Friend Requests ----------------------
  const acceptRequest = async (requestId) => {
    const { data: request } = await supabase
      .from('friend_requests')
      .select('sender_id')
      .eq('id', requestId)
      .single();

    await supabase
      .from('friend_requests')
      .update({ status: 'accepted' })
      .eq('id', requestId);

    const senderName = currentUser.name || currentUser.username || 'ผู้ใช้';

    await supabase.from('notifications').insert({
      user_id: request.sender_id,
      type: 'friend_accept',
      message: `${senderName} ยอมรับคำขอเพิ่มเพื่อนของคุณ`,
      is_read: false,
    });

    fetchRequests();
  };

  const rejectRequest = async (requestId) => {
    await supabase
      .from('friend_requests')
      .update({ status: 'rejected' })
      .eq('id', requestId);
    fetchRequests();
  };

  // ---------------------- Activity Requests ----------------------
  const approveActivityRequest = async (request) => {
    await supabase
      .from('activity_requests')
      .update({ status: 'approved' })
      .eq('id', request.id);

    const { data: activity } = await supabase
      .from('activities')
      .select('participants, title')
      .eq('id', request.activity_id)
      .single();

    const updatedParticipants = [...(activity?.participants || []), request.requester_id];

    await supabase
      .from('activities')
      .update({ participants: updatedParticipants })
      .eq('id', request.activity_id);

    let { data: chat } = await supabase
      .from('group_chats')
      .select('id')
      .eq('activity_id', request.activity_id)
      .single();

    if (!chat) {
      const { data: newChat } = await supabase
        .from('group_chats')
        .insert({ activity_id: request.activity_id, name: activity?.title || 'กิจกรรม' })
        .select()
        .single();
      chat = newChat;
    }

    await supabase.from('chat_members').insert({
      chat_id: chat.id,
      user_id: request.requester_id,
      status: 'approved',
    });

    const senderName = currentUser.name || currentUser.username || 'ผู้ใช้';
    const activityTitle = activity?.title || 'กิจกรรม';

    await supabase.from('notifications').insert({
      user_id: request.requester_id,
      type: 'activity_approved',
      message: `${senderName} อนุมัติให้คุณเข้าร่วมกิจกรรม "${activityTitle}" และเข้ากลุ่มแชทแล้ว`,
      is_read: false,
    });

    fetchActivityRequests();
  };

  const rejectActivityRequest = async (requestId) => {
    await supabase
      .from('activity_requests')
      .update({ status: 'rejected' })
      .eq('id', requestId);

    fetchActivityRequests();
  };

  // ---------------------- Notifications ----------------------
  const markNotificationAsRead = async (id) => {
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id);
    fetchNotifications();
  };

  // ---------------------- Render ----------------------
  const renderRequestItem = ({ item }) => (
    <View style={styles.requestCard}>
      <View style={styles.requestHeader}>
        <TouchableOpacity
          onPress={() =>
            navigation.navigate('ProfileScreen', {
              user: {
                id: item.sender_id,
                name: item.sender_name,
                username: item.sender_username,
                avatar_url: item.sender_avatar,
              },
              currentUser: currentUser,
            })
          }
          style={styles.userInfo}
        >
          {item.sender_avatar ? (
            <Image source={{ uri: item.sender_avatar }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarText}>👤</Text>
            </View>
          )}
          <View style={styles.nameContainer}>
            <Text style={styles.userName}>{item.sender_name}</Text>
            <Text style={styles.requestLabel}>ขอเป็นเพื่อนกับคุณ</Text>
          </View>
        </TouchableOpacity>
      </View>

      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={styles.acceptButton}
          onPress={() => acceptRequest(item.id)}
        >
          <Text style={styles.acceptButtonText}>✓ ยอมรับ</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.rejectButton}
          onPress={() => rejectRequest(item.id)}
        >
          <Text style={styles.rejectButtonText}>✕ ปฏิเสธ</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderActivityRequest = ({ item }) => (
    <View style={styles.requestCard}>
      <View style={styles.activityRequestContent}>
        <Text style={styles.activityIcon}>🎯</Text>
        <View style={styles.activityInfo}>
          <Text style={styles.activityTitle}>{item.activity_title}</Text>
          <Text style={styles.requesterName}>👤 {item.requester_name}</Text>
        </View>
      </View>

      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={styles.acceptButton}
          onPress={() => approveActivityRequest(item)}
        >
          <Text style={styles.acceptButtonText}>✓ อนุมัติ</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.rejectButton}
          onPress={() => rejectActivityRequest(item.id)}
        >
          <Text style={styles.rejectButtonText}>✕ ปฏิเสธ</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerContainer}>
        <Text style={styles.header}>🔍 ค้นหาและการแจ้งเตือน</Text>
        <Text style={styles.subHeader}>จัดการคำขอและการแจ้งเตือนของคุณ</Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          value={searchText}
          onChangeText={handleSearch}
          placeholder="🔎 ค้นหาผู้ใช้หรือกิจกรรม..."
          placeholderTextColor="#B0B0B0"
        />
      </View>

      {/* Search Results */}
      {searchText.trim() !== '' && (
        <View style={styles.searchResultsContainer}>
          {loadingSearch ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#E94560" />
              <Text style={styles.loadingText}>กำลังค้นหา...</Text>
            </View>
          ) : searchResults.length > 0 ? (
            <FlatList
              data={searchResults}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.searchResultItem}
                  onPress={() => {
                    if (item.type === 'user') {
                      navigation.navigate('ProfileScreen', {
                        user: {
                          id: item.id,
                          name: item.title,
                          username: item.subtitle.replace('@', ''),
                          avatar_url: null,
                        },
                        currentUser,
                      });
                    } else if (item.type === 'activity') {
                      navigation.navigate('ScheduleScreen', {
                        activityId: item.id,
                        previewMode: true,
                        user: currentUser,
                      });
                    }
                  }}
                >
                  <Text style={styles.searchResultIcon}>
                    {item.type === 'user' ? '👤' : '🎯'}
                  </Text>
                  <View style={styles.searchResultContent}>
                    <Text style={styles.searchResultTitle}>{item.title}</Text>
                    <Text style={styles.searchResultSubtitle}>{item.subtitle}</Text>
                  </View>
                </TouchableOpacity>
              )}
              keyExtractor={(item) => `${item.type}-${item.id}`}
            />
          ) : (
            <View style={styles.emptySearch}>
              <Text style={styles.emptySearchIcon}>🔍</Text>
              <Text style={styles.emptySearchText}>ไม่พบผลลัพธ์</Text>
            </View>
          )}
        </View>
      )}

      {/* Tab Buttons */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'friend' && styles.activeTab]}
          onPress={() => setActiveTab('friend')}
        >
          <Text style={[styles.tabText, activeTab === 'friend' && styles.activeTabText]}>
            👥 เพื่อน
          </Text>
          {incomingWithNames.length > 0 && (
            <View style={styles.tabBadge}>
              <Text style={styles.tabBadgeText}>{incomingWithNames.length}</Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'activity' && styles.activeTab]}
          onPress={() => setActiveTab('activity')}
        >
          <Text style={[styles.tabText, activeTab === 'activity' && styles.activeTabText]}>
            🎯 กิจกรรม
          </Text>
          {activityRequests.length > 0 && (
            <View style={styles.tabBadge}>
              <Text style={styles.tabBadgeText}>{activityRequests.length}</Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'general' && styles.activeTab]}
          onPress={() => setActiveTab('general')}
        >
          <Text style={[styles.tabText, activeTab === 'general' && styles.activeTabText]}>
            🔔 แจ้งเตือน
          </Text>
          {unreadCount > 0 && (
            <View style={styles.tabBadge}>
              <Text style={styles.tabBadgeText}>{unreadCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Content Area */}
      <View style={styles.contentContainer}>
        {activeTab === 'friend' && (
          <>
            {incomingWithNames.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>👥</Text>
                <Text style={styles.emptyTitle}>ไม่มีคำขอเป็นเพื่อน</Text>
                <Text style={styles.emptySubtitle}>คำขอเพิ่มเพื่อนจะแสดงที่นี่</Text>
              </View>
            ) : (
              <FlatList
                data={incomingWithNames}
                renderItem={renderRequestItem}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
              />
            )}
          </>
        )}

        {activeTab === 'activity' && (
          <>
            {activityRequests.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>🎯</Text>
                <Text style={styles.emptyTitle}>ไม่มีคำขอเข้าร่วมกิจกรรม</Text>
                <Text style={styles.emptySubtitle}>คำขอเข้าร่วมจะแสดงที่นี่</Text>
              </View>
            ) : (
              <FlatList
                data={activityRequests}
                renderItem={renderActivityRequest}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
              />
            )}
          </>
        )}

        {activeTab === 'general' && (
          <>
            {notifications.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>🔔</Text>
                <Text style={styles.emptyTitle}>ไม่มีการแจ้งเตือน</Text>
                <Text style={styles.emptySubtitle}>การแจ้งเตือนจะแสดงที่นี่</Text>
              </View>
            ) : (
              <FlatList
                data={notifications}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[
                      styles.notificationCard,
                      !item.is_read && styles.unreadNotification,
                    ]}
                    onPress={() => markNotificationAsRead(item.id)}
                  >
                    <View style={styles.notificationContent}>
                      <Text style={styles.notificationIcon}>
                        {item.type === 'friend_accept' ? '✅' : '🎯'}
                      </Text>
                      <View style={styles.notificationTextContainer}>
                        <Text style={styles.notificationMessage}>{item.message}</Text>
                        <Text style={styles.notificationTime}>
                          {dayjs(item.created_at).format('DD MMM HH:mm น.')}
                        </Text>
                      </View>
                    </View>
                    {!item.is_read && <View style={styles.unreadDot} />}
                  </TouchableOpacity>
                )}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
              />
            )}
          </>
        )}
      </View>
    </View>
  );
}

// ---------------------- Styles ----------------------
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
  searchContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#FFE5E9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  searchResultsContainer: {
    maxHeight: 300,
    marginHorizontal: 20,
    marginTop: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#FFE5E9',
  },
  searchResultIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  searchResultContent: {
    flex: 1,
  },
  searchResultTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#424242',
    marginBottom: 2,
  },
  searchResultSubtitle: {
    fontSize: 14,
    color: '#757575',
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#757575',
  },
  emptySearch: {
    padding: 40,
    alignItems: 'center',
  },
  emptySearchIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptySearchText: {
    fontSize: 16,
    color: '#757575',
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 8,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFE5E9',
    position: 'relative',
  },
  activeTab: {
    backgroundColor: '#E94560',
    borderColor: '#E94560',
  },
  tabText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#757575',
  },
  activeTabText: {
    color: '#FFFFFF',
  },
  tabBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#FFB6B9',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  tabBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  contentContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  requestCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  requestHeader: {
    marginBottom: 12,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 12,
    borderWidth: 2,
    borderColor: '#FFE5E9',
  },
  avatarPlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FFE5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 24,
  },
  nameContainer: {
    flex: 1,
  },
  userName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#424242',
    marginBottom: 2,
  },
  requestLabel: {
    fontSize: 14,
    color: '#757575',
  },
  activityRequestContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  activityIcon: {
    fontSize: 32,
    marginRight: 12,
  },
  activityInfo: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#E94560',
    marginBottom: 4,
  },
  requesterName: {
    fontSize: 14,
    color: '#757575',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
  },
  acceptButton: {
    flex: 1,
    backgroundColor: '#FFB6B9',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#FFB6B9',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 2,
  },
  acceptButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  rejectButton: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFE5E9',
  },
  rejectButtonText: {
    color: '#E94560',
    fontSize: 15,
    fontWeight: 'bold',
  },
  notificationCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    position: 'relative',
  },
  unreadNotification: {
    backgroundColor: '#FFF5F7',
    borderLeftWidth: 4,
    borderLeftColor: '#E94560',
  },
  notificationContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  notificationIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  notificationTextContainer: {
    flex: 1,
  },
  notificationMessage: {
    fontSize: 15,
    color: '#424242',
    marginBottom: 6,
    lineHeight: 20,
  },
  notificationTime: {
    fontSize: 13,
    color: '#757575',
  },
  unreadDot: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#E94560',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#E94560',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 15,
    color: '#757575',
    textAlign: 'center',
  },
});