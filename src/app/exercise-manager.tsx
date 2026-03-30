import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput as RNTextInput,
  Alert,
} from 'react-native';
import {
  Text,
  IconButton,
  Dialog,
  Portal,
  Button,
  FAB,
} from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { GradientView } from '../components/GradientView';
import { useCustomExerciseStore, CustomExercise } from '../stores/customExerciseStore';
import { useAppColors } from '../theme/ThemeContext';
import { ColorScheme, shadows, borderRadius, fonts } from '../theme';
import { MuscleGroup, Equipment } from '../data/exercises';

const MUSCLES: { key: MuscleGroup; icon: string }[] = [
  { key: 'chest', icon: 'human-handsup' },
  { key: 'back', icon: 'human-male' },
  { key: 'shoulders', icon: 'arm-flex' },
  { key: 'biceps', icon: 'arm-flex-outline' },
  { key: 'triceps', icon: 'arm-flex-outline' },
  { key: 'legs', icon: 'human-male-height' },
  { key: 'glutes', icon: 'run' },
  { key: 'core', icon: 'stomach' },
  { key: 'fullbody', icon: 'human' },
  { key: 'cardio', icon: 'heart-pulse' },
];

const EQUIPMENTS: { key: Equipment; icon: string }[] = [
  { key: 'barbell', icon: 'weight-lifter' },
  { key: 'dumbbell', icon: 'dumbbell' },
  { key: 'cable', icon: 'cable-data' },
  { key: 'machine', icon: 'robot-industrial' },
  { key: 'bodyweight', icon: 'human' },
  { key: 'bands', icon: 'run' },
  { key: 'kettlebell', icon: 'kettlebell' },
  { key: 'other', icon: 'dots-horizontal' },
];

function createStyles(c: ColorScheme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    header: { paddingTop: 52, paddingBottom: 20 },
    headerContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
    headerTitle: { fontWeight: '800', color: '#FFFFFF', fontSize: 20, letterSpacing: 0.3 },
    scrollContent: { padding: 20, paddingBottom: 100 },
    emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
    emptyIcon: { marginBottom: 16, opacity: 0.4 },
    emptyText: { fontSize: 15, fontFamily: fonts.body, color: c.textSecondary, textAlign: 'center' },
    card: {
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
      padding: 16,
      marginBottom: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
    },
    iconCircle: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: c.primary + '14',
      alignItems: 'center',
      justifyContent: 'center',
    },
    info: { flex: 1 },
    name: { fontSize: 15, fontFamily: fonts.bodyMedium, color: c.text },
    nameEn: { fontSize: 12, fontFamily: fonts.body, color: c.textSecondary, marginTop: 1 },
    tags: { flexDirection: 'row', gap: 6, marginTop: 4 },
    tag: { fontSize: 11, fontFamily: fonts.label, color: c.primary, backgroundColor: c.primary + '14', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
    fab: { position: 'absolute', right: 20, bottom: 32, backgroundColor: c.primary },
    dialog: { borderRadius: borderRadius.lg, backgroundColor: c.surface },
    dialogTitle: { fontWeight: '700', color: c.text },
    dialogField: { marginBottom: 14 },
    dialogLabel: { fontSize: 12, fontFamily: fonts.labelBold, color: c.textSecondary, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
    dialogInput: {
      fontSize: 15,
      fontFamily: fonts.body,
      color: c.text,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: borderRadius.sm,
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: c.surfaceContainerLow,
    },
    chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: borderRadius.sm,
      backgroundColor: c.surfaceVariant,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    chipSelected: { borderColor: c.primary, backgroundColor: c.primary + '14' },
    chipLabel: { fontSize: 12, fontFamily: fonts.label, color: c.textSecondary },
    chipLabelSelected: { color: c.primary, fontWeight: '600' },
    searchContainer: { paddingHorizontal: 20, paddingBottom: 12 },
    searchInput: {
      fontSize: 15,
      fontFamily: fonts.body,
      color: c.text,
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
  });
}

export default function ExerciseManagerScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors: c } = useAppColors();
  const styles = useMemo(() => createStyles(c), [c]);

  const { exercises, loaded, load, add, update, remove } = useCustomExerciseStore();

  const [dialogVisible, setDialogVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup>('chest');
  const [equipment, setEquipment] = useState<Equipment>('barbell');
  const [gifUrl, setGifUrl] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => { load(); }, []);

  const filteredExercises = useMemo(() => {
    if (!search.trim()) return exercises;
    const q = search.toLowerCase();
    return exercises.filter(
      (e) => e.name.toLowerCase().includes(q) || e.nameEn.toLowerCase().includes(q)
    );
  }, [exercises, search]);

  const openAdd = useCallback(() => {
    setEditingId(null);
    setName('');
    setNameEn('');
    setMuscle('chest');
    setEquipment('barbell');
    setGifUrl('');
    setDialogVisible(true);
  }, []);

  const openEdit = useCallback((ex: CustomExercise) => {
    setEditingId(ex.id);
    setName(ex.name);
    setNameEn(ex.nameEn);
    setMuscle(ex.muscle as MuscleGroup);
    setEquipment(ex.equipment as Equipment);
    setGifUrl(ex.gifUrl ?? '');
    setDialogVisible(true);
  }, []);

  const handleSave = useCallback(async () => {
    if (!name.trim()) {
      Alert.alert(t('common.error'), t('common.required'));
      return;
    }
    const data = {
      name: name.trim(),
      nameEn: nameEn.trim() || name.trim(),
      muscle,
      equipment,
      gifUrl: gifUrl.trim() || null,
    };

    if (editingId) {
      await update(editingId, data);
    } else {
      await add(data);
    }
    setDialogVisible(false);
  }, [editingId, name, nameEn, muscle, equipment, gifUrl, add, update, t]);

  const handleDelete = useCallback((ex: CustomExercise) => {
    Alert.alert(
      t('common.delete'),
      t('settings.exerciseDeleteConfirm'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.delete'), style: 'destructive', onPress: () => remove(ex.id) },
      ]
    );
  }, [remove, t]);

  const getMuscleIcon = (key: string) =>
    MUSCLES.find((m) => m.key === key)?.icon ?? 'human';

  return (
    <View style={styles.container}>
      <GradientView
        colors={[c.primaryDark, c.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <IconButton icon="arrow-left" size={24} iconColor="#FFFFFF" onPress={() => router.back()} />
          <Text style={styles.headerTitle}>{t('settings.exerciseManager')}</Text>
          <View style={{ width: 48 }} />
        </View>
      </GradientView>

      {exercises.length > 0 && (
        <View style={styles.searchContainer}>
          <RNTextInput
            value={search}
            onChangeText={setSearch}
            placeholder={t('common.search')}
            placeholderTextColor={c.textSecondary}
            style={styles.searchInput}
          />
        </View>
      )}

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {loaded && filteredExercises.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="dumbbell" size={64} color={c.textSecondary} style={styles.emptyIcon} />
            <Text style={styles.emptyText}>{t('settings.exerciseEmpty')}</Text>
          </View>
        ) : (
          filteredExercises.map((ex) => (
            <TouchableOpacity
              key={ex.id}
              style={[styles.card, shadows.sm]}
              onPress={() => openEdit(ex)}
              activeOpacity={0.7}
            >
              <View style={styles.iconCircle}>
                <MaterialCommunityIcons
                  name={getMuscleIcon(ex.muscle) as any}
                  size={22}
                  color={c.primary}
                />
              </View>
              <View style={styles.info}>
                <Text style={styles.name}>{ex.name}</Text>
                {ex.nameEn !== ex.name && (
                  <Text style={styles.nameEn}>{ex.nameEn}</Text>
                )}
                <View style={styles.tags}>
                  <Text style={styles.tag}>{t(`settings.muscle_${ex.muscle}`)}</Text>
                  <Text style={styles.tag}>{t(`settings.equip_${ex.equipment}`)}</Text>
                  {ex.gifUrl ? (
                    <Text style={[styles.tag, { backgroundColor: c.success + '22', color: c.success }]}>GIF</Text>
                  ) : null}
                </View>
              </View>
              <IconButton
                icon="delete-outline"
                size={20}
                iconColor={c.error}
                onPress={() => handleDelete(ex)}
              />
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      <FAB
        icon="plus"
        style={styles.fab}
        color="#FFFFFF"
        onPress={openAdd}
      />

      <Portal>
        <Dialog visible={dialogVisible} onDismiss={() => setDialogVisible(false)} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>
            {editingId ? t('settings.exerciseEdit') : t('settings.exerciseAdd')}
          </Dialog.Title>
          <Dialog.ScrollArea style={{ maxHeight: 460, paddingHorizontal: 24 }}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={{ paddingVertical: 8 }}>
                {/* Nome pt-BR */}
                <View style={styles.dialogField}>
                  <Text style={styles.dialogLabel}>{t('settings.exerciseNamePt')}</Text>
                  <RNTextInput
                    value={name}
                    onChangeText={setName}
                    placeholder={t('settings.exerciseNamePtPlaceholder')}
                    placeholderTextColor={c.textSecondary}
                    style={styles.dialogInput}
                    autoFocus
                  />
                </View>

                {/* Nome en */}
                <View style={styles.dialogField}>
                  <Text style={styles.dialogLabel}>{t('settings.exerciseNameEn')}</Text>
                  <RNTextInput
                    value={nameEn}
                    onChangeText={setNameEn}
                    placeholder={t('settings.exerciseNameEnPlaceholder')}
                    placeholderTextColor={c.textSecondary}
                    style={styles.dialogInput}
                  />
                </View>

                {/* GIF URL */}
                <View style={styles.dialogField}>
                  <Text style={styles.dialogLabel}>{t('settings.exerciseGifUrl')}</Text>
                  <RNTextInput
                    value={gifUrl}
                    onChangeText={setGifUrl}
                    placeholder="https://..."
                    placeholderTextColor={c.textSecondary}
                    style={styles.dialogInput}
                    autoCapitalize="none"
                    keyboardType="url"
                  />
                </View>

                {/* Grupo muscular */}
                <View style={styles.dialogField}>
                  <Text style={styles.dialogLabel}>{t('settings.exerciseMuscle')}</Text>
                  <View style={styles.chipGrid}>
                    {MUSCLES.map((m) => (
                      <TouchableOpacity
                        key={m.key}
                        style={[styles.chip, muscle === m.key && styles.chipSelected]}
                        onPress={() => setMuscle(m.key)}
                        activeOpacity={0.7}
                      >
                        <MaterialCommunityIcons
                          name={m.icon as any}
                          size={15}
                          color={muscle === m.key ? c.primary : c.textSecondary}
                        />
                        <Text style={[styles.chipLabel, muscle === m.key && styles.chipLabelSelected]}>
                          {t(`settings.muscle_${m.key}`)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {/* Equipamento */}
                <View style={styles.dialogField}>
                  <Text style={styles.dialogLabel}>{t('settings.exerciseEquipment')}</Text>
                  <View style={styles.chipGrid}>
                    {EQUIPMENTS.map((eq) => (
                      <TouchableOpacity
                        key={eq.key}
                        style={[styles.chip, equipment === eq.key && styles.chipSelected]}
                        onPress={() => setEquipment(eq.key)}
                        activeOpacity={0.7}
                      >
                        <MaterialCommunityIcons
                          name={eq.icon as any}
                          size={15}
                          color={equipment === eq.key ? c.primary : c.textSecondary}
                        />
                        <Text style={[styles.chipLabel, equipment === eq.key && styles.chipLabelSelected]}>
                          {t(`settings.equip_${eq.key}`)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setDialogVisible(false)} textColor={c.textSecondary}>{t('common.cancel')}</Button>
            <Button mode="contained" onPress={handleSave} style={{ borderRadius: borderRadius.sm }}>{t('common.save')}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}
