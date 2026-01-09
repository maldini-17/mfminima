import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useRoute, useNavigation, useFocusEffect } from '@react-navigation/native';
import { supabase } from '../services/supabaseClient';

export default function ScheduleScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const { user, activityId, previewMode, deleted } = route.params || {};

  const [activities, setActivities] = useState([]);
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [nameMap, setNameMap] = useState({});
  const [justDeleted, setJustDeleted] = useState(deleted === true);

  useFocusEffect(
    useCallback(() => {
      if (activityId) {
        fetchActivityById(activityId);
      } else {
        fetchMyActivities();
      }
    }, [activityId, user?.id])
  );

  useEffect(() => {
    if (!activityId && user?.id) {
      const channel = supabase
        .channel('realtime-activities')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'activities',
            filter: `created_by=eq.${user.id}`,
          },
          () => fetchMyActivities()
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [activityId, user?.id]);

  const fetchActivityById = async (id) => {
    setLoading(true);
    const { data, error } = await supabase
      .from('activities')
      .select('id, title, location, date, start_time, max_participants, participants, category')
      .eq('id', id)
      .single();

    if (data) {
      setSelectedActivity(data);
      await fetchParticipantNames(data.participants);
    } else {
      console.error('ไม่พบกิจกรรม:', error);
    }
    setLoading(false);
  };

  const fetchMyActivities = async () => {
    if (!user?.id) return;
    setLoading(true);

    const result = await supabase
      .from('activities')
      .select('id, title, location, date, start_time, max_participants, participants, category')
      .eq('created_by', user.id)
      .order('date', { ascending: true });

    const list = Array.isArray(result.data) ? result.data : [];
    setActivities(list);

    const allIds = list.flatMap((a) =>
      Array.isArray(a.participants)
        ? a.participants.filter((id) => typeof id === 'string' && id.length === 36)
        : []
    );

    await fetchParticipantNames(allIds);
    setLoading(false);
    setRefreshing(false);
  };

  const fetchParticipantNames = async (ids) => {
    if (!ids || ids.length === 0) return;

    const uniqueIds = [...new Set(ids)];
    const { data: users } = await supabase
      .from('users')
      .select('id, name')
      .in('id', uniqueIds);

    const map = {};
    users?.forEach((u) => {
      map[u.id] = u.name;
    });
    setNameMap(map);
  };

  const handleDelete = async (activityId) => {
    Alert.alert('ยืนยันการลบ', 'คุณต้องการลบกิจกรรมนี้หรือไม่?', [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ลบ',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase
            .from('activities')
            .delete()
            .match({ id: activityId, created_by: user.id });
          if (error) {
            Alert.alert('ลบไม่สำเร็จ', error.message);
          } else {
            setRefreshing(true);
            setJustDeleted(true);
            await fetchMyActivities();
          }
        },
      },
    ]);
  };

  const getCategoryColor = (category) => {
    const colors = {
      'กีฬา': '#E94560',
      'ท่องเที่ยว': '#FFB3BA',
      'อาหาร': '#FFB6B9',
      'ดนตรี': '#E94560',
      'เกม': '#FFB3BA',
      'ศิลปะ': '#FFB6B9',
      'ผ่อนคลาย': '#FFB6B9',
      'ความท้าทาย': '#E94560',
      'ภาษา': '#FFB3BA',
      'เกมส์': '#FFB6B9',
      'จินตนาการ': '#FFB3BA',
    };
    return colors[category] || '#D3D3D3';
  };

  const formatDateTime = (dateString) => {
    const dateObj = new Date(dateString);
    return dateObj.toLocaleString('th-TH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  };

  const renderItem = ({ item, index }) => {
    const participants = Array.isArray(item.participants)
      ? [...new Set(item.participants.filter((id) => typeof id === 'string' && id.length === 36))]
      : [];

    const categoryColor = getCategoryColor(item.category);

    return (
      <View style={styles.card}>
        {/* Category Badge */}
        <View style={[styles.categoryBadge, { backgroundColor: categoryColor }]}>
          <Text style={styles.categoryText}>{item.category || 'ไม่ระบุ'}</Text>
        </View>

        {/* Title */}
        <Text style={styles.title}>{item.title}</Text>

        {/* Date */}
        <View style={styles.infoRow}>
          <Text style={styles.icon}>📅</Text>
          <Text style={styles.infoText}>{formatDateTime(item.date)}</Text>
        </View>

        {/* Location */}
        <View style={styles.infoRow}>
          <Text style={styles.icon}>📍</Text>
          <Text style={styles.infoText}>{item.location}</Text>
        </View>

        {/* Participants */}
        <View style={styles.participantsContainer}>
          <Text style={styles.icon}>👥</Text>
          <Text style={styles.participantsText}>
            {participants.length}/{item.max_participants || '∞'} คน
          </Text>
        </View>

        {/* Status Bar */}
        <View style={styles.statusBar}>
          <View style={[styles.statusFill, { 
            width: `${(participants.length / (item.max_participants || participants.length + 1)) * 100}%`,
            backgroundColor: participants.length >= item.max_participants ? '#E94560' : '#FFB3BA'
          }]} />
        </View>

        {/* Participants List */}
        <View style={styles.participantsList}>
          <Text style={styles.participantsHeader}>👥 รายชื่อผู้เข้าร่วม</Text>
          {participants.length === 0 ? (
            <Text style={styles.emptyParticipants}>ยังไม่มีผู้เข้าร่วม</Text>
          ) : (
            participants.map((id, i) => (
              <View key={`${id}-${i}-${item.id}`} style={styles.participantItem}>
                <Text style={styles.participantDot}>•</Text>
                <Text style={styles.participantName}>
                  {nameMap[id] || `ไม่พบชื่อ`}
                </Text>
              </View>
            ))
          )}
        </View>

        {/* Action Buttons */}
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={styles.editButton}
            onPress={() =>
              navigation.navigate('EditActivityScreen', {
                activity: item,
                user,
              })
            }
          >
            <Text style={styles.editButtonText}>✏️ แก้ไข</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() => handleDelete(item.id)}
          >
            <Text style={styles.deleteButtonText}>🗑️ ลบ</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerContainer}>
        <Text style={styles.header}>📋 กิจกรรมของคุณ</Text>
        <Text style={styles.subHeader}>จัดการกิจกรรมที่คุณสร้าง</Text>
      </View>

      {/* Success Message */}
      {justDeleted && (
        <View style={styles.successBanner}>
          <Text style={styles.successIcon}>✅</Text>
          <Text style={styles.successText}>ลบกิจกรรมเรียบร้อยแล้ว</Text>
        </View>
      )}

      {/* Add Button */}
      {!activityId && (
        <View style={styles.addButtonContainer}>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => navigation.navigate('CreateActivityScreen', { user })}
          >
            <Text style={styles.addButtonText}>➕ เพิ่มกิจกรรมใหม่</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Content */}
      {loading || refreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#E94560" />
          <Text style={styles.loadingText}>กำลังโหลดกิจกรรม...</Text>
        </View>
      ) : activityId && selectedActivity ? (
        <View style={styles.previewCard}>
          <View style={[styles.categoryBadge, { backgroundColor: getCategoryColor(selectedActivity.category) }]}>
            <Text style={styles.categoryText}>
              {selectedActivity.category || 'ไม่ระบุ'}
            </Text>
          </View>

          <Text style={styles.title}>{selectedActivity.title}</Text>

          <View style={styles.infoRow}>
            <Text style={styles.icon}>📅</Text>
            <Text style={styles.infoText}>{formatDateTime(selectedActivity.date)}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.icon}>📍</Text>
            <Text style={styles.infoText}>{selectedActivity.location}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.icon}>👥</Text>
            <Text style={styles.infoText}>
              {selectedActivity.participants?.length || 0}/
              {selectedActivity.max_participants || '-'} คน
            </Text>
          </View>

          {previewMode && (
            <View style={styles.previewBadge}>
              <Text style={styles.previewText}>🕵️‍♂️ โหมดดูอย่างเดียว</Text>
            </View>
          )}
        </View>
      ) : activities.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📋</Text>
          <Text style={styles.emptyTitle}>ยังไม่มีกิจกรรม</Text>
          <Text style={styles.emptySubtitle}>เริ่มสร้างกิจกรรมแรกของคุณ!</Text>
        </View>
      ) : (
        <FlatList
          data={activities}
          keyExtractor={(item, index) => `${item.id || 'activity'}-${index}`}
          renderItem={renderItem}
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
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginTop: 16,
    padding: 14,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#FFB6B9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  successIcon: {
    fontSize: 20,
    marginRight: 8,
  },
  successText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#424242',
  },
  addButtonContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  addButton: {
    backgroundColor: '#E94560',
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: '#E94560',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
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
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 30,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    position: 'relative',
    overflow: 'hidden',
  },
  previewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    marginHorizontal: 20,
    marginTop: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    position: 'relative',
    overflow: 'hidden',
  },
  categoryBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomLeftRadius: 15,
    borderTopRightRadius: 20,
  },
  categoryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#E94560',
    marginBottom: 16,
    marginRight: 80,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  icon: {
    fontSize: 18,
    marginRight: 10,
    width: 24,
  },
  infoText: {
    fontSize: 15,
    color: '#424242',
    flex: 1,
  },
  participantsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 8,
  },
  participantsText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#E94560',
  },
  statusBar: {
    height: 6,
    backgroundColor: '#D3D3D3',
    borderRadius: 3,
    marginBottom: 16,
    overflow: 'hidden',
  },
  statusFill: {
    height: '100%',
    borderRadius: 3,
  },
  participantsList: {
    backgroundColor: '#FFF5F7',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  participantsHeader: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#424242',
    marginBottom: 8,
  },
  emptyParticipants: {
    fontSize: 14,
    color: '#757575',
    fontStyle: 'italic',
  },
  participantItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  participantDot: {
    fontSize: 16,
    color: '#E94560',
    marginRight: 8,
  },
  participantName: {
    fontSize: 14,
    color: '#424242',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
  },
  editButton: {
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
  editButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  deleteButton: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E94560',
  },
  deleteButtonText: {
    color: '#E94560',
    fontSize: 15,
    fontWeight: 'bold',
  },
  previewBadge: {
    marginTop: 12,
    padding: 10,
    backgroundColor: '#FFE5E9',
    borderRadius: 10,
    alignItems: 'center',
  },
  previewText: {
    fontSize: 14,
    fontStyle: 'italic',
    color: '#757575',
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
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#757575',
    textAlign: 'center',
  },
});