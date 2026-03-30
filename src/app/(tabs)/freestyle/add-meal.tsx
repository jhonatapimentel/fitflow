import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  TextInput as RNTextInput,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Text, IconButton } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useTranslation } from 'react-i18next';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useEntryStore } from '../../../stores/entryStore';
import { useAuthStore } from '../../../stores/authStore';
import { useDailyTrackingStore } from '../../../stores/dailyTrackingStore';
import { ColorScheme, shadows, borderRadius, fonts } from '../../../theme';
import { useAppColors } from '../../../theme/ThemeContext';
import { FoodItem } from '../../../types';
import { searchFoods, calculateCaloriesByGrams, FoodSearchResult } from '../../../utils/foodApi';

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
      fontFamily: fonts.headline,
      color: c.text,
    },
    // Content
    content: {
      padding: 20,
      paddingBottom: 120,
      gap: 16,
    },
    // Card section
    card: {
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
      padding: 16,
    },
    sectionLabel: {
      fontSize: 11,
      fontFamily: fonts.labelBold,
      color: c.primary,
      textTransform: 'uppercase',
      letterSpacing: 0.8,
      marginBottom: 10,
    },
    // Meal name input
    nameInput: {
      fontSize: 16,
      fontFamily: fonts.body,
      color: c.text,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      paddingVertical: 8,
    },
    // Total calories card
    calorieCard: {
      backgroundColor: c.primary,
      borderRadius: borderRadius.md,
      padding: 20,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    calorieValue: {
      fontSize: 42,
      fontFamily: fonts.headlineExtraBold,
      color: '#FFFFFF',
    },
    calorieUnit: {
      fontSize: 16,
      fontFamily: fonts.body,
      color: 'rgba(255,255,255,0.7)',
      marginLeft: 4,
    },
    calorieLabel: {
      fontSize: 11,
      fontFamily: fonts.labelBold,
      color: 'rgba(255,255,255,0.7)',
      textTransform: 'uppercase',
      letterSpacing: 0.8,
      marginBottom: 4,
    },
    calorieIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: 'rgba(255,255,255,0.15)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    // Foods section header
    foodsHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    foodsSectionLabel: {
      fontSize: 13,
      fontFamily: fonts.labelBold,
      color: c.primary,
      textTransform: 'uppercase',
      letterSpacing: 0.8,
    },
    addFoodButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    addFoodText: {
      fontSize: 13,
      fontFamily: fonts.labelBold,
      color: c.primary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    // Food item card
    foodCard: {
      backgroundColor: c.surface,
      borderRadius: borderRadius.md,
      padding: 14,
      gap: 8,
    },
    foodTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    foodInputsRow: {
      flex: 1,
      gap: 8,
    },
    foodInputLabel: {
      fontSize: 10,
      fontFamily: fonts.labelBold,
      color: c.primary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: 4,
    },
    foodNameInput: {
      fontSize: 15,
      fontFamily: fonts.body,
      color: c.text,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      paddingVertical: 6,
      flex: 1,
    },
    foodFieldsRow: {
      flexDirection: 'row',
      gap: 8,
    },
    foodFieldCard: {
      flex: 1,
      backgroundColor: c.surfaceContainerLow,
      borderRadius: borderRadius.sm,
      padding: 10,
      gap: 6,
    },
    foodFieldLabel: {
      fontSize: 10,
      fontFamily: fonts.labelBold,
      color: c.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    foodFieldInput: {
      fontSize: 16,
      fontFamily: fonts.headlineSemiBold,
      color: c.text,
      padding: 0,
      minHeight: 24,
    },
    foodFieldValue: {
      fontSize: 16,
      fontFamily: fonts.headlineSemiBold,
      color: c.text,
      minHeight: 24,
      lineHeight: 24,
    },
    foodFieldBadgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    deleteButton: {
      padding: 4,
    },
    // Search results dropdown
    searchDropdown: {
      backgroundColor: c.surfaceContainerHigh,
      borderRadius: borderRadius.md,
      marginTop: 4,
      maxHeight: 200,
      overflow: 'hidden',
    },
    searchResultItem: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 10,
      gap: 10,
      borderBottomWidth: 0.5,
      borderBottomColor: c.border,
    },
    searchResultImage: {
      width: 36,
      height: 36,
      borderRadius: 6,
      backgroundColor: c.surfaceContainerLow,
    },
    searchResultInfo: {
      flex: 1,
    },
    searchResultName: {
      fontSize: 14,
      fontFamily: fonts.bodyMedium,
      color: c.text,
    },
    searchResultKcal: {
      fontSize: 12,
      fontFamily: fonts.body,
      color: c.textSecondary,
    },
    searchLoading: {
      padding: 12,
      alignItems: 'center',
    },
    searchNoResults: {
      padding: 12,
      alignItems: 'center',
    },
    searchNoResultsText: {
      fontSize: 12,
      fontFamily: fonts.body,
      color: c.textSecondary,
    },
    kcalBadge: {
      fontSize: 9,
      fontFamily: fonts.labelBold,
      color: c.outline,
    },
    // Time section
    timeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    timeIconCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: c.primary + '12',
      alignItems: 'center',
      justifyContent: 'center',
    },
    timeInput: {
      flex: 1,
      fontSize: 16,
      fontFamily: fonts.headlineSemiBold,
      color: c.text,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      paddingVertical: 8,
    },
    // Notes
    notesInput: {
      fontSize: 15,
      fontFamily: fonts.body,
      color: c.text,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      paddingVertical: 8,
      minHeight: 40,
    },
    // Save button
    bottomBar: {
      padding: 16,
      paddingBottom: 32,
      backgroundColor: c.surface,
    },
    saveButton: {
      backgroundColor: c.primary,
      borderRadius: borderRadius.full,
      paddingVertical: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveButtonDisabled: {
      opacity: 0.5,
    },
    saveButtonLabel: {
      fontSize: 15,
      fontFamily: fonts.headline,
      color: '#FFFFFF',
      textTransform: 'uppercase',
      letterSpacing: 1,
    },
  });
}

export default function AddMealScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{
    editId?: string;
    editName?: string;
    editFoods?: string;
    editCalories?: string;
    editNotes?: string;
    editTime?: string;
  }>();
  const { user } = useAuthStore();
  const { addMeal, updateItem } = useEntryStore();
  const { loadToday } = useDailyTrackingStore();

  const { colors: c } = useAppColors();
  const styles = useMemo(() => createStyles(c), [c]);

  const isEditing = !!params.editId;

  const [mealName, setMealName] = useState(params.editName ?? '');
  const [notes, setNotes] = useState(params.editNotes ?? '');

  // Parse foods from params (new FoodItem[] JSON format)
  const initialFoods = useMemo((): FoodItem[] => {
    if (!params.editFoods) return [{ name: '', calories: 0 }];
    try {
      const parsed = JSON.parse(params.editFoods);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Handle both old string[] and new FoodItem[] formats
        if (typeof parsed[0] === 'string') {
          return parsed.map((name: string) => ({ name, calories: 0 }));
        }
        return parsed;
      }
    } catch {}
    return [{ name: '', calories: 0 }];
  }, [params.editFoods]);

  const [foodItems, setFoodItems] = useState<FoodItem[]>(initialFoods);

  // Search state per food item index
  const [activeSearchIndex, setActiveSearchIndex] = useState<number | null>(null);
  const [searchResults, setSearchResults] = useState<FoodSearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchQueried, setSearchQueried] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Time
  const initialTime = (() => {
    if (!params.editTime) return '';
    try {
      const d = new Date(params.editTime);
      const h = d.getHours();
      const m = String(d.getMinutes()).padStart(2, '0');
      const ampm = h >= 12 ? 'PM' : 'AM';
      const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
      return `${String(h12).padStart(2, '0')}:${m} ${ampm}`;
    } catch { return ''; }
  })();
  const [scheduledTime, setScheduledTime] = useState(initialTime);

  // Legacy meal-level calories (for old data where foods don't have individual calories)
  const legacyCalories = params.editCalories ? Number(params.editCalories) : 0;

  // Auto-calculated total calories from food items
  const foodCaloriesSum = useMemo(() => {
    return foodItems.reduce((sum, f) => sum + (f.calories || 0), 0);
  }, [foodItems]);

  // Use food sum if any food has calories, otherwise fall back to legacy meal-level value
  const totalCalories = foodCaloriesSum > 0 ? foodCaloriesSum : legacyCalories;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleAddFood = useCallback(() => {
    setFoodItems((prev) => [...prev, { name: '', calories: 0 }]);
  }, []);

  const handleRemoveFood = useCallback((index: number) => {
    setFoodItems((prev) => prev.filter((_, i) => i !== index));
    if (activeSearchIndex === index) {
      setActiveSearchIndex(null);
      setSearchResults([]);
      setSearchQueried(false);
    }
  }, [activeSearchIndex]);

  const handleFoodNameChange = useCallback((index: number, name: string) => {
    setFoodItems((prev) => prev.map((f, i) => i === index ? { ...f, name, kcalPer100g: undefined, grams: undefined } : f));
    setActiveSearchIndex(index);
    setSearchQueried(false);

    // Debounced search
    if (debounceRef.current) clearTimeout(debounceRef.current);
    abortRef.current?.abort();

    if (name.trim().length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }

    setSearchLoading(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const controller = new AbortController();
        abortRef.current = controller;
        const results = await searchFoods(name, controller.signal);
        setSearchResults(results);
        setSearchQueried(true);
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setSearchResults([]);
          setSearchQueried(true);
        }
      } finally {
        setSearchLoading(false);
      }
    }, 500);
  }, []);

  const handleSelectSearchResult = useCallback((index: number, result: FoodSearchResult) => {
    setFoodItems((prev) =>
      prev.map((f, i) =>
        i === index
          ? { ...f, name: result.productName, kcalPer100g: result.kcalPer100g, calories: 0, grams: undefined }
          : f
      )
    );
    setActiveSearchIndex(null);
    setSearchResults([]);
    setSearchQueried(false);
  }, []);

  const handleFoodGramsChange = useCallback((index: number, text: string) => {
    const grams = parseInt(text, 10) || 0;
    setFoodItems((prev) =>
      prev.map((f, i) => {
        if (i !== index) return f;
        const calories = f.kcalPer100g ? calculateCaloriesByGrams(f.kcalPer100g, grams) : f.calories;
        return { ...f, grams, calories };
      })
    );
  }, []);

  const handleFoodCaloriesChange = useCallback((index: number, text: string) => {
    const cal = parseInt(text, 10) || 0;
    setFoodItems((prev) => prev.map((f, i) => i === index ? { ...f, calories: cal } : f));
  }, []);

  /** Parse the display time "HH:MM AM/PM" back to 24h for saving */
  const parseTimeTo24h = (timeStr: string): { h: number; m: number } | null => {
    const match = timeStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) {
      // Try 24h format
      const match24 = timeStr.match(/^(\d{1,2}):(\d{2})$/);
      if (match24) return { h: parseInt(match24[1], 10), m: parseInt(match24[2], 10) };
      return null;
    }
    let h = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    const ampm = match[3].toUpperCase();
    if (ampm === 'PM' && h !== 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;
    return { h, m };
  };

  const handleSave = async () => {
    if (!mealName.trim() || !user?.id) return;

    // Filter out empty food items
    const validFoods = foodItems.filter((f) => f.name.trim() !== '');

    if (isEditing) {
      const updateData: any = {
        name: mealName.trim(),
        foods: validFoods.length > 0 ? validFoods : undefined,
        calories: totalCalories || undefined,
        notes: notes.trim() || undefined,
      };
      // Build new createdAt if time was changed
      if (scheduledTime && params.editTime) {
        const parsed = parseTimeTo24h(scheduledTime);
        if (parsed) {
          const d = new Date(params.editTime);
          d.setHours(parsed.h, parsed.m, 0, 0);
          updateData.createdAt = d.toISOString();
        }
      }
      await updateItem(Number(params.editId), updateData);
    } else {
      await addMeal(user.id, {
        name: mealName.trim(),
        foods: validFoods.length > 0 ? validFoods : undefined,
        calories: totalCalories || undefined,
        notes: notes.trim() || undefined,
      });
    }

    // Refresh calorie tracking
    if (user?.id) {
      const date = params.editTime
        ? params.editTime.slice(0, 10)
        : new Date().toISOString().slice(0, 10);
      loadToday(user.id, date);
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
          {isEditing ? t('freestyle.editMeal') : t('freestyle.addMeal')}
        </Text>
        <IconButton
          icon="check"
          iconColor={c.text}
          size={24}
          onPress={handleSave}
          disabled={!mealName.trim()}
        />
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
          {/* Meal name */}
          <View style={[styles.card, shadows.sm]}>
            <Text style={styles.sectionLabel}>{t('freestyle.mealName')}</Text>
            <RNTextInput
              value={mealName}
              onChangeText={setMealName}
              placeholder={t('freestyle.mealName')}
              placeholderTextColor={c.textSecondary}
              style={styles.nameInput}
            />
          </View>

          {/* Total calories card */}
          <View style={[styles.calorieCard, shadows.md]}>
            <View>
              <Text style={styles.calorieLabel}>{t('freestyle.totalCalories')}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                <Text style={styles.calorieValue}>{totalCalories}</Text>
                <Text style={styles.calorieUnit}>kcal</Text>
              </View>
            </View>
            <View style={styles.calorieIcon}>
              <MaterialCommunityIcons name="chart-bar" size={22} color="#FFFFFF" />
            </View>
          </View>

          {/* Foods section header */}
          <View style={styles.foodsHeader}>
            <Text style={styles.foodsSectionLabel}>{t('freestyle.foods')}</Text>
            <TouchableOpacity style={styles.addFoodButton} onPress={handleAddFood} activeOpacity={0.7}>
              <MaterialCommunityIcons name="plus-circle-outline" size={18} color={c.primary} />
              <Text style={styles.addFoodText}>{t('freestyle.addFood')}</Text>
            </TouchableOpacity>
          </View>

          {/* Food items */}
          {foodItems.map((food, index) => (
            <View key={index} style={[styles.foodCard, shadows.sm]}>
              <View style={styles.foodTopRow}>
                <View style={styles.foodInputsRow}>
                  {/* Name + search row */}
                  <View>
                    <Text style={styles.foodInputLabel}>
                      {t('freestyle.foodName')}
                      {' '}
                      <MaterialCommunityIcons name="magnify" size={10} color={c.primary} />
                    </Text>
                    <RNTextInput
                      value={food.name}
                      onChangeText={(text) => handleFoodNameChange(index, text)}
                      placeholder={t('freestyle.foodSearch')}
                      placeholderTextColor={c.textSecondary}
                      style={styles.foodNameInput}
                      onFocus={() => {
                        setActiveSearchIndex(index);
                        setSearchResults([]);
                        setSearchQueried(false);
                      }}
                      onBlur={() => {
                        // Delay to allow tap on search result
                        setTimeout(() => {
                          if (activeSearchIndex === index) {
                            setActiveSearchIndex(null);
                            setSearchResults([]);
                          }
                        }, 200);
                      }}
                    />
                  </View>

                  {/* Search results dropdown */}
                  {activeSearchIndex === index && (searchLoading || searchResults.length > 0 || (searchQueried && searchResults.length === 0 && food.name.trim().length >= 2)) && (
                    <View style={styles.searchDropdown}>
                      {searchLoading ? (
                        <View style={styles.searchLoading}>
                          <ActivityIndicator size="small" color={c.primary} />
                          <Text style={styles.searchNoResultsText}>{t('freestyle.foodSearching')}</Text>
                        </View>
                      ) : searchResults.length === 0 ? (
                        <View style={styles.searchNoResults}>
                          <Text style={styles.searchNoResultsText}>{t('freestyle.foodNoResults')}</Text>
                        </View>
                      ) : (
                        <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: 200 }}>
                          {searchResults.map((result, ri) => (
                            <TouchableOpacity
                              key={ri}
                              style={styles.searchResultItem}
                              onPress={() => handleSelectSearchResult(index, result)}
                              activeOpacity={0.7}
                            >
                              {result.imageUrl ? (
                                <Image source={{ uri: result.imageUrl }} style={styles.searchResultImage} />
                              ) : (
                                <View style={styles.searchResultImage}>
                                  <MaterialCommunityIcons name="food-apple-outline" size={20} color={c.textSecondary} style={{ margin: 8 }} />
                                </View>
                              )}
                              <View style={styles.searchResultInfo}>
                                <Text style={styles.searchResultName} numberOfLines={1}>
                                  {result.productName}
                                </Text>
                                <Text style={styles.searchResultKcal}>
                                  {t('freestyle.foodPer100g', { kcal: result.kcalPer100g })}
                                </Text>
                              </View>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      )}
                    </View>
                  )}

                  {/* Grams + Kcal fields */}
                  <View style={styles.foodFieldsRow}>
                    <View style={styles.foodFieldCard}>
                      <Text style={styles.foodFieldLabel}>{t('freestyle.foodGrams')}</Text>
                      <RNTextInput
                        value={food.grams ? String(food.grams) : ''}
                        onChangeText={(text) => handleFoodGramsChange(index, text)}
                        placeholder={t('freestyle.foodGramsPlaceholder')}
                        placeholderTextColor={c.outline}
                        keyboardType="numeric"
                        style={styles.foodFieldInput}
                      />
                    </View>
                    <View style={styles.foodFieldCard}>
                      <View style={styles.foodFieldBadgeRow}>
                        <Text style={styles.foodFieldLabel}>{t('freestyle.foodKcal')}</Text>
                        {food.kcalPer100g ? (
                          <Text style={styles.kcalBadge}>
                            {food.kcalPer100g}/100g
                          </Text>
                        ) : null}
                      </View>
                      {food.kcalPer100g ? (
                        <Text style={styles.foodFieldValue}>
                          {food.calories > 0 ? food.calories : 0}
                        </Text>
                      ) : (
                        <RNTextInput
                          value={food.calories > 0 ? String(food.calories) : ''}
                          onChangeText={(text) => handleFoodCaloriesChange(index, text)}
                          placeholder="0"
                          placeholderTextColor={c.outline}
                          keyboardType="numeric"
                          style={styles.foodFieldInput}
                        />
                      )}
                    </View>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={() => handleRemoveFood(index)}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons name="delete" size={22} color={c.error} />
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {/* Scheduled time */}
          <View style={[styles.card, shadows.sm]}>
            <Text style={styles.sectionLabel}>{t('freestyle.scheduledTime')}</Text>
            <View style={styles.timeRow}>
              <View style={styles.timeIconCircle}>
                <MaterialCommunityIcons name="clock-outline" size={20} color={c.primary} />
              </View>
              <RNTextInput
                value={scheduledTime}
                onChangeText={setScheduledTime}
                placeholder="08:00 AM"
                placeholderTextColor={c.textSecondary}
                style={styles.timeInput}
              />
              <MaterialCommunityIcons name="clock-outline" size={20} color={c.textSecondary} />
            </View>
          </View>

          {/* Notes */}
          <View style={[styles.card, shadows.sm]}>
            <Text style={styles.sectionLabel}>{t('freestyle.notesOptional')}</Text>
            <RNTextInput
              value={notes}
              onChangeText={setNotes}
              placeholder={t('freestyle.notesPlaceholder')}
              placeholderTextColor={c.textSecondary}
              multiline
              style={styles.notesInput}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Save button */}
      <View style={[styles.bottomBar, shadows.md]}>
        <TouchableOpacity
          style={[styles.saveButton, !mealName.trim() && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={!mealName.trim()}
          activeOpacity={0.8}
        >
          <Text style={styles.saveButtonLabel}>{t('freestyle.saveMeal')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
