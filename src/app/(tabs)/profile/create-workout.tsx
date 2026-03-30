import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Pressable,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import {
  Text,
  TextInput,
  Button,
  IconButton,
  Chip,
  Dialog,
  Portal,
  SegmentedButtons,
} from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useRouter, useLocalSearchParams } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useWorkoutStore } from '../../../stores/workoutStore';
import { useAuthStore } from '../../../stores/authStore';
import { useBodyStore } from '../../../stores/bodyStore';
import { useEntryStore } from '../../../stores/entryStore';
import { GroupType } from '../../../types';
import { estimateCalories } from '../../../utils/calories';
import { ColorScheme, shadows, borderRadius } from '../../../theme';
import { useAppColors } from '../../../theme/ThemeContext';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DAY_KEYS = [
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
] as const;

const DAY_SHORT: Record<string, string> = {
  monday: 'Seg', tuesday: 'Ter', wednesday: 'Qua',
  thursday: 'Qui', friday: 'Sex', saturday: 'Sab', sunday: 'Dom',
};

const DAY_SHORT_EN: Record<string, string> = {
  monday: 'Mon', tuesday: 'Tue', wednesday: 'Wed',
  thursday: 'Thu', friday: 'Fri', saturday: 'Sat', sunday: 'Sun',
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ExerciseEntry {
  id: string; // local uid
  name: string;
  sets: string;
  reps: string;
  load: string;
  groupTag?: string; // shared tag links bi/tri-set members
}

interface GroupDialogState {
  visible: boolean;
  day: string;
  type: GroupType;
  names: string[];
  sets: string[];
  reps: string[];
  loads: string[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

let _uid = 0;
function uid(): string {
  return `ex_${++_uid}_${Date.now()}`;
}

function maskTime(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  const hh = digits.slice(0, 2);
  const mm = digits.slice(2);
  return `${hh}:${mm}`;
}

function estimateDayCalories(
  exercises: ExerciseEntry[],
  bodyWeight: number,
): number {
  let total = 0;
  for (const ex of exercises) {
    const s = parseInt(ex.sets, 10) || 0;
    const r = parseInt(ex.reps, 10) || 0;
    const l = parseFloat(ex.load) || 0;
    if (s > 0 && r > 0) {
      total += estimateCalories(s, r, l, bodyWeight, 60).calories;
    }
  }
  return total;
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

export default function CreateWorkoutScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ editId?: string }>();
  const { user } = useAuthStore();
  const { createWorkout, updateWorkout, loadPlans, customWorkouts, presetWorkouts } = useWorkoutStore();
  const { currentWeight } = useBodyStore();
  const { exerciseNames } = useEntryStore();
  const { colors: c } = useAppColors();
  const styles = useMemo(() => createStyles(c), [c]);
  const dayShort = i18n.language === 'pt' || i18n.language === 'pt-BR' ? DAY_SHORT : DAY_SHORT_EN;

  const editId = params.editId ? Number(params.editId) : null;
  const editPlan = editId ? [...customWorkouts, ...presetWorkouts].find((w) => w.id === editId) : null;

  // State
  const [workoutName, setWorkoutName] = useState(editPlan?.name ?? '');
  const [selectedDays, setSelectedDays] = useState<string[]>(editPlan?.days ?? []);
  // Exercises per day: day -> ExerciseEntry[]
  const [dayExercises, setDayExercises] = useState<Record<string, ExerciseEntry[]>>(() => {
    if (!editPlan) return {};
    const map: Record<string, ExerciseEntry[]> = {};
    for (const ex of editPlan.exercises) {
      const day = ex.day || editPlan.days[0] || 'monday';
      if (!map[day]) map[day] = [];
      map[day].push({
        id: uid(), name: ex.name, sets: String(ex.sets), reps: String(ex.reps),
        load: ex.load ? String(ex.load) : '', groupTag: ex.groupTag,
      });
    }
    return map;
  });
  // Workout start time per day
  const [dayTimes, setDayTimes] = useState<Record<string, string>>(() => {
    if (!editPlan) return {};
    const map: Record<string, string> = {};
    for (const ex of editPlan.exercises) {
      if (ex.scheduledTime && ex.day) map[ex.day] = ex.scheduledTime;
    }
    return map;
  });

  // Group dialog
  const [groupDialog, setGroupDialog] = useState<GroupDialogState>({
    visible: false, day: '', type: 'biset', names: ['', ''], sets: ['3', '3'], reps: ['12', '12'], loads: ['', ''],
  });

  // Autocomplete
  const [focusedField, setFocusedField] = useState<string | null>(null);

  // ---------------------------------------------------------------------------
  // Day toggle
  // ---------------------------------------------------------------------------

  const toggleDay = useCallback((day: string) => {
    setSelectedDays((prev) => {
      if (prev.includes(day)) {
        // Remove day and its exercises
        setDayExercises((de) => {
          const copy = { ...de };
          delete copy[day];
          return copy;
        });
        return prev.filter((d) => d !== day);
      }
      return [...prev, day];
    });
  }, []);

  // ---------------------------------------------------------------------------
  // Exercise management
  // ---------------------------------------------------------------------------

  const addExercise = useCallback((day: string) => {
    setDayExercises((prev) => ({
      ...prev,
      [day]: [...(prev[day] || []), { id: uid(), name: '', sets: '3', reps: '12', load: '' }],
    }));
  }, []);

  const removeExercise = useCallback((day: string, id: string) => {
    setDayExercises((prev) => ({
      ...prev,
      [day]: (prev[day] || []).filter((e) => e.id !== id),
    }));
  }, []);

  const updateExercise = useCallback((day: string, id: string, field: keyof ExerciseEntry, value: string) => {
    setDayExercises((prev) => ({
      ...prev,
      [day]: (prev[day] || []).map((e) => (e.id === id ? { ...e, [field]: value } : e)),
    }));
  }, []);

  const removeGroup = useCallback((day: string, groupTag: string) => {
    setDayExercises((prev) => ({
      ...prev,
      [day]: (prev[day] || []).filter((e) => e.groupTag !== groupTag),
    }));
  }, []);

  // ---------------------------------------------------------------------------
  // Group dialog
  // ---------------------------------------------------------------------------

  const openGroupDialog = useCallback((day: string) => {
    setGroupDialog({
      visible: true, day, type: 'biset',
      names: ['', ''], sets: ['3', '3'], reps: ['12', '12'], loads: ['', ''],
    });
  }, []);

  const setGroupType = useCallback((type: GroupType) => {
    setGroupDialog((prev) => {
      const count = type === 'triset' ? 3 : 2;
      return {
        ...prev,
        type,
        names: Array.from({ length: count }, (_, i) => prev.names[i] ?? ''),
        sets: Array.from({ length: count }, (_, i) => prev.sets[i] ?? '3'),
        reps: Array.from({ length: count }, (_, i) => prev.reps[i] ?? '12'),
        loads: Array.from({ length: count }, (_, i) => prev.loads[i] ?? ''),
      };
    });
  }, []);

  const updateGroupField = useCallback((index: number, field: 'names' | 'sets' | 'reps' | 'loads', value: string) => {
    setGroupDialog((prev) => {
      const arr = [...prev[field]];
      arr[index] = value;
      return { ...prev, [field]: arr };
    });
  }, []);

  const saveGroup = useCallback(() => {
    const { day, type, names, sets, reps, loads } = groupDialog;
    const count = type === 'triset' ? 3 : 2;
    const validNames = names.slice(0, count).filter((n) => n.trim());
    if (validNames.length < count) return;

    const tag = `group_${uid()}`;
    const newEntries: ExerciseEntry[] = [];
    for (let i = 0; i < count; i++) {
      newEntries.push({
        id: uid(),
        name: names[i].trim(),
        sets: sets[i] || '3',
        reps: reps[i] || '12',
        load: loads[i] || '',
        groupTag: tag,
      });
    }

    setDayExercises((prev) => ({
      ...prev,
      [day]: [...(prev[day] || []), ...newEntries],
    }));
    setGroupDialog((prev) => ({ ...prev, visible: false }));
  }, [groupDialog]);

  // ---------------------------------------------------------------------------
  // Stats
  // ---------------------------------------------------------------------------

  const stats = useMemo(() => {
    let totalExercises = 0;
    let totalSets = 0;
    let avgCalories = 0;
    const bodyWeight = currentWeight ?? 70;

    for (const day of selectedDays) {
      const exs = dayExercises[day] || [];
      totalExercises += exs.length;
      for (const ex of exs) {
        totalSets += parseInt(ex.sets, 10) || 0;
      }
      avgCalories += estimateDayCalories(exs, bodyWeight);
    }

    const dayCount = selectedDays.length || 1;
    return {
      totalExercises,
      totalSets,
      avgCaloriesPerDay: Math.round(avgCalories / dayCount),
    };
  }, [selectedDays, dayExercises, currentWeight]);

  // ---------------------------------------------------------------------------
  // Save
  // ---------------------------------------------------------------------------

  const canSave = workoutName.trim() && selectedDays.length > 0 &&
    selectedDays.some((day) => (dayExercises[day] || []).some((e) => e.name.trim()));

  const handleSave = useCallback(async () => {
    if (!canSave || !user?.id) return;

    const allExercises: Array<{ name: string; sets: number; reps: number; load?: number; day: string; groupTag?: string; scheduledTime?: string }> = [];

    for (const day of selectedDays) {
      for (const ex of (dayExercises[day] || [])) {
        if (!ex.name.trim()) continue;
        allExercises.push({
          name: ex.name.trim(),
          sets: parseInt(ex.sets, 10) || 3,
          reps: parseInt(ex.reps, 10) || 12,
          load: ex.load ? parseFloat(ex.load) : undefined,
          day,
          groupTag: ex.groupTag,
          scheduledTime: dayTimes[day] || undefined,
        });
      }
    }

    const payload = { name: workoutName.trim(), days: selectedDays, exercises: allExercises };
    if (editId) {
      await updateWorkout(user.id, editId, payload);
    } else {
      await createWorkout(user.id, payload);
    }
    await loadPlans(user.id);
    router.back();
  }, [canSave, user?.id, workoutName, selectedDays, dayExercises, dayTimes, editId, createWorkout, updateWorkout, loadPlans, router]);

  // ---------------------------------------------------------------------------
  // Autocomplete
  // ---------------------------------------------------------------------------

  const getFilteredNames = (query: string) => {
    if (query.length === 0) return [];
    return exerciseNames.filter((n) => n.toLowerCase().includes(query.toLowerCase())).slice(0, 4);
  };

  // ---------------------------------------------------------------------------
  // Render helpers
  // ---------------------------------------------------------------------------

  const renderExerciseCard = (day: string, ex: ExerciseEntry) => {
    const fieldId = `${day}-${ex.id}`;
    const filtered = focusedField === fieldId ? getFilteredNames(ex.name) : [];

    return (
      <View key={ex.id} style={[styles.exerciseCard, shadows.sm]}>
        <View style={styles.exerciseCardHeader}>
          <Text style={styles.exerciseNumber}>
            #{(dayExercises[day] || []).indexOf(ex) + 1}
          </Text>
          <IconButton
            icon="close"
            iconColor={c.textSecondary}
            size={18}
            onPress={() => removeExercise(day, ex.id)}
            style={styles.removeBtn}
          />
        </View>
        <TextInput
          value={ex.name}
          onChangeText={(v) => updateExercise(day, ex.id, 'name', v)}
          onFocus={() => setFocusedField(fieldId)}
          onBlur={() => setTimeout(() => setFocusedField(null), 200)}
          mode="outlined"
          placeholder={t('freestyle.exerciseName')}
          dense
          style={styles.input}
          outlineStyle={styles.inputOutline}
          outlineColor={c.border}
          activeOutlineColor={c.primary}
        />
        {filtered.length > 0 && ex.name !== filtered[0] && (
          <View style={styles.suggestions}>
            {filtered.map((name) => (
              <TouchableOpacity
                key={name}
                style={styles.suggestionChip}
                onPress={() => {
                  updateExercise(day, ex.id, 'name', name);
                  setFocusedField(null);
                }}
              >
                <Text style={styles.suggestionText}>{name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        <View style={styles.fieldsRow}>
          <TextInput
            value={ex.sets}
            onChangeText={(v) => updateExercise(day, ex.id, 'sets', v)}
            mode="outlined"
            label={t('freestyle.sets')}
            keyboardType="numeric"
            dense
            style={styles.thirdInput}
            outlineStyle={styles.inputOutline}
            outlineColor={c.border}
            activeOutlineColor={c.primary}
          />
          <TextInput
            value={ex.reps}
            onChangeText={(v) => updateExercise(day, ex.id, 'reps', v)}
            mode="outlined"
            label={t('freestyle.reps')}
            keyboardType="numeric"
            dense
            style={styles.thirdInput}
            outlineStyle={styles.inputOutline}
            outlineColor={c.border}
            activeOutlineColor={c.primary}
          />
          <TextInput
            value={ex.load}
            onChangeText={(v) => updateExercise(day, ex.id, 'load', v)}
            mode="outlined"
            label={t('freestyle.load')}
            keyboardType="numeric"
            dense
            style={styles.thirdInput}
            outlineStyle={styles.inputOutline}
            outlineColor={c.border}
            activeOutlineColor={c.primary}
          />
        </View>
      </View>
    );
  };

  const renderGroupCard = (day: string, groupTag: string, exercises: ExerciseEntry[]) => {
    const type = exercises.length >= 3 ? t('freestyle.triset') : t('freestyle.biset');
    return (
      <View key={groupTag} style={[styles.groupCard, shadows.sm]}>
        <View style={styles.groupCardHeader}>
          <View style={styles.groupBadge}>
            <MaterialCommunityIcons name="link-variant" size={12} color="#fff" />
            <Text style={styles.groupBadgeText}>{type}</Text>
          </View>
          <IconButton
            icon="close"
            iconColor={c.textSecondary}
            size={18}
            onPress={() => removeGroup(day, groupTag)}
            style={styles.removeBtn}
          />
        </View>
        {exercises.map((ex, idx) => {
          const letter = String.fromCharCode(65 + idx);
          return (
            <View key={ex.id} style={styles.groupExerciseItem}>
              <View style={styles.groupLetterBadge}>
                <Text style={styles.groupLetterText}>{letter}</Text>
              </View>
              <View style={styles.groupExerciseInfo}>
                <Text style={styles.groupExerciseName} numberOfLines={1}>{ex.name}</Text>
                <Text style={styles.groupExerciseDetail}>
                  {ex.sets}x{ex.reps}{ex.load ? ` · ${ex.load}kg` : ''}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    );
  };

  const renderDaySection = (day: string) => {
    const exercises = dayExercises[day] || [];
    // Separate standalone and grouped
    const standalone: ExerciseEntry[] = [];
    const groupMap = new Map<string, ExerciseEntry[]>();

    for (const ex of exercises) {
      if (ex.groupTag) {
        if (!groupMap.has(ex.groupTag)) groupMap.set(ex.groupTag, []);
        groupMap.get(ex.groupTag)!.push(ex);
      } else {
        standalone.push(ex);
      }
    }

    return (
      <View key={day} style={styles.daySection}>
        <View style={styles.daySectionHeader}>
          <View style={styles.daySectionLine} />
          <Text style={styles.daySectionTitle}>
            {t(`workouts.${day}`).toUpperCase()}
          </Text>
          <View style={styles.daySectionLine} />
        </View>

        {/* Workout time */}
        <View style={[styles.timeRow, shadows.sm]}>
          <MaterialCommunityIcons name="clock-outline" size={18} color={c.primary} />
          <Text style={styles.timeLabel}>{t('workouts.workoutTime')}</Text>
          <TextInput
            value={dayTimes[day] || ''}
            onChangeText={(v) => setDayTimes((prev) => ({ ...prev, [day]: maskTime(v) }))}
            mode="outlined"
            placeholder="08:00"
            keyboardType="numeric"
            maxLength={5}
            dense
            style={styles.timeInput}
            outlineStyle={styles.inputOutline}
            outlineColor={c.border}
            activeOutlineColor={c.primary}
          />
        </View>

        {/* Standalone exercises */}
        {standalone.map((ex) => renderExerciseCard(day, ex))}

        {/* Grouped exercises */}
        {Array.from(groupMap.entries()).map(([tag, exs]) => renderGroupCard(day, tag, exs))}

        {/* Empty state */}
        {exercises.length === 0 && (
          <Text style={styles.emptyDayText}>{t('workouts.noExercisesDay')}</Text>
        )}

        {/* Add buttons */}
        <View style={styles.addButtonsRow}>
          <Pressable style={styles.addButton} onPress={() => addExercise(day)}>
            <MaterialCommunityIcons name="plus" size={18} color={c.primary} />
            <Text style={styles.addButtonText}>{t('workouts.addExercise')}</Text>
          </Pressable>
          <Pressable style={styles.addButton} onPress={() => openGroupDialog(day)}>
            <MaterialCommunityIcons name="link-variant" size={18} color={c.accent} />
            <Text style={[styles.addButtonText, { color: c.accent }]}>{t('workouts.addBiTriSet')}</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <IconButton
          icon="arrow-left"
          iconColor={c.text}
          size={24}
          onPress={() => router.back()}
        />
        <Text style={styles.headerTitle}>{editId ? t('common.edit') : t('workouts.createWorkout')}</Text>
        <View style={{ width: 48 }} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Workout name */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{t('workouts.workoutName')}</Text>
            <TextInput
              value={workoutName}
              onChangeText={setWorkoutName}
              mode="outlined"
              placeholder={t('workouts.workoutName')}
              style={styles.input}
              outlineStyle={styles.inputOutline}
              outlineColor={c.border}
              activeOutlineColor={c.primary}
            />
          </View>

          {/* Stats summary */}
          {stats.totalExercises > 0 && (
            <View style={styles.statsRow}>
              <View style={[styles.statCard, shadows.sm]}>
                <MaterialCommunityIcons name="fire" size={20} color={c.accent} />
                <Text style={styles.statValue}>
                  {t('workouts.estimatedCalories', { calories: stats.avgCaloriesPerDay })}
                </Text>
              </View>
              <View style={[styles.statCard, shadows.sm]}>
                <MaterialCommunityIcons name="dumbbell" size={20} color={c.primary} />
                <Text style={styles.statValue}>
                  {t('workouts.totalExercises', { count: stats.totalExercises })}
                </Text>
                <Text style={styles.statSub}>
                  {t('workouts.totalSets', { count: stats.totalSets })}
                </Text>
              </View>
            </View>
          )}

          {/* Days of week */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{t('workouts.daysOfWeek')}</Text>
            <View style={styles.chipRow}>
              {DAY_KEYS.map((day) => (
                <Chip
                  key={day}
                  selected={selectedDays.includes(day)}
                  onPress={() => toggleDay(day)}
                  style={[styles.chip, selectedDays.includes(day) && styles.chipSelected]}
                  textStyle={[styles.chipText, selectedDays.includes(day) && styles.chipTextSelected]}
                  showSelectedOverlay={false}
                  compact
                >
                  {dayShort[day]}
                </Chip>
              ))}
            </View>
          </View>

          {/* Day sections */}
          {selectedDays.map((day) => renderDaySection(day))}

          <View style={{ height: 100 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Save button */}
      <View style={[styles.bottomBar, shadows.md]}>
        <Button
          mode="contained"
          onPress={handleSave}
          disabled={!canSave}
          style={styles.saveButton}
          contentStyle={styles.saveButtonContent}
          labelStyle={styles.saveButtonLabel}
          icon="check"
        >
          {t('common.save')}
        </Button>
      </View>

      {/* Group creation dialog */}
      <Portal>
        <Dialog
          visible={groupDialog.visible}
          onDismiss={() => setGroupDialog((p) => ({ ...p, visible: false }))}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>{t('workouts.addBiTriSet')}</Dialog.Title>
          <Dialog.ScrollArea style={styles.dialogScrollArea}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <SegmentedButtons
                value={groupDialog.type}
                onValueChange={(v) => setGroupType(v as GroupType)}
                buttons={[
                  { value: 'biset', label: t('freestyle.biset') },
                  { value: 'triset', label: t('freestyle.triset') },
                ]}
                style={styles.dialogSegmented}
              />

              {Array.from({ length: groupDialog.type === 'triset' ? 3 : 2 }).map((_, i) => {
                const letter = String.fromCharCode(65 + i);
                return (
                  <View key={i} style={styles.dialogExercise}>
                    <Text style={styles.dialogExerciseLabel}>{letter}</Text>
                    <TextInput
                      value={groupDialog.names[i] ?? ''}
                      onChangeText={(v) => updateGroupField(i, 'names', v)}
                      mode="outlined"
                      placeholder={t('freestyle.exerciseName')}
                      dense
                      style={styles.dialogInput}
                      outlineStyle={styles.inputOutline}
                      outlineColor={c.border}
                      activeOutlineColor={c.primary}
                    />
                    <View style={styles.fieldsRow}>
                      <TextInput
                        value={groupDialog.sets[i] ?? '3'}
                        onChangeText={(v) => updateGroupField(i, 'sets', v)}
                        mode="outlined"
                        label={t('freestyle.sets')}
                        keyboardType="numeric"
                        dense
                        style={styles.thirdInput}
                        outlineStyle={styles.inputOutline}
                        outlineColor={c.border}
                        activeOutlineColor={c.primary}
                      />
                      <TextInput
                        value={groupDialog.reps[i] ?? '12'}
                        onChangeText={(v) => updateGroupField(i, 'reps', v)}
                        mode="outlined"
                        label={t('freestyle.reps')}
                        keyboardType="numeric"
                        dense
                        style={styles.thirdInput}
                        outlineStyle={styles.inputOutline}
                        outlineColor={c.border}
                        activeOutlineColor={c.primary}
                      />
                      <TextInput
                        value={groupDialog.loads[i] ?? ''}
                        onChangeText={(v) => updateGroupField(i, 'loads', v)}
                        mode="outlined"
                        label={t('freestyle.load')}
                        keyboardType="numeric"
                        dense
                        style={styles.thirdInput}
                        outlineStyle={styles.inputOutline}
                        outlineColor={c.border}
                        activeOutlineColor={c.primary}
                      />
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setGroupDialog((p) => ({ ...p, visible: false }))} textColor={c.textSecondary}>
              {t('common.cancel')}
            </Button>
            <Button mode="contained" onPress={saveGroup} style={styles.dialogSaveBtn}>
              {t('common.save')}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

function createStyles(c: ColorScheme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    flex: { flex: 1 },
    // Header
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 48,
      paddingBottom: 8,
      paddingHorizontal: 4,
      backgroundColor: c.surface,
    },
    headerTitle: { fontSize: 18, fontWeight: '700', color: c.text },
    // Scroll
    scrollContent: { padding: 20, paddingBottom: 120 },
    // Sections
    section: { marginBottom: 20 },
    sectionLabel: {
      fontSize: 13, fontWeight: '600', color: c.textSecondary,
      marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5,
    },
    // Inputs
    input: { backgroundColor: c.surface },
    inputOutline: { borderRadius: borderRadius.sm },
    thirdInput: { flex: 1, backgroundColor: c.surface },
    fieldsRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
    // Chips
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { backgroundColor: c.surfaceVariant, borderColor: c.border, borderWidth: 1 },
    chipSelected: { backgroundColor: c.primary, borderColor: c.primary },
    chipText: { color: c.text, fontWeight: '600', fontSize: 13 },
    chipTextSelected: { color: '#FFFFFF' },
    // Stats
    statsRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
    statCard: {
      flex: 1, backgroundColor: c.surface, borderRadius: borderRadius.md,
      padding: 14, alignItems: 'center', gap: 4,
    },
    statValue: { fontSize: 14, fontWeight: '700', color: c.text, textAlign: 'center' },
    statSub: { fontSize: 12, color: c.textSecondary },
    // Day section
    daySection: { marginBottom: 16 },
    daySectionHeader: {
      flexDirection: 'row', alignItems: 'center', gap: 10,
      marginBottom: 12, marginTop: 4,
    },
    daySectionLine: { flex: 1, height: 1, backgroundColor: c.border },
    daySectionTitle: {
      fontSize: 13, fontWeight: '700', color: c.primary,
      letterSpacing: 0.5,
    },
    emptyDayText: {
      textAlign: 'center', color: c.textSecondary, fontSize: 13,
      paddingVertical: 12,
    },
    // Exercise card
    exerciseCard: {
      backgroundColor: c.surface, borderRadius: borderRadius.md,
      padding: 14, marginBottom: 10,
    },
    exerciseCardHeader: {
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
      marginBottom: 4,
    },
    exerciseNumber: { fontSize: 13, fontWeight: '700', color: c.textSecondary },
    removeBtn: { margin: 0, width: 28, height: 28 },
    // Suggestions
    suggestions: { marginTop: 4, gap: 4 },
    suggestionChip: {
      backgroundColor: c.surfaceVariant, paddingHorizontal: 12, paddingVertical: 8,
      borderRadius: borderRadius.sm, borderWidth: 1, borderColor: c.border,
    },
    suggestionText: { fontSize: 13, color: c.text },
    // Group card
    groupCard: {
      backgroundColor: c.surface, borderRadius: borderRadius.md,
      padding: 14, marginBottom: 10,
      borderLeftWidth: 4, borderLeftColor: c.accent,
    },
    groupCardHeader: {
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
      marginBottom: 8,
    },
    groupBadge: {
      flexDirection: 'row', alignItems: 'center', gap: 4,
      backgroundColor: c.accent, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10,
    },
    groupBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
    groupExerciseItem: {
      flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4,
    },
    groupLetterBadge: {
      width: 22, height: 22, borderRadius: 11, backgroundColor: c.primary,
      alignItems: 'center', justifyContent: 'center',
    },
    groupLetterText: { color: '#fff', fontSize: 11, fontWeight: '700' },
    groupExerciseInfo: { flex: 1 },
    groupExerciseName: { fontSize: 14, fontWeight: '600', color: c.text },
    groupExerciseDetail: { fontSize: 12, color: c.textSecondary, marginTop: 1 },
    // Add buttons
    addButtonsRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
    addButton: {
      flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: 6, paddingVertical: 12,
      borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.border,
      borderRadius: borderRadius.sm,
    },
    addButtonText: { fontSize: 13, fontWeight: '600', color: c.primary },
    // Time row
    timeRow: {
      flexDirection: 'row', alignItems: 'center', gap: 10,
      backgroundColor: c.surface, borderRadius: borderRadius.md,
      padding: 12, marginBottom: 12,
    },
    timeLabel: { flex: 1, fontSize: 14, fontWeight: '500', color: c.textSecondary },
    timeInput: { width: 90, backgroundColor: c.surface, textAlign: 'center' },
    // Bottom bar
    bottomBar: {
      position: 'absolute', bottom: 0, left: 0, right: 0,
      padding: 16, paddingBottom: 32, backgroundColor: c.surface,
    },
    saveButton: { borderRadius: borderRadius.sm },
    saveButtonContent: { height: 52 },
    saveButtonLabel: { fontSize: 16, fontWeight: '700' },
    // Dialog
    dialog: { maxHeight: '85%', borderRadius: borderRadius.lg },
    dialogTitle: { fontWeight: '700' },
    dialogScrollArea: { paddingHorizontal: 0, maxHeight: 400 },
    dialogSegmented: { marginHorizontal: 16, marginBottom: 16 },
    dialogExercise: {
      backgroundColor: c.surfaceVariant, borderRadius: borderRadius.sm,
      marginHorizontal: 16, marginBottom: 12, padding: 12,
    },
    dialogExerciseLabel: {
      fontSize: 14, fontWeight: '800', color: c.primary, marginBottom: 8,
    },
    dialogInput: { backgroundColor: c.surface, marginBottom: 4 },
    dialogSaveBtn: { borderRadius: borderRadius.sm },
  });
}
