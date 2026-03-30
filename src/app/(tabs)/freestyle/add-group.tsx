import React, { useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Text, TextInput, Button, IconButton, SegmentedButtons } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useRouter, useLocalSearchParams } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEntryStore } from '../../../stores/entryStore';
import { useAuthStore } from '../../../stores/authStore';
import { GroupType } from '../../../types';
import { ColorScheme, shadows, borderRadius } from '../../../theme';
import { useAppColors } from '../../../theme/ThemeContext';

const TIMER_PRESETS = [30, 60, 90, 120];

function createStyles(c: ColorScheme) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    flex: {
      flex: 1,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 48,
      paddingBottom: 8,
      paddingHorizontal: 4,
      backgroundColor: c.surface,
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: c.text,
    },
    content: {
      padding: 20,
      paddingBottom: 100,
    },
    section: {
      marginBottom: 24,
    },
    sectionLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: c.textSecondary,
      marginBottom: 8,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    segmented: {
      marginBottom: 4,
    },
    exerciseCard: {
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
      padding: 16,
      marginBottom: 12,
      borderLeftWidth: 4,
      borderLeftColor: c.primary,
    },
    exerciseLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: c.primary,
      marginBottom: 8,
    },
    input: {
      backgroundColor: c.surface,
    },
    inputOutline: {
      borderRadius: borderRadius.sm,
    },
    suggestions: {
      marginTop: 8,
      gap: 6,
    },
    suggestionChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: c.surfaceVariant,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: borderRadius.sm,
      borderWidth: 1,
      borderColor: c.border,
    },
    suggestionText: {
      fontSize: 14,
      color: c.text,
    },
    timerRow: {
      flexDirection: 'row',
      gap: 10,
    },
    timerChip: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: borderRadius.sm,
      alignItems: 'center',
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    timerChipSelected: {
      backgroundColor: c.primary,
      borderColor: c.primary,
    },
    timerChipText: {
      fontSize: 14,
      fontWeight: '600',
      color: c.text,
    },
    timerChipTextSelected: {
      color: '#FFFFFF',
    },
    bottomBar: {
      padding: 16,
      paddingBottom: 32,
      backgroundColor: c.surface,
    },
    saveButton: {
      borderRadius: borderRadius.sm,
    },
    saveButtonContent: {
      height: 52,
    },
    saveButtonLabel: {
      fontSize: 16,
      fontWeight: '700',
    },
  });
}

export default function AddGroupScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{
    editGroupId?: string;
    editGroupType?: string;
    editNames?: string;
    editRestTimer?: string;
    editTime?: string;
  }>();
  const { user } = useAuthStore();
  const { exerciseNames, createGroup, updateGroup, loadRecentExercises } = useEntryStore();
  const { colors: c } = useAppColors();
  const styles = useMemo(() => createStyles(c), [c]);

  const isEditing = !!params.editGroupId;
  const editGroupId = params.editGroupId ? Number(params.editGroupId) : null;

  const editNames: string[] = params.editNames ? JSON.parse(params.editNames) : [];

  const [groupType, setGroupType] = useState<GroupType>(
    (params.editGroupType as GroupType) || 'biset'
  );
  const [exerciseA, setExerciseA] = useState(editNames[0] ?? '');
  const [exerciseB, setExerciseB] = useState(editNames[1] ?? '');
  const [exerciseC, setExerciseC] = useState(editNames[2] ?? '');
  const [restTimer, setRestTimer] = useState(
    params.editRestTimer ? Number(params.editRestTimer) : 60
  );
  const [focusedField, setFocusedField] = useState<'a' | 'b' | 'c' | null>(null);

  // Time editing (HH:mm) — only in edit mode
  const initialTime = (() => {
    if (!params.editTime) return '';
    try {
      const d = new Date(params.editTime);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    } catch { return ''; }
  })();
  const [scheduledTime, setScheduledTime] = useState(initialTime);

  const exerciseCount = groupType === 'biset' ? 2 : 3;

  const getFilteredNames = (query: string) => {
    if (query.length === 0) return [];
    return exerciseNames.filter((n) => n.toLowerCase().includes(query.toLowerCase())).slice(0, 5);
  };

  const canSave = exerciseA.trim() && exerciseB.trim() && (groupType === 'biset' || exerciseC.trim());

  const handleSave = async () => {
    if (!canSave || !user?.id) return;

    const names = [exerciseA.trim(), exerciseB.trim()];
    if (groupType === 'triset') names.push(exerciseC.trim());

    if (isEditing && editGroupId) {
      // Build new createdAt if time was changed
      let newCreatedAt: string | undefined;
      if (scheduledTime && params.editTime) {
        const [h, m] = scheduledTime.split(':').map(Number);
        const d = new Date(params.editTime);
        d.setHours(h || 0, m || 0, 0, 0);
        newCreatedAt = d.toISOString();
      }
      await updateGroup(editGroupId, groupType, names, restTimer, newCreatedAt);
    } else {
      await createGroup(user.id, groupType, names, restTimer);
    }
    loadRecentExercises(user.id);
    router.back();
  };

  const exerciseLabels = [
    t('freestyle.exerciseA'),
    t('freestyle.exerciseB'),
    t('freestyle.exerciseC'),
  ];

  const exerciseValues = [exerciseA, exerciseB, exerciseC];
  const exerciseSetters = [setExerciseA, setExerciseB, setExerciseC];
  const fieldKeys: ('a' | 'b' | 'c')[] = ['a', 'b', 'c'];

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
        <Text style={styles.headerTitle}>
          {isEditing ? t('common.edit') : t('freestyle.addGroup')}
        </Text>
        <View style={{ width: 48 }} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Group Type */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{t('freestyle.groupType')}</Text>
            <SegmentedButtons
              value={groupType}
              onValueChange={(v) => setGroupType(v as GroupType)}
              buttons={[
                { value: 'biset', label: t('freestyle.biset') },
                { value: 'triset', label: t('freestyle.triset') },
              ]}
              style={styles.segmented}
            />
          </View>

          {/* Exercise inputs */}
          {Array.from({ length: exerciseCount }).map((_, i) => {
            const value = exerciseValues[i];
            const setValue = exerciseSetters[i];
            const fieldKey = fieldKeys[i];
            const filtered = focusedField === fieldKey ? getFilteredNames(value) : [];

            return (
              <View key={i} style={styles.exerciseCard}>
                <Text style={styles.exerciseLabel}>{exerciseLabels[i]}</Text>
                <TextInput
                  value={value}
                  onChangeText={setValue}
                  onFocus={() => setFocusedField(fieldKey)}
                  onBlur={() => setFocusedField(null)}
                  mode="outlined"
                  placeholder={t('freestyle.exerciseName')}
                  style={styles.input}
                  outlineStyle={styles.inputOutline}
                  outlineColor={c.border}
                  activeOutlineColor={c.primary}
                />
                {filtered.length > 0 && value !== filtered[0] && (
                  <View style={styles.suggestions}>
                    {filtered.map((name) => (
                      <TouchableOpacity
                        key={name}
                        style={styles.suggestionChip}
                        onPress={() => {
                          setValue(name);
                          setFocusedField(null);
                        }}
                      >
                        <MaterialCommunityIcons name="history" size={14} color={c.textSecondary} />
                        <Text style={styles.suggestionText}>{name}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            );
          })}

          {/* Scheduled time — edit mode only */}
          {isEditing && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t('freestyle.scheduledTime')}</Text>
              <TextInput
                value={scheduledTime}
                onChangeText={setScheduledTime}
                mode="outlined"
                placeholder="08:00"
                keyboardType="numbers-and-punctuation"
                style={styles.input}
                outlineStyle={styles.inputOutline}
                outlineColor={c.border}
                activeOutlineColor={c.primary}
                left={<TextInput.Icon icon="clock-outline" />}
              />
            </View>
          )}

          {/* Rest timer */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{t('execution.restBetweenRounds')}</Text>
            <View style={styles.timerRow}>
              {TIMER_PRESETS.map((preset) => (
                <TouchableOpacity
                  key={preset}
                  style={[styles.timerChip, restTimer === preset && styles.timerChipSelected]}
                  onPress={() => setRestTimer(preset)}
                >
                  <Text
                    style={[styles.timerChipText, restTimer === preset && styles.timerChipTextSelected]}
                  >
                    {preset}s
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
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
          icon="link-variant"
        >
          {t('common.save')}
        </Button>
      </View>
    </View>
  );
}
