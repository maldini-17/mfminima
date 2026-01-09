import React from 'react';
import { Marker, Callout } from 'react-native-maps';
import { View, Text, Image, StyleSheet } from 'react-native';

function getDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default function FriendMarker({ location, userLocation, currentUserId }) {
  if (!location || typeof location.latitude !== 'number' || typeof location.longitude !== 'number')
    return null;

  const lat = parseFloat(location.latitude);
  const lon = parseFloat(location.longitude);
  const isSelf = location.user_id === currentUserId;

  // ระยะทาง
  let distanceText = '';
  if (userLocation && !isSelf) {
    const distance = getDistanceKm(userLocation.latitude, userLocation.longitude, lat, lon);
    if (distance < 1) {
      distanceText = `${(distance * 1000).toFixed(0)} ม.`;
    } else {
      distanceText = `${distance.toFixed(2)} กม.`;
    }
  }

  // เวลาอัปเดต
  const updatedText = location.updated_at
    ? new Date(location.updated_at).toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit'
      })
    : '-';

  const titleText = isSelf ? 'คุณ' : location.username || 'ไม่ทราบชื่อ';
  const avatar = location.avatar_url || null;

  // สีตามสถานะ
  const markerColor = isSelf ? '#4A90E2' : '#E94560';
  const bgColor = isSelf ? '#E3F2FD' : '#FFF5F7';

  return (
    <Marker coordinate={{ latitude: lat, longitude: lon }}>
      {/* Marker Display */}
      <View style={styles.markerContainer}>
        {/* Pulse Animation Circle */}
        <View style={[styles.pulseOuter, { backgroundColor: markerColor }]} />
        
        {/* Avatar with Border */}
        <View style={[styles.avatarWrapper, { borderColor: markerColor }]}>
          {avatar ? (
            <Image source={{ uri: avatar }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatarPlaceholder, { backgroundColor: bgColor }]}>
              <Text style={styles.avatarPlaceholderText}>
                {isSelf ? '📍' : '👤'}
              </Text>
            </View>
          )}
        </View>

        {/* Name Label */}
        <View style={[styles.nameLabel, { backgroundColor: markerColor }]}>
          <Text style={styles.nameText}>{titleText}</Text>
        </View>
      </View>

      {/* Callout Popup */}
      <Callout tooltip>
        <View style={styles.calloutContainer}>
          <View style={styles.calloutCard}>
            {/* Header */}
            <View style={styles.calloutHeader}>
              {avatar ? (
                <Image source={{ uri: avatar }} style={styles.calloutAvatar} />
              ) : (
                <View style={[styles.calloutAvatarPlaceholder, { backgroundColor: bgColor }]}>
                  <Text style={styles.calloutAvatarText}>
                    {isSelf ? '📍' : '👤'}
                  </Text>
                </View>
              )}
              <View style={styles.calloutHeaderText}>
                <Text style={styles.calloutName}>{titleText}</Text>
                {isSelf && (
                  <View style={styles.selfBadge}>
                    <Text style={styles.selfBadgeText}>ตำแหน่งของคุณ</Text>
                  </View>
                )}
              </View>
            </View>

            {/* Info Section */}
            <View style={styles.calloutInfo}>
              <View style={styles.infoRow}>
                <Text style={styles.infoIcon}>🕐</Text>
                <Text style={styles.infoLabel}>อัปเดต:</Text>
                <Text style={styles.infoValue}>{updatedText}</Text>
              </View>

              {distanceText && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoIcon}>📏</Text>
                  <Text style={styles.infoLabel}>ระยะห่าง:</Text>
                  <Text style={styles.infoValue}>{distanceText}</Text>
                </View>
              )}
            </View>

            {/* Status Indicator */}
            <View style={styles.statusBar}>
              <View style={[styles.statusDot, { backgroundColor: markerColor }]} />
              <Text style={styles.statusText}>
                {isSelf ? 'กำลังแชร์ตำแหน่ง' : 'ออนไลน์'}
              </Text>
            </View>
          </View>  

          {/* Callout Arrow */}
          <View style={styles.calloutArrow} />
        </View>
      </Callout>
    </Marker>
  );
}

const styles = StyleSheet.create({
  markerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseOuter: {
    position: 'absolute',
    width: 70,
    height: 70,
    borderRadius: 35,
    opacity: 0.2,
  },
  avatarWrapper: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 3,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  avatarPlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarPlaceholderText: {
    fontSize: 24,
  },
  nameLabel: {
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  nameText: {
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  calloutContainer: {
    alignItems: 'center',
  },
  calloutCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    width: 240,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#FFE5E9',
  },
  calloutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#FFE5E9',
  },
  calloutAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
    borderWidth: 2,
    borderColor: '#FFE5E9',
  },
  calloutAvatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFE5E9',
  },
  calloutAvatarText: {
    fontSize: 24,
  },
  calloutHeaderText: {
    flex: 1,
  },
  calloutName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#424242',
    marginBottom: 4,
  },
  selfBadge: {
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  selfBadgeText: {
    fontSize: 11,
    color: '#4A90E2',
    fontWeight: '600',
  },
  calloutInfo: {
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  infoIcon: {
    fontSize: 16,
    marginRight: 8,
    width: 20,
  },
  infoLabel: {
    fontSize: 14,
    color: '#757575',
    marginRight: 4,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    color: '#424242',
    fontWeight: '600',
    flex: 1,
  },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF5F7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    color: '#757575',
    fontWeight: '500',
  },
  calloutArrow: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderTopWidth: 10,
    borderRightWidth: 10,
    borderBottomWidth: 0,
    borderLeftWidth: 10,
    borderTopColor: '#FFFFFF',
    borderRightColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: 'transparent',
    marginTop: -1,
  },
});