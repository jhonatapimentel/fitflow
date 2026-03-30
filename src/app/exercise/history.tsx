import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { View, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { Text, IconButton } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useLocalSearchParams, useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useAuthStore } from '../../stores/authStore';
import { getExerciseHistory } from '../../db/database';
import { ColorScheme, fonts, shadows, borderRadius } from '../../theme';
import { useAppColors } from '../../theme/ThemeContext';
import { GradientView } from '../../components/GradientView';
import type { ExerciseSet, ExerciseHistory as ExerciseHistoryType } from '../../types';

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString(undefined, { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

export default function ExerciseHistoryScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { name } = useLocalSearchParams<{ name: string }>();
  const { user } = useAuthStore();
  const { colors: c } = useAppColors();
  const styles = useMemo(() => createStyles(c), [c]);

  const [history, setHistory] = useState<ExerciseHistoryType[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFullHistory = useCallback(async () => {
    if (!user?.id || !name) return;
    try {
      const raw = await getExerciseHistory(name, user.id, 9999);
      const mapped: ExerciseHistoryType[] = raw.map((h: any) => {
        const sets: ExerciseSet[] = (h.sets || []).map((s: any) => ({
          id: s.id,
          entryItemId: s.entry_item_id,
          setNumber: s.set_number,
          reps: s.reps,
          weight: s.weight,
          completed: !!s.completed,
          completedAt: s.completed_at,
        }));
        const totalVolume = sets.reduce((sum, s) => sum + s.reps * s.weight, 0);
        return {
          entryItemId: h.id,
          exerciseName: h.name,
          date: h.date,
          notes: h.notes,
          sets,
          totalVolume,
        };
      });
      setHistory(mapped);
    } catch (error) {
      console.error('Load full history error:', error);
    } finally {
      setLoading(false);
    }
  }, [user?.id, name]);

  useEffect(() => {
    loadFullHistory();
  }, [loadFullHistory]);

  return (
    <View style={styles.container}>
      <GradientView
        colors={[c.primaryDark, c.primaryLight]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerRow}>
          <IconButton
            icon="arrow-left"
            iconColor="#FFFFFF"
            size={24}
            onPress={() => router.back()}
          />
          <View style={styles.headerTextContainer}>
            <Text style={styles.headerTitle}>{t('execution.fullHistory')}</Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>{name}</Text>
          </View>
        </View>
      </GradientView>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={c.primary} />
        </View>
      ) : history.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons name="history" size={48} color={c.textSecondary} />
          <Text style={styles.emptyText}>{t('execution.noHistory')}</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.countLabel}>
            {history.length} {history.length === 1 ? t('execution.record') : t('execution.records')}
          </Text>
          {history.map((h) => (
            <View key={`${h.entryItemId}-${h.date}`} style={[styles.historyCard, shadows.sm]}>
              <View style={styles.cardHeader}>
                <View style={styles.dateContainer}>
                  <MaterialCommunityIcons name="calendar" size={16} color={c.primary} />
                  <Text style={styles.dateText}>{formatDate(h.date)}</Text>
                </View>
                <Text style={styles.volumeText}>
                  {h.totalVolume.toLocaleString()} {t('execution.kg')}
                </Text>
              </View>
              <View style={styles.setsRow}>
                {h.sets.map((s) => (
                  <View key={s.id} style={styles.setChip}>
                    <Text style={styles.setChipText}>
                      {s.reps}x{s.weight}kg
                    </Text>
                  </View>
                ))}
              </View>
              {h.notes ? (
                <Text style={styles.notesText} numberOfLines={2}>{h.notes}</Text>
              ) : null}
            </View>
          ))}
        </ScrollView>
      )}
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
      paddingTop: 48,
      paddingBottom: 16,
      paddingHorizontal: 8,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    headerTextContainer: {
      flex: 1,
      marginRight: 48,
    },
    headerTitle: {
      color: '#FFFFFF',
      fontFamily: fonts.headlineExtraBold,
      fontSize: 20,
      letterSpacing: 0.3,
    },
    headerSubtitle: {
      color: 'rgba(255,255,255,0.8)',
      fontFamily: fonts.body,
      fontSize: 14,
      marginTop: 2,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    emptyContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      gap: 12,
    },
    emptyText: {
      color: c.textSecondary,
      fontFamily: fonts.body,
      fontSize: 15,
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      padding: 20,
      paddingBottom: 40,
    },
    countLabel: {
      fontFamily: fonts.labelBold,
      fontSize: 12,
      letterSpacing: 1,
      color: c.textSecondary,
      textTransform: 'uppercase',
      marginBottom: 12,
    },
    historyCard: {
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
      padding: 16,
      marginBottom: 12,
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    dateContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    dateText: {
      fontFamily: fonts.bodySemiBold,
      fontSize: 14,
      color: c.text,
    },
    volumeText: {
      fontFamily: fonts.labelBold,
      fontSize: 13,
      color: c.primary,
    },
    setsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    setChip: {
      backgroundColor: c.surfaceVariant,
      borderRadius: borderRadius.sm,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    setChipText: {
      fontFamily: fonts.label,
      fontSize: 12,
      color: c.text,
    },
    notesText: {
      fontFamily: fonts.body,
      fontSize: 12,
      color: c.textSecondary,
      marginTop: 8,
      fontStyle: 'italic',
    },
  });
}
