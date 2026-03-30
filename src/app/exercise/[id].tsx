import React, { useEffect, useRef, useCallback, useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Vibration,
  TextInput,
  Pressable,
  Image,
  Modal,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { Text, IconButton, Button, Menu } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useLocalSearchParams, useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useExerciseExecutionStore } from '../../stores/exerciseExecutionStore';
import { useAuthStore } from '../../stores/authStore';
import { useBodyStore } from '../../stores/bodyStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useCustomExerciseStore } from '../../stores/customExerciseStore';
import { NumericStepper } from '../../components/NumericStepper';
import { ColorScheme, shadows, borderRadius } from '../../theme';
import { useAppColors } from '../../theme/ThemeContext';
import { ExerciseSet, ExerciseHistory } from '../../types';
import { IntensityLevel } from '../../utils/calories';
import { resolveGifUrl, searchExercises, ExerciseSearchResult } from '../../utils/exerciseApi';
import { getCachedGifUri } from '../../utils/gifCache';
import { ImageSourcePropType } from 'react-native';

// ---------------------------------------------------------------------------
// Rest Timer Presets
// ---------------------------------------------------------------------------
const TIMER_PRESETS = [30, 60, 90, 120];

// ---------------------------------------------------------------------------
// Format helpers
// ---------------------------------------------------------------------------
function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString(undefined, { day: '2-digit', month: '2-digit' });
  } catch {
    return dateStr;
  }
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------
export default function ExerciseExecutionScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuthStore();
  const { currentWeight } = useBodyStore();
  const { colors: c } = useAppColors();
  const styles = useMemo(() => createStyles(c), [c]);

  const {
    currentItem,
    sets,
    restTimerSeconds,
    notes,
    timerActive,
    timerRemaining,
    history,
    loadExercise,
    loadHistory,
    addSet,
    removeSet,
    updateSet,
    completeSet,
    uncompleteSet,
    setRestTimer,
    tickTimer,
    stopTimer,
    saveNotes,
    saveAllSets,
    weightPerSide,
    toggleWeightPerSide,
    machineLoad,
    setMachineLoad,
    bodyweightMode,
    toggleBodyweightMode,
    isometricMode,
    toggleIsometricMode,
    getTotalVolume,
    getEffectiveVolume,
    getCompletedCount,
    getCalorieEstimate,
    cleanup,
  } = useExerciseExecutionStore();

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [notesText, setNotesText] = useState('');
  const [timerMenuVisible, setTimerMenuVisible] = useState(false);

  // GIF Modal
  const { linkages, exercises: customExercises, load: loadCustomExercises, addLinkage, removeLinkage } = useCustomExerciseStore();
  const [gifModalVisible, setGifModalVisible] = useState(false);
  const [gifUri, setGifUri] = useState<string | null>(null);
  const [gifLocalSource, setGifLocalSource] = useState<ImageSourcePropType | null>(null);
  const [gifLoading, setGifLoading] = useState(false);
  const [gifMatchedName, setGifMatchedName] = useState<string | null>(null);
  const [gifSource, setGifSource] = useState<'linkage' | 'auto' | 'custom' | null>(null);
  const [linkSearch, setLinkSearch] = useState('');
  const [linkResults, setLinkResults] = useState<ExerciseSearchResult[]>([]);
  const [showLinkSearch, setShowLinkSearch] = useState(false);
  const [gifError, setGifError] = useState(false);

  // Load exercise on mount
  useEffect(() => {
    if (id) {
      loadExercise(Number(id));
    }
    loadCustomExercises();
    return () => {
      cleanup();
    };
  }, [id]);

  // Load history when item is loaded
  useEffect(() => {
    if (currentItem?.name && user?.id) {
      loadHistory(currentItem.name, user.id);
    }
  }, [currentItem?.name, user?.id]);

  // Sync notes text
  useEffect(() => {
    setNotesText(notes);
  }, [notes]);

  // Timer interval - only start/stop based on timerActive
  useEffect(() => {
    if (timerActive) {
      timerRef.current = setInterval(() => {
        const state = useExerciseExecutionStore.getState();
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

  // GIF modal logic
  const openGifModal = useCallback(async () => {
    if (!currentItem?.name) return;
    setGifModalVisible(true);
    setGifLoading(true);
    setGifUri(null);
    setGifLocalSource(null);
    setGifError(false);
    setGifMatchedName(null);
    setGifSource(null);
    setShowLinkSearch(false);
    setLinkSearch('');
    setLinkResults([]);

    const result = resolveGifUrl(currentItem.name, linkages, customExercises);
    setGifMatchedName(result.matchedName);
    setGifSource(result.source);

    if (result.gifSource) {
      // Asset local bundled
      setGifLocalSource(result.gifSource);
    } else if (result.gifUrl) {
      // URL remota (linkage/custom)
      const uri = await getCachedGifUri(result.gifUrl);
      setGifUri(uri);
    }
    setGifLoading(false);
  }, [currentItem?.name, linkages, customExercises]);

  const handleLinkSearch = useCallback((text: string) => {
    setLinkSearch(text);
    if (text.trim().length >= 2) {
      setLinkResults(searchExercises(text));
    } else {
      setLinkResults([]);
    }
  }, []);

  const handleSelectLink = useCallback(async (result: ExerciseSearchResult) => {
    if (!currentItem?.name) return;
    await addLinkage({
      exerciseName: currentItem.name,
      catalogNameEn: result.nameEn,
      gifUrl: result.gifUrl,
    });
    setShowLinkSearch(false);
    setLinkSearch('');
    setLinkResults([]);
    // Recarrega o GIF com o novo vínculo
    setGifLoading(true);
    setGifUri(null);
    setGifLocalSource(null);
    setGifMatchedName(result.nameEn);
    setGifSource('linkage');
    if (result.gifAsset) {
      const { getExerciseGif } = require('../../assets/exercises');
      const localGif = getExerciseGif(result.gifAsset);
      if (localGif) setGifLocalSource(localGif);
    } else if (result.gifUrl) {
      const uri = await getCachedGifUri(result.gifUrl);
      setGifUri(uri);
    }
    setGifLoading(false);
  }, [currentItem?.name, addLinkage]);

  const handleRemoveLink = useCallback(async () => {
    if (!currentItem?.name) return;
    await removeLinkage(currentItem.name);
    // Re-resolve sem vínculo
    await openGifModal();
  }, [currentItem?.name, removeLinkage, openGifModal]);

  // Handle back / finish
  const handleFinish = useCallback(async () => {
    await saveNotes(notesText);
    await saveAllSets(currentWeight ?? undefined);
    router.back();
  }, [notesText, saveNotes, saveAllSets, currentWeight, router]);

  const effectiveVolume = getEffectiveVolume(currentWeight ?? undefined);
  const completedCount = getCompletedCount();
  const calorieEstimate = currentWeight ? getCalorieEstimate(currentWeight) : null;

  const intensityLabels: Record<IntensityLevel, { label: string; color: string }> = {
    light: { label: t('execution.intensityLight'), color: c.success },
    moderate: { label: t('execution.intensityModerate'), color: c.accent },
    heavy: { label: t('execution.intensityHeavy'), color: c.error },
  };

  if (!currentItem) {
    return (
      <View style={styles.container}>
        <Text>{t('common.loading')}</Text>
      </View>
    );
  }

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
            {currentItem.name}
          </Text>
        </View>
        <Pressable style={styles.gifPlayButton} onPress={openGifModal}>
          <MaterialCommunityIcons name="play-circle-outline" size={26} color={c.primary} />
        </Pressable>
        <View style={styles.setsBadgeHeader}>
          <Text style={styles.setsBadgeHeaderText}>
            {completedCount}/{sets.length}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Stats Row: 3 columns ── */}
        <View style={styles.statsRow}>
          {/* Volume */}
          <View style={[styles.statCard, shadows.sm]}>
            <MaterialCommunityIcons name="chart-bar" size={20} color={c.primary} />
            <Text style={[styles.statCardValue, { color: c.primary }]}>
              {effectiveVolume.toLocaleString()} {t('execution.kg')}
            </Text>
            <Text style={styles.statCardLabel}>{t('execution.totalVolume')}</Text>
          </View>

          {/* Kcal */}
          {(() => {
            const kcalColor = calorieEstimate && calorieEstimate.calories > 0
              ? intensityLabels[calorieEstimate.intensity].color
              : c.outline;
            return (
              <View style={[styles.statCard, shadows.sm]}>
                <MaterialCommunityIcons name="fire" size={20} color={kcalColor} />
                <Text style={[styles.statCardValue, { color: kcalColor }]}>
                  {calorieEstimate && calorieEstimate.calories > 0
                    ? `${calorieEstimate.calories} kcal`
                    : '0 kcal'}
                </Text>
                <Text style={[styles.statCardLabel, { color: kcalColor }]}>
                  {calorieEstimate && calorieEstimate.calories > 0
                    ? intensityLabels[calorieEstimate.intensity].label
                    : t('execution.burned', { defaultValue: 'Burned' })}
                </Text>
              </View>
            );
          })()}

          {/* Rest Timer (tappable) */}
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

        {/* ── Exercise Settings Card ── */}
        <View style={[styles.settingsCard, shadows.sm]}>
          {/* Weight per side - full width row */}
          <Pressable
            style={[styles.settingRowFull, (bodyweightMode || isometricMode) && styles.settingRowDisabled]}
            onPress={(bodyweightMode || isometricMode) ? undefined : toggleWeightPerSide}
          >
            <View style={styles.settingRowLeft}>
              <MaterialCommunityIcons
                name="dumbbell"
                size={16}
                color={weightPerSide ? c.primary : c.outline}
              />
              <Text style={styles.settingRowText}>{t('execution.perSide')}</Text>
            </View>
            <View style={[styles.togglePill, weightPerSide && styles.togglePillActive]}>
              <Text style={[styles.togglePillText, weightPerSide && styles.togglePillTextActive]}>
                {weightPerSide ? 'ON' : 'OFF'}
              </Text>
            </View>
          </Pressable>

          {/* Isometric toggle */}
          <Pressable
            style={styles.settingRowFull}
            onPress={toggleIsometricMode}
          >
            <View style={styles.settingRowLeft}>
              <MaterialCommunityIcons
                name="timer-sand"
                size={16}
                color={isometricMode ? c.primary : c.outline}
              />
              <Text style={styles.settingRowText}>{t('execution.isometric')}</Text>
            </View>
            <View style={[styles.togglePill, isometricMode && styles.togglePillActive]}>
              <Text style={[styles.togglePillText, isometricMode && styles.togglePillTextActive]}>
                {isometricMode ? 'ON' : 'OFF'}
              </Text>
            </View>
          </Pressable>

          {/* Machine weight + Bodyweight side by side */}
          <View style={styles.settingsInlineRow}>
            <View style={[styles.settingHalf, isometricMode && styles.settingHalfDisabled]}>
              <View style={styles.settingHalfTop}>
                <MaterialCommunityIcons name="cog" size={14} color={machineLoad > 0 ? c.primary : c.outline} />
                <Text style={styles.settingHalfLabel} numberOfLines={1}>
                  Machine
                </Text>
              </View>
              <NumericStepper
                value={machineLoad}
                onChange={isometricMode ? () => {} : setMachineLoad}
                label=""
                min={0}
                max={9999}
                step={0.5}
                color={c.primary}
                compact
              />
            </View>
            <Pressable
              style={[styles.settingHalf, (weightPerSide || isometricMode) && styles.settingHalfDisabled]}
              onPress={(weightPerSide || isometricMode) ? undefined : toggleBodyweightMode}
            >
              <View style={styles.settingHalfTop}>
                <MaterialCommunityIcons name="human" size={14} color={bodyweightMode ? c.primary : c.outline} />
                <Text style={styles.settingHalfLabel} numberOfLines={1}>
                  {t('execution.bodyweightMode')}
                  {bodyweightMode && currentWeight ? ` (${currentWeight})` : ''}
                </Text>
              </View>
              <View style={[styles.togglePill, bodyweightMode && styles.togglePillActive]}>
                <Text style={[styles.togglePillText, bodyweightMode && styles.togglePillTextActive]}>
                  {bodyweightMode ? 'ON' : 'OFF'}
                </Text>
              </View>
            </Pressable>
          </View>
        </View>

        {/* ── Set Cards ── */}
        {sets.map((exerciseSet) => (
          <SetCard
            key={exerciseSet.id}
            exerciseSet={exerciseSet}
            onUpdateReps={(reps) => updateSet(exerciseSet.id, { reps })}
            onUpdateWeight={(weight) => updateSet(exerciseSet.id, { weight })}
            onComplete={() => completeSet(exerciseSet.id)}
            onUncomplete={() => uncompleteSet(exerciseSet.id)}
            onRemove={() => removeSet(exerciseSet.id)}
            hideWeight={bodyweightMode || isometricMode}
            isometric={isometricMode}
            t={t}
            c={c}
            styles={styles}
          />
        ))}

        {/* Add / Remove Set */}
        <View style={styles.setActions}>
          <Pressable
            style={[styles.setActionButton, sets.length <= 1 && styles.setActionDisabled]}
            onPress={sets.length > 1 ? () => removeSet(sets[sets.length - 1].id) : undefined}
          >
            <MaterialCommunityIcons
              name="minus-circle-outline"
              size={18}
              color={sets.length <= 1 ? c.outlineVariant : c.error}
            />
            <Text style={[styles.setActionText, { color: sets.length <= 1 ? c.outlineVariant : c.error }]}>
              {t('execution.removeSet', { defaultValue: 'Remove Set' })}
            </Text>
          </Pressable>
          <Pressable style={styles.setActionButton} onPress={addSet}>
            <MaterialCommunityIcons name="plus-circle-outline" size={18} color={c.primary} />
            <Text style={[styles.setActionText, { color: c.primary }]}>
              {t('execution.addSet')}
            </Text>
          </Pressable>
        </View>

        {/* Notes */}
        <View style={[styles.notesCard, shadows.sm]}>
          <View style={styles.notesHeader}>
            <MaterialCommunityIcons name="pencil-outline" size={18} color={c.textSecondary} />
            <Text style={styles.notesLabel}>{t('execution.notes')}</Text>
          </View>
          <TextInput
            style={styles.notesInput}
            value={notesText}
            onChangeText={setNotesText}
            onBlur={() => saveNotes(notesText)}
            placeholder={t('execution.notesPlaceholder')}
            placeholderTextColor={c.textSecondary}
            multiline
            numberOfLines={3}
          />
        </View>

        {/* History */}
        <Pressable
          style={styles.historyToggle}
          onPress={() => setShowHistory(!showHistory)}
        >
          <MaterialCommunityIcons name="history" size={18} color={c.primary} />
          <Text style={styles.historyToggleText}>{t('execution.history')}</Text>
          <MaterialCommunityIcons
            name={showHistory ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={c.textSecondary}
          />
        </Pressable>

        {showHistory && (
          <View style={styles.historyContainer}>
            {history.length === 0 ? (
              <Text style={styles.noHistoryText}>{t('execution.noHistory')}</Text>
            ) : (
              <>
                {history.map((h) => (
                  <HistoryCard key={h.entryItemId} item={h} isometric={isometricMode} t={t} c={c} styles={styles} />
                ))}
                <Pressable
                  style={styles.viewFullHistoryBtn}
                  onPress={() => router.push({ pathname: '/exercise/history', params: { name: currentItem?.name } })}
                >
                  <MaterialCommunityIcons name="history" size={16} color={c.primary} />
                  <Text style={styles.viewFullHistoryText}>{t('execution.viewFullHistory')}</Text>
                  <MaterialCommunityIcons name="chevron-right" size={18} color={c.primary} />
                </Pressable>
              </>
            )}
          </View>
        )}

        {/* Spacer for finish button */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* ── GIF Modal ── */}
      <Modal
        visible={gifModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setGifModalVisible(false)}
      >
        <View style={styles.gifModalOverlay}>
          <View style={styles.gifModalContainer}>
            {/* Modal Header */}
            <View style={styles.gifModalHeader}>
              <Text style={styles.gifModalTitle}>{currentItem.name}</Text>
              <IconButton icon="close" size={22} iconColor={c.text} onPress={() => setGifModalVisible(false)} />
            </View>

            {/* GIF Area */}
            <View style={styles.gifImageArea}>
              {gifLoading ? (
                <View style={styles.gifPlaceholder}>
                  <ActivityIndicator size="large" color={c.primary} />
                  <Text style={styles.gifStatusText}>{t('exerciseGif.loading')}</Text>
                </View>
              ) : gifLocalSource && !gifError ? (
                <Image
                  source={gifLocalSource}
                  style={styles.gifImage}
                  resizeMode="contain"
                  onError={() => setGifError(true)}
                />
              ) : gifUri && !gifError ? (
                <Image
                  source={{ uri: gifUri }}
                  style={styles.gifImage}
                  resizeMode="contain"
                  onError={() => setGifError(true)}
                />
              ) : (
                <View style={styles.gifPlaceholder}>
                  <MaterialCommunityIcons name="image-off-outline" size={48} color={c.textSecondary} />
                  <Text style={styles.gifStatusText}>{t('exerciseGif.notFound')}</Text>
                </View>
              )}
            </View>

            {/* Match info + link options */}
            <View style={styles.gifInfoArea}>
              {gifSource === 'auto' && gifMatchedName && (
                <View style={styles.gifMatchBadge}>
                  <MaterialCommunityIcons name="auto-fix" size={14} color={c.primary} />
                  <Text style={styles.gifMatchText}>{t('exerciseGif.autoMatch', { name: gifMatchedName })}</Text>
                </View>
              )}
              {gifSource === 'linkage' && gifMatchedName && (
                <View style={styles.gifMatchBadge}>
                  <MaterialCommunityIcons name="link-variant" size={14} color={c.success} />
                  <Text style={[styles.gifMatchText, { color: c.success }]}>{t('exerciseGif.linked', { name: gifMatchedName })}</Text>
                </View>
              )}

              {/* Vincular / desvincular */}
              {gifSource === 'linkage' ? (
                <TouchableOpacity style={styles.gifLinkButton} onPress={handleRemoveLink}>
                  <MaterialCommunityIcons name="link-variant-off" size={16} color={c.error} />
                  <Text style={[styles.gifLinkText, { color: c.error }]}>{t('exerciseGif.removeLink')}</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity style={styles.gifLinkButton} onPress={() => setShowLinkSearch(!showLinkSearch)}>
                  <MaterialCommunityIcons name="link-variant" size={16} color={c.primary} />
                  <Text style={styles.gifLinkText}>{t('exerciseGif.manualLink')}</Text>
                </TouchableOpacity>
              )}

              {/* Busca para vincular */}
              {showLinkSearch && (
                <View style={styles.gifLinkSearch}>
                  <TextInput
                    value={linkSearch}
                    onChangeText={handleLinkSearch}
                    placeholder={t('exerciseGif.searchCatalog')}
                    placeholderTextColor={c.textSecondary}
                    style={styles.gifLinkInput}
                    autoFocus
                  />
                  {linkResults.map((result) => (
                    <TouchableOpacity
                      key={result.nameEn}
                      style={styles.gifLinkResult}
                      onPress={() => handleSelectLink(result)}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.gifLinkResultName}>{result.name}</Text>
                        <Text style={styles.gifLinkResultEn}>{result.nameEn}</Text>
                      </View>
                      {(result.gifUrl || result.gifAsset) ? (
                        <MaterialCommunityIcons name="play-circle-outline" size={18} color={c.primary} />
                      ) : (
                        <MaterialCommunityIcons name="image-off-outline" size={18} color={c.textSecondary} />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Bottom Bar: Timer or Finish */}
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
            <Text style={styles.finishButtonLabel}>{t('execution.finish')}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// SetCard component
// ---------------------------------------------------------------------------
interface SetCardProps {
  exerciseSet: ExerciseSet;
  onUpdateReps: (reps: number) => void;
  onUpdateWeight: (weight: number) => void;
  onComplete: () => void;
  onUncomplete: () => void;
  onRemove: () => void;
  hideWeight?: boolean;
  isometric?: boolean;
  t: (key: string, opts?: any) => string;
  c: ColorScheme;
  styles: ReturnType<typeof createStyles>;
}

function SetCard({
  exerciseSet,
  onUpdateReps,
  onUpdateWeight,
  onComplete,
  onUncomplete,
  onRemove,
  hideWeight,
  isometric,
  t,
  c,
  styles,
}: SetCardProps) {
  const completed = exerciseSet.completed;

  return (
    <View
      style={[
        styles.setCard,
        shadows.sm,
        completed && styles.setCardCompleted,
      ]}
    >
      {/* Header: badge + label + check + remove */}
      <View style={styles.setCardHeader}>
        <View style={[styles.setNumberBadge, completed && styles.setNumberBadgeCompleted]}>
          <Text style={styles.setNumberText}>
            {exerciseSet.setNumber}
          </Text>
        </View>
        <Text style={[styles.setLabel, completed && styles.setLabelCompleted]}>
          {t('execution.setNumber', { number: exerciseSet.setNumber })}
        </Text>
        <Pressable
          style={[styles.checkButton, completed && styles.checkButtonCompleted]}
          onPress={completed ? onUncomplete : onComplete}
        >
          <MaterialCommunityIcons
            name={completed ? 'check-circle' : 'circle-outline'}
            size={22}
            color={completed ? '#fff' : c.outline}
          />
        </Pressable>
      </View>

      {/* Input row: Reps/Seconds | Weight */}
      <View style={styles.setInputsRow}>
        <View style={styles.setInputCol}>
          <NumericStepper
            value={exerciseSet.reps}
            onChange={onUpdateReps}
            label={isometric ? t('execution.seconds') : t('execution.reps')}
            min={0}
            max={999}
            step={isometric ? 5 : 1}
            color={completed ? c.success : c.primary}
          />
        </View>
        {!hideWeight && (
          <View style={styles.setInputCol}>
            <NumericStepper
              value={exerciseSet.weight}
              onChange={onUpdateWeight}
              label={t('execution.weight')}
              min={0}
              max={9999}
              step={0.5}
              color={completed ? c.success : c.primary}
            />
          </View>
        )}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// HistoryCard component
// ---------------------------------------------------------------------------
interface HistoryCardProps {
  item: ExerciseHistory;
  isometric?: boolean;
  t: (key: string) => string;
  c: ColorScheme;
  styles: ReturnType<typeof createStyles>;
}

function HistoryCard({ item, isometric, t, c, styles }: HistoryCardProps) {
  return (
    <View style={[styles.historyCard, shadows.sm]}>
      <View style={styles.historyCardHeader}>
        <Text style={styles.historyDate}>{formatDate(item.date)}</Text>
        {!isometric && (
          <Text style={styles.historyVolume}>
            {item.totalVolume.toLocaleString()} {t('execution.kg')}
          </Text>
        )}
      </View>
      <View style={styles.historySetsRow}>
        {item.sets.map((s) => (
          <View key={s.id} style={styles.historySetChip}>
            <Text style={styles.historySetText}>
              {isometric ? `${s.reps}s` : `${s.reps}x${s.weight}kg`}
            </Text>
          </View>
        ))}
      </View>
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

    // ── Header ──
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingTop: 48,
      paddingBottom: 12,
      paddingHorizontal: 8,
      backgroundColor: c.background,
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
    setsBadgeHeader: {
      backgroundColor: c.secondaryContainer,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 9999,
      marginRight: 8,
    },
    setsBadgeHeaderText: {
      fontSize: 10,
      fontWeight: '800',
      color: c.secondary,
      textTransform: 'uppercase',
      letterSpacing: 1,
    },

    // ── ScrollView ──
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      padding: 16,
      gap: 16,
    },

    // ── Stats Row: 3 equal columns ──
    statsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    statCard: {
      flex: 1,
      backgroundColor: c.surface,
      borderRadius: 16,
      paddingVertical: 14,
      paddingHorizontal: 8,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    statCardValue: {
      fontSize: 15,
      fontWeight: '800',
      color: c.text,
    },
    statCardLabel: {
      fontSize: 9,
      color: c.outline,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: -0.2,
    },

    // ── Progress Section ──
    progressSection: {
      backgroundColor: c.surfaceContainerLow,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: c.outlineVariant + '30',
    },
    progressHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    progressLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    progressLabel: {
      fontSize: 10,
      fontWeight: '900',
      textTransform: 'uppercase',
      letterSpacing: 1.5,
      color: c.textSecondary,
    },
    progressCount: {
      fontSize: 13,
      fontWeight: '800',
      color: c.primary,
    },
    progressBarsRow: {
      flexDirection: 'row',
      gap: 5,
      height: 6,
    },
    progressBar: {
      flex: 1,
      borderRadius: 9999,
    },

    // ── Settings Card ──
    settingsCard: {
      backgroundColor: c.surface,
      borderRadius: 16,
      padding: 12,
      gap: 8,
      borderWidth: 1,
      borderColor: c.outlineVariant + '30',
    },
    settingRowFull: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: c.surfaceContainerLow,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    settingRowDisabled: {
      opacity: 0.4,
    },
    settingHalfDisabled: {
      opacity: 0.4,
    },
    settingRowLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    settingRowText: {
      fontSize: 13,
      fontWeight: '600',
      color: c.text,
    },
    settingsInlineRow: {
      flexDirection: 'row',
      gap: 8,
    },
    settingHalf: {
      flex: 1,
      backgroundColor: c.surfaceContainerLow,
      borderRadius: 12,
      padding: 10,
      gap: 8,
    },
    settingHalfTop: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    settingHalfLabel: {
      flex: 1,
      fontSize: 10,
      fontWeight: '600',
      color: c.textSecondary,
    },
    togglePill: {
      paddingHorizontal: 14,
      paddingVertical: 5,
      borderRadius: 8,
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

    // ── Set Card ──
    setCard: {
      backgroundColor: c.surface,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: c.outlineVariant + '30',
    },
    setCardCompleted: {
      borderColor: c.success + '40',
    },
    setCardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 14,
    },
    setNumberBadge: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: c.primaryDark,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 10,
    },
    setNumberBadgeCompleted: {
      backgroundColor: c.success,
    },
    setNumberText: {
      color: '#fff',
      fontWeight: '700',
      fontSize: 12,
    },
    setLabel: {
      fontSize: 14,
      fontWeight: '600',
      color: c.text,
      flex: 1,
    },
    setLabelCompleted: {
      color: c.success,
    },
    setInputsRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 10,
    },
    setInputCol: {
      flex: 1,
    },
    checkButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: c.surfaceContainerHigh,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkButtonCompleted: {
      backgroundColor: c.secondary,
    },

    // ── Set Actions ──
    setActions: {
      flexDirection: 'row',
      gap: 12,
    },
    setActionButton: {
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
    setActionDisabled: {
      opacity: 0.4,
    },
    setActionText: {
      fontWeight: '700',
      fontSize: 12,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },

    // ── Notes ──
    notesCard: {
      backgroundColor: c.surface,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: c.outlineVariant + '30',
    },
    notesHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 8,
    },
    notesLabel: {
      fontSize: 14,
      fontWeight: '600',
      color: c.textSecondary,
    },
    notesInput: {
      fontSize: 14,
      color: c.text,
      minHeight: 60,
      textAlignVertical: 'top',
    },

    // ── History ──
    historyToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 4,
    },
    historyToggleText: {
      flex: 1,
      fontSize: 15,
      fontWeight: '600',
      color: c.primary,
    },
    historyContainer: {
      gap: 8,
    },
    noHistoryText: {
      textAlign: 'center',
      color: c.textSecondary,
      fontSize: 13,
      paddingVertical: 16,
    },
    historyCard: {
      backgroundColor: c.surfaceContainerLow,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: c.outlineVariant + '30',
    },
    historyCardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    historyDate: {
      fontSize: 13,
      fontWeight: '600',
      color: c.text,
    },
    historyVolume: {
      fontSize: 13,
      fontWeight: '600',
      color: c.primary,
    },
    historySetsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    historySetChip: {
      backgroundColor: c.surfaceContainerHigh,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 8,
    },
    historySetText: {
      fontSize: 12,
      fontWeight: '600',
      color: c.text,
    },
    viewFullHistoryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      marginTop: 4,
    },
    viewFullHistoryText: {
      fontSize: 13,
      fontWeight: '600',
      color: c.primary,
    },

    // ── Timer Bar (bottom) ──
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

    // ── Finish Bar ──
    finishBar: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      paddingHorizontal: 16,
      paddingBottom: 32,
      paddingTop: 12,
      backgroundColor: c.background,
    },
    finishButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      backgroundColor: c.primary,
      borderRadius: 9999,
      paddingVertical: 16,
    },
    finishButtonLabel: {
      fontSize: 14,
      fontWeight: '700',
      color: '#fff',
      textTransform: 'uppercase',
      letterSpacing: 1.5,
    },

    // Legacy / unused kept for type compat
    iconBtn: {
      margin: 0,
    },
    setCardActions: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    setNumberTextCompleted: {
      color: '#fff',
    },
    intensityBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    intensityDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    intensityText: {
      fontSize: 11,
      fontWeight: '600',
    },
    headerSubtitle: {
      color: 'rgba(255,255,255,0.7)',
      fontSize: 13,
      marginTop: 2,
    },
    timerSelectRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
      padding: 14,
      gap: 10,
    },
    timerSelectLabel: {
      flex: 1,
      fontSize: 14,
      color: c.textSecondary,
      fontWeight: '500',
    },
    timerSelectButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surfaceVariant,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: borderRadius.sm,
      gap: 4,
    },
    timerSelectValue: {
      fontSize: 15,
      fontWeight: '700',
      color: c.primary,
    },
    settingsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    settingsHalf: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
      padding: 10,
      gap: 6,
    },
    settingsHalfLabel: {
      flex: 1,
      fontSize: 11,
      color: c.textSecondary,
      fontWeight: '500',
    },
    perSideToggle: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: borderRadius.sm,
      backgroundColor: c.surfaceVariant,
    },
    perSideToggleActive: {
      backgroundColor: c.primary,
    },
    perSideToggleText: {
      fontSize: 13,
      fontWeight: '700',
      color: c.textSecondary,
    },
    perSideToggleTextActive: {
      color: '#fff',
    },

    // ── GIF Play Button (header) ──
    gifPlayButton: {
      padding: 4,
      marginRight: 4,
    },

    // ── GIF Modal ──
    gifModalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.6)',
      justifyContent: 'flex-end',
    },
    gifModalContainer: {
      backgroundColor: c.background,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingBottom: 32,
      maxHeight: '85%',
    },
    gifModalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingTop: 20,
      paddingBottom: 12,
    },
    gifModalTitle: {
      flex: 1,
      fontSize: 17,
      fontWeight: '700',
      color: c.text,
    },
    gifImageArea: {
      width: '100%',
      height: 260,
      backgroundColor: c.surfaceContainerLow,
      justifyContent: 'center',
      alignItems: 'center',
    },
    gifImage: {
      width: '100%',
      height: '100%',
    },
    gifPlaceholder: {
      alignItems: 'center',
      gap: 12,
    },
    gifStatusText: {
      fontSize: 14,
      color: c.textSecondary,
      textAlign: 'center',
    },
    gifInfoArea: {
      padding: 20,
      gap: 12,
    },
    gifMatchBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: c.primary + '12',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: borderRadius.sm,
    },
    gifMatchText: {
      fontSize: 13,
      color: c.primary,
      fontWeight: '600',
      flex: 1,
    },
    gifLinkButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 10,
    },
    gifLinkText: {
      fontSize: 14,
      fontWeight: '600',
      color: c.primary,
    },
    gifLinkSearch: {
      gap: 8,
    },
    gifLinkInput: {
      backgroundColor: c.surface,
      borderRadius: borderRadius.sm,
      borderWidth: 1,
      borderColor: c.border,
      paddingHorizontal: 14,
      paddingVertical: 10,
      fontSize: 14,
      color: c.text,
    },
    gifLinkResult: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: c.surface,
      borderRadius: borderRadius.sm,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderWidth: 1,
      borderColor: c.border,
    },
    gifLinkResultName: {
      fontSize: 14,
      fontWeight: '600',
      color: c.text,
    },
    gifLinkResultEn: {
      fontSize: 12,
      color: c.textSecondary,
      marginTop: 1,
    },
  });
}
