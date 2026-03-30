import React, { useState, useCallback, useMemo } from 'react';
import { ScrollView, View, StyleSheet, Alert } from 'react-native';
import {
  Card,
  Text,
  Button,
  IconButton,
  Divider,
} from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { GradientView } from '../../../components/GradientView';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from '@react-navigation/native';
import { useWorkoutStore } from '../../../stores/workoutStore';
import { useAuthStore } from '../../../stores/authStore';
import { ColorScheme, shadows, borderRadius } from '../../../theme';
import { useAppColors } from '../../../theme/ThemeContext';
import { WorkoutPlan, DietPlan } from '../../../types';

const DAY_KEYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;

const DAY_SHORT: Record<string, string> = {
  monday: 'Mon',
  tuesday: 'Tue',
  wednesday: 'Wed',
  thursday: 'Thu',
  friday: 'Fri',
  saturday: 'Sat',
  sunday: 'Sun',
};

export default function WorkoutsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const { colors: c } = useAppColors();
  const styles = useMemo(() => createStyles(c), [c]);
  const {
    presetWorkouts,
    customWorkouts,
    presetDiets,
    customDiets,
    activeWorkoutId,
    activeDietId,
    loadPlans,
    loadActivePlans,
    startWorkout,
    adoptDiet,
    deactivateWorkout,
    deactivateDiet,
    deleteWorkout,
    deleteDiet,
  } = useWorkoutStore();

  const [expandedWorkout, setExpandedWorkout] = useState<number | null>(null);
  const [expandedDiet, setExpandedDiet] = useState<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (user?.id) {
        loadPlans(user.id);
        loadActivePlans(user.id);
      }
    }, [user?.id])
  );


  const handleStartWorkout = useCallback(
    async (planId: number) => {
      if (!user?.id) return;
      if (activeWorkoutId === planId) {
        await deactivateWorkout(user.id);
      } else {
        await startWorkout(user.id, planId);
        router.navigate('/(tabs)/freestyle');
      }
    },
    [user?.id, activeWorkoutId, startWorkout, deactivateWorkout, router]
  );

  const handleAdoptDiet = useCallback(
    async (planId: number) => {
      if (!user?.id) return;
      if (activeDietId === planId) {
        await deactivateDiet(user.id);
      } else {
        await adoptDiet(user.id, planId);
        router.navigate('/(tabs)/freestyle');
      }
    },
    [user?.id, activeDietId, adoptDiet, deactivateDiet, router]
  );

  const handleDeleteWorkout = useCallback(
    (planId: number) => {
      Alert.alert(t('common.confirm'), t('workouts.deletePlanConfirm'), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => deleteWorkout(planId),
        },
      ]);
    },
    [deleteWorkout, t]
  );

  const handleDeleteDiet = useCallback(
    (planId: number) => {
      Alert.alert(t('common.confirm'), t('workouts.deletePlanConfirm'), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => deleteDiet(planId),
        },
      ]);
    },
    [deleteDiet, t]
  );


  const toggleExpandWorkout = useCallback((id: number) => {
    setExpandedWorkout((prev) => (prev === id ? null : id));
  }, []);

  const toggleExpandDiet = useCallback((id: number) => {
    setExpandedDiet((prev) => (prev === id ? null : id));
  }, []);

  // -- Render helpers --

  const renderWorkoutCard = (plan: WorkoutPlan, isCustom: boolean) => {
    const isActive = activeWorkoutId === plan.id;
    return (
    <Card key={plan.id} style={[styles.card, shadows.sm, isActive && { borderColor: c.primary, borderWidth: 2 }]}>
      <Card.Content style={styles.cardHeader}>
        <View style={[styles.cardIconBg, isActive && { backgroundColor: c.primary + '22' }]}>
          <MaterialCommunityIcons name="dumbbell" size={20} color={c.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{plan.name}</Text>
          <Text style={styles.cardSubtitle}>
            {plan.days.map((d) => DAY_SHORT[d] || d).join(', ')} {'\u00B7'} {plan.exercises.length} {t('workouts.exercises').toLowerCase()}
          </Text>
        </View>
        <View style={styles.cardActions}>
          {isCustom && (
            <IconButton
              icon="pencil-outline"
              iconColor={c.textSecondary}
              size={20}
              onPress={() => router.push({ pathname: '/(tabs)/profile/create-workout', params: { editId: String(plan.id) } })}
            />
          )}
          {isCustom && (
            <IconButton
              icon="delete-outline"
              iconColor={c.textSecondary}
              size={20}
              onPress={() => handleDeleteWorkout(plan.id)}
            />
          )}
          <IconButton
            icon={expandedWorkout === plan.id ? 'chevron-up' : 'chevron-down'}
            iconColor={c.textSecondary}
            size={22}
            onPress={() => toggleExpandWorkout(plan.id)}
          />
        </View>
      </Card.Content>
      {expandedWorkout === plan.id && (
        <Card.Content>
          <Divider style={styles.divider} />
          {plan.exercises.map((ex) => (
            <View key={ex.id} style={styles.exerciseRow}>
              <View style={styles.exerciseDot} />
              <View style={styles.exerciseInfo}>
                <Text variant="bodyMedium" style={styles.exerciseName}>{ex.name}</Text>
                <Text variant="bodySmall" style={styles.exerciseDetail}>
                  {ex.sets} x {ex.reps}{ex.load ? ` \u00B7 ${ex.load}kg` : ''}
                </Text>
              </View>
            </View>
          ))}
        </Card.Content>
      )}
      <Card.Actions style={styles.cardActionsBar}>
        <Button
          mode={isActive ? 'outlined' : 'contained'}
          onPress={() => handleStartWorkout(plan.id)}
          style={styles.actionButton}
          labelStyle={styles.actionButtonLabel}
          icon={isActive ? 'close-circle-outline' : 'check-circle-outline'}
          textColor={isActive ? c.textSecondary : undefined}
        >
          {isActive ? t('workouts.deselectWorkout') : t('workouts.startToday')}
        </Button>
      </Card.Actions>
    </Card>
    );
  };

  const renderDietCard = (plan: DietPlan, isCustom: boolean) => {
    const isActive = activeDietId === plan.id;
    return (
    <Card key={plan.id} style={[styles.card, shadows.sm, isActive && { borderColor: c.secondary, borderWidth: 2 }]}>
      <Card.Content style={styles.cardHeader}>
        <View style={[styles.cardIconBg, { backgroundColor: c.surfaceVariant }, isActive && { backgroundColor: c.secondary + '22' }]}>
          <MaterialCommunityIcons name="food" size={20} color={c.secondary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{plan.name}</Text>
          <Text style={styles.cardSubtitle}>
            {plan.totalCalories} kcal {'\u00B7'} {plan.meals.length} {t('workouts.meals').toLowerCase()}
          </Text>
        </View>
        <View style={styles.cardActions}>
          {isCustom && (
            <IconButton
              icon="pencil-outline"
              iconColor={c.textSecondary}
              size={20}
              onPress={() => router.push({ pathname: '/(tabs)/profile/create-diet', params: { editId: String(plan.id) } })}
            />
          )}
          {isCustom && (
            <IconButton
              icon="delete-outline"
              iconColor={c.textSecondary}
              size={20}
              onPress={() => handleDeleteDiet(plan.id)}
            />
          )}
          <IconButton
            icon={expandedDiet === plan.id ? 'chevron-up' : 'chevron-down'}
            iconColor={c.textSecondary}
            size={22}
            onPress={() => toggleExpandDiet(plan.id)}
          />
        </View>
      </Card.Content>
      {expandedDiet === plan.id && (
        <Card.Content>
          <Divider style={styles.divider} />
          {plan.meals.map((meal) => (
            <View key={meal.id} style={styles.exerciseRow}>
              <View style={[styles.exerciseDot, { backgroundColor: c.secondary }]} />
              <View style={styles.exerciseInfo}>
                <Text variant="bodyMedium" style={styles.exerciseName}>{meal.name}</Text>
                <Text variant="bodySmall" style={styles.exerciseDetail}>
                  {meal.foods.join(', ')}{meal.calories ? ` \u00B7 ${meal.calories} kcal` : ''}
                </Text>
              </View>
            </View>
          ))}
        </Card.Content>
      )}
      <Card.Actions style={styles.cardActionsBar}>
        <Button
          mode={isActive ? 'outlined' : 'contained'}
          onPress={() => handleAdoptDiet(plan.id)}
          style={styles.actionButton}
          buttonColor={isActive ? undefined : c.secondary}
          labelStyle={styles.actionButtonLabel}
          icon={isActive ? 'close-circle-outline' : 'check-circle-outline'}
          textColor={isActive ? c.textSecondary : undefined}
        >
          {isActive ? t('workouts.deselectDiet') : t('workouts.selectPlan')}
        </Button>
      </Card.Actions>
    </Card>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconBg}>
        <MaterialCommunityIcons name="clipboard-text-outline" size={40} color={c.textSecondary} />
      </View>
      <Text variant="bodyLarge" style={styles.emptyText}>{t('workouts.noPlans')}</Text>
    </View>
  );

  const renderPresetSection = () => (
    <View>
      <View style={styles.sectionHeader}>
        <MaterialCommunityIcons name="dumbbell" size={18} color={c.primary} />
        <Text variant="titleMedium" style={styles.sectionTitle}>
          {t('workouts.exercises')}
        </Text>
      </View>
      {presetWorkouts.length === 0
        ? renderEmptyState()
        : presetWorkouts.map((plan) => renderWorkoutCard(plan, false))}

      <View style={styles.sectionHeader}>
        <MaterialCommunityIcons name="food" size={18} color={c.secondary} />
        <Text variant="titleMedium" style={styles.sectionTitle}>
          {t('workouts.meals')}
        </Text>
      </View>
      {presetDiets.length === 0
        ? renderEmptyState()
        : presetDiets.map((plan) => renderDietCard(plan, false))}
    </View>
  );

  const renderCustomSection = () => (
    <View>
      <View style={styles.sectionHeader}>
        <MaterialCommunityIcons name="dumbbell" size={18} color={c.primary} />
        <Text variant="titleMedium" style={styles.sectionTitle}>
          {t('workouts.exercises')}
        </Text>
      </View>
      {customWorkouts.length === 0
        ? renderEmptyState()
        : customWorkouts.map((plan) => renderWorkoutCard(plan, true))}

      <View style={styles.sectionHeader}>
        <MaterialCommunityIcons name="food" size={18} color={c.secondary} />
        <Text variant="titleMedium" style={styles.sectionTitle}>
          {t('workouts.meals')}
        </Text>
      </View>
      {customDiets.length === 0
        ? renderEmptyState()
        : customDiets.map((plan) => renderDietCard(plan, true))}

      {/* Create buttons */}
      <View style={styles.createButtons}>
        <Button
          mode="contained"
          icon="plus"
          onPress={() => router.push('/(tabs)/profile/create-workout')}
          style={styles.createButton}
          contentStyle={styles.createButtonContent}
          labelStyle={styles.createButtonLabel}
        >
          {t('workouts.createWorkout')}
        </Button>
        <Button
          mode="contained"
          icon="plus"
          onPress={() => router.push('/(tabs)/profile/create-diet')}
          style={styles.createButton}
          contentStyle={styles.createButtonContent}
          labelStyle={styles.createButtonLabel}
          buttonColor={c.secondary}
        >
          {t('workouts.createDiet')}
        </Button>
        <Button
          mode="outlined"
          icon="file-upload-outline"
          onPress={() => router.push('/(tabs)/profile/import-plan')}
          style={styles.createButton}
          contentStyle={styles.createButtonContent}
          labelStyle={styles.createButtonLabel}
          textColor={c.primary}
        >
          {t('workouts.importCsv')}
        </Button>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <GradientView
        colors={[c.primaryDark, c.primaryLight]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <Text style={styles.headerTitle}>
          {t('workouts.title')}
        </Text>
      </GradientView>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderCustomSection()}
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
    // Header
    header: {
      paddingTop: 52,
      paddingBottom: 20,
      paddingHorizontal: 20,
    },
    headerTitle: {
      color: '#FFFFFF',
      fontWeight: '800',
      fontSize: 24,
      letterSpacing: 0.3,
    },
    // Segmented
    segmentedWrapper: {
      paddingHorizontal: 20,
      paddingVertical: 12,
    },
    segmented: {},
    // Scroll
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: 20,
      paddingBottom: 32,
    },
    // Section
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 16,
      marginBottom: 12,
    },
    sectionTitle: {
      fontWeight: '700',
      color: c.text,
      letterSpacing: 0.2,
    },
    // Empty
    emptyContainer: {
      alignItems: 'center',
      paddingVertical: 24,
      gap: 10,
    },
    emptyIconBg: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: c.surfaceVariant,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyText: {
      color: c.textSecondary,
      textAlign: 'center',
      fontWeight: '500',
    },
    // Card
    card: {
      marginBottom: 14,
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 12,
    },
    cardTitle: {
      fontWeight: '700',
      fontSize: 16,
    },
    cardSubtitle: {
      color: c.textSecondary,
      fontSize: 13,
      marginTop: 2,
    },
    cardIconBg: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: c.surfaceVariant,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardActions: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    cardActionsBar: {
      paddingHorizontal: 12,
      paddingBottom: 12,
    },
    actionButton: {
      flex: 1,
      borderRadius: borderRadius.sm,
    },
    actionButtonLabel: {
      fontWeight: '700',
      fontSize: 13,
    },
    divider: {
      marginBottom: 10,
    },
    // Exercise row
    exerciseRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 8,
      paddingHorizontal: 4,
      gap: 12,
    },
    exerciseDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: c.primary,
    },
    exerciseInfo: {
      flex: 1,
    },
    exerciseName: {
      fontWeight: '600',
      color: c.text,
    },
    exerciseDetail: {
      color: c.textSecondary,
      marginTop: 2,
    },
    // Create buttons
    createButtons: {
      marginTop: 28,
      gap: 12,
    },
    createButton: {
      borderRadius: borderRadius.sm,
    },
    createButtonContent: {
      paddingVertical: 6,
    },
    createButtonLabel: {
      fontWeight: '700',
      fontSize: 14,
    },
    // Dialog styles
    dialog: {
      maxHeight: '85%',
      borderRadius: borderRadius.lg,
    },
    dialogTitle: {
      fontWeight: '700',
    },
    dialogScrollArea: {
      paddingHorizontal: 0,
      maxHeight: 400,
    },
    dialogButton: {
      borderRadius: borderRadius.sm,
    },
    input: {
      marginBottom: 12,
      marginHorizontal: 16,
      backgroundColor: c.surface,
    },
    inputOutline: {
      borderRadius: borderRadius.sm,
    },
    inputSmall: {
      marginBottom: 8,
      marginHorizontal: 16,
      backgroundColor: c.surface,
    },
    fieldLabel: {
      marginHorizontal: 16,
      marginTop: 8,
      marginBottom: 10,
      color: c.text,
      fontWeight: '600',
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginHorizontal: 16,
      marginBottom: 14,
    },
    chip: {
      backgroundColor: c.surfaceVariant,
      borderColor: c.border,
      borderWidth: 1,
    },
    chipSelected: {
      backgroundColor: c.primary,
      borderColor: c.primary,
    },
    chipText: {
      color: c.text,
      fontWeight: '600',
      fontSize: 13,
    },
    chipTextSelected: {
      color: '#FFFFFF',
    },
    dynamicRow: {
      backgroundColor: c.surfaceVariant,
      borderRadius: borderRadius.sm,
      marginHorizontal: 16,
      marginBottom: 12,
      paddingVertical: 10,
    },
    dynamicRowHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
    },
    dynamicRowLabel: {
      fontWeight: '700',
      color: c.textSecondary,
    },
    rowFields: {
      flexDirection: 'row',
      gap: 8,
      paddingHorizontal: 16,
    },
    thirdInput: {
      flex: 1,
      backgroundColor: c.surface,
    },
    addButton: {
      marginHorizontal: 16,
      marginTop: 4,
      marginBottom: 12,
      borderRadius: borderRadius.sm,
      borderColor: c.border,
    },
  });
}
