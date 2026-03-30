import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { FlatList, View, StyleSheet, Alert, Image, TouchableOpacity, Animated } from 'react-native';
import {
  Text,
  IconButton,
  FAB,
  Dialog,
  Portal,
  Button,
} from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Swipeable } from 'react-native-gesture-handler';
import { useEntryStore } from '../../../stores/entryStore';
import { useAuthStore } from '../../../stores/authStore';
import { useDailyTrackingStore } from '../../../stores/dailyTrackingStore';
import { useWorkoutStore } from '../../../stores/workoutStore';
import { ColorScheme, shadows, borderRadius, fonts } from '../../../theme';
import { useAppColors } from '../../../theme/ThemeContext';
import { EntryItem, ExerciseGroup, WorkoutPlan, DietPlan } from '../../../types';
import { getDatabase } from '../../../db/database';
import { useSettingsStore } from '../../../stores/settingsStore';
import { scheduleMealNotifications, cancelMealNotifications } from '../../../utils/notifications';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatTime(isoDate: string): string {
  try {
    const date = new Date(isoDate);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function getTodayDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

function formatDateLabel(dateStr: string, t: (key: string) => string, locale: string): string {
  const today = getTodayDate();
  if (dateStr === today) return t('freestyle.today');
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString(locale === 'pt-BR' ? 'pt-BR' : 'en', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

function getMealIcon(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('café') || lower.includes('coffee') || lower.includes('breakfast')) return 'coffee';
  if (lower.includes('almoço') || lower.includes('lunch')) return 'food';
  if (lower.includes('lanche') || lower.includes('snack')) return 'food-croissant';
  if (lower.includes('jantar') || lower.includes('dinner') || lower.includes('ceia')) return 'food-turkey';
  return 'silverware-fork-knife';
}

function isCardioItem(item: EntryItem): boolean {
  if (!item.notes) return false;
  try {
    const parsed = JSON.parse(item.notes);
    return parsed.type === 'cardio';
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ListItem =
  | { type: 'header' }
  | { type: 'single'; item: EntryItem }
  | { type: 'group'; group: ExerciseGroup };

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

export default function FreestyleScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { user } = useAuthStore();
  const {
    todayItems,
    todayGroups,
    loadEntriesByDate,
    loadExerciseNames,
    loadRecentExercises,
    deleteItem,
    deleteGroup,
    confirmMeal,
    unconfirmMeal,
  } = useEntryStore();
  const { todayCaloriesBurned, todayCaloriesConsumed, loadToday } = useDailyTrackingStore();
  const { presetWorkouts, customWorkouts, presetDiets, customDiets, loadPlans } = useWorkoutStore();
  const { dietReminderMinutes } = useSettingsStore();

  const { colors: c, isDark } = useAppColors();
  const styles = useMemo(() => createStyles(c, isDark), [c, isDark]);
  const isPt = i18n.language?.startsWith('pt');

  const [fabOpen, setFabOpen] = useState(false);
  const [categoryMenu, setCategoryMenu] = useState<'workout' | 'meal' | null>(null);
  const [mealDialogItem, setMealDialogItem] = useState<EntryItem | null>(null);
  const [selectedDate, setSelectedDate] = useState(getTodayDate);

  // Copy workout modal state
  const [copyDialogVisible, setCopyDialogVisible] = useState(false);
  const [copyStep, setCopyStep] = useState<'plan' | 'day'>('plan');
  const [selectedPlan, setSelectedPlan] = useState<WorkoutPlan | null>(null);

  // Copy meal modal state
  const [copyMealDialogVisible, setCopyMealDialogVisible] = useState(false);
  const [copyMealStep, setCopyMealStep] = useState<'plan' | 'day'>('plan');
  const [selectedDietPlan, setSelectedDietPlan] = useState<DietPlan | null>(null);

  const isToday = selectedDate === getTodayDate();

  const goToPreviousDay = useCallback(() => setSelectedDate((p) => addDays(p, -1)), []);
  const goToNextDay = useCallback(() => setSelectedDate((p) => addDays(p, 1)), []);
  const goToToday = useCallback(() => setSelectedDate(getTodayDate()), []);

  const dateLabel = useMemo(
    () => formatDateLabel(selectedDate, t, i18n.language),
    [selectedDate, t, i18n.language]
  );

  useFocusEffect(
    useCallback(() => {
      setSelectedDate(getTodayDate());
    }, [])
  );

  useFocusEffect(
    useCallback(() => {
      if (user?.id) {
        loadEntriesByDate(user.id, 'freestyle', selectedDate);
        loadToday(user.id, selectedDate);
        loadExerciseNames();
        loadRecentExercises(user.id);
        loadPlans(user.id);
      }
    }, [user?.id, selectedDate])
  );

  // Schedule diet notifications when meals or reminder setting changes
  useEffect(() => {
    if (!isToday) return;

    if (dietReminderMinutes <= 0) {
      cancelMealNotifications();
      return;
    }

    const meals = todayItems
      .filter((item) => item.kind === 'meal' && item.createdAt && !item.confirmedAt)
      .map((item) => ({
        name: item.name,
        scheduledTime: (() => {
          try {
            const d = new Date(item.createdAt!);
            return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
          } catch { return ''; }
        })(),
      }))
      .filter((m) => m.scheduledTime !== '');

    if (meals.length > 0) {
      scheduleMealNotifications(
        meals,
        dietReminderMinutes,
        t('settings.dietNotificationTitle'),
        t('settings.dietNotificationBody'),
      );
    }
  }, [todayItems, dietReminderMinutes, isToday, t]);

  // Build flat list data
  const listData = useMemo(() => {
    const groupedItemIds = new Set<number>();
    const renderedGroupIds = new Set<number>();
    for (const group of todayGroups) {
      for (const item of group.items) groupedItemIds.add(item.id);
    }

    const items: ListItem[] = [{ type: 'header' }];
    for (const item of todayItems) {
      if (item.groupId && groupedItemIds.has(item.id)) {
        if (!renderedGroupIds.has(item.groupId)) {
          const group = todayGroups.find((g) => g.id === item.groupId);
          if (group) {
            items.push({ type: 'group', group });
            renderedGroupIds.add(item.groupId);
          }
        }
      } else {
        items.push({ type: 'single', item });
      }
    }
    return items;
  }, [todayItems, todayGroups]);

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  const handleItemPress = useCallback((item: EntryItem) => {
    if (item.kind === 'exercise') {
      if (isCardioItem(item)) {
        router.push({ pathname: '/(tabs)/freestyle/cardio', params: { editId: String(item.id) } });
      } else {
        router.push(`/exercise/${item.id}`);
      }
    } else {
      setMealDialogItem(item);
    }
  }, [router]);

  const handleDelete = useCallback((item: EntryItem) => {
    Alert.alert(t('common.delete'), t('freestyle.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: async () => {
        await deleteItem(item.id);
        if (user) loadToday(user.id, selectedDate);
      }},
    ]);
  }, [t, deleteItem, loadToday, user, selectedDate]);

  const handleDeleteGroup = useCallback((group: ExerciseGroup) => {
    Alert.alert(t('common.delete'), t('freestyle.deleteGroupConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => deleteGroup(group.id) },
    ]);
  }, [t, deleteGroup]);

  const handleConfirmMeal = useCallback(async (item: EntryItem) => {
    await confirmMeal(item.id);
    if (user) loadToday(user.id, selectedDate);
  }, [confirmMeal, loadToday, user, selectedDate]);

  const handleUnconfirmMeal = useCallback(async (item: EntryItem) => {
    await unconfirmMeal(item.id);
    if (user) loadToday(user.id, selectedDate);
  }, [unconfirmMeal, loadToday, user, selectedDate]);

  const allWorkoutPlans = useMemo(
    () => [...presetWorkouts, ...customWorkouts],
    [presetWorkouts, customWorkouts]
  );

  const allDietPlans = useMemo(
    () => [...presetDiets, ...customDiets],
    [presetDiets, customDiets]
  );

  const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const DAY_LABELS_PT: Record<string, string> = { monday: 'Segunda', tuesday: 'Terça', wednesday: 'Quarta', thursday: 'Quinta', friday: 'Sexta', saturday: 'Sábado', sunday: 'Domingo' };
  const DAY_LABELS_EN: Record<string, string> = { monday: 'Monday', tuesday: 'Tuesday', wednesday: 'Wednesday', thursday: 'Thursday', friday: 'Friday', saturday: 'Saturday', sunday: 'Sunday' };

  const planDays = useMemo(() => {
    if (!selectedPlan) return [];
    // Get unique days that have exercises
    const daysWithExercises = new Set<string>();
    for (const ex of selectedPlan.exercises) {
      if (ex.day) daysWithExercises.add(ex.day);
    }
    // If plan has day-specific exercises, show those days; otherwise show all plan days
    if (daysWithExercises.size > 0) {
      return selectedPlan.days.filter(d => daysWithExercises.has(d) || selectedPlan.exercises.some(e => !e.day));
    }
    return selectedPlan.days.length > 0 ? selectedPlan.days : DAY_NAMES;
  }, [selectedPlan]);

  const handleOpenCopyDialog = useCallback(() => {
    setCopyStep('plan');
    setSelectedPlan(null);
    setCopyDialogVisible(true);
  }, []);

  const handleSelectPlan = useCallback((plan: WorkoutPlan) => {
    setSelectedPlan(plan);
    // If plan has only 1 day or no day-specific exercises, copy directly
    if (plan.days.length <= 1 && plan.exercises.every(e => !e.day)) {
      handleCopyDay(plan, plan.days[0] || null);
    } else {
      setCopyStep('day');
    }
  }, []);

  const handleCopyDay = useCallback(async (plan: WorkoutPlan, day: string | null) => {
    if (!user?.id) return;
    try {
      const db = await getDatabase();
      const today = getTodayDate();

      // Get or create today's freestyle entry
      let entry = await db.getFirstAsync<{ id: number }>(
        'SELECT id FROM day_entries WHERE user_id = ? AND date = ? AND type = ?',
        [user.id, today, 'freestyle']
      );
      if (!entry) {
        const entryResult = await db.runAsync(
          'INSERT INTO day_entries (user_id, date, type, completed) VALUES (?, ?, ?, ?)',
          [user.id, today, 'freestyle', 0]
        );
        entry = { id: entryResult.lastInsertRowId };
      }

      // Filter exercises for the selected day
      const exercises = plan.exercises.filter(e => !e.day || e.day === day);

      // Group by groupTag
      const groupTagMap = new Map<string, typeof exercises>();
      const standalone: typeof exercises = [];
      for (const ex of exercises) {
        if (ex.groupTag) {
          if (!groupTagMap.has(ex.groupTag)) groupTagMap.set(ex.groupTag, []);
          groupTagMap.get(ex.groupTag)!.push(ex);
        } else {
          standalone.push(ex);
        }
      }

      const buildCreatedAt = (scheduledTime?: string) => {
        if (scheduledTime) {
          const [h, m] = scheduledTime.split(':').map(Number);
          const d = new Date();
          d.setHours(h || 0, m || 0, 0, 0);
          return d.toISOString();
        }
        return new Date().toISOString();
      };

      // Insert standalone exercises
      for (const exercise of standalone) {
        await db.runAsync(
          'INSERT INTO entry_items (entry_id, kind, name, sets, reps, load, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [entry.id, 'exercise', exercise.name, exercise.sets, exercise.reps, exercise.load ?? null, buildCreatedAt(exercise.scheduledTime)]
        );
      }

      // Insert grouped exercises
      for (const [, groupExercises] of groupTagMap) {
        const groupType = groupExercises.length >= 3 ? 'triset' : 'biset';
        const groupResult = await db.runAsync(
          'INSERT INTO exercise_groups (entry_id, group_type, rest_timer_seconds) VALUES (?, ?, ?)',
          [entry.id, groupType, 60]
        );
        const groupId = groupResult.lastInsertRowId;
        for (const exercise of groupExercises) {
          await db.runAsync(
            'INSERT INTO entry_items (entry_id, kind, name, sets, reps, load, group_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [entry.id, 'exercise', exercise.name, exercise.sets, exercise.reps, exercise.load ?? null, groupId, buildCreatedAt(exercise.scheduledTime)]
          );
        }
      }

      setCopyDialogVisible(false);
      // Reload entries
      loadEntriesByDate(user.id, 'freestyle', selectedDate);
      Alert.alert(t('common.success'), t('freestyle.copySuccess'));
    } catch (error) {
      console.error('Copy workout error:', error);
      Alert.alert(t('common.error'));
    }
  }, [user?.id, selectedDate, loadEntriesByDate, t]);

  // --- Copy meal handlers ---

  const dietPlanDays = useMemo(() => {
    if (!selectedDietPlan) return [];
    const daysWithMeals = new Set<string>();
    for (const m of selectedDietPlan.meals) {
      if (m.day) daysWithMeals.add(m.day);
    }
    if (daysWithMeals.size > 0) {
      const planDaysArr = selectedDietPlan.days ?? [];
      return planDaysArr.length > 0
        ? planDaysArr.filter(d => daysWithMeals.has(d) || selectedDietPlan.meals.some(m => !m.day))
        : DAY_NAMES.filter(d => daysWithMeals.has(d));
    }
    return selectedDietPlan.days && selectedDietPlan.days.length > 0 ? selectedDietPlan.days : DAY_NAMES;
  }, [selectedDietPlan]);

  const handleOpenCopyMealDialog = useCallback(() => {
    setCopyMealStep('plan');
    setSelectedDietPlan(null);
    setCopyMealDialogVisible(true);
  }, []);

  const handleSelectDietPlan = useCallback((plan: DietPlan) => {
    setSelectedDietPlan(plan);
    const hasDaySpecific = plan.meals.some(m => !!m.day);
    if (!hasDaySpecific || (plan.days && plan.days.length <= 1)) {
      handleCopyMealDay(plan, plan.days?.[0] || null);
    } else {
      setCopyMealStep('day');
    }
  }, []);

  const handleCopyMealDay = useCallback(async (plan: DietPlan, day: string | null) => {
    if (!user?.id) return;
    try {
      const db = await getDatabase();
      const today = getTodayDate();

      // Get or create today's freestyle entry
      let entry = await db.getFirstAsync<{ id: number }>(
        'SELECT id FROM day_entries WHERE user_id = ? AND date = ? AND type = ?',
        [user.id, today, 'freestyle']
      );
      if (!entry) {
        const entryResult = await db.runAsync(
          'INSERT INTO day_entries (user_id, date, type, completed) VALUES (?, ?, ?, ?)',
          [user.id, today, 'freestyle', 0]
        );
        entry = { id: entryResult.lastInsertRowId };
      }

      // Filter meals for the selected day
      const meals = plan.meals.filter(m => !m.day || m.day === day);

      const buildCreatedAt = (scheduledTime?: string) => {
        if (scheduledTime) {
          const [h, m] = scheduledTime.split(':').map(Number);
          const d = new Date();
          d.setHours(h || 0, m || 0, 0, 0);
          return d.toISOString();
        }
        return new Date().toISOString();
      };

      for (const meal of meals) {
        await db.runAsync(
          'INSERT INTO entry_items (entry_id, kind, name, foods, calories, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          [entry.id, 'meal', meal.name, JSON.stringify(meal.foods), meal.calories ?? null, buildCreatedAt(meal.scheduledTime)]
        );
      }

      setCopyMealDialogVisible(false);
      loadEntriesByDate(user.id, 'freestyle', selectedDate);
      loadToday(user.id, selectedDate);
      Alert.alert(t('common.success'), t('freestyle.copyMealSuccess'));
    } catch (error) {
      console.error('Copy meal error:', error);
      Alert.alert(t('common.error'));
    }
  }, [user?.id, selectedDate, loadEntriesByDate, loadToday, t]);

  const handleEditItem = useCallback((item: EntryItem) => {
    if (item.kind === 'exercise') {
      if (isCardioItem(item)) {
        router.push({ pathname: '/(tabs)/freestyle/cardio', params: { editId: String(item.id) } });
      } else {
        router.push({
          pathname: '/(tabs)/freestyle/add-exercise',
          params: {
            editId: String(item.id),
            editName: item.name,
            editSets: item.sets != null ? String(item.sets) : '',
            editReps: item.reps != null ? String(item.reps) : '',
            editLoad: item.load != null ? String(item.load) : '',
            editNotes: item.notes ?? '',
            editImagePath: item.imagePath ?? '',
            editTime: item.createdAt ?? '',
          },
        });
      }
    } else {
      router.push({
        pathname: '/(tabs)/freestyle/add-meal',
        params: {
          editId: String(item.id),
          editName: item.name,
          editFoods: item.foods ? JSON.stringify(item.foods) : '',
          editCalories: item.calories != null ? String(item.calories) : '',
          editNotes: item.notes ?? '',
          editTime: item.createdAt ?? '',
        },
      });
    }
  }, [router]);

  const handleEditGroup = useCallback((group: ExerciseGroup) => {
    const names = group.items.map((gi) => gi.name);
    router.push({
      pathname: '/(tabs)/freestyle/add-group',
      params: {
        editGroupId: String(group.id),
        editGroupType: group.groupType,
        editNames: JSON.stringify(names),
        editRestTimer: String(group.restTimerSeconds ?? 60),
        editTime: group.items[0]?.createdAt ?? '',
      },
    });
  }, [router]);

  const swipeableRefs = useRef<Map<string, Swipeable>>(new Map());

  const closeSwipeable = useCallback((key: string) => {
    swipeableRefs.current.get(key)?.close();
  }, []);

  const renderLeftActions = useCallback((_progress: Animated.AnimatedInterpolation<number>, dragX: Animated.AnimatedInterpolation<number>) => {
    const scale = dragX.interpolate({ inputRange: [0, 80], outputRange: [0.5, 1], extrapolate: 'clamp' });
    return (
      <View style={styles.swipeActionLeft}>
        <Animated.View style={[styles.swipeIconContainer, { transform: [{ scale }] }]}>
          <MaterialCommunityIcons name="pencil" size={22} color="#FFFFFF" />
          <Text style={styles.swipeActionText}>{t('common.edit')}</Text>
        </Animated.View>
      </View>
    );
  }, [styles, t]);

  const renderRightActions = useCallback((_progress: Animated.AnimatedInterpolation<number>, dragX: Animated.AnimatedInterpolation<number>) => {
    const scale = dragX.interpolate({ inputRange: [-80, 0], outputRange: [1, 0.5], extrapolate: 'clamp' });
    return (
      <View style={styles.swipeActionRight}>
        <Animated.View style={[styles.swipeIconContainer, { transform: [{ scale }] }]}>
          <MaterialCommunityIcons name="trash-can-outline" size={22} color="#FFFFFF" />
          <Text style={styles.swipeActionText}>{t('common.delete')}</Text>
        </Animated.View>
      </View>
    );
  }, [styles, t]);

  const getItemDetails = useCallback((item: EntryItem): string => {
    if (item.kind === 'exercise') {
      if (isCardioItem(item)) {
        try {
          const data = JSON.parse(item.notes!);
          const parts: string[] = [];
          if (data.durationMin) parts.push(`${data.durationMin} min`);
          if (data.distanceKm) parts.push(`${data.distanceKm} km`);
          if (item.calories != null && item.calories > 0) parts.push(`${Math.round(item.calories)} kcal`);
          return parts.join(' · ') || '';
        } catch { /* fall through */ }
      }
      const parts: string[] = [];
      if (item.sets != null) parts.push(`${item.sets} ${t('freestyle.sets').toLowerCase()}`);
      if (item.reps != null) parts.push(item.isometric ? `${item.reps}s` : `${item.reps} rep`);
      if (!item.isometric && item.load != null && item.load > 0) parts.push(`${item.load.toLocaleString()} kg`);
      return parts.join(' · ') || '';
    }
    return '';
  }, [t]);

  // ---------------------------------------------------------------------------
  // Render helpers
  // ---------------------------------------------------------------------------

  const renderHeader = () => (
    <View>
      {/* Title + date navigation */}
      <View style={styles.titleSection}>
        <Text style={styles.screenTitle}>{t('freestyle.title')}</Text>
        <View style={styles.dateNav}>
          <IconButton icon="chevron-left" size={20} iconColor={c.textSecondary} onPress={goToPreviousDay} style={styles.dateBtn} />
          <TouchableOpacity onPress={!isToday ? goToToday : undefined}>
            <Text style={[styles.dateLabel, !isToday && styles.dateLabelTap]}>{dateLabel}</Text>
          </TouchableOpacity>
          <IconButton icon="chevron-right" size={20} iconColor={c.textSecondary} onPress={goToNextDay} style={styles.dateBtn} />
        </View>
      </View>

      {/* Stat cards */}
      <View style={styles.statRow}>
        <View style={[styles.statCard, shadows.sm]}>
          <Text style={[styles.statValue, { color: c.secondary }]}>{todayCaloriesConsumed.toLocaleString()}</Text>
          <Text style={styles.statLabel}>{isPt ? 'CALORIAS INGERIDAS' : 'CALORIES CONSUMED'}</Text>
        </View>
        <View style={[styles.statCard, shadows.sm]}>
          <Text style={[styles.statValue, { color: c.tertiary }]}>{todayCaloriesBurned.toLocaleString()}</Text>
          <Text style={styles.statLabel}>{isPt ? 'CALORIAS GASTAS' : 'CALORIES BURNED'}</Text>
        </View>
      </View>

      {/* Divider */}
      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>{isPt ? 'REGISTRO DIÁRIO' : 'DAILY LOG'}</Text>
        <View style={styles.dividerLine} />
      </View>
    </View>
  );

  const renderSingleItem = (item: EntryItem) => {
    const isExercise = item.kind === 'exercise';
    const isMeal = item.kind === 'meal';
    const isCardio = isCardioItem(item);
    const time = formatTime(item.createdAt);
    const iconName = isCardio ? 'run' : isExercise ? 'dumbbell' : getMealIcon(item.name);
    const iconBg = isCardio
      ? c.secondary + '18'
      : isExercise
      ? c.primaryContainer + '18'
      : c.tertiary + '10';
    const iconColor = isCardio ? c.secondary : isExercise ? c.primary : c.tertiary;
    const details = getItemDetails(item);
    const isConfirmed = !!item.confirmedAt;
    const swipeKey = `item-${item.id}`;

    return (
      <Swipeable
        ref={(ref) => { if (ref) swipeableRefs.current.set(swipeKey, ref); }}
        renderLeftActions={renderLeftActions}
        renderRightActions={renderRightActions}
        onSwipeableOpen={(direction) => {
          closeSwipeable(swipeKey);
          if (direction === 'right') {
            handleDelete(item);
          } else {
            handleEditItem(item);
          }
        }}
        overshootLeft={false}
        overshootRight={false}
        friction={2}
      >
        <TouchableOpacity
          style={[styles.itemCard, shadows.sm]}
          activeOpacity={0.7}
          onPress={() => handleItemPress(item)}
        >
          <View style={[styles.itemIcon, { backgroundColor: iconBg }]}>
            <MaterialCommunityIcons name={iconName as any} size={24} color={iconColor} />
          </View>
          <View style={styles.itemContent}>
            <View style={styles.itemTopRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                <View style={styles.itemMetaRow}>
                  <MaterialCommunityIcons name="clock-outline" size={12} color={c.textSecondary} />
                  <Text style={styles.itemTime}>{time}</Text>
                </View>
              </View>
              <View style={styles.itemRight}>
                {item.calories != null && item.calories > 0 && (
                  <Text style={styles.itemKcal}>
                    {Math.round(item.calories)} <Text style={styles.itemKcalUnit}>kcal</Text>
                  </Text>
                )}
                {isMeal && (
                  isConfirmed ? (
                    <TouchableOpacity
                      style={[styles.badge, { backgroundColor: c.secondary + '15' }]}
                      onPress={() => handleUnconfirmMeal(item)}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons name="check-circle" size={11} color={c.secondary} />
                      <Text style={[styles.badgeText, { color: c.secondary }]}>
                        {isPt ? 'FEITO' : 'DONE'}
                      </Text>
                    </TouchableOpacity>
                  ) : isToday ? (
                    <TouchableOpacity
                      style={[styles.badge, { backgroundColor: c.surfaceContainerHigh }]}
                      onPress={() => handleConfirmMeal(item)}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons name="circle-outline" size={11} color={c.textSecondary} />
                      <Text style={[styles.badgeText, { color: c.textSecondary }]}>
                        {isPt ? 'PENDENTE' : 'PENDING'}
                      </Text>
                    </TouchableOpacity>
                  ) : null
                )}
                {isExercise && isConfirmed && (
                  <View style={[styles.badge, { backgroundColor: c.secondary + '15' }]}>
                    <MaterialCommunityIcons name="check-circle" size={11} color={c.secondary} />
                    <Text style={[styles.badgeText, { color: c.secondary }]}>
                      {isPt ? 'FEITO' : 'DONE'}
                    </Text>
                  </View>
                )}
              </View>
            </View>
            {details !== '' && <Text style={styles.itemDetails}>{details}</Text>}
          </View>
        </TouchableOpacity>
      </Swipeable>
    );
  };

  const renderGroupCard = (group: ExerciseGroup) => {
    const groupLabel = group.groupType === 'biset' ? t('freestyle.biset') : t('freestyle.triset');
    const totalCalories = group.items.reduce((sum, gi) => sum + (gi.calories ?? 0), 0);
    const allConfirmed = group.items.length > 0 && group.items.every((gi) => !!gi.confirmedAt);
    const swipeKey = `group-${group.id}`;

    return (
      <Swipeable
        ref={(ref) => { if (ref) swipeableRefs.current.set(swipeKey, ref); }}
        renderLeftActions={renderLeftActions}
        renderRightActions={renderRightActions}
        onSwipeableOpen={(direction) => {
          closeSwipeable(swipeKey);
          if (direction === 'right') {
            handleDeleteGroup(group);
          } else {
            handleEditGroup(group);
          }
        }}
        overshootLeft={false}
        overshootRight={false}
        friction={2}
      >
        <TouchableOpacity
          style={[styles.itemCard, shadows.sm]}
          activeOpacity={0.7}
          onPress={() => router.push(`/exercise-group/${group.id}`)}
        >
          <View style={[styles.itemIcon, { backgroundColor: c.accent + '18' }]}>
            <MaterialCommunityIcons name="link-variant" size={24} color={c.accent} />
          </View>
          <View style={styles.itemContent}>
            <View style={styles.itemTopRow}>
              <View style={{ flex: 1 }}>
                <View style={[styles.groupBadge, { backgroundColor: c.accent }]}>
                  <Text style={styles.groupBadgeText}>{groupLabel}</Text>
                </View>
                {group.items.map((gi, idx) => (
                  <Text key={gi.id} style={styles.groupExerciseName} numberOfLines={1}>
                    {String.fromCharCode(65 + idx)}. {gi.name}
                    {gi.sets != null ? ` · ${gi.sets}x${gi.reps}` : ''}
                  </Text>
                ))}
              </View>
              <View style={styles.itemRight}>
                {totalCalories > 0 && (
                  <Text style={styles.itemKcal}>
                    {Math.round(totalCalories)} <Text style={styles.itemKcalUnit}>kcal</Text>
                  </Text>
                )}
                {allConfirmed && (
                  <View style={[styles.badge, { backgroundColor: c.secondary + '15' }]}>
                    <MaterialCommunityIcons name="check-circle" size={11} color={c.secondary} />
                    <Text style={[styles.badgeText, { color: c.secondary }]}>
                      {isPt ? 'FEITO' : 'DONE'}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        </TouchableOpacity>
      </Swipeable>
    );
  };

  const renderItem = ({ item: listItem }: { item: ListItem }) => {
    if (listItem.type === 'header') return renderHeader();
    if (listItem.type === 'group') return renderGroupCard(listItem.group);
    return renderSingleItem(listItem.item);
  };

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconBg}>
        <MaterialCommunityIcons name="clipboard-text-outline" size={48} color={c.outlineVariant} />
      </View>
      <Text style={styles.emptyTitle}>{t('freestyle.noEntries')}</Text>
    </View>
  );

  const keyExtractor = (listItem: ListItem, index: number) => {
    if (listItem.type === 'header') return 'header';
    if (listItem.type === 'group') return `group-${listItem.group.id}`;
    return `item-${listItem.item.id}`;
  };

  return (
    <View style={styles.container}>
      {/* Header bar */}
      <View style={styles.appBar}>
        <View style={styles.appBarLeft}>
          <View style={styles.avatarSmall}>
            <MaterialCommunityIcons name="account" size={16} color={c.primary} />
          </View>
          <Text style={styles.appBarBrand}>FitFlow</Text>
        </View>
        <IconButton
          icon="cog"
          size={22}
          iconColor={c.textSecondary}
          onPress={() => router.push('/settings')}
        />
      </View>

      <FlatList
        data={listData}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListFooterComponent={todayItems.length === 0 ? renderEmpty : null}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      />

      {/* FAB */}
      <FAB.Group
        open={fabOpen}
        visible={isToday}
        icon={fabOpen ? 'close' : 'plus'}
        actions={[
          { icon: 'dumbbell', label: t('freestyle.categoryWorkout'), onPress: () => setCategoryMenu('workout'), color: c.primary, style: { backgroundColor: c.surface } },
          { icon: 'food', label: t('freestyle.categoryMeal'), onPress: () => setCategoryMenu('meal'), color: c.tertiary, style: { backgroundColor: c.surface } },
        ]}
        onStateChange={({ open }) => setFabOpen(open)}
        fabStyle={{ backgroundColor: c.tertiary }}
        color="#FFFFFF"
      />

      {/* Category bottom sheet */}
      <Portal>
        <Dialog
          visible={categoryMenu !== null}
          onDismiss={() => setCategoryMenu(null)}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>
            {categoryMenu === 'workout' ? t('freestyle.categoryWorkout') : t('freestyle.categoryMeal')}
          </Dialog.Title>
          <Dialog.Content>
            {categoryMenu === 'workout' ? (
              <View style={{ gap: 8 }}>
                <TouchableOpacity
                  style={styles.copyPlanItem}
                  onPress={() => { setCategoryMenu(null); router.push('/(tabs)/freestyle/add-exercise'); }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.copyPlanIcon, { backgroundColor: c.primary + '15' }]}>
                    <MaterialCommunityIcons name="dumbbell" size={20} color={c.primary} />
                  </View>
                  <Text style={styles.copyPlanName}>{t('freestyle.addExercise')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.copyPlanItem}
                  onPress={() => { setCategoryMenu(null); router.push('/(tabs)/freestyle/add-group'); }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.copyPlanIcon, { backgroundColor: c.accent + '15' }]}>
                    <MaterialCommunityIcons name="link-variant" size={20} color={c.accent} />
                  </View>
                  <Text style={styles.copyPlanName}>{t('freestyle.addGroup')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.copyPlanItem}
                  onPress={() => { setCategoryMenu(null); router.push('/(tabs)/freestyle/cardio'); }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.copyPlanIcon, { backgroundColor: c.secondary + '15' }]}>
                    <MaterialCommunityIcons name="run" size={20} color={c.secondary} />
                  </View>
                  <Text style={styles.copyPlanName}>{t('freestyle.addCardio')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.copyPlanItem}
                  onPress={() => { setCategoryMenu(null); handleOpenCopyDialog(); }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.copyPlanIcon, { backgroundColor: c.primary + '15' }]}>
                    <MaterialCommunityIcons name="content-copy" size={20} color={c.primary} />
                  </View>
                  <Text style={styles.copyPlanName}>{t('freestyle.copyWorkout')}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ gap: 8 }}>
                <TouchableOpacity
                  style={styles.copyPlanItem}
                  onPress={() => { setCategoryMenu(null); router.push('/(tabs)/freestyle/add-meal'); }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.copyPlanIcon, { backgroundColor: c.tertiary + '15' }]}>
                    <MaterialCommunityIcons name="food" size={20} color={c.tertiary} />
                  </View>
                  <Text style={styles.copyPlanName}>{t('freestyle.addMeal')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.copyPlanItem}
                  onPress={() => { setCategoryMenu(null); handleOpenCopyMealDialog(); }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.copyPlanIcon, { backgroundColor: c.tertiary + '15' }]}>
                    <MaterialCommunityIcons name="food-variant" size={20} color={c.tertiary} />
                  </View>
                  <Text style={styles.copyPlanName}>{t('freestyle.copyMeal')}</Text>
                </TouchableOpacity>
              </View>
            )}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setCategoryMenu(null)} textColor={c.textSecondary}>
              {t('common.cancel')}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* Copy workout dialog */}
      <Portal>
        <Dialog
          visible={copyDialogVisible}
          onDismiss={() => setCopyDialogVisible(false)}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>
            {copyStep === 'plan' ? t('freestyle.copyWorkoutTitle') : selectedPlan?.name}
          </Dialog.Title>
          <Dialog.Content>
            {copyStep === 'plan' ? (
              allWorkoutPlans.length === 0 ? (
                <Text style={{ fontFamily: fonts.body, color: c.textSecondary, textAlign: 'center', paddingVertical: 20 }}>
                  {t('freestyle.noPlans')}
                </Text>
              ) : (
                <View style={{ gap: 8 }}>
                  <Text style={{ fontFamily: fonts.labelBold, fontSize: 10, letterSpacing: 1.5, color: c.textSecondary, marginBottom: 4 }}>
                    {t('freestyle.selectPlan').toUpperCase()}
                  </Text>
                  {allWorkoutPlans.map((plan) => (
                    <TouchableOpacity
                      key={plan.id}
                      style={styles.copyPlanItem}
                      onPress={() => handleSelectPlan(plan)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.copyPlanIcon, { backgroundColor: c.primary + '15' }]}>
                        <MaterialCommunityIcons name="dumbbell" size={20} color={c.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.copyPlanName}>{plan.name}</Text>
                        <Text style={styles.copyPlanMeta}>
                          {plan.exercises.length} {isPt ? 'exercícios' : 'exercises'} · {plan.days.length} {isPt ? 'dias' : 'days'}
                        </Text>
                      </View>
                      <MaterialCommunityIcons name="chevron-right" size={20} color={c.textSecondary} />
                    </TouchableOpacity>
                  ))}
                </View>
              )
            ) : (
              <View style={{ gap: 8 }}>
                <Text style={{ fontFamily: fonts.labelBold, fontSize: 10, letterSpacing: 1.5, color: c.textSecondary, marginBottom: 4 }}>
                  {t('freestyle.selectDay').toUpperCase()}
                </Text>
                {planDays.map((day) => {
                  const dayLabel = isPt ? DAY_LABELS_PT[day] : DAY_LABELS_EN[day];
                  const dayExercises = selectedPlan!.exercises.filter(e => !e.day || e.day === day);
                  return (
                    <TouchableOpacity
                      key={day}
                      style={styles.copyPlanItem}
                      onPress={() => handleCopyDay(selectedPlan!, day)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.copyPlanIcon, { backgroundColor: c.secondary + '15' }]}>
                        <MaterialCommunityIcons name="calendar" size={20} color={c.secondary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.copyPlanName}>{dayLabel}</Text>
                        <Text style={styles.copyPlanMeta}>
                          {dayExercises.length} {isPt ? 'exercícios' : 'exercises'}
                        </Text>
                      </View>
                      <MaterialCommunityIcons name="chevron-right" size={20} color={c.textSecondary} />
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </Dialog.Content>
          <Dialog.Actions>
            {copyStep === 'day' && (
              <Button onPress={() => { setCopyStep('plan'); setSelectedPlan(null); }}>
                {t('common.back')}
              </Button>
            )}
            <Button onPress={() => setCopyDialogVisible(false)}>
              {t('common.cancel')}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* Copy meal dialog */}
      <Portal>
        <Dialog
          visible={copyMealDialogVisible}
          onDismiss={() => setCopyMealDialogVisible(false)}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>
            {copyMealStep === 'plan' ? t('freestyle.copyMealTitle') : selectedDietPlan?.name}
          </Dialog.Title>
          <Dialog.Content>
            {copyMealStep === 'plan' ? (
              allDietPlans.length === 0 ? (
                <Text style={{ fontFamily: fonts.body, color: c.textSecondary, textAlign: 'center', paddingVertical: 20 }}>
                  {t('freestyle.noDietPlans')}
                </Text>
              ) : (
                <View style={{ gap: 8 }}>
                  <Text style={{ fontFamily: fonts.labelBold, fontSize: 10, letterSpacing: 1.5, color: c.textSecondary, marginBottom: 4 }}>
                    {t('freestyle.selectPlan').toUpperCase()}
                  </Text>
                  {allDietPlans.map((plan) => (
                    <TouchableOpacity
                      key={plan.id}
                      style={styles.copyPlanItem}
                      onPress={() => handleSelectDietPlan(plan)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.copyPlanIcon, { backgroundColor: c.tertiary + '15' }]}>
                        <MaterialCommunityIcons name="food-apple" size={20} color={c.tertiary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.copyPlanName}>{plan.name}</Text>
                        <Text style={styles.copyPlanMeta}>
                          {plan.meals.length} {isPt ? 'refeições' : 'meals'} · {plan.totalCalories} kcal
                        </Text>
                      </View>
                      <MaterialCommunityIcons name="chevron-right" size={20} color={c.textSecondary} />
                    </TouchableOpacity>
                  ))}
                </View>
              )
            ) : (
              <View style={{ gap: 8 }}>
                <Text style={{ fontFamily: fonts.labelBold, fontSize: 10, letterSpacing: 1.5, color: c.textSecondary, marginBottom: 4 }}>
                  {t('freestyle.selectDay').toUpperCase()}
                </Text>
                {dietPlanDays.map((day) => {
                  const dayLabel = isPt ? DAY_LABELS_PT[day] : DAY_LABELS_EN[day];
                  const dayMeals = selectedDietPlan!.meals.filter(m => !m.day || m.day === day);
                  return (
                    <TouchableOpacity
                      key={day}
                      style={styles.copyPlanItem}
                      onPress={() => handleCopyMealDay(selectedDietPlan!, day)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.copyPlanIcon, { backgroundColor: c.secondary + '15' }]}>
                        <MaterialCommunityIcons name="calendar" size={20} color={c.secondary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.copyPlanName}>{dayLabel}</Text>
                        <Text style={styles.copyPlanMeta}>
                          {dayMeals.length} {isPt ? 'refeições' : 'meals'}
                        </Text>
                      </View>
                      <MaterialCommunityIcons name="chevron-right" size={20} color={c.textSecondary} />
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </Dialog.Content>
          <Dialog.Actions>
            {copyMealStep === 'day' && (
              <Button onPress={() => { setCopyMealStep('plan'); setSelectedDietPlan(null); }}>
                {t('common.back')}
              </Button>
            )}
            <Button onPress={() => setCopyMealDialogVisible(false)}>
              {t('common.cancel')}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* Meal detail dialog */}
      {mealDialogItem && (
        <Portal>
          <Dialog visible onDismiss={() => setMealDialogItem(null)} style={styles.dialog}>
            <Dialog.Title style={styles.dialogTitle}>{mealDialogItem.name}</Dialog.Title>
            <Dialog.Content>
              {mealDialogItem.calories != null && mealDialogItem.calories > 0 && (
                <View style={styles.mealDialogKcalCard}>
                  <Text style={styles.mealDialogKcalValue}>{Math.round(mealDialogItem.calories)}</Text>
                  <Text style={styles.mealDialogKcalLabel}>{isPt ? 'KCAL TOTAIS' : 'TOTAL KCAL'}</Text>
                </View>
              )}
              {mealDialogItem.foods && mealDialogItem.foods.length > 0 && (
                <View style={styles.mealDialogFoods}>
                  <Text style={styles.mealDialogFoodsTitle}>{isPt ? 'ITENS CONSUMIDOS' : 'ITEMS CONSUMED'}</Text>
                  {mealDialogItem.foods.map((food, idx) => (
                    <View key={idx} style={styles.mealDialogFoodRow}>
                      <View style={[styles.mealDialogFoodItem, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
                        <Text style={styles.mealDialogFoodText}>{food.name}</Text>
                        {food.calories > 0 && (
                          <Text style={[styles.mealDialogFoodText, { color: c.textSecondary }]}>{food.calories} kcal</Text>
                        )}
                      </View>
                    </View>
                  ))}
                </View>
              )}
              {mealDialogItem.notes && (
                <Text style={styles.mealDialogNotes}>{mealDialogItem.notes}</Text>
              )}
            </Dialog.Content>
            <Dialog.Actions>
              <Button mode="contained" onPress={() => setMealDialogItem(null)} style={styles.dialogBtn}>
                {isPt ? 'FECHAR' : 'CLOSE'}
              </Button>
            </Dialog.Actions>
          </Dialog>
        </Portal>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

function createStyles(c: ColorScheme, isDark: boolean) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    // App bar
    appBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingTop: 52,
      paddingBottom: 4,
      backgroundColor: c.background,
    },
    appBarLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    avatarSmall: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: c.surfaceContainerHigh,
      alignItems: 'center',
      justifyContent: 'center',
    },
    appBarBrand: {
      fontFamily: fonts.headline,
      fontSize: 20,
      color: c.primary,
      letterSpacing: -0.5,
    },
    // Title section
    titleSection: {
      paddingHorizontal: 4,
      marginBottom: 20,
    },
    screenTitle: {
      fontFamily: fonts.headlineExtraBold,
      fontSize: 30,
      color: c.primary,
      letterSpacing: -1,
      marginBottom: 2,
    },
    dateNav: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    dateBtn: {
      margin: 0,
    },
    dateLabel: {
      fontFamily: fonts.bodyMedium,
      fontSize: 14,
      color: c.textSecondary,
    },
    dateLabelTap: {
      textDecorationLine: 'underline',
    },
    // Stat cards
    statRow: {
      flexDirection: 'row',
      gap: 10,
      marginBottom: 20,
    },
    statCard: {
      flex: 1,
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
      padding: 16,
    },
    statValue: {
      fontFamily: fonts.headlineExtraBold,
      fontSize: 26,
      letterSpacing: -0.5,
    },
    statLabel: {
      fontFamily: fonts.labelBold,
      fontSize: 9,
      letterSpacing: 1.5,
      color: c.textSecondary,
      marginTop: 4,
    },
    // Divider
    dividerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginBottom: 16,
    },
    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: c.surfaceContainerHigh,
    },
    dividerText: {
      fontFamily: fonts.labelBold,
      fontSize: 10,
      letterSpacing: 2,
      color: c.textSecondary,
    },
    // List
    list: {
      padding: 16,
      paddingBottom: 96,
    },
    // Item card
    itemCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
      padding: 16,
      marginBottom: 10,
      gap: 14,
    },
    itemIcon: {
      width: 52,
      height: 52,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    itemContent: {
      flex: 1,
    },
    itemTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
    },
    itemName: {
      fontFamily: fonts.headline,
      fontSize: 16,
      color: c.primary,
    },
    itemMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginTop: 3,
    },
    itemTime: {
      fontFamily: fonts.bodyMedium,
      fontSize: 12,
      color: c.textSecondary,
    },
    itemRight: {
      alignItems: 'flex-end',
      gap: 6,
    },
    itemKcal: {
      fontFamily: fonts.headlineExtraBold,
      fontSize: 16,
      color: c.primary,
    },
    itemKcalUnit: {
      fontFamily: fonts.labelBold,
      fontSize: 9,
      color: c.textSecondary,
    },
    itemDetails: {
      fontFamily: fonts.body,
      fontSize: 12,
      color: c.textSecondary,
      marginTop: 4,
    },
    // Badge
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 10,
    },
    badgeText: {
      fontFamily: fonts.labelBold,
      fontSize: 9,
      letterSpacing: 0.5,
    },
    // Swipe actions
    swipeActionLeft: {
      backgroundColor: c.accent,
      borderRadius: borderRadius.md,
      justifyContent: 'center',
      alignItems: 'flex-start',
      paddingHorizontal: 24,
      marginBottom: 10,
    },
    swipeActionRight: {
      backgroundColor: '#E53935',
      borderRadius: borderRadius.md,
      justifyContent: 'center',
      alignItems: 'flex-end',
      paddingHorizontal: 24,
      marginBottom: 10,
    },
    swipeIconContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
    },
    swipeActionText: {
      fontFamily: fonts.labelBold,
      fontSize: 10,
      color: '#FFFFFF',
      letterSpacing: 0.5,
    },
    // Group
    groupBadge: {
      alignSelf: 'flex-start',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
      marginBottom: 6,
    },
    groupBadgeText: {
      fontFamily: fonts.labelBold,
      fontSize: 10,
      color: '#FFFFFF',
      letterSpacing: 0.5,
    },
    groupExerciseName: {
      fontFamily: fonts.bodyMedium,
      fontSize: 13,
      color: c.text,
      marginTop: 2,
    },
    // Empty
    emptyContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      paddingVertical: 48,
    },
    emptyIconBg: {
      width: 88,
      height: 88,
      borderRadius: 44,
      backgroundColor: c.surfaceContainerLow,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    emptyTitle: {
      fontFamily: fonts.bodyMedium,
      color: c.textSecondary,
      textAlign: 'center',
      paddingHorizontal: 40,
    },
    // Dialog
    dialog: {
      borderRadius: borderRadius.xl,
      backgroundColor: c.surface,
    },
    dialogTitle: {
      fontFamily: fonts.headlineExtraBold,
      color: c.primary,
      textAlign: 'center',
    },
    dialogBtn: {
      borderRadius: borderRadius.full,
      flex: 1,
    },
    // Meal dialog
    mealDialogKcalCard: {
      backgroundColor: c.secondaryContainer + '20',
      borderRadius: borderRadius.md,
      padding: 20,
      alignItems: 'center',
      marginBottom: 20,
    },
    mealDialogKcalValue: {
      fontFamily: fonts.headlineExtraBold,
      fontSize: 42,
      color: c.secondary,
      letterSpacing: -2,
    },
    mealDialogKcalLabel: {
      fontFamily: fonts.labelBold,
      fontSize: 11,
      letterSpacing: 2,
      color: c.textSecondary,
      marginTop: 4,
    },
    mealDialogFoods: {
      gap: 8,
    },
    mealDialogFoodsTitle: {
      fontFamily: fonts.labelBold,
      fontSize: 11,
      letterSpacing: 1.5,
      color: c.textSecondary,
      marginBottom: 4,
    },
    mealDialogFoodRow: {
      marginBottom: 4,
    },
    mealDialogFoodItem: {
      backgroundColor: c.surfaceContainerLow,
      borderRadius: borderRadius.sm,
      padding: 14,
    },
    mealDialogFoodText: {
      fontFamily: fonts.headline,
      fontSize: 14,
      color: c.primary,
    },
    mealDialogNotes: {
      fontFamily: fonts.body,
      fontSize: 13,
      fontStyle: 'italic',
      color: c.textSecondary,
      marginTop: 12,
    },
    // Copy workout dialog
    copyPlanItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 12,
      paddingHorizontal: 12,
      borderRadius: borderRadius.sm,
      backgroundColor: c.surfaceContainerLow,
    },
    copyPlanIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    copyPlanName: {
      fontFamily: fonts.headline,
      fontSize: 15,
      color: c.text,
    },
    copyPlanMeta: {
      fontFamily: fonts.body,
      fontSize: 12,
      color: c.textSecondary,
      marginTop: 2,
    },
  });
}
