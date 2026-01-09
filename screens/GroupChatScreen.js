import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useRoute } from '@react-navigation/native';
import { supabase } from '../services/supabaseClient';

export default function GroupChatScreen() {
  const route = useRoute();
  const group = route.params?.group;
  const currentUser = route.params?.currentUser;

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    if (!group?.id || !currentUser?.id) {
      setLoading(false);
      return;
    }
    checkMembership();
  }, []);

  useEffect(() => {
    if (!authorized || !group?.id) return;

    const channel = supabase
      .channel(`chat-${group.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `chat_id=eq.${group.id}`,
        },
        payload => {
          const newMessage = payload.new;
          const enriched = {
            ...newMessage,
            sender: {
              id: newMessage.sender_id,
              name:
                newMessage.sender_id === currentUser.id
                  ? currentUser.name
                  : 'ผู้ใช้ไม่ทราบชื่อ',
            },
          };
          setMessages(prev => [...prev, enriched]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [authorized, group?.id]);

  // Check Membership
  const checkMembership = async () => {
    try {
      if (currentUser.id === group.created_by) {
        setAuthorized(true);
        fetchMessages();
        return;
      }

      const { data, error } = await supabase
        .from('chat_members')
        .select('*')
        .eq('chat_id', group.id)
        .eq('user_id', currentUser.id)
        .eq('status', 'approved')
        .single();

      if (data) {
        setAuthorized(true);
        fetchMessages();
      } else {
        setAuthorized(false);
        setLoading(false);
      }

      if (error && error.code !== 'PGRST116') {
        console.log('Check membership error:', error.message);
      }
    } catch (err) {
      console.error(err);
      setAuthorized(false);
      setLoading(false);
    }
  };

  // Fetch Messages
  const fetchMessages = async () => {
    const { data, error } = await supabase
      .from('chat_messages')
      .select('id, sender_id, content, created_at, sender:users(id, name)')
      .eq('chat_id', group.id)
      .order('created_at', { ascending: true });

    if (!error && Array.isArray(data)) {
      setMessages(data);
    }
    setLoading(false);
  };

  // Send Message
  const sendMessage = async () => {
    const content = text.trim();
    if (!content || !group?.id || !currentUser?.id) return;

    const { error } = await supabase.from('chat_messages').insert({
      chat_id: group.id,
      sender_id: currentUser.id,
      content,
    });

    if (error) {
      Alert.alert('ส่งข้อความไม่สำเร็จ', error.message);
      return;
    }

    setText('');
    fetchMessages();
  };

  // Render Message
  const renderItem = ({ item }) => {
    const isMe = item.sender_id === currentUser.id;
    const senderName = isMe ? 'คุณ' : item.sender?.name || 'ผู้ใช้ไม่ทราบชื่อ';
    const timeStr = new Date(item.created_at).toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit'
    });

    return (
      <View style={[styles.messageWrapper, isMe ? styles.myMessageWrapper : styles.otherMessageWrapper]}>
        {!isMe && (
          <View style={styles.senderNameContainer}>
            <Text style={styles.senderName}>👤 {senderName}</Text>
          </View>
        )}
        <View style={[styles.messageBubble, isMe ? styles.myBubble : styles.otherBubble]}>
          <Text style={[styles.messageText, isMe ? styles.myMessageText : styles.otherMessageText]}>
            {item.content}
          </Text>
          <Text style={[styles.timestamp, isMe ? styles.myTimestamp : styles.otherTimestamp]}>
            {timeStr}
          </Text>
        </View>
      </View>
    );
  };

  // Loading State
  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.headerContainer}>
          <Text style={styles.header}>💬 {group?.name || 'แชทกลุ่ม'}</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#E94560" />
          <Text style={styles.loadingText}>กำลังโหลดข้อความ...</Text>
        </View>
      </View>
    );
  }

  // Unauthorized State
  if (!authorized) {
    return (
      <View style={styles.container}>
        <View style={styles.headerContainer}>
          <Text style={styles.header}>💬 {group?.name || 'แชทกลุ่ม'}</Text>
        </View>
        <View style={styles.unauthorizedContainer}>
          <Text style={styles.unauthorizedIcon}>🔒</Text>
          <Text style={styles.unauthorizedTitle}>ไม่สามารถเข้าถึงได้</Text>
          <Text style={styles.unauthorizedText}>
            คุณยังไม่ได้รับอนุมัติให้เข้าร่วมกลุ่มนี้
          </Text>
        </View>
      </View>
    );
  }

  // Main UI
  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      {/* Header */}
      <View style={styles.headerContainer}>
        <View style={styles.headerContent}>
          <Text style={styles.header}>💬 {group?.name || 'แชทกลุ่ม'}</Text>
          <View style={styles.memberBadge}>
            <Text style={styles.memberBadgeText}>{messages.length}</Text>
          </View>
        </View>
        <Text style={styles.subHeader}>ข้อความในกลุ่ม</Text>
      </View>

      {/* Messages List */}
      {messages.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>💬</Text>
          <Text style={styles.emptyTitle}>ยังไม่มีข้อความ</Text>
          <Text style={styles.emptyText}>เริ่มต้นการสนทนากันเลย!</Text>
        </View>
      ) : (
        <FlatList
          data={messages}
          renderItem={renderItem}
          keyExtractor={(item) => item?.id?.toString() ?? `msg-${Math.random()}`}
          contentContainerStyle={styles.messageList}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Input Container */}
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="💭 พิมพ์ข้อความ..."
          placeholderTextColor="#B0B0B0"
          multiline
          maxLength={500}
        />
        <TouchableOpacity 
          style={[styles.sendButton, !text.trim() && styles.sendButtonDisabled]} 
          onPress={sendMessage}
          disabled={!text.trim()}
        >
          <Text style={styles.sendText}>📤</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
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
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    shadowColor: '#E94560',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#E94560',
    flex: 1,
  },
  memberBadge: {
    backgroundColor: '#FFB6B9',
    borderRadius: 12,
    minWidth: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  memberBadgeText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  subHeader: {
    fontSize: 14,
    color: '#757575',
    fontWeight: '400',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#757575',
  },
  unauthorizedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  unauthorizedIcon: {
    fontSize: 80,
    marginBottom: 20,
  },
  unauthorizedTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#E94560',
    marginBottom: 8,
    textAlign: 'center',
  },
  unauthorizedText: {
    fontSize: 16,
    color: '#757575',
    textAlign: 'center',
    lineHeight: 24,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyIcon: {
    fontSize: 80,
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#E94560',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#757575',
    textAlign: 'center',
  },
  messageList: {
    padding: 16,
    paddingBottom: 24,
  },
  messageWrapper: {
    marginBottom: 16,
    maxWidth: '80%',
  },
  myMessageWrapper: {
    alignSelf: 'flex-end',
  },
  otherMessageWrapper: {
    alignSelf: 'flex-start',
  },
  senderNameContainer: {
    marginBottom: 4,
    marginLeft: 4,
  },
  senderName: {
    fontSize: 12,
    color: '#757575',
    fontWeight: '600',
  },
  messageBubble: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  myBubble: {
    backgroundColor: '#E94560',
    borderBottomRightRadius: 4,
  },
  otherBubble: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#FFE5E9',
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 4,
  },
  myMessageText: {
    color: '#FFFFFF',
  },
  otherMessageText: {
    color: '#424242',
  },
  timestamp: {
    fontSize: 11,
    marginTop: 2,
  },
  myTimestamp: {
    color: '#FFE5E9',
    textAlign: 'right',
  },
  otherTimestamp: {
    color: '#B0B0B0',
    textAlign: 'right',
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 12,
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#FFE5E9',
    alignItems: 'flex-end',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
  },
  input: {
    flex: 1,
    backgroundColor: '#FFF5F7',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    paddingTop: 10,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#FFE5E9',
    color: '#424242',
    maxHeight: 100,
  },
  sendButton: {
    marginLeft: 8,
    backgroundColor: '#E94560',
    borderRadius: 24,
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#E94560',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  sendButtonDisabled: {
    backgroundColor: '#D3D3D3',
    shadowColor: '#D3D3D3',
  },
  sendText: {
    fontSize: 20,
  },
});