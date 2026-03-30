import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Dimensions,
} from 'react-native';
import {
  Text,
  Button,
  IconButton,
  Dialog,
  Portal,
  TextInput,
} from 'react-native-paper';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { Calendar, DateData, LocaleConfig } from 'react-native-calendars';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { useAuthStore, UserSex } from '../../stores/authStore';
import { useBodyStore } from '../../stores/bodyStore';
import { useDailyTrackingStore } from '../../stores/dailyTrackingStore';
import { useEntryStore } from '../../stores/entryStore';
import { useWorkoutStore } from '../../stores/workoutStore';
import { EntryItem } from '../../types';
import { ColorScheme, shadows, borderRadius, fonts } from '../../theme';
import { useAppColors } from '../../theme/ThemeContext';
import { getDatabase } from '../../db/database';

// ---------------------------------------------------------------------------
// Calendar locale config
// ---------------------------------------------------------------------------

LocaleConfig.locales['pt-BR'] = {
  monthNames: [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
  ],
  monthNamesShort: [
    'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
    'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
  ],
  dayNames: [
    'Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira',
    'Quinta-feira', 'Sexta-feira', 'Sábado',
  ],
  dayNamesShort: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
  today: 'Hoje',
};

LocaleConfig.locales['en'] = LocaleConfig.locales[''];

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface DayEntryRow {
  id: number;
  user_id: number;
  date: string;
  type: 'freestyle' | 'workout';
  completed: number;
}

interface EntryItemRow {
  id: number;
  entry_id: number;
  kind: 'exercise' | 'meal';
  name: string;
  sets?: number;
  reps?: number;
  load?: number;
  foods?: string;
  calories?: number;
  notes?: string;
  created_at?: string;
  confirmed_at?: string;
}

interface MarkedDates {
  [date: string]: {
    dots: Array<{ key: string; color: string }>;
    selected?: boolean;
    selectedColor?: string;
  };
}

// ---------------------------------------------------------------------------
// Progress Ring
// ---------------------------------------------------------------------------

function ProgressRing({ progress, size, strokeWidth, color, trackColor }: {
  progress: number;
  size: number;
  strokeWidth: number;
  color: string;
  trackColor: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - Math.min(progress, 1));

  return (
    <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke={trackColor}
        strokeWidth={strokeWidth}
        fill="transparent"
      />
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke={color}
        strokeWidth={strokeWidth}
        fill="transparent"
        strokeDasharray={`${circumference}`}
        strokeDashoffset={strokeDashoffset}
        strokeLinecap="round"
      />
    </Svg>
  );
}

// ---------------------------------------------------------------------------
// Weight Chart
// ---------------------------------------------------------------------------

function WeightChart({ records, colors, isPt }: {
  records: { weight: number; date: string }[];
  colors: ColorScheme;
  isPt: boolean;
}) {
  const containerPadding = 16;
  const svgWidth = Dimensions.get('window').width - 40 - containerPadding * 2;
  const leftMargin = 36;
  const rightMargin = 8;
  const chartW = svgWidth - leftMargin - rightMargin;
  const chartH = 120;
  const paddingTop = 12;
  const paddingBottom = 20;
  const graphH = chartH - paddingTop - paddingBottom;

  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date)).slice(-30);
  const hasData = sorted.length >= 2;

  // Default range when no data
  const weights = hasData ? sorted.map((r) => r.weight) : [70];
  const minW = Math.floor(Math.min(...weights) - 1);
  const maxW = Math.ceil(Math.max(...weights) + 1);
  const range = maxW - minW || 1;
  const midW = Math.round((minW + maxW) / 2 * 10) / 10;

  const points = hasData
    ? sorted.map((r, i) => {
        const x = leftMargin + (i / (sorted.length - 1)) * chartW;
        const y = paddingTop + graphH - ((r.weight - minW) / range) * graphH;
        return `${x},${y}`;
      }).join(' ')
    : '';

  return (
    <View style={{ marginTop: 16, backgroundColor: colors.surface, borderRadius: borderRadius.lg, padding: containerPadding, ...shadows.sm }}>
      <Svg width={svgWidth} height={chartH}>
        {/* Grid lines */}
        {[maxW, midW, minW].map((val, i) => {
          const y = paddingTop + graphH - ((val - minW) / range) * graphH;
          return (
            <React.Fragment key={i}>
              <Line x1={leftMargin} y1={y} x2={svgWidth - rightMargin} y2={y} stroke={colors.outlineVariant} strokeWidth={0.5} strokeDasharray="4,4" />
              <SvgText x={0} y={y + 4} fontSize={10} fill={colors.textSecondary} fontWeight="600">{val}</SvgText>
            </React.Fragment>
          );
        })}
        {hasData ? (
          <>
            {/* Line */}
            <Polyline points={points} fill="none" stroke={colors.primary} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {/* Dots */}
            {sorted.map((r, i) => {
              const x = leftMargin + (i / (sorted.length - 1)) * chartW;
              const y = paddingTop + graphH - ((r.weight - minW) / range) * graphH;
              return <Circle key={i} cx={x} cy={y} r={3} fill={colors.primary} />;
            })}
            {/* Date labels */}
            <SvgText x={leftMargin} y={chartH - 2} fontSize={9} fill={colors.textSecondary}>
              {sorted[0].date.slice(5).replace('-', '/')}
            </SvgText>
            <SvgText x={svgWidth - rightMargin} y={chartH - 2} fontSize={9} fill={colors.textSecondary} textAnchor="end">
              {sorted[sorted.length - 1].date.slice(5).replace('-', '/')}
            </SvgText>
          </>
        ) : (
          <SvgText x={svgWidth / 2} y={chartH / 2 + 4} fontSize={12} fill={colors.outlineVariant} textAnchor="middle">
            {isPt ? 'Sem registros ainda' : 'No records yet'}
          </SvgText>
        )}
      </Svg>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Calorie Chart (burned vs consumed)
// ---------------------------------------------------------------------------

type CalorieDayRecord = { date: string; burned: number; consumed: number };

function CalorieChart({ data, colors, isPt }: {
  data: CalorieDayRecord[];
  colors: ColorScheme;
  isPt: boolean;
}) {
  const containerPadding = 16;
  const svgWidth = Dimensions.get('window').width - 40 - containerPadding * 2;
  const leftMargin = 42;
  const rightMargin = 8;
  const chartW = svgWidth - leftMargin - rightMargin;
  const chartH = 140;
  const paddingTop = 12;
  const paddingBottom = 20;
  const graphH = chartH - paddingTop - paddingBottom;

  const sorted = [...data].sort((a, b) => a.date.localeCompare(b.date)).slice(-30);
  const hasData = sorted.length >= 2;

  const allValues = hasData
    ? sorted.flatMap((r) => [r.burned, r.consumed])
    : [0];
  const minV = Math.max(0, Math.floor(Math.min(...allValues) - 50));
  const maxV = Math.ceil(Math.max(...allValues) + 50);
  const range = maxV - minV || 1;
  const midV = Math.round((minV + maxV) / 2);

  const toY = (val: number) => paddingTop + graphH - ((val - minV) / range) * graphH;

  const burnedPoints = hasData
    ? sorted.map((r, i) => {
        const x = leftMargin + (i / (sorted.length - 1)) * chartW;
        return `${x},${toY(r.burned)}`;
      }).join(' ')
    : '';

  const consumedPoints = hasData
    ? sorted.map((r, i) => {
        const x = leftMargin + (i / (sorted.length - 1)) * chartW;
        return `${x},${toY(r.consumed)}`;
      }).join(' ')
    : '';

  const burnedColor = colors.primary;
  const consumedColor = colors.secondary ?? '#F59E0B';

  return (
    <View style={{ marginTop: 16, backgroundColor: colors.surface, borderRadius: borderRadius.lg, padding: containerPadding, ...shadows.sm }}>
      <Svg width={svgWidth} height={chartH}>
        {/* Grid lines */}
        {[maxV, midV, minV].map((val, i) => {
          const y = toY(val);
          return (
            <React.Fragment key={i}>
              <Line x1={leftMargin} y1={y} x2={svgWidth - rightMargin} y2={y} stroke={colors.outlineVariant} strokeWidth={0.5} strokeDasharray="4,4" />
              <SvgText x={0} y={y + 4} fontSize={10} fill={colors.textSecondary} fontWeight="600">{val}</SvgText>
            </React.Fragment>
          );
        })}
        {hasData ? (
          <>
            {/* Burned line */}
            <Polyline points={burnedPoints} fill="none" stroke={burnedColor} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {sorted.map((r, i) => {
              const x = leftMargin + (i / (sorted.length - 1)) * chartW;
              return <Circle key={`b${i}`} cx={x} cy={toY(r.burned)} r={2.5} fill={burnedColor} />;
            })}
            {/* Consumed line */}
            <Polyline points={consumedPoints} fill="none" stroke={consumedColor} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {sorted.map((r, i) => {
              const x = leftMargin + (i / (sorted.length - 1)) * chartW;
              return <Circle key={`c${i}`} cx={x} cy={toY(r.consumed)} r={2.5} fill={consumedColor} />;
            })}
            {/* Date labels */}
            <SvgText x={leftMargin} y={chartH - 2} fontSize={9} fill={colors.textSecondary}>
              {sorted[0].date.slice(5).replace('-', '/')}
            </SvgText>
            <SvgText x={svgWidth - rightMargin} y={chartH - 2} fontSize={9} fill={colors.textSecondary} textAnchor="end">
              {sorted[sorted.length - 1].date.slice(5).replace('-', '/')}
            </SvgText>
          </>
        ) : (
          <SvgText x={svgWidth / 2} y={chartH / 2 + 4} fontSize={12} fill={colors.outlineVariant} textAnchor="middle">
            {isPt ? 'Sem registros ainda' : 'No records yet'}
          </SvgText>
        )}
      </Svg>
      {/* Legend */}
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 20, marginTop: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 12, height: 3, borderRadius: 2, backgroundColor: burnedColor }} />
          <Text style={{ fontSize: 12, color: colors.textSecondary, fontWeight: '600' }}>
            {isPt ? 'Kcal queimadas' : 'Kcal burned'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 12, height: 3, borderRadius: 2, backgroundColor: consumedColor }} />
          <Text style={{ fontSize: 12, color: colors.textSecondary, fontWeight: '600' }}>
            {isPt ? 'Kcal consumidas' : 'Kcal consumed'}
          </Text>
        </View>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function HomeScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { colors: c, isDark } = useAppColors();
  const styles = useMemo(() => createStyles(c, isDark), [c, isDark]);

  const calendarLocale = i18n.language.startsWith('pt') ? 'pt-BR' : 'en';
  LocaleConfig.defaultLocale = calendarLocale;

  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const { currentWeight, records, loadRecords, addRecord } = useBodyStore();
  const { todayWater, todayCalories, todayCaloriesBurned, todayCaloriesConsumed, calorieGoal, loadToday, addWater, setCalories, loadCalorieGoal } = useDailyTrackingStore();
  const { todayItems, loadTodayEntries, loadExerciseNames } = useEntryStore();
  const { activeWorkoutId, activeDietId, loadActivePlans } = useWorkoutStore();

  // Calendar
  const [markedDates, setMarkedDates] = useState<MarkedDates>({});
  const [streak, setStreak] = useState(0);
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  // Day detail dialog
  const [dayDialogVisible, setDayDialogVisible] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedDayItems, setSelectedDayItems] = useState<EntryItemRow[]>([]);
  const [selectedDayEntries, setSelectedDayEntries] = useState<DayEntryRow[]>([]);

  // Estimated diet calories
  const [estimatedCalories, setEstimatedCalories] = useState(0);

  // Calorie history for chart
  const [calorieHistory, setCalorieHistory] = useState<CalorieDayRecord[]>([]);

  // Onboarding
  const [onboardingVisible, setOnboardingVisible] = useState(false);
  const [onboardingWeight, setOnboardingWeight] = useState('');
  const [onboardingHeight, setOnboardingHeight] = useState('');
  const [onboardingSex, setOnboardingSex] = useState<UserSex | null>(null);

  // -------------------------------------------------------------------------
  // Load data
  // -------------------------------------------------------------------------

  useEffect(() => {
    loadCalorieGoal();
    loadExerciseNames();
  }, []);

  useEffect(() => {
    if (user) {
      loadRecords(user.id);
      loadToday(user.id);
      loadActivePlans(user.id);
      if (!user.height) {
        setOnboardingVisible(true);
      }
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      if (user) {
        loadTodayEntries(user.id, 'freestyle');
        loadToday(user.id);
        // Load calorie history for chart
        (async () => {
          try {
            const db = await getDatabase();
            const rows = await db.getAllAsync<{ date: string; burned: number; consumed: number }>(
              `SELECT de.date,
                COALESCE(SUM(CASE WHEN ei.kind = 'exercise' AND ei.calories IS NOT NULL THEN ei.calories ELSE 0 END), 0) as burned,
                COALESCE(SUM(CASE WHEN ei.kind = 'meal' AND ei.calories IS NOT NULL AND ei.confirmed_at IS NOT NULL THEN ei.calories ELSE 0 END), 0) as consumed
              FROM day_entries de
              LEFT JOIN entry_items ei ON ei.entry_id = de.id
              WHERE de.user_id = ?
              GROUP BY de.date
              HAVING burned > 0 OR consumed > 0
              ORDER BY de.date ASC`,
              [user.id]
            );
            setCalorieHistory(rows.map(r => ({
              date: r.date,
              burned: Math.round(r.burned),
              consumed: Math.round(r.consumed),
            })));
          } catch (e) {
            console.error('Load calorie history error:', e);
          }
        })();
      }
    }, [user])
  );

  // Load estimated calories from active diet for today
  useEffect(() => {
    if (!activeDietId) { setEstimatedCalories(0); return; }
    (async () => {
      try {
        const db = await getDatabase();
        const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
        const todayDay = DAY_NAMES[new Date().getDay()];

        const dp = await db.getFirstAsync<{ days: string | null }>('SELECT days FROM diet_plans WHERE id = ?', [activeDietId]);
        const dpDays: string[] = dp?.days ? JSON.parse(dp.days) : [];
        if (dpDays.length > 0 && !dpDays.includes(todayDay)) { setEstimatedCalories(0); return; }

        const meals = await db.getAllAsync<{ calories: number | null; day: string | null }>(
          'SELECT calories, day FROM diet_meals WHERE plan_id = ?', [activeDietId]
        );
        const total = meals
          .filter((m) => !m.day || m.day === todayDay)
          .reduce((sum, m) => sum + (m.calories ?? 0), 0);
        setEstimatedCalories(Math.round(total));
      } catch (error) {
        console.error('Error loading estimated calories:', error);
      }
    })();
  }, [activeDietId]);

  // -------------------------------------------------------------------------
  // Calendar data
  // -------------------------------------------------------------------------

  const loadCalendarData = useCallback(async () => {
    if (!user) return;
    try {
      const db = await getDatabase();
      const [year, month] = currentMonth.split('-');
      const startDate = `${year}-${month}-01`;
      const endDate = `${year}-${month}-31`;

      // 1. Days with confirmed items
      const confirmedDays = await db.getAllAsync<{ date: string }>(
        `SELECT DISTINCT de.date FROM day_entries de
         INNER JOIN entry_items ei ON ei.entry_id = de.id
         WHERE de.user_id = ? AND de.date >= ? AND de.date <= ? AND ei.confirmed_at IS NOT NULL`,
        [user.id, startDate, endDate]
      );
      const confirmedSet = new Set(confirmedDays.map((d) => d.date));

      // 2. Figure out planned days from active plans
      const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      const plannedDayNames = new Set<string>();

      if (activeWorkoutId) {
        const wp = await db.getFirstAsync<{ days: string }>('SELECT days FROM workout_plans WHERE id = ?', [activeWorkoutId]);
        if (wp?.days) {
          const parsed = JSON.parse(wp.days);
          if (Array.isArray(parsed)) parsed.forEach((d: string) => plannedDayNames.add(d));
        }
      }
      if (activeDietId) {
        const dp = await db.getFirstAsync<{ days: string | null }>('SELECT days FROM diet_plans WHERE id = ?', [activeDietId]);
        if (dp?.days) {
          const parsed = JSON.parse(dp.days);
          if (Array.isArray(parsed)) parsed.forEach((d: string) => plannedDayNames.add(d));
        }
      }

      // Build marks
      const marks: MarkedDates = {};

      // Mark confirmed days
      for (const date of confirmedSet) {
        marks[date] = { dots: [{ key: 'confirmed', color: c.success }] };
      }

      // Mark planned days (not yet confirmed)
      if (plannedDayNames.size > 0) {
        const y = parseInt(year, 10);
        const m = parseInt(month, 10);
        const daysInMonth = new Date(y, m, 0).getDate();
        const today = new Date().toISOString().split('T')[0];
        for (let d = 1; d <= daysInMonth; d++) {
          const dateStr = `${year}-${month}-${String(d).padStart(2, '0')}`;
          if (confirmedSet.has(dateStr)) continue; // already marked as confirmed
          const dayOfWeek = DAY_NAMES[new Date(y, m - 1, d).getDay()];
          if (plannedDayNames.has(dayOfWeek) && dateStr >= today) {
            marks[dateStr] = { dots: [{ key: 'planned', color: c.outlineVariant }] };
          }
        }
      }

      setMarkedDates(marks);

      // Streak: only count days with confirmed items
      const allEntries = await db.getAllAsync<{ date: string }>(
        `SELECT DISTINCT de.date FROM day_entries de
         INNER JOIN entry_items ei ON ei.entry_id = de.id
         WHERE de.user_id = ? AND ei.confirmed_at IS NOT NULL
         ORDER BY de.date DESC`,
        [user.id]
      );
      let streakCount = 0;
      const checkDate = new Date();
      for (let i = 0; i < 365; i++) {
        const dateStr = checkDate.toISOString().split('T')[0];
        const hasEntry = allEntries.some((e) => e.date === dateStr);
        if (hasEntry) { streakCount++; } else if (i > 0) { break; }
        checkDate.setDate(checkDate.getDate() - 1);
      }
      setStreak(streakCount);
    } catch (error) {
      console.error('Error loading calendar data:', error);
    }
  }, [user, currentMonth, c, activeWorkoutId, activeDietId]);

  useEffect(() => { loadCalendarData(); }, [loadCalendarData]);

  // -------------------------------------------------------------------------
  // Calorie calculations
  // -------------------------------------------------------------------------

  const isPt = i18n.language?.startsWith('pt');
  const calorieLeft = Math.max(0, calorieGoal - (todayCaloriesConsumed - todayCaloriesBurned));
  const calorieProgress = calorieGoal > 0 ? Math.min(todayCaloriesConsumed / calorieGoal, 1) : 0;

  const netCalories = todayCaloriesConsumed - todayCaloriesBurned;
  const calorieStatus = useMemo(() => {
    if (calorieGoal <= 0 || (todayCaloriesConsumed === 0 && todayCaloriesBurned === 0)) return null;
    const ratio = netCalories / calorieGoal;
    if (ratio < 0.85) return { key: 'deficit' as const, icon: 'arrow-down-bold' as const, color: '#286B33' };
    if (ratio <= 1.1) return { key: 'maintenance' as const, icon: 'approximately-equal' as const, color: '#F59E0B' };
    return { key: 'surplus' as const, icon: 'arrow-up-bold' as const, color: '#BA1A1A' };
  }, [netCalories, calorieGoal, todayCaloriesConsumed, todayCaloriesBurned]);

  // -------------------------------------------------------------------------
  // Onboarding
  // -------------------------------------------------------------------------

  const handleOnboardingSave = async () => {
    if (!user || !onboardingSex) return;
    const height = parseFloat(onboardingHeight.replace(',', '.'));
    const weight = parseFloat(onboardingWeight.replace(',', '.'));
    if (isNaN(height) || height <= 0) {
      Alert.alert(t('common.error'), t('common.required'));
      return;
    }
    await updateProfile({ height, sex: onboardingSex });
    if (!isNaN(weight) && weight > 0) {
      await addRecord(user.id, weight);
    }
    setOnboardingVisible(false);
  };

  // -------------------------------------------------------------------------
  // Calendar handlers
  // -------------------------------------------------------------------------

  const handleDayPress = async (day: DateData) => {
    if (!user) return;
    try {
      const db = await getDatabase();
      const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      const dayOfWeek = DAY_NAMES[new Date(day.dateString + 'T12:00:00').getDay()];

      // Load existing entries
      const entries = await db.getAllAsync<DayEntryRow>(
        'SELECT * FROM day_entries WHERE user_id = ? AND date = ?',
        [user.id, day.dateString]
      );

      let items: EntryItemRow[] = [];
      if (entries.length > 0) {
        const entryIds = entries.map((e) => e.id);
        const placeholders = entryIds.map(() => '?').join(',');
        items = await db.getAllAsync<EntryItemRow>(
          `SELECT * FROM entry_items WHERE entry_id IN (${placeholders}) ORDER BY created_at ASC`,
          entryIds
        );
      }

      // If no items, load from active plans for that day of the week
      if (items.length === 0) {
        const planItems: EntryItemRow[] = [];
        let fakeId = -1;

        if (activeWorkoutId) {
          const wp = await db.getFirstAsync<{ days: string }>('SELECT days FROM workout_plans WHERE id = ?', [activeWorkoutId]);
          const wpDays: string[] = wp?.days ? JSON.parse(wp.days) : [];
          if (wpDays.includes(dayOfWeek)) {
            const exercises = await db.getAllAsync<{ id: number; name: string; sets: number; reps: number; load: number | null; day: string | null; scheduled_time: string | null }>(
              'SELECT * FROM plan_exercises WHERE plan_id = ?', [activeWorkoutId]
            );
            for (const ex of exercises) {
              if (ex.day && ex.day !== dayOfWeek) continue;
              planItems.push({
                id: fakeId--,
                entry_id: 0,
                kind: 'exercise',
                name: ex.name,
                sets: ex.sets,
                reps: ex.reps,
                load: ex.load ?? undefined,
                created_at: ex.scheduled_time ? `${day.dateString}T${ex.scheduled_time}:00` : undefined,
              });
            }
          }
        }

        if (activeDietId) {
          const dp = await db.getFirstAsync<{ days: string | null }>('SELECT days FROM diet_plans WHERE id = ?', [activeDietId]);
          const dpDays: string[] = dp?.days ? JSON.parse(dp.days) : [];
          if (dpDays.length === 0 || dpDays.includes(dayOfWeek)) {
            const meals = await db.getAllAsync<{ id: number; name: string; foods: string; calories: number | null; day: string | null; scheduled_time: string | null }>(
              'SELECT * FROM diet_meals WHERE plan_id = ?', [activeDietId]
            );
            for (const meal of meals) {
              if (meal.day && meal.day !== dayOfWeek) continue;
              planItems.push({
                id: fakeId--,
                entry_id: 0,
                kind: 'meal',
                name: meal.name,
                calories: meal.calories ?? undefined,
                foods: meal.foods,
                created_at: meal.scheduled_time ? `${day.dateString}T${meal.scheduled_time}:00` : undefined,
              });
            }
          }
        }

        items = planItems;
      }

      setSelectedDate(day.dateString);
      setSelectedDayEntries(entries);
      setSelectedDayItems(items);
      setDayDialogVisible(true);
    } catch (error) {
      console.error('Error loading day details:', error);
    }
  };

  // -------------------------------------------------------------------------
  // Summary items (only confirmed)
  // -------------------------------------------------------------------------

  const confirmedItems = useMemo(
    () => todayItems.filter((item) => !!item.confirmedAt),
    [todayItems]
  );

  const getMealIcon = (name: string): string => {
    const lower = name.toLowerCase();
    if (lower.includes('café') || lower.includes('coffee') || lower.includes('breakfast')) return 'coffee';
    if (lower.includes('almoço') || lower.includes('lunch')) return 'food';
    if (lower.includes('lanche') || lower.includes('snack')) return 'food-croissant';
    if (lower.includes('jantar') || lower.includes('dinner') || lower.includes('ceia') || lower.includes('supper')) return 'food-turkey';
    return 'silverware-fork-knife';
  };

  const getItemDetail = (item: EntryItem): string => {
    if (item.kind === 'exercise') {
      const parts: string[] = [];
      if (item.sets != null) parts.push(`${item.sets} ${t('freestyle.sets').toLowerCase()}`);
      if (item.reps != null) parts.push(`${item.reps} rep`);
      if (item.load != null && item.load > 0) parts.push(`${item.load.toLocaleString()} kg`);
      if (item.calories != null && item.calories > 0) parts.push(`${Math.round(item.calories)} kcal`);
      return parts.join(' · ');
    }
    if (item.calories != null) return `${Math.round(item.calories)} kcal`;
    return '';
  };

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.avatarPlaceholder}>
            <MaterialCommunityIcons name="account" size={20} color={c.primary} />
          </View>
          <View>
            <Text style={styles.headerWelcome}>
              {isPt ? 'BEM-VINDO' : 'WELCOME BACK'}
            </Text>
            <Text style={styles.headerBrand}>FitFlow</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <IconButton
            icon="share-variant-outline"
            size={22}
            iconColor={c.textSecondary}
            onPress={() => router.push('/share-progress')}
            style={styles.headerBtn}
          />
          <IconButton
            icon="cog"
            size={22}
            iconColor={c.textSecondary}
            onPress={() => router.push('/settings')}
            style={styles.headerBtn}
          />
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Calorie Card */}
        <View style={[styles.heroCard, shadows.lg]}>
          <View style={styles.heroDecor} />
          <View style={styles.heroTop}>
            <View style={styles.heroLeft}>
              <Text style={styles.heroValue}>
                {calorieGoal > 0 ? calorieLeft.toLocaleString() : '--'}
                <Text style={styles.heroUnit}> kcal</Text>
              </Text>
              <Text style={styles.heroLabel}>
                {isPt ? 'RESTANTE HOJE' : 'LEFT FOR TODAY'}
              </Text>
              {calorieStatus && (
                <View style={[styles.heroStatusTag, { backgroundColor: calorieStatus.color + '25' }]}>
                  <MaterialCommunityIcons name={calorieStatus.icon} size={12} color={calorieStatus.color === '#286B33' ? '#ABF4AC' : calorieStatus.color} />
                  <Text style={[styles.heroStatusText, { color: calorieStatus.color === '#286B33' ? '#ABF4AC' : calorieStatus.color }]}>
                    {t(`home.calorie_${calorieStatus.key}`)}
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.heroRing}>
              <ProgressRing
                progress={calorieProgress}
                size={110}
                strokeWidth={8}
                color={isDark ? '#ABF4AC' : '#90D792'}
                trackColor="rgba(255,255,255,0.12)"
              />
              <View style={styles.heroRingCenter}>
                <MaterialCommunityIcons name="lightning-bolt" size={28} color={isDark ? '#ABF4AC' : '#90D792'} />
              </View>
            </View>
          </View>
          <View style={styles.heroBottom}>
            {estimatedCalories > 0 && (
              <>
                <View style={styles.heroStat}>
                  <View style={styles.heroStatIcon}>
                    <MaterialCommunityIcons name="chart-donut" size={14} color="rgba(255,255,255,0.6)" />
                  </View>
                  <View>
                    <Text style={styles.heroStatLabel}>
                      {isPt ? 'ESTIMADO' : 'ESTIMATED'}
                    </Text>
                    <Text style={styles.heroStatValue}>{estimatedCalories}</Text>
                  </View>
                </View>
                <View style={styles.heroStatDivider} />
              </>
            )}
            <View style={styles.heroStat}>
              <View style={styles.heroStatIcon}>
                <MaterialCommunityIcons name="silverware-fork-knife" size={14} color="#90D792" />
              </View>
              <View>
                <Text style={styles.heroStatLabel}>
                  {isPt ? 'INGERIDAS' : 'CONSUMED'}
                </Text>
                <Text style={styles.heroStatValue}>{todayCaloriesConsumed}</Text>
              </View>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStat}>
              <View style={styles.heroStatIcon}>
                <MaterialCommunityIcons name="fire" size={14} color="#FFB59E" />
              </View>
              <View>
                <Text style={styles.heroStatLabel}>
                  {isPt ? 'GASTAS' : 'BURNED'}
                </Text>
                <Text style={styles.heroStatValue}>{todayCaloriesBurned}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Today's Summary */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{t('home.todaySummary')}</Text>
          {confirmedItems.length > 0 && (
            <TouchableOpacity onPress={() => router.push('/(tabs)/freestyle')}>
              <Text style={styles.sectionLink}>
                {isPt ? 'VER DETALHES' : 'VIEW DETAILS'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {confirmedItems.length === 0 ? (
          <View style={[styles.emptyCard, shadows.sm]}>
            <MaterialCommunityIcons name="clipboard-text-outline" size={32} color={c.outlineVariant} />
            <Text style={styles.emptyText}>{t('home.noActivity')}</Text>
          </View>
        ) : (
          <View style={{ gap: 10, maxHeight: Dimensions.get('window').height * 0.45, overflow: 'hidden' }}>
            {confirmedItems.slice(0, 4).map((item) => {
              const isExercise = item.kind === 'exercise';
              const iconName = isExercise ? 'dumbbell' : getMealIcon(item.name);
              const iconBg = isExercise ? c.primaryContainer + '18' : c.secondaryContainer + '30';
              const iconColor = isExercise ? c.primary : c.secondary;
              const time = item.confirmedAt ? formatTime(item.confirmedAt) : '';
              const detail = isExercise ? getItemDetail(item) : '';

              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.summaryCard, shadows.sm]}
                  activeOpacity={0.7}
                  onPress={() => router.push('/(tabs)/freestyle')}
                >
                  <View style={[styles.summaryIcon, { backgroundColor: iconBg }]}>
                    <MaterialCommunityIcons name={iconName as any} size={22} color={iconColor} />
                  </View>
                  <View style={styles.summaryContent}>
                    <Text style={styles.summaryName} numberOfLines={1}>{item.name}</Text>
                    <Text style={styles.summaryMeta}>
                      {detail || (item.foods?.map((f) => f.name).join(', ') ?? '')}
                      {time ? ` · ${time}` : ''}
                    </Text>
                  </View>
                  <View style={styles.summaryRight}>
                    {item.calories != null && item.calories > 0 && (
                      <>
                        <Text style={styles.summaryKcal}>{Math.round(item.calories)}</Text>
                        <Text style={styles.summaryKcalUnit}>kcal</Text>
                      </>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
            {confirmedItems.length > 4 && (
              <TouchableOpacity
                style={{ alignItems: 'center', paddingVertical: 8 }}
                onPress={() => router.push('/(tabs)/freestyle')}
                activeOpacity={0.7}
              >
                <Text style={styles.sectionLink}>
                  {t('home.seeAll', { count: confirmedItems.length })}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Activity Calendar */}
        <View style={styles.calendarSection}>
          {streak > 0 && (
            <View style={styles.streakRow}>
              <MaterialCommunityIcons name="fire" size={14} color={c.calendar.streak} />
              <Text style={styles.streakText}>
                {t('home.daysStreak', { count: streak })}
              </Text>
            </View>
          )}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {isPt ? 'Atividade' : 'Activity Cycle'}
            </Text>
          </View>
          <View style={[styles.calendarCard, shadows.sm]}>
            <Calendar
              key={`${calendarLocale}-${isDark ? 'dark' : 'light'}`}
              markingType="multi-dot"
              markedDates={markedDates}
              onDayPress={handleDayPress}
              onMonthChange={(m: { year: number; month: number }) =>
                setCurrentMonth(`${m.year}-${String(m.month).padStart(2, '0')}`)
              }
              theme={{
                backgroundColor: c.surface,
                calendarBackground: c.surface,
                dayTextColor: c.text,
                textDisabledColor: c.outlineVariant,
                todayTextColor: '#FFFFFF',
                todayBackgroundColor: c.primary,
                selectedDayBackgroundColor: c.primary,
                selectedDayTextColor: '#FFFFFF',
                arrowColor: c.primary,
                monthTextColor: c.text,
                textSectionTitleColor: c.textSecondary,
                textDayFontWeight: '500',
                textDayFontFamily: fonts.bodyMedium,
                textMonthFontWeight: '700',
                textMonthFontFamily: fonts.headline,
                textDayHeaderFontWeight: '600',
                textDayHeaderFontFamily: fonts.labelBold,
                textDayHeaderFontSize: 10,
              }}
              style={styles.calendar}
            />
          </View>

          {/* Weight Progress Chart */}
          <View style={[styles.sectionHeader, { marginTop: 28 }]}>
            <Text style={styles.sectionTitle}>
              {isPt ? 'Peso' : 'Weight'}
            </Text>
            {records.length > 0 && (
              <Text style={styles.sectionLink}>
                {records[0].weight} kg
              </Text>
            )}
          </View>
          <WeightChart records={records} colors={c} isPt={isPt} />

          {/* Calorie Chart (burned vs consumed) */}
          <View style={[styles.sectionHeader, { marginTop: 28 }]}>
            <Text style={styles.sectionTitle}>
              {isPt ? 'Calorias' : 'Calories'}
            </Text>
            <Text style={styles.sectionLink}>
              kcal/{isPt ? 'dia' : 'day'}
            </Text>
          </View>
          <CalorieChart data={calorieHistory} colors={c} isPt={isPt} />
        </View>
      </ScrollView>

      {/* Day Detail Dialog */}
      <Portal>
        <Dialog
          visible={dayDialogVisible}
          onDismiss={() => setDayDialogVisible(false)}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>{selectedDate}</Dialog.Title>
          <Dialog.Content>
            {selectedDayItems.length === 0 ? (
              <View style={styles.emptyDay}>
                <MaterialCommunityIcons name="calendar-blank-outline" size={40} color={c.outlineVariant} />
                <Text style={styles.emptyDayText}>{t('home.noActivity')}</Text>
              </View>
            ) : (
              <ScrollView style={{ maxHeight: 400 }} showsVerticalScrollIndicator={false}>
                {selectedDayItems.map((item) => {
                  const isExercise = item.kind === 'exercise';
                  const isConfirmed = !!item.confirmed_at;
                  const isFromPlan = item.id < 0;
                  const time = item.created_at ? formatTime(item.created_at) : '';
                  return (
                    <View key={item.id} style={[styles.dayItem, !isConfirmed && !isFromPlan && { opacity: 0.5 }]}>
                      <Text style={styles.dayItemTime}>{time}</Text>
                      <View style={[styles.dayItemIcon, { backgroundColor: isConfirmed ? (isExercise ? c.primary + '18' : c.secondary + '18') : c.surfaceContainerLow }]}>
                        <MaterialCommunityIcons
                          name={isExercise ? 'dumbbell' : 'silverware-fork-knife'}
                          size={14}
                          color={isConfirmed ? (isExercise ? c.primary : c.secondary) : c.outlineVariant}
                        />
                      </View>
                      <View style={styles.dayItemContent}>
                        <Text style={[styles.dayItemText, !isConfirmed && { color: c.textSecondary }]}>{item.name}</Text>
                        <Text style={styles.dayItemDetail}>
                          {isExercise
                            ? [
                                item.sets ? `${item.sets} ${t('freestyle.sets').toLowerCase()}` : '',
                                item.reps ? `${item.reps} rep` : '',
                                item.load ? `${item.load.toLocaleString()} kg` : '',
                                item.calories ? `${item.calories} kcal` : '',
                              ].filter(Boolean).join(' · ')
                            : item.calories ? `${item.calories} kcal` : ''
                          }
                        </Text>
                      </View>
                      {isConfirmed && (
                        <MaterialCommunityIcons name="check-circle" size={16} color={c.success} />
                      )}
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </Dialog.Content>
          <Dialog.Actions>
            <Button mode="contained" onPress={() => setDayDialogVisible(false)} style={styles.dialogBtn}>
              {t('common.ok')}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* Onboarding Dialog */}
      <Portal>
        <Dialog visible={onboardingVisible} dismissable={false} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>{t('onboarding.title')}</Dialog.Title>
          <Dialog.Content style={{ gap: 12 }}>
            <Text style={styles.onboardingSubtitle}>{t('onboarding.subtitle')}</Text>

            <Text style={styles.onboardingLabel}>{t('onboarding.sex')}</Text>
            <View style={styles.onboardingSexRow}>
              <TouchableOpacity
                style={[
                  styles.onboardingSexBtn,
                  { borderColor: onboardingSex === 'male' ? c.primary : c.outlineVariant },
                  onboardingSex === 'male' && { backgroundColor: c.primary + '12' },
                ]}
                onPress={() => setOnboardingSex('male')}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons name="gender-male" size={20} color={onboardingSex === 'male' ? c.primary : c.textSecondary} />
                <Text style={[styles.onboardingSexLabel, { color: onboardingSex === 'male' ? c.primary : c.text }]}>
                  {t('onboarding.male')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.onboardingSexBtn,
                  { borderColor: onboardingSex === 'female' ? c.tertiary : c.outlineVariant },
                  onboardingSex === 'female' && { backgroundColor: c.tertiary + '12' },
                ]}
                onPress={() => setOnboardingSex('female')}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons name="gender-female" size={20} color={onboardingSex === 'female' ? c.tertiary : c.textSecondary} />
                <Text style={[styles.onboardingSexLabel, { color: onboardingSex === 'female' ? c.tertiary : c.text }]}>
                  {t('onboarding.female')}
                </Text>
              </TouchableOpacity>
            </View>

            <TextInput
              label={t('onboarding.weight')}
              value={onboardingWeight}
              onChangeText={setOnboardingWeight}
              keyboardType="decimal-pad"
              mode="outlined"
              right={<TextInput.Affix text="kg" />}
            />
            <TextInput
              label={t('onboarding.height')}
              value={onboardingHeight}
              onChangeText={setOnboardingHeight}
              keyboardType="decimal-pad"
              mode="outlined"
              right={<TextInput.Affix text="cm" />}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              mode="contained"
              onPress={handleOnboardingSave}
              disabled={!onboardingSex || !onboardingHeight}
              style={styles.dialogBtn}
            >
              {t('onboarding.start')}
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

function createStyles(c: ColorScheme, isDark: boolean) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    // Header
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingTop: 52,
      paddingBottom: 8,
      backgroundColor: c.background,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    avatarPlaceholder: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: c.surfaceContainerHigh,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerWelcome: {
      fontFamily: fonts.labelBold,
      fontSize: 10,
      letterSpacing: 2,
      color: c.textSecondary,
    },
    headerBrand: {
      fontFamily: fonts.headline,
      fontSize: 20,
      color: c.primary,
      letterSpacing: -0.5,
    },
    headerBtn: {
      backgroundColor: c.surfaceContainerLow,
      margin: 0,
    },
    // Scroll
    scrollView: { flex: 1 },
    scrollContent: {
      padding: 20,
      paddingBottom: 24,
    },
    // Hero Card
    heroCard: {
      backgroundColor: isDark ? c.primaryContainer : c.primary,
      borderRadius: borderRadius.xl,
      padding: 28,
      overflow: 'hidden',
      marginBottom: 28,
    },
    heroDecor: {
      position: 'absolute',
      top: -40,
      right: -40,
      width: 160,
      height: 160,
      borderRadius: 80,
      backgroundColor: 'rgba(255,255,255,0.04)',
    },
    heroTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 24,
    },
    heroLeft: {
      flex: 1,
      gap: 4,
    },
    heroValue: {
      fontFamily: fonts.headlineExtraBold,
      fontSize: 32,
      color: '#FFFFFF',
      letterSpacing: -1,
    },
    heroUnit: {
      fontFamily: fonts.bodyMedium,
      fontSize: 16,
      color: 'rgba(255,255,255,0.5)',
      letterSpacing: 0,
    },
    heroLabel: {
      fontFamily: fonts.labelBold,
      fontSize: 10,
      letterSpacing: 2,
      color: 'rgba(255,255,255,0.5)',
      marginTop: 2,
    },
    heroStatusTag: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 4,
      marginTop: 8,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
    },
    heroStatusText: {
      fontFamily: fonts.labelBold,
      fontSize: 10,
      letterSpacing: 0.5,
    },
    heroRing: {
      position: 'relative',
      width: 110,
      height: 110,
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroRingCenter: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroBottom: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: 'rgba(255,255,255,0.1)',
    },
    heroStat: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    heroStatIcon: {
      width: 28,
      height: 28,
      borderRadius: 8,
      backgroundColor: 'rgba(255,255,255,0.1)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroStatLabel: {
      fontFamily: fonts.labelBold,
      fontSize: 8,
      letterSpacing: 1,
      color: 'rgba(255,255,255,0.4)',
    },
    heroStatValue: {
      fontFamily: fonts.headline,
      fontSize: 14,
      color: '#FFFFFF',
    },
    heroStatDivider: {
      width: 1,
      height: 28,
      backgroundColor: 'rgba(255,255,255,0.1)',
      marginHorizontal: 8,
    },
    // Section
    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-end',
      marginBottom: 12,
      paddingHorizontal: 2,
    },
    sectionTitle: {
      fontFamily: fonts.headline,
      fontSize: 22,
      color: c.primary,
      letterSpacing: -0.5,
    },
    sectionLink: {
      fontFamily: fonts.labelBold,
      fontSize: 10,
      letterSpacing: 1.5,
      color: c.secondary,
    },
    // Empty
    emptyCard: {
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
      padding: 28,
      alignItems: 'center',
      gap: 8,
      marginBottom: 28,
    },
    emptyText: {
      fontFamily: fonts.bodyMedium,
      fontSize: 14,
      color: c.textSecondary,
    },
    // Summary cards
    summaryCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
      padding: 16,
      gap: 14,
    },
    summaryIcon: {
      width: 48,
      height: 48,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    summaryContent: {
      flex: 1,
      gap: 2,
    },
    summaryName: {
      fontFamily: fonts.headline,
      fontSize: 15,
      color: c.text,
    },
    summaryMeta: {
      fontFamily: fonts.body,
      fontSize: 12,
      color: c.textSecondary,
    },
    summaryRight: {
      alignItems: 'flex-end',
    },
    summaryKcal: {
      fontFamily: fonts.headlineExtraBold,
      fontSize: 18,
      color: c.primary,
    },
    summaryKcalUnit: {
      fontFamily: fonts.labelBold,
      fontSize: 9,
      letterSpacing: 1,
      color: c.textSecondary,
      textTransform: 'uppercase',
    },
    // Calendar
    calendarSection: {
      marginTop: 28,
      marginBottom: 16,
    },
    streakRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginBottom: 8,
    },
    streakText: {
      fontFamily: fonts.labelBold,
      fontSize: 12,
      color: c.calendar.streak,
    },
    calendarCard: {
      borderRadius: borderRadius.xl,
      overflow: 'hidden',
      backgroundColor: c.surface,
    },
    calendar: {
      borderRadius: borderRadius.xl,
      paddingBottom: 8,
    },
    // Dialogs
    dialog: {
      borderRadius: borderRadius.xl,
      backgroundColor: c.surface,
    },
    dialogTitle: {
      fontFamily: fonts.headline,
    },
    dialogBtn: {
      borderRadius: borderRadius.sm,
    },
    // Onboarding
    onboardingSubtitle: {
      fontFamily: fonts.body,
      fontSize: 14,
      color: c.textSecondary,
      marginBottom: 4,
    },
    onboardingLabel: {
      fontFamily: fonts.bodySemiBold,
      fontSize: 14,
      color: c.text,
    },
    onboardingSexRow: {
      flexDirection: 'row',
      gap: 10,
    },
    onboardingSexBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 12,
      borderRadius: borderRadius.sm,
      borderWidth: 2,
    },
    onboardingSexLabel: {
      fontFamily: fonts.bodySemiBold,
      fontSize: 14,
    },
    // Day detail
    emptyDay: {
      alignItems: 'center',
      paddingVertical: 20,
      gap: 10,
    },
    emptyDayText: {
      fontFamily: fonts.body,
      color: c.textSecondary,
    },
    dayItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 6,
    },
    dayItemTime: {
      fontFamily: fonts.labelBold,
      fontSize: 11,
      color: c.textSecondary,
      width: 36,
    },
    dayItemIcon: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayItemContent: {
      flex: 1,
    },
    dayItemText: {
      fontFamily: fonts.bodySemiBold,
      color: c.text,
    },
    dayItemDetail: {
      fontFamily: fonts.body,
      fontSize: 12,
      color: c.textSecondary,
      marginTop: 1,
    },
  });
}
