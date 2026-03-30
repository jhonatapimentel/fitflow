import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {
  Text,
  TextInput,
  Button,
  IconButton,
  Chip,
} from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useRouter, useLocalSearchParams } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useWorkoutStore } from '../../../stores/workoutStore';
import { useAuthStore } from '../../../stores/authStore';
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

const MEAL_PRESETS_PT = [
  { name: 'Café da manhã', time: '07:00', icon: 'coffee' },
  { name: 'Almoço', time: '12:00', icon: 'food' },
  { name: 'Lanche', time: '15:00', icon: 'fruit-cherries' },
  { name: 'Jantar', time: '19:00', icon: 'food-variant' },
  { name: 'Ceia', time: '21:00', icon: 'moon-waning-crescent' },
];

const MEAL_PRESETS_EN = [
  { name: 'Breakfast', time: '07:00', icon: 'coffee' },
  { name: 'Lunch', time: '12:00', icon: 'food' },
  { name: 'Snack', time: '15:00', icon: 'fruit-cherries' },
  { name: 'Dinner', time: '19:00', icon: 'food-variant' },
  { name: 'Supper', time: '21:00', icon: 'moon-waning-crescent' },
];

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface MealEntry {
  id: string;
  name: string;
  foods: string;
  calories: string;
  scheduledTime: string;
}

let _uid = 0;
function uid(): string {
  return `meal_${++_uid}_${Date.now()}`;
}

function maskTime(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  const hh = digits.slice(0, 2);
  const mm = digits.slice(2);
  return `${hh}:${mm}`;
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

export default function CreateDietScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ editId?: string }>();
  const { user } = useAuthStore();
  const { createDiet, updateDiet, loadPlans, customDiets, presetDiets } = useWorkoutStore();
  const { colors: c } = useAppColors();
  const styles = useMemo(() => createStyles(c), [c]);
  const isPortuguese = i18n.language === 'pt' || i18n.language === 'pt-BR';
  const dayShort = isPortuguese ? DAY_SHORT : DAY_SHORT_EN;
  const mealPresets = isPortuguese ? MEAL_PRESETS_PT : MEAL_PRESETS_EN;

  const editId = params.editId ? Number(params.editId) : null;
  const editPlan = editId ? [...customDiets, ...presetDiets].find((d) => d.id === editId) : null;

  // State
  const [dietName, setDietName] = useState(editPlan?.name ?? '');
  const [selectedDays, setSelectedDays] = useState<string[]>(editPlan?.days ?? []);
  const [dayMeals, setDayMeals] = useState<Record<string, MealEntry[]>>(() => {
    if (!editPlan) return {};
    const map: Record<string, MealEntry[]> = {};
    for (const m of editPlan.meals) {
      const day = m.day || editPlan.days?.[0] || 'monday';
      if (!map[day]) map[day] = [];
      map[day].push({
        id: uid(), name: m.name, foods: m.foods.join(', '),
        calories: m.calories ? String(m.calories) : '',
        scheduledTime: m.scheduledTime ?? '',
      });
    }
    return map;
  });

  // ---------------------------------------------------------------------------
  // Day toggle
  // ---------------------------------------------------------------------------

  const toggleDay = useCallback((day: string) => {
    setSelectedDays((prev) => {
      if (prev.includes(day)) {
        setDayMeals((dm) => {
          const copy = { ...dm };
          delete copy[day];
          return copy;
        });
        return prev.filter((d) => d !== day);
      }
      return [...prev, day];
    });
  }, []);

  // ---------------------------------------------------------------------------
  // Meal management
  // ---------------------------------------------------------------------------

  const addMeal = useCallback((day: string, preset?: { name: string; time: string }) => {
    setDayMeals((prev) => ({
      ...prev,
      [day]: [...(prev[day] || []), {
        id: uid(),
        name: preset?.name ?? '',
        foods: '',
        calories: '',
        scheduledTime: preset?.time ?? '',
      }],
    }));
  }, []);

  const removeMeal = useCallback((day: string, id: string) => {
    setDayMeals((prev) => ({
      ...prev,
      [day]: (prev[day] || []).filter((m) => m.id !== id),
    }));
  }, []);

  const updateMeal = useCallback((day: string, id: string, field: keyof MealEntry, value: string) => {
    setDayMeals((prev) => ({
      ...prev,
      [day]: (prev[day] || []).map((m) => (m.id === id ? { ...m, [field]: value } : m)),
    }));
  }, []);

  // ---------------------------------------------------------------------------
  // Stats
  // ---------------------------------------------------------------------------

  const stats = useMemo(() => {
    let totalKcal = 0;
    let totalMeals = 0;
    let totalFoods = 0;

    for (const day of selectedDays) {
      const meals = dayMeals[day] || [];
      totalMeals += meals.length;
      for (const m of meals) {
        totalKcal += parseInt(m.calories, 10) || 0;
        if (m.foods.trim()) {
          totalFoods += m.foods.split(',').filter((f) => f.trim()).length;
        }
      }
    }

    const dayCount = selectedDays.length || 1;
    return {
      avgKcalPerDay: Math.round(totalKcal / dayCount),
      totalMeals,
      totalFoods,
    };
  }, [selectedDays, dayMeals]);

  // ---------------------------------------------------------------------------
  // Save
  // ---------------------------------------------------------------------------

  const canSave = dietName.trim() && selectedDays.length > 0 &&
    selectedDays.some((day) => (dayMeals[day] || []).some((m) => m.name.trim()));

  const handleSave = useCallback(async () => {
    if (!canSave || !user?.id) return;

    const allMeals: Array<{ name: string; foods: string[]; calories?: number; scheduledTime?: string; day: string }> = [];

    for (const day of selectedDays) {
      for (const m of (dayMeals[day] || [])) {
        if (!m.name.trim()) continue;
        allMeals.push({
          name: m.name.trim(),
          foods: m.foods.split(',').map((f) => f.trim()).filter(Boolean),
          calories: m.calories ? parseInt(m.calories, 10) : undefined,
          scheduledTime: m.scheduledTime || undefined,
          day,
        });
      }
    }

    const payload = { name: dietName.trim(), days: selectedDays, meals: allMeals };
    if (editId) {
      await updateDiet(user.id, editId, payload);
    } else {
      await createDiet(user.id, payload);
    }
    await loadPlans(user.id);
    router.back();
  }, [canSave, user?.id, dietName, selectedDays, dayMeals, editId, createDiet, updateDiet, loadPlans, router]);

  // ---------------------------------------------------------------------------
  // Render helpers
  // ---------------------------------------------------------------------------

  const renderMealCard = (day: string, meal: MealEntry) => (
    <View key={meal.id} style={[styles.mealCard, shadows.sm]}>
      <View style={styles.mealCardHeader}>
        <MaterialCommunityIcons name="food" size={16} color={c.secondary} />
        <Text style={styles.mealNumber}>
          {meal.scheduledTime || '--:--'}
        </Text>
        <View style={{ flex: 1 }} />
        <IconButton
          icon="close"
          iconColor={c.textSecondary}
          size={18}
          onPress={() => removeMeal(day, meal.id)}
          style={styles.removeBtn}
        />
      </View>

      <TextInput
        value={meal.name}
        onChangeText={(v) => updateMeal(day, meal.id, 'name', v)}
        mode="outlined"
        placeholder={t('freestyle.mealName')}
        dense
        style={styles.input}
        outlineStyle={styles.inputOutline}
        outlineColor={c.border}
        activeOutlineColor={c.secondary}
      />

      <TextInput
        value={meal.foods}
        onChangeText={(v) => updateMeal(day, meal.id, 'foods', v)}
        mode="outlined"
        placeholder={t('freestyle.foods') + ' (ex: Arroz, Feijão, Frango)'}
        dense
        style={styles.input}
        outlineStyle={styles.inputOutline}
        outlineColor={c.border}
        activeOutlineColor={c.secondary}
      />

      <View style={styles.fieldsRow}>
        <TextInput
          value={meal.calories}
          onChangeText={(v) => updateMeal(day, meal.id, 'calories', v)}
          mode="outlined"
          label={t('freestyle.calories')}
          keyboardType="numeric"
          dense
          style={styles.halfInput}
          outlineStyle={styles.inputOutline}
          outlineColor={c.border}
          activeOutlineColor={c.secondary}
        />
        <TextInput
          value={meal.scheduledTime}
          onChangeText={(v) => updateMeal(day, meal.id, 'scheduledTime', maskTime(v))}
          mode="outlined"
          label={t('workouts.mealTime')}
          placeholder="12:00"
          keyboardType="numeric"
          maxLength={5}
          dense
          style={styles.halfInput}
          outlineStyle={styles.inputOutline}
          outlineColor={c.border}
          activeOutlineColor={c.secondary}
        />
      </View>
    </View>
  );

  const renderDaySection = (day: string) => {
    const meals = dayMeals[day] || [];
    // Which presets have already been used in this day
    const usedNames = new Set(meals.map((m) => m.name));

    return (
      <View key={day} style={styles.daySection}>
        <View style={styles.daySectionHeader}>
          <View style={styles.daySectionLine} />
          <Text style={styles.daySectionTitle}>
            {t(`workouts.${day}`).toUpperCase()}
          </Text>
          <View style={styles.daySectionLine} />
        </View>

        {/* Preset suggestions */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.presetRow}
        >
          {mealPresets.map((preset) => {
            const used = usedNames.has(preset.name);
            return (
              <Chip
                key={preset.name}
                icon={() => (
                  <MaterialCommunityIcons
                    name={preset.icon as any}
                    size={16}
                    color={used ? c.textSecondary : c.secondary}
                  />
                )}
                onPress={used ? undefined : () => addMeal(day, preset)}
                style={[styles.presetChip, used && styles.presetChipUsed]}
                textStyle={[styles.presetChipText, used && styles.presetChipTextUsed]}
                compact
              >
                {preset.name}
              </Chip>
            );
          })}
        </ScrollView>

        {/* Meal cards */}
        {meals.map((meal) => renderMealCard(day, meal))}

        {/* Empty state */}
        {meals.length === 0 && (
          <Text style={styles.emptyDayText}>{t('workouts.noMealsDay')}</Text>
        )}

        {/* Add button */}
        <Pressable style={styles.addButton} onPress={() => addMeal(day)}>
          <MaterialCommunityIcons name="plus" size={18} color={c.secondary} />
          <Text style={[styles.addButtonText, { color: c.secondary }]}>
            {t('workouts.addMeal')}
          </Text>
        </Pressable>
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
        <IconButton icon="arrow-left" iconColor={c.text} size={24} onPress={() => router.back()} />
        <Text style={styles.headerTitle}>{editId ? t('common.edit') : t('workouts.createDiet')}</Text>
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
          {/* Diet name */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{t('workouts.dietName')}</Text>
            <TextInput
              value={dietName}
              onChangeText={setDietName}
              mode="outlined"
              placeholder={t('workouts.dietName')}
              style={styles.input}
              outlineStyle={styles.inputOutline}
              outlineColor={c.border}
              activeOutlineColor={c.secondary}
            />
          </View>

          {/* Stats */}
          {stats.totalMeals > 0 && (
            <View style={styles.statsRow}>
              <View style={[styles.statCard, shadows.sm]}>
                <MaterialCommunityIcons name="fire" size={20} color={c.accent} />
                <Text style={styles.statValue}>
                  {t('workouts.totalKcalDay', { kcal: stats.avgKcalPerDay })}
                </Text>
              </View>
              <View style={[styles.statCard, shadows.sm]}>
                <MaterialCommunityIcons name="food" size={20} color={c.secondary} />
                <Text style={styles.statValue}>
                  {t('workouts.mealCount', { count: stats.totalMeals })}
                </Text>
                <Text style={styles.statSub}>
                  {t('workouts.foodCount', { count: stats.totalFoods })}
                </Text>
              </View>
            </View>
          )}

          {/* Days */}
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

      {/* Save */}
      <View style={[styles.bottomBar, shadows.md]}>
        <Button
          mode="contained"
          onPress={handleSave}
          disabled={!canSave}
          style={styles.saveButton}
          contentStyle={styles.saveButtonContent}
          labelStyle={styles.saveButtonLabel}
          buttonColor={c.secondary}
          icon="check"
        >
          {t('common.save')}
        </Button>
      </View>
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
    header: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingTop: 48, paddingBottom: 8, paddingHorizontal: 4, backgroundColor: c.surface,
    },
    headerTitle: { fontSize: 18, fontWeight: '700', color: c.text },
    scrollContent: { padding: 20, paddingBottom: 120 },
    section: { marginBottom: 20 },
    sectionLabel: {
      fontSize: 13, fontWeight: '600', color: c.textSecondary,
      marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5,
    },
    input: { backgroundColor: c.surface, marginBottom: 8 },
    inputOutline: { borderRadius: borderRadius.sm },
    halfInput: { flex: 1, backgroundColor: c.surface },
    fieldsRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
    // Chips
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { backgroundColor: c.surfaceVariant, borderColor: c.border, borderWidth: 1 },
    chipSelected: { backgroundColor: c.secondary, borderColor: c.secondary },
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
      fontSize: 13, fontWeight: '700', color: c.secondary, letterSpacing: 0.5,
    },
    emptyDayText: {
      textAlign: 'center', color: c.textSecondary, fontSize: 13, paddingVertical: 12,
    },
    // Preset suggestions
    presetRow: { gap: 8, marginBottom: 12, paddingHorizontal: 2 },
    presetChip: {
      backgroundColor: c.surface, borderWidth: 1, borderColor: c.secondary,
    },
    presetChipUsed: {
      backgroundColor: c.surfaceVariant, borderColor: c.border, opacity: 0.5,
    },
    presetChipText: { color: c.secondary, fontWeight: '600', fontSize: 12 },
    presetChipTextUsed: { color: c.textSecondary },
    // Meal card
    mealCard: {
      backgroundColor: c.surface, borderRadius: borderRadius.md,
      padding: 14, marginBottom: 10,
      borderLeftWidth: 4, borderLeftColor: c.secondary,
    },
    mealCardHeader: {
      flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8,
    },
    mealNumber: { fontSize: 13, fontWeight: '700', color: c.secondary },
    removeBtn: { margin: 0, width: 28, height: 28 },
    // Add button
    addButton: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: 6, paddingVertical: 12,
      borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.border,
      borderRadius: borderRadius.sm, marginTop: 4,
    },
    addButtonText: { fontSize: 13, fontWeight: '600' },
    // Bottom bar
    bottomBar: {
      position: 'absolute', bottom: 0, left: 0, right: 0,
      padding: 16, paddingBottom: 32, backgroundColor: c.surface,
    },
    saveButton: { borderRadius: borderRadius.sm },
    saveButtonContent: { height: 52 },
    saveButtonLabel: { fontSize: 16, fontWeight: '700' },
  });
}
