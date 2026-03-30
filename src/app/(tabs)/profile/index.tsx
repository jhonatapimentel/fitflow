import React, { useMemo, useState, useCallback } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as ImagePicker from 'expo-image-picker';
import { useAuthStore } from '../../../stores/authStore';
import { useBadgeStore, BADGES } from '../../../stores/badgeStore';
import { getDatabase } from '../../../db/database';
import { ColorScheme, fonts, shadows, borderRadius } from '../../../theme';
import { useAppColors } from '../../../theme/ThemeContext';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const updateProfilePhoto = useAuthStore((s) => s.updateProfilePhoto);
  const earnedIds = useBadgeStore((s) => s.earnedIds);
  const evaluate = useBadgeStore((s) => s.evaluate);
  const { colors: c } = useAppColors();
  const styles = useMemo(() => createStyles(c), [c]);

  const [streak, setStreak] = useState(0);
  const [workoutCount, setWorkoutCount] = useState(0);

  const loadStats = useCallback(async () => {
    if (!user) return;
    try {
      const db = await getDatabase();

      // Current streak (consecutive days ending today or yesterday)
      const days = await db.getAllAsync<{ date: string }>(
        'SELECT DISTINCT date FROM day_entries WHERE user_id = ? ORDER BY date DESC',
        [user.id],
      );
      let currentStreak = 0;
      const today = new Date();
      today.setHours(12, 0, 0, 0);
      for (let i = 0; i < days.length; i++) {
        const d = new Date(days[i].date + 'T12:00:00');
        const expected = new Date(today);
        expected.setDate(expected.getDate() - i);
        const diff = Math.abs(
          Math.round((expected.getTime() - d.getTime()) / (1000 * 60 * 60 * 24)),
        );
        if (diff <= 0) {
          currentStreak++;
        } else {
          break;
        }
      }
      setStreak(currentStreak);

      // Total workout exercises
      const exCount = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) as c FROM entry_items ei
         JOIN day_entries de ON ei.entry_id = de.id
         WHERE de.user_id = ? AND ei.kind = 'exercise'`,
        [user.id],
      );
      setWorkoutCount(exCount?.c ?? 0);
    } catch (e) {
      console.error('Profile stats error:', e);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadStats();
      if (user) evaluate(user.id);
    }, [loadStats, user, evaluate]),
  );

  // Show user-selected favorites, or fall back to first 3 earned
  const favoriteBadges = useMemo(() => {
    if (user?.favoriteBadges && user.favoriteBadges.length > 0) {
      return BADGES.filter((b) => user.favoriteBadges!.includes(b.id));
    }
    return BADGES.filter((b) => earnedIds.includes(b.id)).slice(0, 3);
  }, [earnedIds, user?.favoriteBadges]);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      await updateProfilePhoto(result.assets[0].uri);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/');
  };

  return (
    <View style={styles.container}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Text style={styles.topBarTitle}>{t('profile.title')}</Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* User Header */}
        <View style={styles.userHeader}>
          <View style={styles.avatarWrapper}>
            <View style={styles.avatarRing} />
            {user?.profilePhoto ? (
              <Image source={{ uri: user.profilePhoto }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarCircle}>
                <MaterialCommunityIcons name="account" size={52} color={c.primaryLight} />
              </View>
            )}
            <TouchableOpacity
              style={styles.editBtn}
              activeOpacity={0.8}
              onPress={pickImage}
            >
              <MaterialCommunityIcons name="pencil" size={14} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.userInfo}>
            <Text style={styles.userName}>{user?.name ?? ''}</Text>
            <Text style={styles.favLabel}>
              {t('profile.favorite_badges').toUpperCase()}
            </Text>
            <View style={styles.badgeRow}>
              {favoriteBadges.length > 0 ? (
                favoriteBadges.map((badge, i) => (
                  <View
                    key={badge.id}
                    style={[
                      styles.badgeCircle,
                      { backgroundColor: badge.color, marginLeft: i > 0 ? -8 : 0 },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={badge.icon as keyof typeof MaterialCommunityIcons.glyphMap}
                      size={18}
                      color="#FFFFFF"
                    />
                  </View>
                ))
              ) : (
                <View style={[styles.badgeCircle, { backgroundColor: c.surfaceVariant }]}>
                  <MaterialCommunityIcons name="trophy-outline" size={18} color={c.textSecondary} />
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Stats Bento Grid */}
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, shadows.sm]}>
            <Text style={styles.statLabel}>
              {t('profile.daily_streak').toUpperCase()}
            </Text>
            <View style={styles.statRow}>
              <Text style={[styles.statValue, { color: c.tertiary }]}>{streak}</Text>
              <Text style={styles.statUnit}>{t('profile.days')}</Text>
            </View>
          </View>
          <View style={[styles.statCard, shadows.sm]}>
            <Text style={styles.statLabel}>
              {t('profile.workouts').toUpperCase()}
            </Text>
            <View style={styles.statRow}>
              <Text style={[styles.statValue, { color: c.secondary }]}>{workoutCount}</Text>
              <Text style={styles.statUnit}>{t('profile.total')}</Text>
            </View>
          </View>
        </View>

        {/* Action List Card */}
        <View style={[styles.actionCard, shadows.sm]}>
          <TouchableOpacity
            style={styles.actionRow}
            activeOpacity={0.6}
            onPress={() => router.push('/(tabs)/profile/plans')}
          >
            <View style={[styles.actionIcon, { backgroundColor: c.primary + '0D' }]}>
              <MaterialCommunityIcons name="file-document-outline" size={22} color={c.primary} />
            </View>
            <Text style={styles.actionLabel}>{t('profile.my_plans')}</Text>
            <MaterialCommunityIcons name="chevron-right" size={22} color={c.outlineVariant} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionRow}
            activeOpacity={0.6}
            onPress={() => router.push('/(tabs)/profile/badges')}
          >
            <View style={[styles.actionIcon, { backgroundColor: c.secondary + '0D' }]}>
              <MaterialCommunityIcons name="medal-outline" size={22} color={c.secondary} />
            </View>
            <Text style={styles.actionLabel}>{t('profile.my_badges')}</Text>
            <MaterialCommunityIcons name="chevron-right" size={22} color={c.outlineVariant} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionRow}
            activeOpacity={0.6}
            onPress={() => router.push('/settings')}
          >
            <View style={[styles.actionIcon, { backgroundColor: c.textSecondary + '0D' }]}>
              <MaterialCommunityIcons name="cog" size={22} color={c.textSecondary} />
            </View>
            <Text style={styles.actionLabel}>{t('profile.settings')}</Text>
            <MaterialCommunityIcons name="chevron-right" size={22} color={c.outlineVariant} />
          </TouchableOpacity>
        </View>

        {/* Premium Promo Card */}
        <View style={[styles.promoCard, shadows.md]}>
          <View style={styles.promoContent}>
            <Text style={styles.promoTitle}>{t('profile.upgrade_title')}</Text>
            <Text style={styles.promoDesc}>{t('profile.upgrade_desc')}</Text>
            <TouchableOpacity style={styles.promoBtn} activeOpacity={0.8}>
              <Text style={styles.promoBtnText}>
                {t('profile.explore_pro').toUpperCase()}
              </Text>
            </TouchableOpacity>
          </View>
          <View style={styles.promoIconBg}>
            <MaterialCommunityIcons name="star" size={100} color={c.primaryLight} />
          </View>
        </View>

        {/* Logout */}
        <View style={styles.logoutWrapper}>
          <TouchableOpacity
            style={styles.logoutBtn}
            activeOpacity={0.7}
            onPress={handleLogout}
          >
            <MaterialCommunityIcons name="logout" size={18} color={c.textSecondary} />
            <Text style={styles.logoutText}>{t('profile.logout')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

function createStyles(c: ColorScheme) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },

    // Top Bar
    topBar: {
      paddingTop: 52,
      paddingBottom: 12,
      paddingHorizontal: 24,
      backgroundColor: c.background,
      alignItems: 'center',
    },
    topBarTitle: {
      fontFamily: fonts.headline,
      fontSize: 18,
      color: c.primary,
      letterSpacing: -0.3,
    },

    // Scroll
    scrollView: { flex: 1 },
    scrollContent: { paddingHorizontal: 24, paddingBottom: 40 },

    // User Header
    userHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 20,
      marginBottom: 32,
    },
    avatarWrapper: {
      position: 'relative',
    },
    avatarRing: {
      position: 'absolute',
      top: -8,
      left: -8,
      right: -8,
      bottom: -8,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.primary + '1A',
    },
    avatarCircle: {
      width: 108,
      height: 108,
      borderRadius: 54,
      backgroundColor: c.primaryContainer + '30',
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarImage: {
      width: 108,
      height: 108,
      borderRadius: 54,
    },
    editBtn: {
      position: 'absolute',
      bottom: 0,
      right: 0,
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: c.secondary,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 3,
      borderColor: c.background,
    },
    userInfo: {
      flex: 1,
      gap: 4,
    },
    userName: {
      fontFamily: fonts.headlineExtraBold,
      fontSize: 24,
      color: c.primary,
      letterSpacing: -0.5,
      marginBottom: 4,
    },
    favLabel: {
      fontFamily: fonts.labelBold,
      fontSize: 10,
      color: c.textSecondary,
      letterSpacing: 1.5,
    },
    badgeRow: {
      flexDirection: 'row',
      marginTop: 6,
    },
    badgeCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: c.background,
    },

    // Stats Grid
    statsGrid: {
      flexDirection: 'row',
      gap: 16,
      marginBottom: 24,
    },
    statCard: {
      flex: 1,
      backgroundColor: c.surface,
      padding: 20,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: c.outlineVariant + '26',
    },
    statLabel: {
      fontFamily: fonts.labelBold,
      fontSize: 10,
      color: c.textSecondary,
      letterSpacing: 1.5,
      marginBottom: 8,
    },
    statRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 4,
    },
    statValue: {
      fontFamily: fonts.headlineExtraBold,
      fontSize: 28,
    },
    statUnit: {
      fontFamily: fonts.bodyMedium,
      fontSize: 13,
      color: c.textSecondary,
    },

    // Action Card
    actionCard: {
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
      overflow: 'hidden',
      marginBottom: 16,
      borderWidth: 1,
      borderColor: c.outlineVariant + '1A',
      padding: 8,
    },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 14,
      paddingHorizontal: 14,
      borderRadius: borderRadius.sm,
      gap: 14,
    },
    actionIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionLabel: {
      flex: 1,
      fontFamily: fonts.headline,
      fontSize: 16,
      color: c.text,
    },

    // Promo Card
    promoCard: {
      backgroundColor: c.primaryContainer,
      borderRadius: borderRadius.md,
      padding: 24,
      marginBottom: 16,
      overflow: 'hidden',
      position: 'relative',
    },
    promoContent: {
      position: 'relative',
      zIndex: 1,
    },
    promoTitle: {
      fontFamily: fonts.headlineExtraBold,
      fontSize: 20,
      color: '#9BD7F7',
      marginBottom: 8,
    },
    promoDesc: {
      fontFamily: fonts.body,
      fontSize: 14,
      color: '#9BD7F7',
      opacity: 0.9,
      marginBottom: 16,
      maxWidth: 200,
    },
    promoBtn: {
      backgroundColor: '#FFFFFF',
      paddingVertical: 10,
      paddingHorizontal: 20,
      borderRadius: borderRadius.full,
      alignSelf: 'flex-start',
    },
    promoBtnText: {
      fontFamily: fonts.headline,
      fontSize: 12,
      color: c.primary,
      letterSpacing: 0.8,
    },
    promoIconBg: {
      position: 'absolute',
      right: -16,
      bottom: -16,
      opacity: 0.2,
    },

    // Logout
    logoutWrapper: {
      paddingTop: 24,
      paddingBottom: 24,
      alignItems: 'center',
    },
    logoutBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 12,
      paddingHorizontal: 32,
      borderRadius: borderRadius.full,
      borderWidth: 1,
      borderColor: c.outlineVariant,
    },
    logoutText: {
      fontFamily: fonts.headline,
      fontSize: 15,
      color: c.textSecondary,
    },
  });
}
