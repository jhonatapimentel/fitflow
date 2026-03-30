import React, { useEffect, useRef, useCallback, useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Vibration,
  TextInput,
  Pressable,
} from 'react-native';
import { Text, IconButton, Button, Menu } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useLocalSearchParams, useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useGroupExecutionStore } from '../../stores/groupExecutionStore';
import { useBodyStore } from '../../stores/bodyStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { NumericStepper } from '../../components/NumericStepper';
import { ColorScheme, shadows, borderRadius } from '../../theme';
import { useAppColors } from '../../theme/ThemeContext';
import { ExerciseSet } from '../../types';
import { IntensityLevel } from '../../utils/calories';

const TIMER_PRESETS = [30, 60, 90, 120];

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function GroupExecutionScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const { currentWeight } = useBodyStore();
  const { colors: c } = useAppColors();
  const styles = useMemo(() => createStyles(c), [c]);

  const {
    group,
    exerciseStates,
    totalRounds,
    restTimerSeconds,
    timerActive,
    timerRemaining,
    weightPerSideMap,
    machineLoadMap,
    bodyweightModeMap,
    isometricMap,
    loadGroup,
    toggleWeightPerSide,
    setMachineLoad,
    toggleBodyweightMode,
    toggleIsometricMode,
    addRound,
    removeRound,
    updateSet,
    completeSet,
    uncompleteSet,
    setRestTimer,
    tickTimer,
    stopTimer,
    saveNotes,
    saveAll,
    getTotalVolume,
    getAllCompletedCount,
    getAllSetsCount,
    getGroupCalorieEstimate,
    cleanup,
  } = useGroupExecutionStore();

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [timerMenuVisible, setTimerMenuVisible] = useState(false);
  const [notesMap, setNotesMap] = useState<Record<number, string>>({});

  // Load group on mount
  useEffect(() => {
    if (groupId) {
      loadGroup(Number(groupId));
    }
    return () => cleanup();
  }, [groupId]);

  // Sync notes from store
  useEffect(() => {
    const map: Record<number, string> = {};
    for (const [id, es] of exerciseStates) {
      map[id] = es.notes;
    }
    setNotesMap(map);
  }, [exerciseStates.size]);

  // Timer interval
  useEffect(() => {
    if (timerActive) {
      timerRef.current = setInterval(() => {
        const state = useGroupExecutionStore.getState();
        if (state.timerRemaining <= 1) {
          clearInterval(timerRef.current!);
          timerRef.current = null;
          state.stopTimer();
          const { vibrationEnabled } = useSettingsStore.getState();
          if (vibrationEnabled) {
            Vibration.vibrate([0, 300, 100, 300]);
          }
        } else {
          state.tickTimer();
        }
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [timerActive]);

  const handleFinish = useCallback(async () => {
    for (const [id, text] of Object.entries(notesMap)) {
      await saveNotes(Number(id), text);
    }
    await saveAll(currentWeight ?? undefined);
    router.back();
  }, [notesMap, saveNotes, saveAll, currentWeight, router]);

  const totalVolume = getTotalVolume(currentWeight ?? undefined);
  const completedCount = getAllCompletedCount();
  const totalSets = getAllSetsCount();
  const calorieEstimate = currentWeight ? getGroupCalorieEstimate(currentWeight) : null;

  const intensityLabels: Record<IntensityLevel, { label: string; color: string }> = {
    light: { label: t('execution.intensityLight'), color: c.success },
    moderate: { label: t('execution.intensityModerate'), color: c.accent },
    heavy: { label: t('execution.intensityHeavy'), color: c.error },
  };

  // Compute completed rounds count for progress bar
  const completedRoundsCount = useMemo(() => {
    if (!group) return 0;
    let count = 0;
    for (let r = 0; r < totalRounds; r++) {
      const allDone = group.items.every((item) => {
        const es = exerciseStates.get(item.id);
        if (!es) return false;
        const roundSet = es.sets[r];
        return roundSet?.completed ?? false;
      });
      if (allDone) count++;
    }
    return count;
  }, [group, exerciseStates, totalRounds]);

  if (!group) {
    return (
      <View style={styles.container}>
        <Text>{t('common.loading')}</Text>
      </View>
    );
  }

  const groupLabel = group.groupType === 'biset' ? t('freestyle.biset') : t('freestyle.triset');
  const headerNames = group.items.map((i) => i.name).join(' / ');

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <IconButton
          icon="arrow-left"
          iconColor={c.primary}
          size={24}
          onPress={handleFinish}
        />
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {headerNames}
          </Text>
        </View>
        <View style={styles.roundBadgeHeader}>
          <Text style={styles.roundBadgeHeaderText}>
            {t('execution.roundProgress', { current: completedRoundsCount + 1 > totalRounds ? totalRounds : completedRoundsCount + 1, total: totalRounds })}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Stats Row — 3 columns */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, shadows.sm]}>
            <MaterialCommunityIcons name="chart-bar" size={20} color={c.primary} />
            <Text style={[styles.statCardValue, { color: c.primary }]}>
              {totalVolume.toLocaleString()} {t('execution.kg')}
            </Text>
            <Text style={styles.statCardLabel}>{t('execution.totalVolume')}</Text>
          </View>
          {(() => {
            const kcalColor = calorieEstimate && calorieEstimate.calories > 0
              ? intensityLabels[calorieEstimate.intensity].color
              : c.outline;
            return (
              <View style={[styles.statCard, shadows.sm]}>
                <MaterialCommunityIcons name="fire" size={20} color={kcalColor} />
                <Text style={[styles.statCardValue, { color: kcalColor }]}>
                  {calorieEstimate && calorieEstimate.calories > 0 ? `${calorieEstimate.calories} kcal` : '0 kcal'}
                </Text>
                <Text style={[styles.statCardLabel, { color: kcalColor }]}>
                  {calorieEstimate && calorieEstimate.calories > 0
                    ? intensityLabels[calorieEstimate.intensity].label
                    : t('execution.burned', { defaultValue: 'Burned' })}
                </Text>
              </View>
            );
          })()}
          <View style={{ flex: 1 }}>
            <Menu
              visible={timerMenuVisible}
              onDismiss={() => setTimerMenuVisible(false)}
              anchor={
                <Pressable
                  style={[styles.statCard, shadows.sm]}
                  onPress={() => setTimerMenuVisible(true)}
                >
                  <MaterialCommunityIcons name="timer-outline" size={20} color={c.secondary} />
                  <Text style={[styles.statCardValue, { color: c.secondary }]}>
                    {restTimerSeconds}s
                  </Text>
                  <Text style={styles.statCardLabel}>{t('execution.rest', { defaultValue: 'Rest' })}</Text>
                </Pressable>
              }
            >
              {TIMER_PRESETS.map((preset) => (
                <Menu.Item
                  key={preset}
                  title={`${preset}s`}
                  leadingIcon={restTimerSeconds === preset ? 'check' : undefined}
                  onPress={() => {
                    setRestTimer(preset);
                    setTimerMenuVisible(false);
                  }}
                />
              ))}
            </Menu>
          </View>
        </View>

        {/* Sequential Pairing label */}
        <View style={styles.sectionLabelRow}>
          <Text style={styles.sectionLabelLeft}>
            {t('execution.sequentialPairing', { defaultValue: 'SEQUENTIAL PAIRING' })}
          </Text>
          <View style={styles.groupTypeBadge}>
            <Text style={styles.groupTypeBadgeText}>{groupLabel}</Text>
          </View>
        </View>

        {/* Rounds — iterate by round, then by exercise inside each round */}
        {Array.from({ length: totalRounds }).map((_, roundIdx) => {
          const roundNum = roundIdx + 1;

          // Check if all sets in this round are completed
          const allCompletedInRound = group.items.every((item) => {
            const es = exerciseStates.get(item.id);
            if (!es) return false;
            const roundSet = es.sets[roundIdx];
            return roundSet?.completed ?? false;
          });

          return (
            <View key={roundNum}>
              {/* Round header divider */}
              {roundIdx > 0 && (
                <View style={styles.roundHeader}>
                  <View style={styles.roundDividerLine} />
                  <View style={[styles.roundBadge, allCompletedInRound && styles.roundBadgeCompleted]}>
                    <Text style={[styles.roundBadgeText, allCompletedInRound && styles.roundBadgeTextCompleted]}>
                      {t('execution.roundProgress', { current: roundNum, total: totalRounds })}
                    </Text>
                    {allCompletedInRound && (
                      <MaterialCommunityIcons name="check" size={14} color="#fff" />
                    )}
                  </View>
                  <View style={styles.roundDividerLine} />
                </View>
              )}

              {/* Each exercise's set for this round — self-contained card */}
              {group.items.map((item, exIndex) => {
                const exState = exerciseStates.get(item.id);
                if (!exState) return null;

                const exerciseSet = exState.sets[roundIdx];
                if (!exerciseSet) return null;

                const letter = String.fromCharCode(65 + exIndex);
                const completed = exerciseSet.completed;
                const perSide = weightPerSideMap.get(item.id) ?? false;
                const ml = machineLoadMap.get(item.id) ?? 0;
                const bwMode = bodyweightModeMap.get(item.id) ?? false;
                const isoMode = isometricMap.get(item.id) ?? false;

                return (
                  <View
                    key={`${item.id}-${roundIdx}`}
                    style={[styles.exerciseCard, shadows.sm]}
                  >
                    {/* Exercise label + name + check */}
                    <View style={styles.exerciseCardHeader}>
                      <View style={styles.exerciseCardHeaderLeft}>
                        <Text style={styles.exerciseLetterLabel}>
                          {t('execution.exerciseLetter', { letter, defaultValue: `EXERCISE ${letter}` })}
                        </Text>
                        <Text style={styles.exerciseNameText} numberOfLines={1}>
                          {item.name}
                        </Text>
                      </View>
                      {completed ? (
                        <Pressable
                          style={[styles.checkButton, styles.checkButtonCompleted]}
                          onPress={() => uncompleteSet(item.id, exerciseSet.id)}
                        >
                          <MaterialCommunityIcons name="check-circle" size={22} color="#fff" />
                        </Pressable>
                      ) : (
                        <Pressable
                          style={[styles.checkButton, styles.checkButtonPending]}
                          onPress={() => completeSet(item.id, exerciseSet.id)}
                        >
                          <MaterialCommunityIcons name="circle-outline" size={22} color={c.outline} />
                        </Pressable>
                      )}
                    </View>

                    {/* Settings section (nested with subtle background) */}
                    <View style={styles.settingsContainer}>
                      {/* Isometric toggle */}
                      <Pressable
                        style={styles.settingRow}
                        onPress={() => toggleIsometricMode(item.id)}
                      >
                        <View style={styles.settingRowLeft}>
                          <MaterialCommunityIcons name="timer-sand" size={14} color={isoMode ? c.primary : c.outline} />
                          <Text style={styles.settingRowLabel}>{t('execution.isometric')}</Text>
                        </View>
                        <View style={[styles.togglePill, isoMode && styles.togglePillActive]}>
                          <Text style={[styles.togglePillText, isoMode && styles.togglePillTextActive]}>
                            {isoMode ? 'ON' : 'OFF'}
                          </Text>
                        </View>
                      </Pressable>

                      {/* Weight per side — full width */}
                      <Pressable
                        style={[styles.settingRow, (bwMode || isoMode) && styles.settingRowDisabled]}
                        onPress={(bwMode || isoMode) ? undefined : () => toggleWeightPerSide(item.id)}
                      >
                        <View style={styles.settingRowLeft}>
                          <MaterialCommunityIcons name="dumbbell" size={14} color={c.outline} />
                          <Text style={styles.settingRowLabel}>{t('execution.perSide')}</Text>
                        </View>
                        <View style={[styles.togglePill, perSide && styles.togglePillActive]}>
                          <Text style={[styles.togglePillText, perSide && styles.togglePillTextActive]}>
                            {perSide ? 'ON' : 'OFF'}
                          </Text>
                        </View>
                      </Pressable>

                      {/* Machine + Bodyweight side by side */}
                      <View style={styles.settingRowPair}>
                        <View style={[styles.settingRowHalf, isoMode && styles.settingRowDisabled]}>
                          <View style={styles.settingRowLeft}>
                            <MaterialCommunityIcons name="cog" size={14} color={c.outline} />
                            <Text style={styles.settingRowLabelSmall} numberOfLines={1}>
                              Machine
                            </Text>
                          </View>
                          <NumericStepper
                            value={ml}
                            onChange={isoMode ? () => {} : (v) => setMachineLoad(item.id, v)}
                            label=""
                            min={0}
                            max={9999}
                            step={0.5}
                            color={c.primary}
                            compact
                          />
                        </View>
                        <Pressable
                          style={[styles.settingRowHalf, (perSide || isoMode) && styles.settingRowDisabled]}
                          onPress={(perSide || isoMode) ? undefined : () => toggleBodyweightMode(item.id)}
                        >
                          <View style={styles.settingRowLeft}>
                            <MaterialCommunityIcons name="human" size={14} color={c.outline} />
                            <Text style={styles.settingRowLabelSmall} numberOfLines={1}>
                              {t('execution.bodyweightMode')}
                            </Text>
                          </View>
                          <View style={[styles.togglePillSmall, bwMode && styles.togglePillActive]}>
                            <Text style={[styles.togglePillSmallText, bwMode && styles.togglePillTextActive]}>
                              {bwMode ? 'ON' : 'OFF'}
                            </Text>
                          </View>
                        </Pressable>
                      </View>
                    </View>

                    {/* Input row: Reps/Seconds | Weight */}
                    <View style={styles.inputRow}>
                      <View style={styles.inputColumn}>
                        <Text style={styles.inputLabel}>{isoMode ? t('execution.seconds') : t('execution.reps')}</Text>
                        <NumericStepper
                          value={exerciseSet.reps}
                          onChange={(reps) => updateSet(item.id, exerciseSet.id, { reps })}
                          label=""
                          min={0}
                          max={999}
                          step={isoMode ? 5 : 1}
                          color={completed ? c.success : c.primary}
                          compact
                        />
                      </View>
                      {!bwMode && !isoMode && (
                        <View style={styles.inputColumn}>
                          <Text style={styles.inputLabel}>{t('execution.weight')}</Text>
                          <NumericStepper
                            value={exerciseSet.weight}
                            onChange={(weight) => updateSet(item.id, exerciseSet.id, { weight })}
                            label=""
                            min={0}
                            max={9999}
                            step={0.5}
                            color={completed ? c.success : c.primary}
                            compact
                          />
                        </View>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          );
        })}

        {/* Add / Remove round buttons */}
        <View style={styles.roundActions}>
          <Pressable
            style={[styles.roundActionButton, totalRounds <= 1 && styles.roundActionDisabled]}
            onPress={totalRounds > 1 ? removeRound : undefined}
          >
            <MaterialCommunityIcons
              name="minus-circle-outline"
              size={18}
              color={totalRounds <= 1 ? c.border : c.error}
            />
            <Text style={[styles.roundActionText, { color: totalRounds <= 1 ? c.border : c.error }]}>
              {t('execution.removeRound')}
            </Text>
          </Pressable>
          <Pressable style={styles.roundActionButton} onPress={addRound}>
            <MaterialCommunityIcons name="plus-circle-outline" size={18} color={c.primary} />
            <Text style={[styles.roundActionText, { color: c.primary }]}>
              {t('execution.addRound')}
            </Text>
          </Pressable>
        </View>

        {/* Per-exercise notes (collapsed at the bottom) */}
        <View style={styles.notesSection}>
          <View style={styles.notesSectionHeader}>
            <MaterialCommunityIcons name="pencil-outline" size={16} color={c.textSecondary} />
            <Text style={styles.notesSectionTitle}>{t('execution.notes')}</Text>
          </View>
          {group.items.map((item, idx) => {
            const letter = String.fromCharCode(65 + idx);
            return (
              <View key={item.id} style={styles.notesCard}>
                <Text style={styles.notesLabel}>{letter}. {item.name}</Text>
                <TextInput
                  style={styles.notesInput}
                  value={notesMap[item.id] ?? ''}
                  onChangeText={(text) => setNotesMap((prev) => ({ ...prev, [item.id]: text }))}
                  onBlur={() => saveNotes(item.id, notesMap[item.id] ?? '')}
                  placeholder={t('execution.notesPlaceholder')}
                  placeholderTextColor={c.textSecondary}
                  multiline
                  numberOfLines={2}
                />
              </View>
            );
          })}
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Bottom Bar */}
      {timerActive && timerRemaining > 0 ? (
        <View style={styles.timerBar}>
          <View style={styles.timerBarContent}>
            <MaterialCommunityIcons name="timer-outline" size={22} color="#fff" />
            <Text style={styles.timerBarCountdown}>{formatTimer(timerRemaining)}</Text>
            <View style={styles.timerBarProgressBg}>
              <View
                style={[
                  styles.timerBarProgressFill,
                  { width: `${(timerRemaining / restTimerSeconds) * 100}%` },
                ]}
              />
            </View>
            <Pressable style={styles.timerBarSkip} onPress={stopTimer}>
              <Text style={styles.timerBarSkipText}>{t('execution.skip')}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.finishBar}>
          <Pressable style={styles.finishButton} onPress={handleFinish}>
            <MaterialCommunityIcons name="check" size={20} color="#fff" />
            <Text style={styles.finishButtonLabel}>{t('execution.finishGroup')}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------
function createStyles(c: ColorScheme) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    // Header — light background, not dark
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingTop: 48,
      paddingBottom: 12,
      paddingHorizontal: 8,
      backgroundColor: c.background,
      borderBottomWidth: 0,
    },
    headerCenter: {
      flex: 1,
      marginLeft: 4,
    },
    headerTitle: {
      color: c.primary,
      fontSize: 18,
      fontWeight: '700',
      letterSpacing: -0.3,
    },
    roundBadgeHeader: {
      backgroundColor: c.secondaryContainer,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: borderRadius.full,
      marginRight: 8,
    },
    roundBadgeHeaderText: {
      fontSize: 10,
      fontWeight: '800',
      color: c.secondary,
      textTransform: 'uppercase',
      letterSpacing: 1,
    },
    // ScrollView
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 16,
    },
    // Stats Row — 3 columns
    statsRow: {
      flexDirection: 'row',
      gap: 10,
      marginBottom: 16,
    },
    statCard: {
      flex: 1,
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
      paddingVertical: 14,
      paddingHorizontal: 8,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    statCardValue: {
      fontSize: 15,
      fontWeight: '800',
      textAlign: 'center',
    },
    statCardLabel: {
      fontSize: 9,
      color: c.outline,
      fontWeight: '800',
      textTransform: 'uppercase',
      letterSpacing: -0.3,
    },
    // Progress section
    progressSection: {
      backgroundColor: c.surfaceContainerLow,
      borderRadius: borderRadius.md + 4,
      padding: 16,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: c.outlineVariant + '30',
    },
    progressHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    progressHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    progressLabel: {
      fontSize: 10,
      fontWeight: '900',
      textTransform: 'uppercase',
      letterSpacing: 2,
      color: c.textSecondary,
    },
    progressRoundText: {
      fontSize: 14,
      fontWeight: '800',
      color: c.primary,
    },
    progressBarRow: {
      flexDirection: 'row',
      gap: 6,
      height: 6,
    },
    progressBarSegment: {
      flex: 1,
      borderRadius: 3,
    },
    // Rest setting row
    restSettingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
      padding: 12,
      marginBottom: 16,
      gap: 10,
      borderWidth: 1,
      borderColor: c.outlineVariant + '30',
    },
    restSettingLabel: {
      flex: 1,
      fontSize: 14,
      fontWeight: '600',
      color: c.text,
    },
    restSettingButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surfaceContainerHigh,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: borderRadius.sm,
      gap: 4,
    },
    restSettingValue: {
      fontSize: 14,
      fontWeight: '700',
      color: c.text,
    },
    // Section label
    sectionLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 8,
      marginBottom: 14,
    },
    sectionLabelLeft: {
      fontSize: 10,
      fontWeight: '900',
      textTransform: 'uppercase',
      letterSpacing: 2,
      color: c.primary,
      opacity: 0.6,
    },
    groupTypeBadge: {
      backgroundColor: c.primaryContainer,
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderRadius: borderRadius.full,
    },
    groupTypeBadgeText: {
      fontSize: 10,
      fontWeight: '700',
      color: '#9BD7F7',
      textTransform: 'uppercase',
      letterSpacing: 1,
    },
    // Round header
    roundHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 12,
      marginTop: 8,
    },
    roundDividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: c.border,
    },
    roundBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: c.surfaceVariant,
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 14,
    },
    roundBadgeCompleted: {
      backgroundColor: c.success,
    },
    roundBadgeText: {
      fontSize: 12,
      fontWeight: '700',
      color: c.textSecondary,
    },
    roundBadgeTextCompleted: {
      color: '#fff',
    },
    // Exercise Card — self-contained
    exerciseCard: {
      backgroundColor: c.surface,
      borderRadius: borderRadius.md + 4,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: c.outlineVariant + '33',
    },
    exerciseCardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },
    exerciseCardHeaderLeft: {
      flex: 1,
    },
    exerciseLetterLabel: {
      fontSize: 10,
      fontWeight: '700',
      color: c.primary,
      textTransform: 'uppercase',
      letterSpacing: 1.5,
      marginBottom: 2,
    },
    exerciseNameText: {
      fontSize: 16,
      fontWeight: '800',
      color: c.text,
    },
    // Settings container (nested inside card)
    settingsContainer: {
      gap: 8,
      marginBottom: 14,
    },
    settingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: c.surfaceContainerLow,
      borderRadius: borderRadius.sm,
      paddingHorizontal: 10,
      paddingVertical: 10,
    },
    settingRowDisabled: {
      opacity: 0.4,
    },
    settingRowLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    settingRowLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: c.text,
    },
    settingRowLabelSmall: {
      fontSize: 10,
      fontWeight: '600',
      color: c.text,
    },
    settingRowPair: {
      flexDirection: 'row',
      gap: 8,
    },
    settingRowHalf: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: c.surfaceContainerLow,
      borderRadius: borderRadius.sm,
      paddingHorizontal: 10,
      paddingVertical: 10,
    },
    togglePill: {
      paddingHorizontal: 16,
      paddingVertical: 4,
      borderRadius: borderRadius.sm,
      backgroundColor: c.surfaceContainerHigh,
    },
    togglePillActive: {
      backgroundColor: c.primary,
    },
    togglePillText: {
      fontSize: 10,
      fontWeight: '700',
      color: c.outline,
    },
    togglePillTextActive: {
      color: '#fff',
    },
    togglePillSmall: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 8,
      backgroundColor: c.surfaceContainerHigh,
    },
    togglePillSmallText: {
      fontSize: 9,
      fontWeight: '700',
      color: c.outline,
    },
    // Input row: Reps | Weight | Check
    inputRow: {
      flexDirection: 'row',
      gap: 10,
      alignItems: 'flex-end',
    },
    inputColumn: {
      flex: 1,
      gap: 4,
    },
    inputLabel: {
      fontSize: 9,
      fontWeight: '700',
      color: c.outline,
      textTransform: 'uppercase',
      marginLeft: 2,
    },
    inputLabelHidden: {
      fontSize: 9,
      fontWeight: '700',
      color: 'transparent',
    },
    inputCheckColumn: {
      width: 44,
      alignItems: 'center',
      gap: 4,
    },
    checkButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkButtonCompleted: {
      backgroundColor: c.secondary,
    },
    checkButtonPending: {
      backgroundColor: c.surfaceContainerHigh,
    },
    // Round add/remove actions
    roundActions: {
      flexDirection: 'row',
      gap: 12,
      marginTop: 8,
      marginBottom: 20,
    },
    roundActionButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 12,
      borderWidth: 2,
      borderStyle: 'dashed',
      borderColor: c.outlineVariant,
      borderRadius: borderRadius.sm,
    },
    roundActionDisabled: {
      opacity: 0.4,
    },
    roundActionText: {
      fontWeight: '700',
      fontSize: 12,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    // Notes section at bottom
    notesSection: {
      marginTop: 16,
    },
    notesSectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 10,
    },
    notesSectionTitle: {
      fontSize: 14,
      fontWeight: '600',
      color: c.textSecondary,
    },
    notesCard: {
      backgroundColor: c.surface,
      borderRadius: borderRadius.sm,
      paddingHorizontal: 12,
      paddingVertical: 8,
      marginBottom: 8,
    },
    notesLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: c.primary,
      marginBottom: 4,
    },
    notesInput: {
      fontSize: 13,
      color: c.text,
      minHeight: 36,
      textAlignVertical: 'top',
    },
    // Timer bar
    timerBar: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      backgroundColor: c.primary,
      paddingHorizontal: 16,
      paddingBottom: 32,
      paddingTop: 14,
    },
    timerBarContent: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    timerBarCountdown: {
      color: '#fff',
      fontSize: 28,
      fontWeight: '800',
      letterSpacing: 1,
      minWidth: 60,
    },
    timerBarProgressBg: {
      flex: 1,
      height: 6,
      backgroundColor: 'rgba(255,255,255,0.3)',
      borderRadius: 3,
    },
    timerBarProgressFill: {
      height: 6,
      backgroundColor: '#fff',
      borderRadius: 3,
    },
    timerBarSkip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: borderRadius.sm,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.5)',
    },
    timerBarSkipText: {
      color: '#fff',
      fontWeight: '600',
      fontSize: 13,
    },
    // Finish bar
    finishBar: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      paddingHorizontal: 24,
      paddingBottom: 32,
      paddingTop: 16,
      backgroundColor: c.background,
    },
    finishButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      backgroundColor: c.primary,
      borderRadius: borderRadius.full,
      paddingVertical: 16,
    },
    finishButtonLabel: {
      fontSize: 14,
      fontWeight: '700',
      color: '#fff',
      textTransform: 'uppercase',
      letterSpacing: 1.5,
    },
  });
}
