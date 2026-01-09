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
import { useNavigation, useRoute } from '@react-navigation/native';
import { supabase } from '../services/supabaseClient';

export default function UserListScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const currentUser = route.params?.currentUser;

  const [mode, setMode] = useState('private');
  const [users, setUsers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(true);
  const [unreadMap, setUnreadMap] = useState({});
  const [lastMessageMap, setLastMessageMap] = useState({});

  useEffect(() => {
    if (!currentUser?.id) return;

    if (mode === 'private') {
      fetchUsers();
      fetchUnreadStatus();
      fetchLastMessages();
    } else {
      fetchGroupsWithLastMessage();
    }
  }, [currentUser, mode]);

  // ✨ Real-time Subscriptions
  useEffect(() => {
    if (!currentUser?.id) return;

    // Subscribe to messages changes
    const messagesChannel = supabase
      .channel('messages-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          console.log('📢 Message changed:', payload);
          if (mode === 'private') {
            fetchUnreadStatus();
            fetchLastMessages();
          }
        }
      )
      .subscribe();

    // Subscribe to friend_requests changes
    const friendsChannel = supabase
      .channel('friends-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'friend_requests',
        },
        (payload) => {
          console.log('📢 Friend request changed:', payload);
          if (mode === 'private') {
            fetchUsers();
          }
        }
      )
      .subscribe();

    // Subscribe to group chats changes
    const groupChatsChannel = supabase
      .channel('group-chats-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'group_chats',
        },
        (payload) => {
          console.log('📢 Group chat changed:', payload);
          if (mode === 'group') {
            fetchGroupsWithLastMessage();
          }
        }
      )
      .subscribe();

    // Subscribe to chat messages for group
    const chatMessagesChannel = supabase
      .channel('chat-messages-realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
        },
        (payload) => {
          console.log('📢 Chat message inserted:', payload);
          if (mode === 'group') {
            fetchGroupsWithLastMessage();
          }
        }
      )
      .subscribe();

    // Subscribe to users updates
    const usersChannel = supabase
      .channel('users-realtime')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'users',
        },
        (payload) => {
          console.log('📢 User updated:', payload);
          if (mode === 'private') {
            fetchUsers();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(messagesChannel);
      supabase.removeChannel(friendsChannel);
      supabase.removeChannel(groupChatsChannel);
      supabase.removeChannel(chatMessagesChannel);
      supabase.removeChannel(usersChannel);
    };
  }, [currentUser?.id, mode]);

  const fetchUsers = async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from('friend_requests')
      .select('sender_id, receiver_id')
      .or(`sender_id.eq.${currentUser.id},receiver_id.eq.${currentUser.id}`)
      .eq('status', 'accepted');

    if (error) {
      console.warn('โหลดเพื่อนล้มเหลว:', error.message);
      setUsers([]);
      setLoading(false);
      return;
    }

    const friendIds = data.map(f => (f.sender_id === currentUser.id ? f.receiver_id : f.sender_id));

    if (friendIds.length === 0) {
      setUsers([]);
      setLoading(false);
      return;
    }

    const { data: usersData, error: usersError } = await supabase
      .from('users')
      .select('id, username, name, avatar_url')
      .in('id', friendIds);

    if (!usersError) setUsers(usersData || []);
    else console.warn('โหลดข้อมูลผู้ใช้ล้มเหลว:', usersError.message);

    setLoading(false);
  };

  const fetchUnreadStatus = async () => {
    const { data, error } = await supabase
      .from('messages')
      .select('sender_id')
      .eq('receiver_id', currentUser.id)
      .eq('is_read', false);

    if (!error && Array.isArray(data)) {
      const map = {};
      data.forEach(msg => {
        map[msg.sender_id] = true;
      });
      setUnreadMap(map);
    }
  };

  // ✨ ดึงข้อความล่าสุดของแต่ละ user
  const fetchLastMessages = async () => {
    if (users.length === 0) return;

    const lastMsgMap = {};

    await Promise.all(
      users.map(async (user) => {
        const { data } = await supabase
          .from('messages')
          .select('content, created_at, sender_id')
          .or(
            `and(sender_id.eq.${currentUser.id},receiver_id.eq.${user.id}),and(sender_id.eq.${user.id},receiver_id.eq.${currentUser.id})`
          )
          .order('created_at', { ascending: false })
          .limit(1);

        if (data && data.length > 0) {
          lastMsgMap[user.id] = {
            content: data[0].content,
            time: data[0].created_at,
            isMine: data[0].sender_id === currentUser.id,
          };
        }
      })
    );

    setLastMessageMap(lastMsgMap);
  };

  const fetchGroupsWithLastMessage = async () => {
    setLoading(true);

    const { data: groups, error } = await supabase
      .from('group_chats')
      .select(
        'id, name, activity_id, created_by, chat_members!inner(user_id, status)'
      )
      .eq('chat_members.user_id', currentUser.id)
      .eq('chat_members.status', 'approved');

    if (!error && Array.isArray(groups)) {
      const enriched = await Promise.all(
        groups.map(async group => {
          const { data: messages } = await supabase
            .from('chat_messages')
            .select('content, created_at')
            .eq('chat_id', group.id)
            .order('created_at', { ascending: false })
            .limit(1);

          const last = messages?.[0];
          return {
            ...group,
            lastMessage: last?.content || 'ยังไม่มีข้อความ',
            lastTime: last?.created_at || null,
          };
        })
      );

      // เรียงตามเวลาข้อความล่าสุด
      enriched.sort((a, b) => {
        if (!a.lastTime) return 1;
        if (!b.lastTime) return -1;
        return new Date(b.lastTime) - new Date(a.lastTime);
      });

      setGroups(enriched);
    } else {
      console.warn('โหลดกลุ่มล้มเหลว:', error?.message);
    }

    setLoading(false);
  };

  const handleSearch = async text => {
    setSearchText(text);

    if (!text.trim()) {
      if (mode === 'private') {
        fetchUsers();
        fetchUnreadStatus();
      } else {
        fetchGroupsWithLastMessage();
      }
      return;
    }

    if (mode === 'private') {
      const { data } = await supabase
        .from('users')
        .select('id, username, name, avatar_url')
        .neq('id', currentUser.id)
        .ilike('username', `%${text}%`);

      if (Array.isArray(data)) setUsers(data);
    } else {
      const { data } = await supabase
        .from('group_chats')
        .select(
          'id, name, activity_id, created_by, chat_members!inner(user_id, status)'
        )
        .ilike('name', `%${text}%`)
        .eq('chat_members.user_id', currentUser.id)
        .eq('chat_members.status', 'approved');

      if (Array.isArray(data)) {
        const enriched = await Promise.all(
          data.map(async group => {
            const { data: messages } = await supabase
              .from('chat_messages')
              .select('content, created_at')
              .eq('chat_id', group.id)
              .order('created_at', { ascending: false })
              .limit(1);

            const last = messages?.[0];
            return {
              ...group,
              lastMessage: last?.content || 'ยังไม่มีข้อความ',
              lastTime: last?.created_at || null,
            };
          })
        );
        setGroups(enriched);
      }
    }
  };

  const viewProfile = targetUser => {
    navigation.navigate('ProfileScreen', {
      user: targetUser,
      currentUser: currentUser,
    });
  };

  // ✨ เรียงลำดับ users ตามเวลาข้อความล่าสุด
  const getSortedUsers = () => {
    const usersWithTime = users.map(user => ({
      ...user,
      lastMessageTime: lastMessageMap[user.id]?.time || null,
    }));

    return usersWithTime.sort((a, b) => {
      if (!a.lastMessageTime) return 1;
      if (!b.lastMessageTime) return -1;
      return new Date(b.lastMessageTime) - new Date(a.lastMessageTime);
    });
  };

  const renderItem = ({ item }) => {
    if (mode === 'private') {
      const hasUnread = unreadMap[item.id];
      const lastMsg = lastMessageMap[item.id];
      
      return (
        <TouchableOpacity
          style={[styles.userItem, hasUnread && styles.userItemUnread]}
          onPress={() =>
            navigation.navigate('ChatScreen', {
              currentUser: currentUser,
              targetUser: item,
            })
          }
        >
          {item.avatar_url ? (
            <Image source={{ uri: item.avatar_url }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarText}>
                {(item.name || item.username || '?').charAt(0).toUpperCase()}
              </Text>
            </View>
          )}

          <View style={styles.userInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{item.name || '-'}</Text>
              {hasUnread && <View style={styles.unreadBadge} />}
            </View>
            <Text style={styles.username}>@{item.username}</Text>
            
            {/* แสดงข้อความล่าสุด */}
            {lastMsg && (
              <Text style={styles.lastMessagePreview} numberOfLines={1}>
                {lastMsg.isMine ? 'คุณ: ' : ''}{lastMsg.content}
              </Text>
            )}
            
            {hasUnread && (
              <Text style={styles.unreadText}>💬 มีข้อความใหม่</Text>
            )}
          </View>
        </TouchableOpacity>
      );
    }

    return (
      <TouchableOpacity
        style={styles.groupItem}
        onPress={() =>
          navigation.navigate('GroupChatScreen', {
            group: item,
            currentUser: currentUser,
          })
        }
      >
        <View style={styles.groupIconContainer}>
          <Text style={styles.groupIcon}>👥</Text>
        </View>
        
        <View style={styles.groupInfo}>
          <Text style={styles.groupName} numberOfLines={1}>
            {item.name || 'กลุ่มไม่มีชื่อ'}
          </Text>
          <Text style={styles.groupId} numberOfLines={1}>
            กลุ่มกิจกรรม #{item.activity_id?.slice(0, 8) || '???'}
          </Text>
          <Text style={styles.lastMessage} numberOfLines={1}>
            {item.lastMessage}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (!currentUser?.id) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorIcon}>😕</Text>
        <Text style={styles.errorText}>ไม่พบข้อมูลผู้ใช้</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>
          💬 {mode === 'private' ? 'แชทส่วนตัว' : 'แชทกลุ่ม'}
        </Text>
        <Text style={styles.subtitle}>
          {mode === 'private' 
            ? 'เลือกเพื่อนเพื่อคุยด้วย' 
            : 'เลือกกลุ่มเพื่อคุยด้วย'}
        </Text>
      </View>

      <View style={styles.searchContainer}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          value={searchText}
          onChangeText={handleSearch}
          placeholder={
            mode === 'private'
              ? 'ค้นหาชื่อผู้ใช้...'
              : 'ค้นหาชื่อกลุ่ม...'
          }
          placeholderTextColor="#999"
        />
      </View>

      <View style={styles.toggleContainer}>
        <TouchableOpacity
          style={[
            styles.toggleButton,
            mode === 'private' && styles.activeToggle,
          ]}
          onPress={() => setMode('private')}
        >
          <Text style={[
            styles.toggleText,
            mode === 'private' && styles.activeToggleText,
          ]}>
            👤 แชทส่วนตัว
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.toggleButton,
            mode === 'group' && styles.activeToggle,
          ]}
          onPress={() => setMode('group')}
        >
          <Text style={[
            styles.toggleText,
            mode === 'group' && styles.activeToggleText,
          ]}>
            👥 แชทกลุ่ม
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#E94560" />
          <Text style={styles.loadingText}>กำลังโหลด...</Text>
        </View>
      ) : (mode === 'private' ? getSortedUsers() : groups).length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>
            {mode === 'private' ? '👥' : '💬'}
          </Text>
          <Text style={styles.emptyText}>
            {mode === 'private' 
              ? 'ยังไม่มีรายชื่อเพื่อน' 
              : 'ยังไม่มีกลุ่มแชท'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={mode === 'private' ? getSortedUsers() : groups}
          renderItem={renderItem}
          keyExtractor={(item, index) => item.id?.toString() ?? index.toString()}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF5F7',
    paddingTop: 50,
  },
  header: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#E94560',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#757575',
  },
  
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginBottom: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  searchIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#333',
  },

  toggleContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  activeToggle: {
    backgroundColor: '#E94560',
    shadowColor: '#E94560',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  toggleText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#757575',
  },
  activeToggleText: {
    color: '#FFFFFF',
  },

  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },

  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  userItemUnread: {
    borderLeftWidth: 4,
    borderLeftColor: '#E94560',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginRight: 16,
    borderWidth: 2,
    borderColor: '#FFE5E9',
  },
  avatarPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFB6B9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  avatarText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  userInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  name: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#2C3E50',
    flex: 1,
  },
  username: {
    fontSize: 14,
    color: '#757575',
    marginBottom: 2,
  },
  lastMessagePreview: {
    fontSize: 13,
    color: '#757575',
    marginTop: 4,
  },
  unreadBadge: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#E94560',
    marginLeft: 8,
  },
  unreadText: {
    fontSize: 12,
    color: '#E94560',
    fontWeight: '600',
    marginTop: 4,
  },

  groupItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  groupIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFE5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  groupIcon: {
    fontSize: 28,
  },
  groupInfo: {
    flex: 1,
  },
  groupName: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 4,
  },
  groupId: {
    fontSize: 12,
    color: '#757575',
    marginBottom: 4,
  },
  lastMessage: {
    fontSize: 14,
    color: '#424242',
  },

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: '#757575',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 16,
    color: '#757575',
    textAlign: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFF5F7',
  },
  errorIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 18,
    color: '#E94560',
    fontWeight: '600',
  },
});