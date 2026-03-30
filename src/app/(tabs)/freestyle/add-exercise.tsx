import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Text, TextInput, Button, Chip, IconButton } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useRouter, useLocalSearchParams } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEntryStore, RecentExercise } from '../../../stores/entryStore';
import { useAuthStore } from '../../../stores/authStore';
import { ColorScheme, shadows, borderRadius } from '../../../theme';
import { useAppColors } from '../../../theme/ThemeContext';
import { searchExercises, ExerciseSearchResult } from '../../../utils/exerciseApi';

function createStyles(c: ColorScheme) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    flex: {
      flex: 1,
    },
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
    headerTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: c.text,
    },
    // Content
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
    // Input
    input: {
      backgroundColor: c.surface,
    },
    inputOutline: {
      borderRadius: borderRadius.sm,
    },
    // Suggestions
    suggestions: {
      marginTop: 8,
      gap: 6,
    },
    suggestionChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: c.surface,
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
    // Chips
    chipsRow: {
      gap: 8,
    },
    recentChip: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    recentChipSelected: {
      backgroundColor: c.primary,
      borderColor: c.primary,
    },
    recentChipText: {
      fontSize: 13,
      color: c.text,
    },
    recentChipTextSelected: {
      color: '#FFFFFF',
    },
    // Bottom bar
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

export default function AddExerciseScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{
    editId?: string;
    editName?: string;
    editSets?: string;
    editReps?: string;
    editLoad?: string;
    editNotes?: string;
    editImagePath?: string;
    editTime?: string;
  }>();
  const { user } = useAuthStore();
  const {
    exerciseNames,
    recentExercises,
    addExercise,
    updateItem,
    loadRecentExercises,
  } = useEntryStore();

  const { colors: c } = useAppColors();
  const styles = useMemo(() => createStyles(c), [c]);

  const isEditing = !!params.editId;

  const [exerciseName, setExerciseName] = useState(params.editName ?? '');
  const [notes, setNotes] = useState(params.editNotes ?? '');

  // Time editing (HH:mm) — only in edit mode
  const initialTime = (() => {
    if (!params.editTime) return '';
    try {
      const d = new Date(params.editTime);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    } catch { return ''; }
  })();
  const [scheduledTime, setScheduledTime] = useState(initialTime);

  // Autocomplete: combina exercícios do histórico + catálogo local
  const filteredNames = useMemo(() => {
    if (exerciseName.length === 0) return [];
    const q = exerciseName.toLowerCase();
    return exerciseNames.filter((n) => n.toLowerCase().includes(q));
  }, [exerciseName, exerciseNames]);

  const catalogResults = useMemo<ExerciseSearchResult[]>(() => {
    if (exerciseName.length < 2) return [];
    return searchExercises(exerciseName);
  }, [exerciseName]);

  // Filtra catálogo removendo nomes que já estão no histórico
  const uniqueCatalogResults = useMemo(() => {
    const historySet = new Set(filteredNames.map((n) => n.toLowerCase()));
    return catalogResults.filter((r) => !historySet.has(r.name.toLowerCase()));
  }, [catalogResults, filteredNames]);

  const fillFromRecent = (recent: RecentExercise) => {
    setExerciseName(recent.name);
  };

  // ---- Save ----

  const handleSave = async () => {
    if (!exerciseName.trim() || !user?.id) return;

    const data: any = {
      name: exerciseName.trim(),
      notes: notes.trim() || undefined,
    };

    if (isEditing) {
      // Build new createdAt if time was changed
      if (scheduledTime && params.editTime) {
        const [h, m] = scheduledTime.split(':').map(Number);
        const d = new Date(params.editTime);
        d.setHours(h || 0, m || 0, 0, 0);
        data.createdAt = d.toISOString();
      }
      await updateItem(Number(params.editId), data);
    } else {
      await addExercise(user.id, data);
      loadRecentExercises(user.id);
    }

    router.back();
  };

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
          {isEditing ? t('common.edit') : t('freestyle.addExercise')}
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
          {/* Recent exercises chips */}
          {!isEditing && recentExercises.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t('freestyle.recentExercises')}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsRow}
              >
                {recentExercises.map((recent) => (
                  <Chip
                    key={recent.name}
                    onPress={() => fillFromRecent(recent)}
                    style={[
                      styles.recentChip,
                      exerciseName === recent.name && styles.recentChipSelected,
                    ]}
                    textStyle={[
                      styles.recentChipText,
                      exerciseName === recent.name && styles.recentChipTextSelected,
                    ]}
                    compact
                  >
                    {recent.name}
                  </Chip>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Exercise name */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{t('freestyle.exerciseName')}</Text>
            <TextInput
              value={exerciseName}
              onChangeText={setExerciseName}
              mode="outlined"
              placeholder={t('freestyle.exerciseName')}
              style={styles.input}
              outlineStyle={styles.inputOutline}
              outlineColor={c.border}
              activeOutlineColor={c.primary}
            />
            {(filteredNames.length > 0 || uniqueCatalogResults.length > 0) &&
              exerciseName !== filteredNames[0] && (
              <View style={styles.suggestions}>
                {filteredNames.slice(0, 3).map((name) => (
                  <TouchableOpacity
                    key={name}
                    style={styles.suggestionChip}
                    onPress={() => setExerciseName(name)}
                  >
                    <MaterialCommunityIcons name="history" size={14} color={c.textSecondary} />
                    <Text style={styles.suggestionText}>{name}</Text>
                  </TouchableOpacity>
                ))}
                {uniqueCatalogResults.slice(0, 5).map((result) => (
                  <TouchableOpacity
                    key={result.nameEn}
                    style={[styles.suggestionChip, { borderColor: c.primary + '40' }]}
                    onPress={() => setExerciseName(result.name)}
                  >
                    <MaterialCommunityIcons
                      name={(result.gifUrl || result.gifAsset) ? 'play-circle-outline' : 'dumbbell'}
                      size={14}
                      color={c.primary}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.suggestionText}>{result.name}</Text>
                      {result.nameEn !== result.name && (
                        <Text style={{ fontSize: 11, color: c.textSecondary }}>{result.nameEn}</Text>
                      )}
                    </View>
                    {(result.gifUrl || result.gifAsset) && (
                      <MaterialCommunityIcons name="gif" size={16} color={c.primary} />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {/* Scheduled time — edit mode only */}
          {isEditing && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t('freestyle.scheduledTime', { defaultValue: 'Scheduled Time' })}</Text>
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

          {/* Notes */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{t('freestyle.notes')}</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              mode="outlined"
              placeholder={t('freestyle.notes')}
              multiline
              numberOfLines={3}
              style={styles.input}
              outlineStyle={styles.inputOutline}
              outlineColor={c.border}
              activeOutlineColor={c.primary}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Save button fixed at bottom */}
      <View style={[styles.bottomBar, shadows.md]}>
        <Button
          mode="contained"
          onPress={handleSave}
          disabled={!exerciseName.trim()}
          style={styles.saveButton}
          contentStyle={styles.saveButtonContent}
          labelStyle={styles.saveButtonLabel}
          icon="check"
        >
          {t('common.save')}
        </Button>
      </View>
    </View>
  );
}
