import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Text, TextInput, Button, IconButton, SegmentedButtons } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useRouter, useLocalSearchParams } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEntryStore } from '../../../stores/entryStore';
import { useAuthStore } from '../../../stores/authStore';
import { useBodyStore } from '../../../stores/bodyStore';
import { CardioType as CardioTypeEnum } from '../../../types';
import { estimateCardioCalories, getCardioIntensity, IntensityLevel } from '../../../utils/calories';
import { ColorScheme, shadows, borderRadius } from '../../../theme';
import { useAppColors } from '../../../theme/ThemeContext';

function formatElapsed(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export default function CardioScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ editId?: string }>();
  const { user } = useAuthStore();
  const { currentWeight } = useBodyStore();
  const { addCardio, updateItem, loadTodayEntries, todayItems } = useEntryStore();
  const { colors: c } = useAppColors();
  const styles = useMemo(() => createStyles(c), [c]);

  // Load existing cardio data if editing
  const editId = params.editId ? Number(params.editId) : null;
  const editItem = editId ? todayItems.find((i) => i.id === editId) : null;
  const editData = useMemo(() => {
    if (!editItem?.notes) return null;
    try {
      const parsed = JSON.parse(editItem.notes);
      if (parsed.type === 'cardio') return parsed;
    } catch { /* ignore */ }
    return null;
  }, [editItem]);

  // Ensure today's entry exists on mount
  useEffect(() => {
    if (user?.id) loadTodayEntries(user.id, 'freestyle');
  }, [user?.id]);

  // State
  const [cardioType, setCardioType] = useState<CardioTypeEnum>(editData?.cardioType ?? 'walking');
  const [mode, setMode] = useState<'manual' | 'timer'>('manual');
  const [durationStr, setDurationStr] = useState(editData?.durationMin ? String(editData.durationMin) : '');
  const [distanceStr, setDistanceStr] = useState(editData?.distanceKm ? String(editData.distanceKm) : '');
  const [speedStr, setSpeedStr] = useState(editData?.speedKmh ? String(editData.speedKmh) : '5');
  const [inclineStr, setInclineStr] = useState(editData?.inclinePercent ? String(editData.inclinePercent) : '0');
  const [notes, setNotes] = useState(editData?.userNotes ?? '');

  // Timer state
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Auto-set default speed on type change
  useEffect(() => {
    if (cardioType === 'walking') setSpeedStr('5');
    else setSpeedStr('9');
  }, [cardioType]);

  // Timer logic
  useEffect(() => {
    if (timerRunning) {
      timerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [timerRunning]);

  // Computed values
  const duration = mode === 'timer' ? Math.round(elapsedSeconds / 60) : (parseFloat(durationStr) || 0);
  const distance = parseFloat(distanceStr) || 0;
  const speed = parseFloat(speedStr) || 0;
  const incline = parseFloat(inclineStr) || 0;
  const bodyWeight = currentWeight ?? 70;

  // Auto-calculate distance from speed + duration
  const computedDistance = speed > 0 && duration > 0 ? Math.round(speed * (duration / 60) * 10) / 10 : 0;
  const displayDistance = distance > 0 ? distance : computedDistance;

  const estimate = useMemo(() => {
    if (duration <= 0 || speed <= 0) return null;
    return estimateCardioCalories(cardioType, speed, incline, duration, bodyWeight);
  }, [cardioType, speed, incline, duration, bodyWeight]);

  const intensityLabels: Record<IntensityLevel, { label: string; color: string }> = {
    light: { label: t('execution.intensityLight'), color: c.success },
    moderate: { label: t('execution.intensityModerate'), color: c.accent },
    heavy: { label: t('execution.intensityHeavy'), color: c.error },
  };

  // Save
  const canSave = duration > 0 && speed > 0;

  const handleSave = useCallback(async () => {
    if (!canSave || !user?.id || !estimate) return;

    const cardioData = {
      type: 'cardio' as const,
      cardioType,
      durationMin: duration,
      distanceKm: displayDistance || undefined,
      speedKmh: speed,
      inclinePercent: incline,
      met: estimate.met,
      userNotes: notes.trim() || undefined,
    };

    if (editId) {
      // Update existing
      await updateItem(editId, {
        name: cardioType === 'walking' ? 'Caminhada' : 'Corrida',
        calories: estimate.calories,
        notes: JSON.stringify({ ...cardioData, calories: estimate.calories }),
      });
    } else {
      await addCardio(user.id, { ...cardioData, calories: estimate.calories });
    }

    await loadTodayEntries(user.id, 'freestyle');
    router.back();
  }, [canSave, user?.id, estimate, cardioType, duration, displayDistance, speed, incline, notes, editId, addCardio, updateItem, loadTodayEntries, router]);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <IconButton icon="arrow-left" iconColor={c.text} size={24} onPress={() => router.back()} />
        <Text style={styles.headerTitle}>{t('cardio.title')}</Text>
        <View style={{ width: 48 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          {/* Cardio type */}
          <View style={styles.typeRow}>
            <Pressable
              style={[styles.typeCard, shadows.sm, cardioType === 'walking' && styles.typeCardActive]}
              onPress={() => setCardioType('walking')}
            >
              <MaterialCommunityIcons name="walk" size={28} color={cardioType === 'walking' ? '#fff' : c.textSecondary} />
              <Text style={[styles.typeLabel, cardioType === 'walking' && styles.typeLabelActive]}>
                {t('cardio.walking')}
              </Text>
            </Pressable>
            <Pressable
              style={[styles.typeCard, shadows.sm, cardioType === 'running' && styles.typeCardActive]}
              onPress={() => setCardioType('running')}
            >
              <MaterialCommunityIcons name="run" size={28} color={cardioType === 'running' ? '#fff' : c.textSecondary} />
              <Text style={[styles.typeLabel, cardioType === 'running' && styles.typeLabelActive]}>
                {t('cardio.running')}
              </Text>
            </Pressable>
          </View>

          {/* Mode toggle */}
          <SegmentedButtons
            value={mode}
            onValueChange={(v) => setMode(v as 'manual' | 'timer')}
            buttons={[
              { value: 'manual', label: t('cardio.manualMode'), icon: 'pencil' },
              { value: 'timer', label: t('cardio.timerMode'), icon: 'timer' },
            ]}
            style={styles.modeSegmented}
          />

          {/* Timer or manual duration */}
          {mode === 'timer' ? (
            <View style={[styles.timerCard, shadows.sm]}>
              <Text style={styles.timerDisplay}>{formatElapsed(elapsedSeconds)}</Text>
              <View style={styles.timerButtons}>
                {!timerRunning && elapsedSeconds === 0 && (
                  <Button mode="contained" icon="play" onPress={() => setTimerRunning(true)} style={styles.timerBtn}>
                    {t('cardio.start')}
                  </Button>
                )}
                {timerRunning && (
                  <Button mode="contained" icon="pause" onPress={() => setTimerRunning(false)} style={styles.timerBtn} buttonColor={c.accent}>
                    {t('cardio.pause')}
                  </Button>
                )}
                {!timerRunning && elapsedSeconds > 0 && (
                  <>
                    <Button mode="contained" icon="play" onPress={() => setTimerRunning(true)} style={styles.timerBtn}>
                      {t('cardio.resume')}
                    </Button>
                    <Button mode="outlined" icon="refresh" onPress={() => setElapsedSeconds(0)} style={styles.timerBtn} textColor={c.textSecondary}>
                      {t('cardio.reset')}
                    </Button>
                  </>
                )}
              </View>
              {elapsedSeconds > 0 && (
                <Text style={styles.timerDuration}>
                  {Math.round(elapsedSeconds / 60)} min
                </Text>
              )}
            </View>
          ) : (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t('cardio.duration')}</Text>
              <TextInput
                value={durationStr}
                onChangeText={setDurationStr}
                mode="outlined"
                placeholder="30"
                keyboardType="numeric"
                style={styles.input}
                outlineStyle={styles.inputOutline}
                outlineColor={c.border}
                activeOutlineColor={c.primary}
                right={<TextInput.Affix text="min" />}
              />
            </View>
          )}

          {/* Speed + Incline */}
          <View style={styles.fieldsRow}>
            <View style={styles.fieldHalf}>
              <Text style={styles.sectionLabel}>{t('cardio.speed')}</Text>
              <TextInput
                value={speedStr}
                onChangeText={setSpeedStr}
                mode="outlined"
                placeholder={cardioType === 'walking' ? '5' : '9'}
                keyboardType="numeric"
                style={styles.input}
                outlineStyle={styles.inputOutline}
                outlineColor={c.border}
                activeOutlineColor={c.primary}
                right={<TextInput.Affix text="km/h" />}
              />
            </View>
            <View style={styles.fieldHalf}>
              <Text style={styles.sectionLabel}>{t('cardio.incline')}</Text>
              <TextInput
                value={inclineStr}
                onChangeText={setInclineStr}
                mode="outlined"
                placeholder="0"
                keyboardType="numeric"
                style={styles.input}
                outlineStyle={styles.inputOutline}
                outlineColor={c.border}
                activeOutlineColor={c.primary}
                right={<TextInput.Affix text="%" />}
              />
            </View>
          </View>

          {/* Distance */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{t('cardio.distance')}</Text>
            <TextInput
              value={distanceStr}
              onChangeText={setDistanceStr}
              mode="outlined"
              placeholder={computedDistance > 0 ? String(computedDistance) : '0'}
              keyboardType="numeric"
              style={styles.input}
              outlineStyle={styles.inputOutline}
              outlineColor={c.border}
              activeOutlineColor={c.primary}
              right={<TextInput.Affix text="km" />}
            />
          </View>

          {/* Live calorie preview */}
          {estimate && estimate.calories > 0 && (
            <View style={styles.statsRow}>
              <View style={[styles.statCard, shadows.sm]}>
                <MaterialCommunityIcons name="fire" size={22} color={c.accent} />
                <Text style={styles.statValue}>{estimate.calories}</Text>
                <Text style={styles.statLabel}>kcal</Text>
              </View>
              <View style={[styles.statCard, shadows.sm]}>
                <MaterialCommunityIcons name="speedometer" size={22} color={c.primary} />
                <Text style={styles.statValue}>{estimate.met.toFixed(1)}</Text>
                <Text style={styles.statLabel}>MET</Text>
              </View>
              <View style={[styles.statCard, shadows.sm]}>
                <View style={[styles.intensityDot, { backgroundColor: intensityLabels[estimate.intensity].color }]} />
                <Text style={[styles.intensityLabel, { color: intensityLabels[estimate.intensity].color }]}>
                  {intensityLabels[estimate.intensity].label}
                </Text>
              </View>
            </View>
          )}

          {/* Notes */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{t('execution.notes')}</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              mode="outlined"
              placeholder={t('execution.notesPlaceholder')}
              multiline
              numberOfLines={3}
              style={styles.input}
              outlineStyle={styles.inputOutline}
              outlineColor={c.border}
              activeOutlineColor={c.primary}
            />
          </View>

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
          icon="check"
        >
          {t('cardio.save')}
        </Button>
      </View>
    </View>
  );
}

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
    section: { marginBottom: 16 },
    sectionLabel: {
      fontSize: 13, fontWeight: '600', color: c.textSecondary,
      marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5,
    },
    input: { backgroundColor: c.surface },
    inputOutline: { borderRadius: borderRadius.sm },
    fieldsRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
    fieldHalf: { flex: 1 },
    // Type cards
    typeRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
    typeCard: {
      flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
      paddingVertical: 16, backgroundColor: c.surface, borderRadius: borderRadius.md,
    },
    typeCardActive: { backgroundColor: c.primary },
    typeLabel: { fontSize: 16, fontWeight: '700', color: c.textSecondary },
    typeLabelActive: { color: '#fff' },
    // Mode
    modeSegmented: { marginBottom: 20 },
    // Timer
    timerCard: {
      backgroundColor: c.surface, borderRadius: borderRadius.md,
      padding: 24, alignItems: 'center', marginBottom: 20,
    },
    timerDisplay: { fontSize: 48, fontWeight: '800', color: c.text, letterSpacing: 2, fontVariant: ['tabular-nums'] },
    timerButtons: { flexDirection: 'row', gap: 12, marginTop: 16 },
    timerBtn: { borderRadius: borderRadius.sm },
    timerDuration: { marginTop: 8, fontSize: 14, color: c.textSecondary, fontWeight: '600' },
    // Stats
    statsRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
    statCard: {
      flex: 1, backgroundColor: c.surface, borderRadius: borderRadius.md,
      padding: 14, alignItems: 'center', gap: 4,
    },
    statValue: { fontSize: 20, fontWeight: '800', color: c.text },
    statLabel: { fontSize: 11, color: c.textSecondary, fontWeight: '500', textTransform: 'uppercase' },
    intensityLabel: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
    intensityDot: { width: 10, height: 10, borderRadius: 5, marginBottom: 2 },
    // Bottom
    bottomBar: {
      position: 'absolute', bottom: 0, left: 0, right: 0,
      padding: 16, paddingBottom: 32, backgroundColor: c.surface,
    },
    saveButton: { borderRadius: borderRadius.sm },
    saveButtonContent: { height: 52 },
    saveButtonLabel: { fontSize: 16, fontWeight: '700' },
  });
}
