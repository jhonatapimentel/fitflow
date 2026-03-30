import React, { useCallback, useMemo, useState } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Text, IconButton } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { GradientView } from '../../../components/GradientView';
import { useAuthStore } from '../../../stores/authStore';
import { useBadgeStore, BADGES, BadgeDef } from '../../../stores/badgeStore';
import { ColorScheme, fonts, shadows, borderRadius } from '../../../theme';
import { useAppColors } from '../../../theme/ThemeContext';

const MAX_FAVORITES = 3;

export default function BadgesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const updateFavoriteBadges = useAuthStore((s) => s.updateFavoriteBadges);
  const { earnedIds, evaluate } = useBadgeStore();
  const { colors: c } = useAppColors();
  const styles = useMemo(() => createStyles(c), [c]);

  const [favorites, setFavorites] = useState<string[]>(user?.favoriteBadges ?? []);

  useFocusEffect(
    useCallback(() => {
      if (user?.id) evaluate(user.id);
      setFavorites(user?.favoriteBadges ?? []);
    }, [user?.id, user?.favoriteBadges])
  );

  const earnedSet = useMemo(() => new Set(earnedIds), [earnedIds]);
  const favSet = useMemo(() => new Set(favorites), [favorites]);
  const earned = BADGES.filter((b) => earnedSet.has(b.id));
  const locked = BADGES.filter((b) => !earnedSet.has(b.id));

  const toggleFavorite = async (badgeId: string) => {
    let next: string[];
    if (favSet.has(badgeId)) {
      next = favorites.filter((id) => id !== badgeId);
    } else {
      if (favorites.length >= MAX_FAVORITES) return;
      next = [...favorites, badgeId];
    }
    setFavorites(next);
    await updateFavoriteBadges(next);
  };

  const renderBadge = (badge: BadgeDef, unlocked: boolean) => {
    const isFav = favSet.has(badge.id);
    return (
      <TouchableOpacity
        key={badge.id}
        style={[
          styles.badgeCard,
          shadows.sm,
          !unlocked && styles.badgeCardLocked,
          isFav && { borderWidth: 2, borderColor: badge.color },
        ]}
        activeOpacity={unlocked ? 0.7 : 1}
        onPress={() => unlocked && toggleFavorite(badge.id)}
        disabled={!unlocked}
      >
        {isFav && (
          <View style={[styles.favBadge, { backgroundColor: badge.color }]}>
            <MaterialCommunityIcons name="star" size={10} color="#FFFFFF" />
          </View>
        )}
        <View
          style={[
            styles.badgeIcon,
            { backgroundColor: unlocked ? badge.color + '18' : c.surfaceVariant },
          ]}
        >
          <MaterialCommunityIcons
            name={badge.icon as any}
            size={28}
            color={unlocked ? badge.color : c.outlineVariant}
          />
        </View>
        <Text
          style={[styles.badgeTitle, !unlocked && styles.badgeTitleLocked]}
          numberOfLines={1}
        >
          {t(badge.titleKey)}
        </Text>
        <Text
          style={[styles.badgeDesc, !unlocked && styles.badgeDescLocked]}
          numberOfLines={2}
        >
          {t(badge.descKey)}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <GradientView
        colors={[c.primaryDark, c.primaryLight]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <IconButton
            icon="arrow-left"
            iconColor="#FFFFFF"
            size={24}
            onPress={() => router.back()}
            style={styles.backButton}
          />
          <Text style={styles.headerTitle}>{t('badges.title')}</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.headerStats}>
          <Text style={styles.headerCount}>
            {earned.length}/{BADGES.length}
          </Text>
          <Text style={styles.headerLabel}>
            {t('badges.unlocked')}
          </Text>
        </View>
      </GradientView>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hint for favorite selection */}
        <View style={styles.favHint}>
          <MaterialCommunityIcons name="star-outline" size={16} color={c.textSecondary} />
          <Text style={styles.favHintText}>{t('badges.select_favorites')}</Text>
        </View>

        {earned.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>{t('badges.earned')}</Text>
            <View style={styles.grid}>
              {earned.map((b) => renderBadge(b, true))}
            </View>
          </>
        )}

        {locked.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, earned.length > 0 && { marginTop: 24 }]}>
              {t('badges.locked')}
            </Text>
            <View style={styles.grid}>
              {locked.map((b) => renderBadge(b, false))}
            </View>
          </>
        )}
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
    header: {
      paddingTop: 52,
      paddingBottom: 20,
    },
    headerContent: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 4,
    },
    backButton: {
      margin: 0,
    },
    headerTitle: {
      fontFamily: fonts.headlineExtraBold,
      color: '#FFFFFF',
      fontSize: 20,
      letterSpacing: 0.3,
    },
    headerStats: {
      alignItems: 'center',
      marginTop: 12,
    },
    headerCount: {
      color: '#FFFFFF',
      fontFamily: fonts.headlineExtraBold,
      fontSize: 32,
    },
    headerLabel: {
      color: 'rgba(255,255,255,0.7)',
      fontFamily: fonts.body,
      fontSize: 14,
      marginTop: 2,
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      padding: 20,
      paddingBottom: 32,
    },
    favHint: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 16,
      paddingVertical: 8,
      paddingHorizontal: 12,
      backgroundColor: c.surfaceContainerLow,
      borderRadius: borderRadius.sm,
    },
    favHintText: {
      fontFamily: fonts.bodyMedium,
      fontSize: 13,
      color: c.textSecondary,
    },
    sectionTitle: {
      fontFamily: fonts.headline,
      fontSize: 16,
      color: c.text,
      marginBottom: 12,
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
    },
    badgeCard: {
      width: '47%',
      flexGrow: 1,
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
      padding: 14,
      alignItems: 'center',
      position: 'relative',
    },
    badgeCardLocked: {
      opacity: 0.5,
    },
    favBadge: {
      position: 'absolute',
      top: 8,
      right: 8,
      width: 20,
      height: 20,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeIcon: {
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 10,
    },
    badgeTitle: {
      fontFamily: fonts.headline,
      fontSize: 13,
      color: c.text,
      textAlign: 'center',
    },
    badgeTitleLocked: {
      color: c.textSecondary,
    },
    badgeDesc: {
      fontFamily: fonts.body,
      fontSize: 11,
      color: c.textSecondary,
      textAlign: 'center',
      marginTop: 4,
      lineHeight: 15,
    },
    badgeDescLocked: {
      color: c.outlineVariant,
    },
  });
}
