import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import dayjs from 'dayjs';

export default function MessageItem({ message }) {
  const isMine = message.isMine;
  const senderName = message.sender?.username || 'ไม่ทราบชื่อ';
  const time = dayjs(message.created_at).format('HH:mm');

  return (
    <View style={[styles.container, isMine ? styles.mine : styles.theirs]}>
      <Text style={styles.sender}>{senderName}</Text>
      <Text style={styles.text}>{message.content}</Text>
      <Text style={styles.timestamp}>{time}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 10,
    marginVertical: 5,
    maxWidth: '80%',
    borderRadius: 10,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  mine: {
    backgroundColor: '#d1e7ff',
    alignSelf: 'flex-end',
  },
  theirs: {
    backgroundColor: '#f0f0f0',
    alignSelf: 'flex-start',
  },
  sender: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  text: {
    fontSize: 16,
    color: '#333',
  },
  timestamp: {
    fontSize: 10,
    color: '#999',
    marginTop: 4,
    textAlign: 'right',
  },
});
