import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { supabase } from '../services/supabaseClient';
import dayjs from 'dayjs';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';

export default function ChatScreen() {
  const route = useRoute();
  const navigation = useNavigation();

  const params = route.params ?? {};
  const currentUser = params.currentUser;
  const targetUser = params.targetUser;

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const flatListRef = useRef(null);

  useEffect(() => {
    if (currentUser?.id && targetUser?.id) {
      fetchMessages();
      markMessagesAsRead();
    }
  }, [currentUser, targetUser]);

  useEffect(() => {
    const requestPermission = async () => {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== 'granted') {
        console.log('❌ ไม่ได้รับอนุญาตแจ้งเตือน');
      }
    };
    requestPermission();
  }, []);

  useEffect(() => {
    if (!currentUser?.id || !targetUser?.id) return;

    const channel = supabase
      .channel(`chat-${currentUser.id}-${targetUser.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `sender_id=eq.${targetUser.id}`,
        },
        payload => {
          const msg = payload.new;
          if (msg.receiver_id === currentUser.id) {
            setMessages(prev => [...prev, msg]);

            if (msg.is_read === false) {
              Notifications.scheduleNotificationAsync({
                content: {
                  title: `📩 ข้อความใหม่จาก ${targetUser.username}`,
                  body: 'คุณยังไม่ได้อ่านข้อความนี้',
                },
                trigger: null,
              });
            }

            markMessagesAsRead();
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `sender_id=eq.${currentUser.id}`,
        },
        payload => {
          const msg = payload.new;
          if (msg.receiver_id === targetUser.id) {
            setMessages(prev => [...prev, msg]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUser, targetUser]);

  const fetchMessages = async () => {
    if (!currentUser?.id || !targetUser?.id) return;

    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .or(`sender_id.eq.${currentUser.id},receiver_id.eq.${currentUser.id}`)
      .order('created_at', { ascending: true });

    if (!error && Array.isArray(data)) {
      const filtered = data.filter(
        msg =>
          (msg.sender_id === currentUser.id && msg.receiver_id === targetUser.id) ||
          (msg.sender_id === targetUser.id && msg.receiver_id === currentUser.id)
      );
      setMessages(filtered);
    }
  };

  const markMessagesAsRead = async () => {
    if (!currentUser?.id || !targetUser?.id) return;

    await supabase
      .from('messages')
      .update({ is_read: true })
      .match({
        sender_id: targetUser.id,
        receiver_id: currentUser.id,
        is_read: false,
      });
  };

  const sendMessage = async () => {
    if (!text.trim() || !currentUser?.id || !targetUser?.id) return;

    const newMessage = {
      id: Date.now().toString(),
      sender_id: currentUser.id,
      receiver_id: targetUser.id,
      content: text.trim(),
      created_at: new Date().toISOString(),
    };

    setMessages(prev => [...prev, newMessage]);
    setText('');

    const { error } = await supabase.from('messages').insert({
      sender_id: newMessage.sender_id,
      receiver_id: newMessage.receiver_id,
      content: newMessage.content,
      is_read: false,
    });

    if (error) {
      console.log('❌ ส่งข้อความไม่สำเร็จ:', error.message);
    }
  };

  const renderMessageItem = ({ item }) => {
    const isMine = item.sender_id === currentUser?.id;
    return (
      <View style={styles.messageRow}>
        <View
          style={[
            styles.messageBubble,
            isMine ? styles.myMessage : styles.theirMessage,
          ]}
        >
          <Text style={[
            styles.messageText,
            isMine ? styles.myMessageText : styles.theirMessageText
          ]}>
            {item.content}
          </Text>
          <Text style={[
            styles.timestamp,
            isMine ? styles.myTimestamp : styles.theirTimestamp
          ]}>
            {dayjs(item.created_at).format('HH:mm')}
          </Text>
        </View>
      </View>
    );
  };

  if (!currentUser?.id || !targetUser?.id) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorIcon}>😕</Text>
        <Text style={styles.errorText}>ไม่พบข้อมูลผู้ใช้</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {/* Header */}
      <View style={styles.topBar}>
        <View style={styles.userInfoHeader}>
          <View style={styles.avatarHeader}>
            <Text style={styles.avatarHeaderText}>
              {(targetUser.username || '?').charAt(0).toUpperCase()}
            </Text>
          </View>
          <View>
            <Text style={styles.headerUsername}>
              {targetUser.username || 'ผู้ใช้'}
            </Text>
            <Text style={styles.headerStatus}>● ออนไลน์</Text>
          </View>
        </View>
       {/* <TouchableOpacity
          style={styles.newChatButton}
          onPress={() =>
            navigation.navigate('UserListScreen', { currentUser })
          }   
        >
          <Text style={styles.newChatText}>+ แชทใหม่</Text>
        </TouchableOpacity>*/}
      </View>

      {/* Messages List */}
      <View style={styles.messagesContainer}>
        {messages.length === 0 ? (
          <View style={styles.emptyChat}>
            <Text style={styles.emptyChatIcon}>💬</Text>
            <Text style={styles.emptyChatText}>
              เริ่มต้นการสนทนาด้วยการส่งข้อความ
            </Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderMessageItem}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.messagesList}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() =>
              flatListRef.current?.scrollToEnd({ animated: true })
            }
          />
        )}
      </View>

      {/* Input Area */}
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="พิมพ์ข้อความ..."
          placeholderTextColor="#999"
          multiline
          maxLength={500}
        />
        <TouchableOpacity 
          style={[styles.sendButton, !text.trim() && styles.sendButtonDisabled]} 
          onPress={sendMessage}
          disabled={!text.trim()}
        >
          <Text style={styles.sendButtonText}>📤</Text>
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

  // Header
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: 50,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#FFE5E9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
  },
  userInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatarHeader: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFB6B9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarHeaderText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerUsername: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#2C3E50',
  },
  headerStatus: {
    fontSize: 12,
    color: '#2ECC71',
    marginTop: 2,
  },
  newChatButton: {
    backgroundColor: '#E94560',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    shadowColor: '#E94560',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  newChatText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 13,
  },

  // Messages
  messagesContainer: {
    flex: 1,
  },
  messagesList: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    paddingBottom: 10,
  },
  messageRow: {
    marginBottom: 12,
  },
  messageBubble: {
    maxWidth: '75%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  myMessage: {
    backgroundColor: '#E94560',
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
  },
  theirMessage: {
    backgroundColor: '#FFFFFF',
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#FFE5E9',
  },
  messageText: {
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 4,
  },
  myMessageText: {
    color: '#FFFFFF',
  },
  theirMessageText: {
    color: '#2C3E50',
  },
  timestamp: {
    fontSize: 11,
    marginTop: 4,
  },
  myTimestamp: {
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'right',
  },
  theirTimestamp: {
    color: '#999',
    textAlign: 'left',
  },

  // Empty State
  emptyChat: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyChatIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyChatText: {
    fontSize: 16,
    color: '#757575',
    textAlign: 'center',
  },

  // Input Area
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#FFE5E9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 5,
  },
  input: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: 12,
    fontSize: 15,
    color: '#2C3E50',
    maxHeight: 100,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E94560',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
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
  sendButtonText: {
    fontSize: 20,
  },
});