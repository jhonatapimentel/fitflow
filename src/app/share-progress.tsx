import React, { useRef, useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Alert,
  Platform,
  Linking,
} from 'react-native';
import { Text, IconButton } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import ViewShot from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';

import { useDailyTrackingStore } from '../stores/dailyTrackingStore';
import { useEntryStore } from '../stores/entryStore';
import { ColorScheme, fonts, borderRadius, shadows } from '../theme';
import { useAppColors } from '../theme/ThemeContext';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type CardStyle = 'glass' | 'dark' | 'classic';

// ---------------------------------------------------------------------------
// Share Card Component
// ---------------------------------------------------------------------------

function ShareCard({
  style,
  kcalConsumed,
  kcalBurned,
  workoutCount,
  isPt,
  t,
}: {
  style: CardStyle;
  kcalConsumed: number;
  kcalBurned: number;
  workoutCount: number;
  isPt: boolean;
  t: (key: string) => string;
}) {
  const isGlass = style === 'glass';
  const isDark = style === 'dark';
  const isClassic = style === 'classic';

  const cardBg = isDark
    ? '#0A0A0A'
    : isClassic
    ? '#FFFFFF'
    : '#F0F5F8';

  const textColor = isDark ? '#FFFFFF' : '#191C1E';
  const labelColor = isDark ? 'rgba(255,255,255,0.45)' : 'rgba(25,28,30,0.5)';
  const brandColor = isDark ? '#FFFFFF' : '#00475E';
  const unitColor = isDark ? 'rgba(255,255,255,0.3)' : 'rgba(25,28,30,0.4)';

  const barColors = {
    green: isDark ? '#90D792' : '#286B33',
    orange: isDark ? '#FFB59E' : '#772507',
    blue: isDark ? '#92CFEE' : '#00475E',
  };

  const cardBorder = isDark
    ? { borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }
    : isGlass
    ? { borderWidth: 1, borderColor: 'rgba(0,71,94,0.08)' }
    : { borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' };

  return (
    <View
      style={[
        shareStyles.card,
        { backgroundColor: cardBg },
        cardBorder,
      ]}
    >
      {/* Header */}
      <View style={shareStyles.cardHeader}>
        <Text
          style={[
            shareStyles.cardLabel,
            { color: labelColor },
          ]}
        >
          {t('share.dailySummary')}
        </Text>
        <Text
          style={[
            shareStyles.cardBrand,
            { color: brandColor },
          ]}
        >
          FITFLOW
        </Text>
      </View>

      {/* Metrics - horizontal */}
      <View style={shareStyles.cardMetrics}>
        <View style={shareStyles.cardMetricCol}>
          <View style={[shareStyles.cardBar, { backgroundColor: barColors.green }]} />
          <Text style={[shareStyles.cardMetricValue, { color: textColor }]}>
            {kcalConsumed.toLocaleString()}
          </Text>
          <Text style={[shareStyles.cardMetricLabel, { color: labelColor }]}>
            {t('share.kcalConsumed')}
          </Text>
        </View>

        <View style={shareStyles.cardMetricCol}>
          <View style={[shareStyles.cardBar, { backgroundColor: barColors.orange }]} />
          <Text style={[shareStyles.cardMetricValue, { color: textColor }]}>
            {kcalBurned.toLocaleString()}
          </Text>
          <Text style={[shareStyles.cardMetricLabel, { color: labelColor }]}>
            {t('share.kcalBurned')}
          </Text>
        </View>

        <View style={shareStyles.cardMetricCol}>
          <View style={[shareStyles.cardBar, { backgroundColor: barColors.blue }]} />
          <Text style={[shareStyles.cardMetricValue, { color: textColor }]}>
            {workoutCount}
          </Text>
          <Text style={[shareStyles.cardMetricLabel, { color: labelColor }]}>
            {t('share.workouts')}
          </Text>
        </View>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main Screen
// ---------------------------------------------------------------------------

export default function ShareProgressScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { colors: c, isDark } = useAppColors();
  const viewShotRef = useRef<ViewShot>(null);

  const isPt = i18n.language?.startsWith('pt');

  const { todayCaloriesBurned, todayCaloriesConsumed } = useDailyTrackingStore();
  const { todayItems } = useEntryStore();

  const workoutCount = useMemo(
    () => todayItems.filter((item) => item.kind === 'exercise' && !!item.confirmedAt).length,
    [todayItems],
  );

  const [selectedStyle, setSelectedStyle] = useState<CardStyle>('glass');

  const styles = useMemo(() => createStyles(c, isDark), [c, isDark]);

  // -----------------------------------------------------------------------
  // Capture helper
  // -----------------------------------------------------------------------

  const captureCard = async (): Promise<string | null> => {
    if (!viewShotRef.current?.capture) return null;
    return viewShotRef.current.capture();
  };

  // -----------------------------------------------------------------------
  // Instagram Stories — sends as sticker on top of camera
  // -----------------------------------------------------------------------

  const handleShareInstagram = async () => {
    try {
      const uri = await captureCard();
      if (!uri) return;

      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      if (Platform.OS === 'android') {
        // Android: Use intent to open Instagram Stories with sticker
        const intentUri =
          `intent://share#Intent;` +
          `package=com.instagram.android;` +
          `action=com.instagram.share.ADD_TO_STORY;` +
          `S.interactive_asset_uri=${uri};` +
          `S.content_url=https://fitflow.app;` +
          `end`;

        // Fallback: try the content:// share approach via native share
        const canOpen = await Linking.canOpenURL('instagram://story-camera');
        if (canOpen) {
          // On Android we use the share sheet targeting Instagram
          await Sharing.shareAsync(uri, {
            mimeType: 'image/png',
            dialogTitle: 'Instagram Stories',
            UTI: 'com.instagram.sharedSticker.backgroundimage',
          });
        } else {
          Alert.alert(
            'Instagram',
            isPt
              ? 'Instagram não encontrado. Instale o app para compartilhar nos Stories.'
              : 'Instagram not found. Install the app to share to Stories.',
          );
        }
      } else {
        // iOS: Copy sticker to pasteboard and open Instagram Stories
        // The pasteboard approach requires native modules.
        // Fallback: share as image (user can then add to Stories manually)
        const canOpen = await Linking.canOpenURL('instagram-stories://share');
        if (canOpen) {
          // expo-linking can't set pasteboard, so we share as image
          // The user picks "Stories" from Instagram share options
          await Sharing.shareAsync(uri, {
            mimeType: 'image/png',
            dialogTitle: 'Instagram Stories',
          });
        } else {
          await Sharing.shareAsync(uri, {
            mimeType: 'image/png',
            dialogTitle: 'Instagram',
          });
        }
      }
    } catch (error) {
      console.error('Instagram share error:', error);
      // Fallback to generic share
      handleShareGeneric();
    }
  };

  // -----------------------------------------------------------------------
  // Generic share (WhatsApp, etc.)
  // -----------------------------------------------------------------------

  const handleShareGeneric = async () => {
    try {
      const uri = await captureCard();
      if (!uri) return;

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: t('share.title'),
        });
      } else {
        Alert.alert(isPt ? 'Compartilhamento indisponível' : 'Sharing not available');
      }
    } catch (error) {
      console.error('Share error:', error);
    }
  };

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------

  const styleOptions: { key: CardStyle; label: string }[] = [
    { key: 'glass', label: t('share.glass') },
    { key: 'dark', label: t('share.dark') },
    { key: 'classic', label: t('share.classic') },
  ];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <IconButton
          icon="arrow-left"
          size={24}
          iconColor={c.primary}
          onPress={() => router.back()}
        />
        <Text style={styles.headerTitle}>{t('share.title')}</Text>
        <IconButton
          icon="check"
          size={24}
          iconColor={c.primary}
          onPress={handleShareGeneric}
        />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Preview Card (captured) */}
        <ViewShot
          ref={viewShotRef}
          options={{ format: 'png', quality: 1, result: 'tmpfile' }}
          style={styles.viewShot}
        >
          <ShareCard
            style={selectedStyle}
            kcalConsumed={todayCaloriesConsumed}
            kcalBurned={todayCaloriesBurned}
            workoutCount={workoutCount}
            isPt={isPt}
            t={t}
          />
        </ViewShot>

        {/* Style Selector */}
        <Text style={styles.sectionTitle}>{t('share.selectStyle')}</Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.styleRow}
        >
          {styleOptions.map((opt) => {
            const isSelected = selectedStyle === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                style={[
                  styles.styleCard,
                  isSelected && styles.styleCardSelected,
                ]}
                activeOpacity={0.7}
                onPress={() => setSelectedStyle(opt.key)}
              >
                {/* Mini preview */}
                <View style={styles.miniPreview}>
                  <ShareCard
                    style={opt.key}
                    kcalConsumed={todayCaloriesConsumed}
                    kcalBurned={todayCaloriesBurned}
                    workoutCount={workoutCount}
                    isPt={isPt}
                    t={t}
                  />
                </View>
                <Text
                  style={[
                    styles.styleLabel,
                    isSelected && { color: c.primary, fontFamily: fonts.headline },
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Share Buttons */}
        <View style={styles.shareBtnRow}>
          <TouchableOpacity
            style={styles.instagramBtn}
            activeOpacity={0.8}
            onPress={handleShareInstagram}
          >
            <MaterialCommunityIcons name="instagram" size={20} color="#FFFFFF" />
            <Text style={styles.shareBtnText}>Stories</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.shareBtn}
            activeOpacity={0.8}
            onPress={handleShareGeneric}
          >
            <MaterialCommunityIcons name="share-variant" size={20} color="#FFFFFF" />
            <Text style={styles.shareBtnText}>{t('share.shareImage')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles for the share card (independent of theme)
// ---------------------------------------------------------------------------

const shareStyles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: 22,
    width: '100%',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  cardLabel: {
    fontFamily: fonts.labelBold,
    fontSize: 8,
    letterSpacing: 2.5,
    textTransform: 'uppercase',
  },
  cardBrand: {
    fontFamily: fonts.headlineExtraBold,
    fontSize: 18,
    letterSpacing: -0.5,
  },
  cardMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cardMetricCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  cardBar: {
    width: 28,
    height: 3,
    borderRadius: 2,
    marginBottom: 4,
  },
  cardMetricLabel: {
    fontFamily: fonts.labelBold,
    fontSize: 7,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  cardMetricValue: {
    fontFamily: fonts.headlineExtraBold,
    fontSize: 22,
    letterSpacing: -0.8,
  },
});

// ---------------------------------------------------------------------------
// Screen styles
// ---------------------------------------------------------------------------

function createStyles(c: ColorScheme, isDark: boolean) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingTop: 48,
      paddingHorizontal: 8,
      paddingBottom: 4,
      backgroundColor: c.background,
    },
    headerTitle: {
      fontFamily: fonts.headline,
      fontSize: 18,
      color: c.primary,
    },
    content: {
      padding: 20,
      paddingBottom: 40,
    },
    viewShot: {
      alignSelf: 'center',
      width: Dimensions.get('window').width - 48,
      marginBottom: 28,
    },
    sectionTitle: {
      fontFamily: fonts.headline,
      fontSize: 16,
      color: c.primary,
      marginBottom: 14,
      paddingHorizontal: 4,
    },
    styleRow: {
      gap: 12,
      paddingHorizontal: 4,
      paddingBottom: 8,
    },
    styleCard: {
      width: (Dimensions.get('window').width - 80) / 3,
      borderRadius: borderRadius.md,
      backgroundColor: c.surfaceContainerLow,
      overflow: 'hidden',
      borderWidth: 2,
      borderColor: 'transparent',
    },
    styleCardSelected: {
      borderColor: c.primary,
    },
    miniPreview: {
      transform: [{ scale: 0.32 }],
      width: Dimensions.get('window').width - 48,
      marginLeft: -((Dimensions.get('window').width - 48) * 0.34),
      marginTop: -((Dimensions.get('window').width - 48) * 0.28),
      marginBottom: -((Dimensions.get('window').width - 48) * 0.28),
      pointerEvents: 'none',
    },
    styleLabel: {
      fontFamily: fonts.bodySemiBold,
      fontSize: 12,
      color: c.textSecondary,
      textAlign: 'center',
      paddingVertical: 8,
    },
    shareBtnRow: {
      flexDirection: 'row',
      gap: 12,
      marginTop: 28,
    },
    instagramBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: '#E1306C',
      borderRadius: borderRadius.full,
      paddingVertical: 16,
      ...shadows.md,
    },
    shareBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: c.primary,
      borderRadius: borderRadius.full,
      paddingVertical: 16,
      ...shadows.md,
    },
    shareBtnText: {
      fontFamily: fonts.headline,
      fontSize: 16,
      color: '#FFFFFF',
    },
  });
}
