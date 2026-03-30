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
import { useCustomFoodStore, CustomFood } from '../stores/customFoodStore';
import { useAppColors } from '../theme/ThemeContext';
import { ColorScheme, shadows, borderRadius, fonts } from '../theme';

const CATEGORIES = [
  { key: 'grains', icon: 'barley' },
  { key: 'legumes', icon: 'seed' },
  { key: 'meat', icon: 'food-drumstick' },
  { key: 'fish', icon: 'fish' },
  { key: 'dairy', icon: 'cheese' },
  { key: 'fruit', icon: 'food-apple' },
  { key: 'vegetable', icon: 'carrot' },
  { key: 'nuts', icon: 'peanut' },
  { key: 'oils', icon: 'bottle-tonic' },
  { key: 'sweets', icon: 'candy' },
  { key: 'drinks', icon: 'cup' },
  { key: 'meals', icon: 'food' },
  { key: 'other', icon: 'dots-horizontal' },
] as const;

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
    foodCard: {
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
      padding: 16,
      marginBottom: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
    },
    foodIconCircle: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: c.primary + '14',
      alignItems: 'center',
      justifyContent: 'center',
    },
    foodInfo: { flex: 1 },
    foodName: { fontSize: 15, fontFamily: fonts.bodyMedium, color: c.text },
    foodNameEn: { fontSize: 12, fontFamily: fonts.body, color: c.textSecondary, marginTop: 1 },
    foodKcal: { fontSize: 13, fontFamily: fonts.bodySemiBold, color: c.primary, marginTop: 2 },
    foodActions: { flexDirection: 'row', gap: 4 },
    fab: { position: 'absolute', right: 20, bottom: 32, backgroundColor: c.primary },
    // Dialog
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
    categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    categoryChip: {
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
    categoryChipSelected: { borderColor: c.primary, backgroundColor: c.primary + '14' },
    categoryChipLabel: { fontSize: 12, fontFamily: fonts.label, color: c.textSecondary },
    categoryChipLabelSelected: { color: c.primary, fontWeight: '600' },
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

export default function FoodManagerScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors: c, isDark } = useAppColors();
  const styles = useMemo(() => createStyles(c), [c]);

  const { foods, loaded, load, add, update, remove } = useCustomFoodStore();

  const [dialogVisible, setDialogVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [kcal, setKcal] = useState('');
  const [category, setCategory] = useState('other');
  const [search, setSearch] = useState('');

  useEffect(() => { load(); }, []);

  const filteredFoods = useMemo(() => {
    if (!search.trim()) return foods;
    const q = search.toLowerCase();
    return foods.filter(
      (f) => f.name.toLowerCase().includes(q) || f.nameEn.toLowerCase().includes(q)
    );
  }, [foods, search]);

  const openAdd = useCallback(() => {
    setEditingId(null);
    setName('');
    setNameEn('');
    setKcal('');
    setCategory('other');
    setDialogVisible(true);
  }, []);

  const openEdit = useCallback((food: CustomFood) => {
    setEditingId(food.id);
    setName(food.name);
    setNameEn(food.nameEn);
    setKcal(String(food.kcalPer100g));
    setCategory(food.category);
    setDialogVisible(true);
  }, []);

  const handleSave = useCallback(async () => {
    if (!name.trim()) {
      Alert.alert(t('common.error'), t('common.required'));
      return;
    }
    const parsed = parseInt(kcal, 10);
    if (isNaN(parsed) || parsed < 0) {
      Alert.alert(t('common.error'), t('common.required'));
      return;
    }

    const data = {
      name: name.trim(),
      nameEn: nameEn.trim() || name.trim(),
      kcalPer100g: parsed,
      category,
    };

    if (editingId) {
      await update(editingId, data);
    } else {
      await add(data);
    }
    setDialogVisible(false);
  }, [editingId, name, nameEn, kcal, category, add, update, t]);

  const handleDelete = useCallback((food: CustomFood) => {
    Alert.alert(
      t('common.delete'),
      t('settings.foodDeleteConfirm'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.delete'), style: 'destructive', onPress: () => remove(food.id) },
      ]
    );
  }, [remove, t]);

  const getCategoryIcon = (key: string) => {
    return CATEGORIES.find((c) => c.key === key)?.icon ?? 'food';
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <GradientView
        colors={[c.primaryDark, c.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <IconButton icon="arrow-left" size={24} iconColor="#FFFFFF" onPress={() => router.back()} />
          <Text style={styles.headerTitle}>{t('settings.foodManager')}</Text>
          <View style={{ width: 48 }} />
        </View>
      </GradientView>

      {/* Search */}
      {foods.length > 0 && (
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

      {/* List */}
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {loaded && filteredFoods.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="food-apple-outline" size={64} color={c.textSecondary} style={styles.emptyIcon} />
            <Text style={styles.emptyText}>{t('settings.foodEmpty')}</Text>
          </View>
        ) : (
          filteredFoods.map((food) => (
            <TouchableOpacity
              key={food.id}
              style={[styles.foodCard, shadows.sm]}
              onPress={() => openEdit(food)}
              activeOpacity={0.7}
            >
              <View style={styles.foodIconCircle}>
                <MaterialCommunityIcons
                  name={getCategoryIcon(food.category) as any}
                  size={22}
                  color={c.primary}
                />
              </View>
              <View style={styles.foodInfo}>
                <Text style={styles.foodName}>{food.name}</Text>
                {food.nameEn !== food.name && (
                  <Text style={styles.foodNameEn}>{food.nameEn}</Text>
                )}
                <Text style={styles.foodKcal}>{food.kcalPer100g} kcal/100g</Text>
              </View>
              <View style={styles.foodActions}>
                <IconButton
                  icon="delete-outline"
                  size={20}
                  iconColor={c.error}
                  onPress={() => handleDelete(food)}
                />
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* FAB */}
      <FAB
        icon="plus"
        style={styles.fab}
        color="#FFFFFF"
        onPress={openAdd}
      />

      {/* Add/Edit Dialog */}
      <Portal>
        <Dialog visible={dialogVisible} onDismiss={() => setDialogVisible(false)} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>
            {editingId ? t('settings.foodEdit') : t('settings.foodAdd')}
          </Dialog.Title>
          <Dialog.ScrollArea style={{ maxHeight: 420, paddingHorizontal: 24 }}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={{ paddingVertical: 8 }}>
                {/* Name pt-BR */}
                <View style={styles.dialogField}>
                  <Text style={styles.dialogLabel}>{t('settings.foodNamePt')}</Text>
                  <RNTextInput
                    value={name}
                    onChangeText={setName}
                    placeholder={t('settings.foodNamePtPlaceholder')}
                    placeholderTextColor={c.textSecondary}
                    style={styles.dialogInput}
                    autoFocus
                  />
                </View>

                {/* Name en */}
                <View style={styles.dialogField}>
                  <Text style={styles.dialogLabel}>{t('settings.foodNameEn')}</Text>
                  <RNTextInput
                    value={nameEn}
                    onChangeText={setNameEn}
                    placeholder={t('settings.foodNameEnPlaceholder')}
                    placeholderTextColor={c.textSecondary}
                    style={styles.dialogInput}
                  />
                </View>

                {/* Kcal */}
                <View style={styles.dialogField}>
                  <Text style={styles.dialogLabel}>{t('settings.foodKcalPer100g')}</Text>
                  <RNTextInput
                    value={kcal}
                    onChangeText={setKcal}
                    placeholder="0"
                    placeholderTextColor={c.textSecondary}
                    keyboardType="number-pad"
                    style={styles.dialogInput}
                  />
                </View>

                {/* Category */}
                <View style={styles.dialogField}>
                  <Text style={styles.dialogLabel}>{t('settings.foodCategory')}</Text>
                  <View style={styles.categoryGrid}>
                    {CATEGORIES.map((cat) => (
                      <TouchableOpacity
                        key={cat.key}
                        style={[styles.categoryChip, category === cat.key && styles.categoryChipSelected]}
                        onPress={() => setCategory(cat.key)}
                        activeOpacity={0.7}
                      >
                        <MaterialCommunityIcons
                          name={cat.icon as any}
                          size={16}
                          color={category === cat.key ? c.primary : c.textSecondary}
                        />
                        <Text style={[styles.categoryChipLabel, category === cat.key && styles.categoryChipLabelSelected]}>
                          {t(`settings.foodCat_${cat.key}`)}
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
