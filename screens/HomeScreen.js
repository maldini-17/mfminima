import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  Modal,
  ScrollView,
  TextInput,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { supabase } from '../services/supabaseClient';

export default function HomeScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const user = route.params?.user;

  const [activities, setActivities] = useState([]);
  const [filteredActivities, setFilteredActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [nameMap, setNameMap] = useState({});
  const [sendingRequestId, setSendingRequestId] = useState(null);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [chatMap, setChatMap] = useState({});
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedParticipants, setSelectedParticipants] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ทั้งหมด');

  const categories = ['ทั้งหมด', 'กีฬา', 'ผ่อนคลาย', 'ความท้าทาย', 'ภาษา', 'เกมส์', 'จินตนาการ'];

  // Fetch activities
  const fetchAllActivities = async () => { //ดึงข้อมูลทั้งหมดจากตาราง activities เรียงตามวันที่ล่าสุด
    if (!user?.id) return;
    setLoading(true);

    const result = await supabase
      .from('activities')
      .select('id, title, location, date, start_time, created_at, max_participants, participants, created_by, require_approval, category, description')
      .order('date', { ascending: false }); // เรียงจากใหม่ไปเก่า

    const list = Array.isArray(result.data) ? result.data : [];
    const filtered = list.filter((a) => a.created_by !== user.id);
    
    // แยกกิจกรรมที่ยังไม่มาถึงและที่ผ่านไปแล้ว
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const upcoming = [];
    const past = [];
    
    filtered.forEach((activity) => {
      const activityDate = new Date(activity.date);
      activityDate.setHours(0, 0, 0, 0);
      
      if (activityDate >= today) {
        upcoming.push(activity);
      } else {
        past.push(activity);
      }
    });
    
    // เรียง: กิจกรรมใหม่ขึ้นก่อน (ascending) และกิจกรรมเก่าท้ายสุด
    upcoming.sort((a, b) => new Date(a.date) - new Date(b.date)); // เร็วสุดขึ้นก่อน
    past.sort((a, b) => new Date(b.date) - new Date(a.date)); // ล่าสุดขึ้นก่อน
    
    const sortedActivities = [...upcoming, ...past];
    setActivities(sortedActivities);
    applyFilters(sortedActivities, searchQuery, selectedCategory);

    const allIds = [ //ดึงชื่อจากตาราง users และสร้าง nameMap เพื่อให้แสดงชื่อจริงแทน id
      ...filtered.flatMap((a) =>
        Array.isArray(a.participants)
          ? a.participants.filter((id) => typeof id === 'string' && id.length === 36)
          : []
      ),
      ...filtered.map((a) => a.created_by),
    ];

    if (allIds.length > 0) {
      const { data: users } = await supabase
        .from('users')
        .select('id, name')
        .in('id', allIds);
      const map = {};
      users?.forEach((u) => { map[u.id] = u.name; });
      setNameMap(map);
    }

    const { data: requests } = await supabase
      .from('activity_requests')
      .select('activity_id')
      .eq('requester_id', user.id)
      .eq('status', 'pending');

    setPendingRequests(requests?.map((r) => r.activity_id) || []);

    const { data: chats } = await supabase
      .from('group_chats')
      .select('id, activity_id');

    const chatMapping = {};
    chats?.forEach((c) => { chatMapping[c.activity_id] = c.id; });
    setChatMap(chatMapping);

    setLoading(false);
  };

  useEffect(() => { fetchAllActivities(); }, []);

  const applyFilters = (activityList, query, category) => { //ฟังก์ชันกรองกิจกรรมตาม หมวดหมู่ และ คำค้นหา
    let filtered = activityList;

    // Filter by category
    if (category && category !== 'ทั้งหมด') {
      filtered = filtered.filter((a) => a.category === category);
    }

    // Filter by search query
    if (query) {
      const lowerQuery = query.toLowerCase();
      filtered = filtered.filter(
        (a) =>
          (a.title && a.title.toLowerCase().includes(lowerQuery)) ||
          (a.category && a.category.toLowerCase().includes(lowerQuery)) ||
          (a.location && a.location.toLowerCase().includes(lowerQuery))
      );
    }

    setFilteredActivities(filtered);
  };

  const handleCategorySelect = (category) => {
    setSelectedCategory(category);
    applyFilters(activities, searchQuery, category);
  };

  const handleSearchChange = (text) => {
    setSearchQuery(text);
    applyFilters(activities, text, selectedCategory);
  };

  const handleJoin = async (activity) => {
    if (!user?.id) return;
    const uid = user.id;
    const current = Array.isArray(activity.participants) ? activity.participants : [];

    if (current.includes(uid)) { Alert.alert('คุณเข้าร่วมกิจกรรมนี้แล้ว'); return; }
    if (activity.max_participants && current.length >= activity.max_participants) {
      Alert.alert('กิจกรรมเต็มแล้ว'); return; }
    
    setSendingRequestId(activity.id);

    if (activity.require_approval) {
      const { error } = await supabase.from('activity_requests').insert({
        activity_id: activity.id,
        requester_id: uid,
        status: 'pending',
      });
      setSendingRequestId(null);
      if (error) Alert.alert('ส่งคำร้องไม่สำเร็จ', error.message);
      else Alert.alert('ส่งคำร้องแล้ว', 'รอการอนุมัติจากผู้สร้างกิจกรรม');
    } else {
      const updated = [...current, uid];
      const { error: updateError } = await supabase
        .from('activities')
        .update({ participants: updated })
        .eq('id', activity.id);
      setSendingRequestId(null);
      if (updateError) return Alert.alert('เข้าร่วมไม่สำเร็จ', updateError.message);

      const chatId = chatMap[activity.id];
      if (chatId) await supabase.from('chat_members').insert({ chat_id: chatId, user_id: uid });

      Alert.alert('เข้าร่วมกิจกรรมสำเร็จ!');
    }

    fetchAllActivities();
  };

  const cancelRequest = async (activityId) => { //ลบคำขอที่รออยู่ใน activity_requests แล้วรีเฟรช
    const { error } = await supabase
      .from('activity_requests')
      .delete()
      .match({ activity_id: activityId, requester_id: user.id, status: 'pending' });
    if (error) Alert.alert('ยกเลิกคำขอไม่สำเร็จ', error.message);
    else { Alert.alert('ยกเลิกคำขอแล้ว'); fetchAllActivities(); }
  };

  const openParticipantsModal = (participants) => {
    setSelectedParticipants(participants); setModalVisible(true);
  };

  const getCategoryColor = (category) => {
    const colors = { 'กีฬา':'#E94560','ท่องเที่ยว':'#FFB3BA','อาหาร':'#FFB6B9','ดนตรี':'#E94560','เกมส์':'#FFB3BA','ศิลปะ':'#FFB6B9','ผ่อนคลาย':'#FFB6B9','ความท้าทาย':'#E94560','ภาษา':'#FFB3BA','จินตนาการ':'#FFB6B9' };
    return colors[category] || '#D3D3D3';
  };

  const formatDateTime = (activity) => {
    const dateString = activity.start_time || activity.date;
    const dateObj = new Date(dateString);
    
    // แสดงเฉพาะวันเดือนปี (ไม่มีเวลา)
    return dateObj.toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long',
    });
  };

  const getActivityStatus = (activity) => {
    const activityDate = new Date(activity.date);
    activityDate.setHours(0, 0, 0, 0);
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const diffTime = activityDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) {
      return { text: '⏰ ผ่านไปแล้ว', color: '#999', isPast: true };
    } else if (diffDays === 0) {
      return { text: '🎯 วันนี้', color: '#E94560', isPast: false };
    } else if (diffDays === 1) {
      return { text: '⏰ พรุ่งนี้', color: '#FFB6B9', isPast: false };
    } else {
      return { text: `⏰ อีก ${diffDays} วัน`, color: '#FFB6B9', isPast: false };
    }
  };

  const renderItem = ({ item }) => {
    const participants = Array.isArray(item.participants) ? item.participants : [];
    const isJoined = participants.includes(user?.id);
    const isFull = item.max_participants && participants.length >= item.max_participants;
    const isPending = pendingRequests.includes(item.id);
    const isSending = sendingRequestId === item.id;
    const ownerName = nameMap[item.created_by] || 'ไม่ระบุ';
    const categoryColor = getCategoryColor(item.category);
    const activityStatus = getActivityStatus(item);

    return (
      <View style={[styles.card, activityStatus.isPast && styles.pastActivityCard]}>
        <View style={[styles.categoryBadge, { backgroundColor: categoryColor }]}>
          <Text style={styles.categoryText}>{item.category || 'ไม่ระบุ'}</Text>
        </View>

        <Text style={[styles.title, activityStatus.isPast && styles.pastActivityTitle]}>
          {item.title}
        </Text>

        {/* Activity Status Badge */}
        <View style={[styles.statusBadge, { backgroundColor: activityStatus.color }]}>
          <Text style={styles.statusBadgeText}>{activityStatus.text}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.icon}>👤</Text>
          <Text style={styles.infoText}>จัดโดย: {ownerName}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.icon}>📅</Text>
          <Text style={styles.infoText}>{formatDateTime(item)}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.icon}>📍</Text>
          <Text style={styles.infoText}>{item.location}</Text>
        </View>

        {item.description && (
          <View style={styles.infoRow}>
            <Text style={styles.icon}>📝</Text>
            <Text style={styles.infoText}>{item.description}</Text>
          </View>
        )}

        <View style={styles.participantsContainer}>
          <Text style={styles.icon}>👥</Text>
          <Text style={styles.participantsText}>
            {participants.length}/{item.max_participants || '∞'} คน
          </Text>
          <TouchableOpacity onPress={() => openParticipantsModal(participants)}>
            <Text style={styles.viewParticipantsText}>ดูรายชื่อ</Text>
          </TouchableOpacity>
        </View>

        {/* ปุ่มสำหรับกิจกรรมที่ยังไม่ผ่าน */}
        {!activityStatus.isPast && (
          <TouchableOpacity
            style={[
              styles.joinButton,
              isJoined ? styles.joinedButton : isFull ? styles.disabledButton : isPending ? styles.pendingButton : null
            ]}
            onPress={() => isPending ? cancelRequest(item.id) : handleJoin(item)}
            disabled={isJoined || isFull || isSending}
          >
            <Text style={styles.buttonText}>
              {isSending ? '⏳ กำลังส่งคำขอ...' : isJoined ? '✅ เข้าร่วมแล้ว' : isFull ? '❌ กิจกรรมเต็ม' : isPending ? '🚫 ยกเลิกคำขอ' : '🤝 ขอเข้าร่วมกิจกรรม'}
            </Text>
          </TouchableOpacity>
        )}

        {/* ข้อความสำหรับกิจกรรมที่ผ่านแล้ว */}
        {activityStatus.isPast && (
          <View style={styles.pastActivityBanner}>
            <Text style={styles.pastActivityBannerText}>
              กิจกรรมนี้จบไปแล้ว
            </Text>
          </View>
        )}

        {isJoined && chatMap[item.id] && !activityStatus.isPast && (
          <TouchableOpacity
            style={[styles.chatButton, { marginTop: 10 }]}
            onPress={() =>
              navigation.navigate('GroupChatScreen', {
                currentUser: user,
                group: {
                  id: chatMap[item.id],
                  activity_id: item.id,
                  name: item.title,
                  created_by: item.created_by,
                },
              })
            }
          >
            <Text style={styles.chatButtonText}>💬 ไปที่แชทกลุ่ม</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerContainer}>
        <Text style={styles.header}>🎉 กิจกรรมทั้งหมด</Text>
        <Text style={styles.subHeader}>ค้นหาเพื่อนใหม่และกิจกรรมสนุกๆ</Text>
        
        {/* Search Input */}
        <TextInput
          style={styles.searchInput}
          placeholder="🔍 ค้นหากิจกรรม, หมวดหมู่ หรือสถานที่..."
          placeholderTextColor="#B0B0B0"
          value={searchQuery}
          onChangeText={handleSearchChange}
        />
      </View>

      {/* Category Filter */}
      <View style={styles.categoryFilterContainer}>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScrollContent}
        >
          {categories.map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[
                styles.categoryFilterButton,
                selectedCategory === cat && styles.categoryFilterButtonActive
              ]}
              onPress={() => handleCategorySelect(cat)}
            >
              <Text style={[
                styles.categoryFilterText,
                selectedCategory === cat && styles.categoryFilterTextActive
              ]}>
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Results Count */}
      {!loading && (
        <View style={styles.resultsContainer}>
          <Text style={styles.resultsText}>
            พบ {filteredActivities.length} กิจกรรม
            {selectedCategory !== 'ทั้งหมด' && ` ในหมวด "${selectedCategory}"`}
          </Text>
        </View>
      )}

      {/* Content */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#E94560"/>
          <Text style={styles.loadingText}>กำลังโหลดกิจกรรม...</Text>
        </View>
      ) : filteredActivities.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>🔍</Text>
          <Text style={styles.emptyText}>
            {searchQuery || selectedCategory !== 'ทั้งหมด' 
              ? 'ไม่พบกิจกรรมที่ค้นหา' 
              : 'ยังไม่มีกิจกรรมในขณะนี้'}
          </Text>
          <Text style={styles.emptySubText}>
            {searchQuery || selectedCategory !== 'ทั้งหมด'
              ? 'ลองค้นหาด้วยคำอื่นหรือเปลี่ยนหมวดหมู่'
              : 'ลองสร้างกิจกรรมใหม่สิ!'}
          </Text>
        </View>
      ) : (
        <FlatList 
          data={filteredActivities} 
          keyExtractor={(item)=>item.id} 
          renderItem={renderItem} 
          contentContainerStyle={styles.listContent} 
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Participants Modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalBackground}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>👥 รายชื่อผู้เข้าร่วม</Text>
              <Text style={styles.modalCount}>({selectedParticipants.length} คน)</Text>
            </View>
            
            <ScrollView style={styles.modalScroll}>
              {selectedParticipants.length === 0 ? (
                <Text style={styles.modalEmptyText}>ยังไม่มีผู้เข้าร่วม</Text>
              ) : (
                selectedParticipants.map((id) => (
                  <TouchableOpacity
                    key={id}
                    style={styles.modalItem}
                    onPress={async () => {
                      try {
                        const { data: userData, error } = await supabase
                          .from('users')
                          .select('*')
                          .eq('id', id)
                          .single();
                        if (error) throw error;

                        navigation.navigate('ProfileScreen', {
                          user: userData,
                          currentUser: user,
                        });

                        setModalVisible(false);
                      } catch (err) {
                        Alert.alert('❌ ไม่สามารถโหลดโปรไฟล์ได้', err.message);
                      }
                    }}
                  >
                    <View style={styles.modalAvatar}>
                      <Text style={styles.modalAvatarText}>
                        {(nameMap[id] || '?').charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.modalName}>{nameMap[id] || 'ไม่พบชื่อ'}</Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>

            <TouchableOpacity 
              style={styles.closeButton} 
              onPress={()=>setModalVisible(false)}
            >
              <Text style={styles.closeButtonText}>ปิด</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF5F7' },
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
    elevation: 5 
  },
  header: { fontSize: 32, fontWeight: 'bold', color: '#E94560', marginBottom: 4 },
  subHeader: { fontSize: 16, color: '#757575', fontWeight: '400', marginBottom: 12 },
  searchInput: { 
    backgroundColor: '#FFF5F7', 
    borderColor: '#FFE5E9', 
    borderWidth: 1, 
    borderRadius: 12, 
    paddingHorizontal: 14, 
    paddingVertical: 12, 
    fontSize: 16, 
    color: '#424242' 
  },
  categoryFilterContainer: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#FFE5E9',
  },
  categoryScrollContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  categoryFilterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFF5F7',
    borderWidth: 2,
    borderColor: '#FFE5E9',
    marginRight: 8,
  },
  categoryFilterButtonActive: {
    backgroundColor: '#E94560',
    borderColor: '#E94560',
  },
  categoryFilterText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#757575',
  },
  categoryFilterTextActive: {
    color: '#FFFFFF',
  },
  resultsContainer: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  resultsText: {
    fontSize: 14,
    color: '#757575',
    fontWeight: '500',
  },
  listContent: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 30 },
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
    overflow: 'hidden' 
  },
  categoryBadge: { 
    position: 'absolute', 
    top: 0, 
    right: 0, 
    paddingHorizontal: 16, 
    paddingVertical: 8, 
    borderBottomLeftRadius: 15, 
    borderTopRightRadius: 20 
  },
  categoryText: { color: '#FFFFFF', fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase' },
  title: { fontSize: 22, fontWeight: 'bold', color: '#E94560', marginBottom: 16, marginRight: 80 },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  icon: { fontSize: 18, marginRight: 10, width: 24 },
  infoText: { fontSize: 15, color: '#424242', flex: 1 },
  participantsContainer: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    marginTop: 12, 
    marginBottom: 8 
  },
  participantsText: { fontSize: 16, fontWeight: 'bold', color: '#E94560', flex: 1, marginLeft: -14 },
  viewParticipantsText: { color: '#E94560', fontSize: 13, fontWeight: '600' },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginBottom: 12,
  },
  statusBadgeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  pastActivityCard: {
    opacity: 0.7,
  },
  pastActivityTitle: {
    color: '#999',
  },
  pastActivityBanner: {
    backgroundColor: '#F5F5F5',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  pastActivityBannerText: {
    color: '#999',
    fontSize: 15,
    fontWeight: '600',
  },
  joinButton: { backgroundColor: '#FFB6B9', padding: 16, borderRadius: 14, alignItems: 'center' },
  joinedButton: { backgroundColor: '#FFB3BA' },
  disabledButton: { backgroundColor: '#D3D3D3' },
  pendingButton: { backgroundColor: '#E94560' },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
  chatButton: { backgroundColor: '#E94560', padding: 14, borderRadius: 14, alignItems: 'center' },
  chatButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 16, fontSize: 16, color: '#757575' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40 },
  emptyIcon: { fontSize: 80, marginBottom: 20 },
  emptyText: { fontSize: 20, fontWeight: 'bold', color: '#E94560', marginBottom: 8, textAlign: 'center' },
  emptySubText: { fontSize: 16, color: '#757575', textAlign: 'center' },
  modalBackground: { 
    flex: 1, 
    backgroundColor: 'rgba(0, 0, 0, 0.6)', 
    justifyContent: 'center', 
    alignItems: 'center', 
    paddingHorizontal: 20 
  },
  modalCard: { 
    backgroundColor: '#FFFFFF', 
    borderRadius: 24, 
    padding: 24, 
    width: '100%', 
    maxWidth: 400, 
    maxHeight: '70%' 
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 22, fontWeight: 'bold', color: '#E94560' },
  modalCount: { fontSize: 16, color: '#757575', marginLeft: 8 },
  modalScroll: { maxHeight: 300 },
  modalItem: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingVertical: 12, 
    borderBottomWidth: 1, 
    borderBottomColor: '#FFE5E9' 
  },
  modalAvatar: { 
    width: 40, 
    height: 40, 
    borderRadius: 20, 
    backgroundColor: '#FFB6B9', 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginRight: 12 
  },
  modalAvatarText: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' },
  modalName: { fontSize: 16, color: '#424242', fontWeight: '500' },
  modalEmptyText: { fontSize: 16, color: '#757575', textAlign: 'center', paddingVertical: 40 },
  closeButton: { 
    marginTop: 20, 
    backgroundColor: '#E94560', 
    padding: 16, 
    borderRadius: 14, 
    alignItems: 'center' 
  },
  closeButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
});