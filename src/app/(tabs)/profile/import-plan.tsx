import React, { useState, useMemo, useCallback } from 'react';
import { View, ScrollView, StyleSheet, Alert } from 'react-native';
import { Text, Button, IconButton, Card, TextInput } from 'react-native-paper';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useWorkoutStore } from '../../../stores/workoutStore';
import { useAuthStore } from '../../../stores/authStore';
import {
  parseWorkoutCsv,
  parseDietCsv,
  detectCsvType,
  ImportedWorkout,
  ImportedDiet,
} from '../../../utils/importCsv';
import { ColorScheme, shadows, borderRadius } from '../../../theme';
import { useAppColors } from '../../../theme/ThemeContext';

const EXAMPLE_WORKOUT_CSV = `plan_name,day,exercise_name,sets,reps,load_kg,group_tag,group_type,scheduled_time
Treino Push/Pull/Legs,monday,Supino reto,4,12,40,,,08:00
Treino Push/Pull/Legs,monday,Supino inclinado,3,12,30,,,08:00
Treino Push/Pull/Legs,monday,Tríceps pulley,3,12,20,biset_1,biset,08:00
Treino Push/Pull/Legs,monday,Tríceps testa,3,12,15,biset_1,biset,08:00
Treino Push/Pull/Legs,monday,Crucifixo,3,15,12,,,08:00
Treino Push/Pull/Legs,wednesday,Puxada frontal,4,12,50,,,08:00
Treino Push/Pull/Legs,wednesday,Remada curvada,4,10,40,,,08:00
Treino Push/Pull/Legs,wednesday,Rosca direta,3,12,12,biset_2,biset,08:00
Treino Push/Pull/Legs,wednesday,Rosca martelo,3,12,10,biset_2,biset,08:00
Treino Push/Pull/Legs,friday,Agachamento,4,12,60,,,08:00
Treino Push/Pull/Legs,friday,Leg press,4,12,100,,,08:00
Treino Push/Pull/Legs,friday,Cadeira extensora,3,15,30,,,08:00`;

const EXAMPLE_DIET_CSV = `plan_name,day,meal_name,foods,calories,scheduled_time
Low Carb Semanal,monday,Café da manhã,"Ovos mexidos, Abacate, Café sem açúcar",400,07:00
Low Carb Semanal,monday,Almoço,"Frango grelhado, Salada verde, Azeite",500,12:00
Low Carb Semanal,monday,Lanche,"Castanhas, Iogurte natural",200,15:00
Low Carb Semanal,monday,Jantar,"Peixe assado, Legumes",400,19:00
Low Carb Semanal,tuesday,Café da manhã,"Ovos cozidos, Pão integral, Queijo",450,07:00
Low Carb Semanal,tuesday,Almoço,"Carne moída, Abobrinha, Arroz integral",550,12:00
Low Carb Semanal,tuesday,Lanche,"Banana, Pasta de amendoim",250,15:00
Low Carb Semanal,tuesday,Jantar,"Salmão, Aspargos",450,19:00`;

const DAY_LABELS_PT: Record<string, string> = {
  monday: 'Segunda', tuesday: 'Terça', wednesday: 'Quarta',
  thursday: 'Quinta', friday: 'Sexta', saturday: 'Sábado', sunday: 'Domingo',
};
const DAY_LABELS_EN: Record<string, string> = {
  monday: 'Monday', tuesday: 'Tuesday', wednesday: 'Wednesday',
  thursday: 'Thursday', friday: 'Friday', saturday: 'Saturday', sunday: 'Sunday',
};

export default function ImportPlanScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { user } = useAuthStore();
  const { createWorkout, createDiet, loadPlans } = useWorkoutStore();
  const { colors: c } = useAppColors();
  const styles = useMemo(() => createStyles(c), [c]);
  const dayLabels = i18n.language?.startsWith('pt') ? DAY_LABELS_PT : DAY_LABELS_EN;

  const [importedWorkout, setImportedWorkout] = useState<ImportedWorkout | null>(null);
  const [importedDiet, setImportedDiet] = useState<ImportedDiet | null>(null);
  const [fileName, setFileName] = useState('');
  const [pasteText, setPasteText] = useState('');

  const processCsvContent = useCallback((content: string) => {
    const csvType = detectCsvType(content);

    if (csvType === 'workout') {
      const parsed = parseWorkoutCsv(content);
      if (parsed) { setImportedWorkout(parsed); setImportedDiet(null); return; }
    } else if (csvType === 'diet') {
      const parsed = parseDietCsv(content);
      if (parsed) { setImportedDiet(parsed); setImportedWorkout(null); return; }
    } else {
      const workout = parseWorkoutCsv(content);
      const diet = parseDietCsv(content);
      if (workout && workout.exercises.length > 0) { setImportedWorkout(workout); setImportedDiet(null); return; }
      if (diet && diet.meals.length > 0) { setImportedDiet(diet); setImportedWorkout(null); return; }
    }
    Alert.alert(t('common.error'), t('workouts.importError'));
  }, [t]);

  const handlePickFile = useCallback(async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', 'application/octet-stream', '*/*'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.length) return;

      const file = result.assets[0];
      setFileName(file.name);

      const content = await FileSystem.readAsStringAsync(file.uri, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      processCsvContent(content);
    } catch (error) {
      console.error('Pick file error:', error);
      Alert.alert(t('common.error'), t('workouts.importError'));
    }
  }, [t, processCsvContent]);

  const handleImportWorkout = useCallback(async () => {
    if (!importedWorkout || !user?.id) return;
    try {
      await createWorkout(user.id, {
        name: importedWorkout.planName,
        days: importedWorkout.days,
        exercises: importedWorkout.exercises,
      });
      await loadPlans(user.id);
      Alert.alert(t('common.success'), t('workouts.importSuccess'));
      router.back();
    } catch {
      Alert.alert(t('common.error'), t('workouts.importError'));
    }
  }, [importedWorkout, user?.id, createWorkout, loadPlans, t, router]);

  const handleImportDiet = useCallback(async () => {
    if (!importedDiet || !user?.id) return;
    try {
      await createDiet(user.id, {
        name: importedDiet.planName,
        days: importedDiet.days,
        meals: importedDiet.meals,
      });
      await loadPlans(user.id);
      Alert.alert(t('common.success'), t('workouts.importSuccess'));
      router.back();
    } catch {
      Alert.alert(t('common.error'), t('workouts.importError'));
    }
  }, [importedDiet, user?.id, createDiet, loadPlans, t, router]);

  const handlePasteFromClipboard = useCallback(async () => {
    try {
      const content = await Clipboard.getStringAsync();
      if (!content?.trim()) {
        Alert.alert(t('common.error'), t('workouts.importError'));
        return;
      }
      setFileName('');
      setPasteText(content);
      processCsvContent(content);
    } catch {
      Alert.alert(t('common.error'), t('workouts.importError'));
    }
  }, [t, processCsvContent]);

  const handleProcessPasteText = useCallback(() => {
    if (!pasteText.trim()) return;
    setFileName('');
    processCsvContent(pasteText);
  }, [pasteText, processCsvContent]);

  const handleCopyExample = useCallback(async (csv: string, label: string) => {
    await Clipboard.setStringAsync(csv);
    Alert.alert(label, t('workouts.copiedToClipboard'));
  }, [t]);

  const hasPreview = importedWorkout || importedDiet;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <IconButton icon="arrow-left" iconColor={c.text} size={24} onPress={() => router.back()} />
        <Text style={styles.headerTitle}>{t('workouts.importCsv')}</Text>
        <View style={{ width: 48 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* File picker */}
        <View style={[styles.pickerCard, shadows.sm]}>
          <MaterialCommunityIcons name="file-upload-outline" size={40} color={c.primary} />
          <Text style={styles.pickerTitle}>{t('workouts.importSelectFile')}</Text>
          {fileName ? (
            <Text style={styles.pickerFileName}>{fileName}</Text>
          ) : (
            <Text style={styles.pickerHint}>CSV</Text>
          )}
          <Button
            mode="contained"
            icon="folder-open"
            onPress={handlePickFile}
            style={styles.pickerButton}
          >
            {t('workouts.importSelectFile')}
          </Button>
        </View>

        {/* Paste CSV */}
        <View style={[styles.pasteCard, shadows.sm]}>
          <View style={styles.pasteHeader}>
            <MaterialCommunityIcons name="content-paste" size={18} color={c.primary} />
            <Text style={styles.pasteTitle}>
              {i18n.language?.startsWith('pt') ? 'Ou cole o CSV aqui' : 'Or paste CSV here'}
            </Text>
            <Button
              mode="contained"
              icon="clipboard-text-outline"
              onPress={handlePasteFromClipboard}
              compact
              style={styles.pasteClipboardBtn}
              labelStyle={styles.pasteClipboardLabel}
            >
              {i18n.language?.startsWith('pt') ? 'Colar' : 'Paste'}
            </Button>
          </View>
          <TextInput
            value={pasteText}
            onChangeText={setPasteText}
            mode="outlined"
            placeholder="plan_name,day,exercise_name,sets,reps..."
            multiline
            numberOfLines={4}
            style={styles.pasteInput}
            outlineStyle={styles.pasteInputOutline}
            outlineColor={c.border}
            activeOutlineColor={c.primary}
          />
          {pasteText.trim().length > 0 && (
            <Button
              mode="outlined"
              icon="check"
              onPress={handleProcessPasteText}
              style={styles.pasteProcessBtn}
              textColor={c.primary}
            >
              {i18n.language?.startsWith('pt') ? 'Processar' : 'Process'}
            </Button>
          )}
        </View>

        {/* Example CSV buttons */}
        <View style={styles.exampleRow}>
          <Button
            mode="outlined"
            icon="content-copy"
            onPress={() => handleCopyExample(EXAMPLE_WORKOUT_CSV, t('workouts.exampleWorkoutCsv'))}
            style={styles.exampleButton}
            labelStyle={styles.exampleButtonLabel}
            textColor={c.primary}
            compact
          >
            {t('workouts.exampleWorkoutCsv')}
          </Button>
          <Button
            mode="outlined"
            icon="content-copy"
            onPress={() => handleCopyExample(EXAMPLE_DIET_CSV, t('workouts.exampleDietCsv'))}
            style={styles.exampleButton}
            labelStyle={styles.exampleButtonLabel}
            textColor={c.secondary}
            compact
          >
            {t('workouts.exampleDietCsv')}
          </Button>
        </View>

        {/* Workout preview */}
        {importedWorkout && (
          <View style={styles.previewSection}>
            <View style={styles.previewHeader}>
              <MaterialCommunityIcons name="dumbbell" size={20} color={c.primary} />
              <Text style={styles.previewTitle}>{importedWorkout.planName}</Text>
            </View>
            <View style={styles.previewStats}>
              <Text style={styles.previewStat}>
                {t('workouts.importDayCount', { count: importedWorkout.days.length })}
              </Text>
              <Text style={styles.previewStatDot}>·</Text>
              <Text style={styles.previewStat}>
                {t('workouts.importExerciseCount', { count: importedWorkout.exercises.length })}
              </Text>
            </View>

            {importedWorkout.days.map((day) => {
              const dayExercises = importedWorkout.exercises.filter((e) => e.day === day);
              return (
                <Card key={day} style={[styles.dayCard, shadows.sm]}>
                  <Card.Content>
                    <Text style={styles.dayCardTitle}>{dayLabels[day] || day}</Text>
                    {(() => {
                      const rendered = new Set<string>();
                      return dayExercises.map((ex, idx) => {
                        // If part of a group, render group card once
                        if (ex.groupTag) {
                          if (rendered.has(ex.groupTag)) return null;
                          rendered.add(ex.groupTag);
                          const groupMembers = dayExercises.filter((e) => e.groupTag === ex.groupTag);
                          const typeLabel = ex.groupType === 'triset' ? 'Tri-Set' : 'Bi-Set';
                          return (
                            <View key={`g-${ex.groupTag}`} style={styles.previewGroupCard}>
                              <View style={styles.previewGroupBadge}>
                                <MaterialCommunityIcons name="link-variant" size={12} color="#fff" />
                                <Text style={styles.previewGroupBadgeText}>{typeLabel}</Text>
                              </View>
                              {groupMembers.map((gex, gIdx) => (
                                <View key={gIdx} style={styles.previewExRow}>
                                  <Text style={styles.previewGroupLetter}>{String.fromCharCode(65 + gIdx)}</Text>
                                  <Text style={styles.previewExName} numberOfLines={1}>{gex.name}</Text>
                                  <Text style={styles.previewExDetail}>
                                    {gex.sets}x{gex.reps}{gex.load ? ` · ${gex.load}kg` : ''}
                                  </Text>
                                </View>
                              ))}
                            </View>
                          );
                        }
                        return (
                          <View key={idx} style={styles.previewExRow}>
                            <View style={styles.previewDot} />
                            <Text style={styles.previewExName} numberOfLines={1}>{ex.name}</Text>
                            <Text style={styles.previewExDetail}>
                              {ex.sets}x{ex.reps}{ex.load ? ` · ${ex.load}kg` : ''}
                            </Text>
                          </View>
                        );
                      });
                    })()}
                  </Card.Content>
                </Card>
              );
            })}

            <Button
              mode="contained"
              icon="check"
              onPress={handleImportWorkout}
              style={styles.importButton}
              contentStyle={styles.importButtonContent}
              labelStyle={styles.importButtonLabel}
            >
              {t('workouts.importWorkout')}
            </Button>
          </View>
        )}

        {/* Diet preview */}
        {importedDiet && (
          <View style={styles.previewSection}>
            <View style={styles.previewHeader}>
              <MaterialCommunityIcons name="food" size={20} color={c.secondary} />
              <Text style={styles.previewTitle}>{importedDiet.planName}</Text>
            </View>
            <View style={styles.previewStats}>
              <Text style={styles.previewStat}>
                {t('workouts.importDayCount', { count: importedDiet.days.length })}
              </Text>
              <Text style={styles.previewStatDot}>·</Text>
              <Text style={styles.previewStat}>
                {t('workouts.importMealCount', { count: importedDiet.meals.length })}
              </Text>
            </View>

            {importedDiet.days.map((day) => {
              const dayMeals = importedDiet.meals.filter((m) => m.day === day);
              return (
                <Card key={day} style={[styles.dayCard, shadows.sm]}>
                  <Card.Content>
                    <Text style={styles.dayCardTitle}>{dayLabels[day] || day}</Text>
                    {dayMeals.map((meal, idx) => (
                      <View key={idx} style={styles.previewExRow}>
                        <MaterialCommunityIcons name="food" size={14} color={c.secondary} />
                        <Text style={styles.previewExName} numberOfLines={1}>{meal.name}</Text>
                        <Text style={styles.previewExDetail}>
                          {meal.scheduledTime || ''}{meal.calories ? ` · ${meal.calories} kcal` : ''}
                        </Text>
                      </View>
                    ))}
                  </Card.Content>
                </Card>
              );
            })}

            <Button
              mode="contained"
              icon="check"
              onPress={handleImportDiet}
              style={styles.importButton}
              contentStyle={styles.importButtonContent}
              labelStyle={styles.importButtonLabel}
              buttonColor={c.secondary}
            >
              {t('workouts.importDiet')}
            </Button>
          </View>
        )}

        {!hasPreview && (
          <View style={styles.emptyHint}>
            <MaterialCommunityIcons name="information-outline" size={20} color={c.textSecondary} />
            <Text style={styles.emptyHintText}>
              {i18n.language?.startsWith('pt')
                ? 'Selecione um arquivo CSV de treino ou dieta para importar'
                : 'Select a workout or diet CSV file to import'}
            </Text>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

function createStyles(c: ColorScheme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    header: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingTop: 48, paddingBottom: 8, paddingHorizontal: 4, backgroundColor: c.surface,
    },
    headerTitle: { fontSize: 18, fontWeight: '700', color: c.text },
    scrollContent: { padding: 20 },
    // Picker card
    pickerCard: {
      backgroundColor: c.surface, borderRadius: borderRadius.md,
      padding: 24, alignItems: 'center', gap: 10, marginBottom: 20,
    },
    pickerTitle: { fontSize: 16, fontWeight: '700', color: c.text },
    pickerFileName: { fontSize: 13, color: c.primary, fontWeight: '600' },
    pickerHint: { fontSize: 13, color: c.textSecondary },
    pickerButton: { borderRadius: borderRadius.sm, marginTop: 8 },
    // Paste
    pasteCard: {
      backgroundColor: c.surface, borderRadius: borderRadius.md,
      padding: 16, marginBottom: 16,
    },
    pasteHeader: {
      flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10,
    },
    pasteTitle: { flex: 1, fontSize: 14, fontWeight: '600', color: c.text },
    pasteClipboardBtn: { borderRadius: borderRadius.sm },
    pasteClipboardLabel: { fontSize: 12 },
    pasteInput: { backgroundColor: c.surfaceVariant, fontSize: 12 },
    pasteInputOutline: { borderRadius: borderRadius.sm },
    pasteProcessBtn: { borderRadius: borderRadius.sm, marginTop: 10, borderColor: c.primary },
    // Example buttons
    exampleRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
    exampleButton: { flex: 1, borderRadius: borderRadius.sm, borderColor: c.border },
    exampleButtonLabel: { fontSize: 11, fontWeight: '600' },
    // Preview
    previewSection: { marginBottom: 20 },
    previewHeader: {
      flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8,
    },
    previewTitle: { fontSize: 18, fontWeight: '700', color: c.text },
    previewStats: {
      flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 16,
    },
    previewStat: { fontSize: 13, color: c.textSecondary, fontWeight: '600' },
    previewStatDot: { fontSize: 13, color: c.textSecondary },
    // Day card
    dayCard: {
      backgroundColor: c.surface, borderRadius: borderRadius.md, marginBottom: 10,
    },
    dayCardTitle: {
      fontSize: 14, fontWeight: '700', color: c.primary,
      textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8,
    },
    previewExRow: {
      flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4,
    },
    previewDot: {
      width: 8, height: 8, borderRadius: 4, backgroundColor: c.primary,
    },
    previewExName: { flex: 1, fontSize: 14, fontWeight: '600', color: c.text },
    previewExDetail: { fontSize: 12, color: c.textSecondary },
    // Group preview
    previewGroupCard: {
      backgroundColor: c.surfaceVariant, borderRadius: borderRadius.sm,
      padding: 10, marginVertical: 4, borderLeftWidth: 3, borderLeftColor: c.accent,
    },
    previewGroupBadge: {
      flexDirection: 'row', alignItems: 'center', gap: 4,
      backgroundColor: c.accent, alignSelf: 'flex-start',
      paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, marginBottom: 6,
    },
    previewGroupBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
    previewGroupLetter: {
      width: 18, height: 18, borderRadius: 9, backgroundColor: c.primary,
      color: '#fff', fontSize: 10, fontWeight: '700', textAlign: 'center', lineHeight: 18,
      overflow: 'hidden',
    },
    // Import button
    importButton: { borderRadius: borderRadius.sm, marginTop: 16 },
    importButtonContent: { height: 48 },
    importButtonLabel: { fontSize: 15, fontWeight: '700' },
    // Empty
    emptyHint: {
      flexDirection: 'row', alignItems: 'center', gap: 8,
      padding: 16, backgroundColor: c.surfaceVariant, borderRadius: borderRadius.sm,
    },
    emptyHintText: { flex: 1, fontSize: 13, color: c.textSecondary },
  });
}
