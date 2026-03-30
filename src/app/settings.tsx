import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  Linking,
  TouchableOpacity,
} from 'react-native';
import {
  Text,
  Button,
  IconButton,
  RadioButton,
  Card,
  Chip,
  Divider,
  Dialog,
  Portal,
  TextInput,
  Switch,
} from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { GradientView } from '../components/GradientView';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { useAuthStore } from '../stores/authStore';
import { useBodyStore } from '../stores/bodyStore';
import { exportMonthCsv } from '../utils/exportCsv';
import { useStatsConfigStore, ALL_STATS, StatKey } from '../stores/statsConfigStore';
import { useDailyTrackingStore } from '../stores/dailyTrackingStore';
import { useSettingsStore, ThemeMode, DietReminderMinutes } from '../stores/settingsStore';
import { useAppColors } from '../theme/ThemeContext';
import { ColorScheme, shadows, borderRadius } from '../theme';

const LANGUAGE_KEY = 'fitflow_language';
const SUPPORT_EMAIL = 'support@fitflow.app';

function createStyles(c: ColorScheme, isDark: boolean) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    header: { paddingTop: 52, paddingBottom: 20 },
    headerContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
    backButton: { margin: 0 },
    headerTitle: { fontWeight: '800', color: '#FFFFFF', fontSize: 20, letterSpacing: 0.3 },
    scrollView: { flex: 1 },
    scrollContent: { padding: 20, paddingBottom: 32 },
    card: { marginBottom: 16, borderRadius: borderRadius.md, backgroundColor: c.surface, overflow: 'hidden' },
    cardContent: { paddingVertical: 16 },
    cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
    cardHeaderText: { flex: 1 },
    proGradient: { padding: 20 },
    planRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    planLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    proIconBg: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFF3E0', alignItems: 'center', justifyContent: 'center' },
    planLabel: { fontWeight: '700', color: c.text },
    proBadge: { backgroundColor: '#F59E0B', borderColor: '#F59E0B' },
    proBadgeText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12, letterSpacing: 0.5 },
    sectionTitle: { fontWeight: '700', color: c.text },
    sectionSubtitle: { color: c.textSecondary, marginTop: 2 },
    statsConfigGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    statsConfigItem: { width: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderRadius: borderRadius.sm, backgroundColor: c.surfaceVariant, borderWidth: 2, borderColor: 'transparent' },
    statsConfigItemSelected: { backgroundColor: isDark ? c.surfaceVariant : '#F0F9FF', borderColor: c.primary },
    statsConfigLabel: { flex: 1, fontSize: 13, fontWeight: '600', color: c.textSecondary },
    statsConfigLabelSelected: { color: c.primary },
    statsConfigCheck: { width: 22, height: 22, borderRadius: 11, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' },
    goalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: c.surfaceVariant, borderRadius: borderRadius.sm, paddingVertical: 14, paddingHorizontal: 16 },
    goalValue: { fontSize: 18, fontWeight: '700', color: c.text },
    dialog: { borderRadius: borderRadius.lg },
    dialogTitle: { fontWeight: '700' },
    dialogButton: { borderRadius: borderRadius.sm },
    radioRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
    radioLabel: { color: c.text, fontWeight: '500' },
    radioDivider: { marginLeft: 48 },
    switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
    switchLabel: { flex: 1, marginLeft: 10 },
    switchTitle: { fontWeight: '600', color: c.text, fontSize: 14 },
    switchSubtitle: { color: c.textSecondary, fontSize: 12, marginTop: 1 },
    supportButton: { borderRadius: borderRadius.sm, borderColor: c.border },
    supportButtonContent: { paddingVertical: 6 },
    supportButtonLabel: { fontWeight: '600' },
    logoutButton: { borderRadius: borderRadius.sm, marginTop: 8 },
    logoutButtonContent: { paddingVertical: 6 },
    logoutButtonLabel: { fontWeight: '700', fontSize: 14 },
  });
}

// Extend ColorScheme temporarily for the isDark check in styles
interface StyleColors extends ColorScheme { isDark: boolean }

export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const logout = useAuthStore((s) => s.logout);
  const { visibleStats, loadConfig, setVisibleStats } = useStatsConfigStore();
  const { calorieGoal, loadCalorieGoal, setCalorieGoal } = useDailyTrackingStore();
  const { themeMode, vibrationEnabled, dietReminderMinutes, setThemeMode, setVibrationEnabled, setDietReminderMinutes } = useSettingsStore();
  const { colors: c, isDark } = useAppColors();
  const styles = useMemo(() => createStyles(c, isDark), [c, isDark]);

  const user = useAuthStore((s) => s.user);
  const { updateHeight } = useAuthStore();
  const { currentWeight, records, addRecord, loadRecords } = useBodyStore();
  const [language, setLanguage] = useState(i18n.language);
  const [goalInput, setGoalInput] = useState('');
  const [goalDialogVisible, setGoalDialogVisible] = useState(false);
  const [heightInput, setHeightInput] = useState('');
  const [heightDialogVisible, setHeightDialogVisible] = useState(false);
  const [weightInput, setWeightInput] = useState('');
  const [weightDialogVisible, setWeightDialogVisible] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(LANGUAGE_KEY).then((saved) => {
      if (saved) setLanguage(saved);
    });
    loadConfig();
    loadCalorieGoal();
    if (user?.id) loadRecords(user.id);
  }, []);

  const handleLanguageChange = async (lng: string) => {
    setLanguage(lng);
    await i18n.changeLanguage(lng);
    await AsyncStorage.setItem(LANGUAGE_KEY, lng);
  };

  const handleToggleStat = (key: StatKey) => {
    const isSelected = visibleStats.includes(key);
    let next: StatKey[];
    if (isSelected) {
      next = visibleStats.filter((k) => k !== key);
    } else {
      if (visibleStats.length >= 4) {
        Alert.alert(t('settings.homeStats'), t('settings.maxStats'));
        return;
      }
      next = [...visibleStats, key];
    }
    setVisibleStats(next);
  };

  const openGoalDialog = () => {
    setGoalInput(String(calorieGoal));
    setGoalDialogVisible(true);
  };

  const handleGoalSave = () => {
    const parsed = parseInt(goalInput, 10);
    if (isNaN(parsed) || parsed <= 0) {
      Alert.alert(t('common.error'), t('common.required'));
      return;
    }
    setCalorieGoal(parsed);
    setGoalDialogVisible(false);
  };

  const openHeightDialog = () => {
    setHeightInput(user?.height ? String(user.height) : '');
    setHeightDialogVisible(true);
  };

  const handleHeightSave = () => {
    const parsed = parseFloat(heightInput);
    if (isNaN(parsed) || parsed <= 0) {
      Alert.alert(t('common.error'), t('common.required'));
      return;
    }
    updateHeight(parsed);
    setHeightDialogVisible(false);
  };

  const openWeightDialog = () => {
    setWeightInput(currentWeight ? String(currentWeight) : '');
    setWeightDialogVisible(true);
  };

  const handleWeightSave = () => {
    const parsed = parseFloat(weightInput);
    if (isNaN(parsed) || parsed <= 0) {
      Alert.alert(t('common.error'), t('common.required'));
      return;
    }
    if (user?.id) addRecord(user.id, parsed);
    setWeightDialogVisible(false);
  };

  const [exporting, setExporting] = useState(false);

  const handleExportCsv = async () => {
    if (!user?.id) return;
    setExporting(true);
    try {
      const result = await exportMonthCsv(user.id, i18n.language);
      if (!result) {
        Alert.alert(t('settings.exportCsv'), t('settings.exportEmpty'));
      }
    } catch (error) {
      console.error('Export CSV error:', error);
      Alert.alert(t('common.error'), t('common.error'));
    } finally {
      setExporting(false);
    }
  };

  const handleSupport = () => Linking.openURL(`mailto:${SUPPORT_EMAIL}`);

  const handleLogout = () => {
    Alert.alert(
      t('settings.logout'),
      t('settings.logoutConfirm'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('settings.logout'),
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/(auth)/login');
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <GradientView
        colors={[c.primaryDark, c.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <IconButton icon="arrow-left" size={24} iconColor="#FFFFFF" onPress={() => router.back()} style={styles.backButton} />
          <Text style={styles.headerTitle}>{t('settings.title')}</Text>
          <View style={{ width: 48 }} />
        </View>
      </GradientView>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* PRO Badge */}
        <Card style={[styles.card, shadows.sm]}>
          <GradientView colors={isDark ? ['#3B2E00', '#2D2200'] : ['#FFF8E1', '#FFFDE7']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.proGradient}>
            <View style={styles.planRow}>
              <View style={styles.planLeft}>
                <View style={styles.proIconBg}>
                  <MaterialCommunityIcons name="crown" size={20} color="#F57F17" />
                </View>
                <Text variant="titleMedium" style={styles.planLabel}>{t('settings.plan')}</Text>
              </View>
              <Chip style={styles.proBadge} textStyle={styles.proBadgeText} compact>PRO</Chip>
            </View>
          </GradientView>
        </Card>

        {/* Theme */}
        <Card style={[styles.card, shadows.sm]}>
          <Card.Content style={styles.cardContent}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="theme-light-dark" size={20} color={c.primary} />
              <View style={styles.cardHeaderText}>
                <Text variant="titleMedium" style={styles.sectionTitle}>{t('settings.theme')}</Text>
                <Text variant="bodySmall" style={styles.sectionSubtitle}>{t('settings.themeDescription')}</Text>
              </View>
            </View>
            <RadioButton.Group onValueChange={(v) => setThemeMode(v as ThemeMode)} value={themeMode}>
              <View style={styles.radioRow}>
                <RadioButton.Android value="system" color={c.primary} />
                <Text variant="bodyLarge" style={styles.radioLabel} onPress={() => setThemeMode('system')}>{t('settings.themeSystem')}</Text>
              </View>
              <Divider style={styles.radioDivider} />
              <View style={styles.radioRow}>
                <RadioButton.Android value="light" color={c.primary} />
                <Text variant="bodyLarge" style={styles.radioLabel} onPress={() => setThemeMode('light')}>{t('settings.themeLight')}</Text>
              </View>
              <Divider style={styles.radioDivider} />
              <View style={styles.radioRow}>
                <RadioButton.Android value="dark" color={c.primary} />
                <Text variant="bodyLarge" style={styles.radioLabel} onPress={() => setThemeMode('dark')}>{t('settings.themeDark')}</Text>
              </View>
            </RadioButton.Group>
          </Card.Content>
        </Card>

        {/* Vibration */}
        <Card style={[styles.card, shadows.sm]}>
          <Card.Content style={styles.cardContent}>
            <View style={styles.switchRow}>
              <MaterialCommunityIcons name="vibrate" size={20} color={c.primary} />
              <View style={styles.switchLabel}>
                <Text style={styles.switchTitle}>{t('settings.vibration')}</Text>
                <Text style={styles.switchSubtitle}>{t('settings.vibrationDescription')}</Text>
              </View>
              <Switch value={vibrationEnabled} onValueChange={setVibrationEnabled} color={c.primary} />
            </View>
          </Card.Content>
        </Card>

        {/* Diet Notification */}
        <Card style={[styles.card, shadows.sm]}>
          <Card.Content style={styles.cardContent}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="bell-ring-outline" size={20} color={c.primary} />
              <View style={styles.cardHeaderText}>
                <Text variant="titleMedium" style={styles.sectionTitle}>{t('settings.dietNotification')}</Text>
                <Text variant="bodySmall" style={styles.sectionSubtitle}>{t('settings.dietNotificationDescription')}</Text>
              </View>
            </View>
            <RadioButton.Group onValueChange={(v) => setDietReminderMinutes(Number(v) as DietReminderMinutes)} value={String(dietReminderMinutes)}>
              <View style={styles.radioRow}>
                <RadioButton.Android value="0" color={c.primary} />
                <Text variant="bodyLarge" style={styles.radioLabel} onPress={() => setDietReminderMinutes(0)}>{t('settings.dietNotificationOff')}</Text>
              </View>
              <Divider style={styles.radioDivider} />
              <View style={styles.radioRow}>
                <RadioButton.Android value="10" color={c.primary} />
                <Text variant="bodyLarge" style={styles.radioLabel} onPress={() => setDietReminderMinutes(10)}>{t('settings.dietNotification10')}</Text>
              </View>
              <Divider style={styles.radioDivider} />
              <View style={styles.radioRow}>
                <RadioButton.Android value="20" color={c.primary} />
                <Text variant="bodyLarge" style={styles.radioLabel} onPress={() => setDietReminderMinutes(20)}>{t('settings.dietNotification20')}</Text>
              </View>
              <Divider style={styles.radioDivider} />
              <View style={styles.radioRow}>
                <RadioButton.Android value="30" color={c.primary} />
                <Text variant="bodyLarge" style={styles.radioLabel} onPress={() => setDietReminderMinutes(30)}>{t('settings.dietNotification30')}</Text>
              </View>
            </RadioButton.Group>
          </Card.Content>
        </Card>

        {/* Calorie Goal */}
        <Card style={[styles.card, shadows.sm]}>
          <Card.Content style={styles.cardContent}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="fire" size={20} color={c.primary} />
              <View style={styles.cardHeaderText}>
                <Text variant="titleMedium" style={styles.sectionTitle}>{t('settings.calorieGoal')}</Text>
                <Text variant="bodySmall" style={styles.sectionSubtitle}>{t('settings.calorieGoalDescription')}</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.goalRow} onPress={openGoalDialog} activeOpacity={0.7}>
              <Text style={styles.goalValue}>{calorieGoal} kcal</Text>
              <MaterialCommunityIcons name="pencil" size={18} color={c.textSecondary} />
            </TouchableOpacity>
          </Card.Content>
        </Card>

        {/* Height */}
        <Card style={[styles.card, shadows.sm]}>
          <Card.Content style={styles.cardContent}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="human-male-height" size={20} color={c.primary} />
              <View style={styles.cardHeaderText}>
                <Text variant="titleMedium" style={styles.sectionTitle}>{t('settings.height')}</Text>
                <Text variant="bodySmall" style={styles.sectionSubtitle}>{t('settings.heightDescription')}</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.goalRow} onPress={openHeightDialog} activeOpacity={0.7}>
              <Text style={styles.goalValue}>{user?.height ? `${user.height} cm` : '—'}</Text>
              <MaterialCommunityIcons name="pencil" size={18} color={c.textSecondary} />
            </TouchableOpacity>
          </Card.Content>
        </Card>

        {/* Weight */}
        <Card style={[styles.card, shadows.sm]}>
          <Card.Content style={styles.cardContent}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="scale-bathroom" size={20} color={c.primary} />
              <View style={styles.cardHeaderText}>
                <Text variant="titleMedium" style={styles.sectionTitle}>{t('settings.weight')}</Text>
                <Text variant="bodySmall" style={styles.sectionSubtitle}>{t('settings.weightDescription')}</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.goalRow} onPress={openWeightDialog} activeOpacity={0.7}>
              <View>
                <Text style={styles.goalValue}>{currentWeight ? `${currentWeight} kg` : '—'}</Text>
                {records.length > 0 && records[0].date && (
                  <Text style={{ fontSize: 11, color: c.textSecondary, marginTop: 2 }}>
                    {t('settings.weightLastUpdate', { date: records[0].date.slice(5).replace('-', '/') })}
                  </Text>
                )}
              </View>
              <MaterialCommunityIcons name="pencil" size={18} color={c.textSecondary} />
            </TouchableOpacity>
          </Card.Content>
        </Card>

        {/* Language */}
        <Card style={[styles.card, shadows.sm]}>
          <Card.Content style={styles.cardContent}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="translate" size={20} color={c.primary} />
              <Text variant="titleMedium" style={styles.sectionTitle}>{t('settings.language')}</Text>
            </View>
            <RadioButton.Group onValueChange={handleLanguageChange} value={language}>
              <View style={styles.radioRow}>
                <RadioButton.Android value="pt-BR" color={c.primary} />
                <Text variant="bodyLarge" style={styles.radioLabel} onPress={() => handleLanguageChange('pt-BR')}>{t('settings.portuguese')}</Text>
              </View>
              <Divider style={styles.radioDivider} />
              <View style={styles.radioRow}>
                <RadioButton.Android value="en" color={c.primary} />
                <Text variant="bodyLarge" style={styles.radioLabel} onPress={() => handleLanguageChange('en')}>{t('settings.english')}</Text>
              </View>
            </RadioButton.Group>
          </Card.Content>
        </Card>

        {/* Food Manager */}
        <Card style={[styles.card, shadows.sm]}>
          <Card.Content style={styles.cardContent}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="food-apple-outline" size={20} color={c.primary} />
              <View style={styles.cardHeaderText}>
                <Text variant="titleMedium" style={styles.sectionTitle}>{t('settings.foodManager')}</Text>
                <Text variant="bodySmall" style={styles.sectionSubtitle}>{t('settings.foodManagerDescription')}</Text>
              </View>
            </View>
            <Button
              mode="outlined"
              icon="silverware-fork-knife"
              onPress={() => router.push('/food-manager')}
              style={styles.supportButton}
              contentStyle={styles.supportButtonContent}
              textColor={c.primary}
              labelStyle={styles.supportButtonLabel}
            >
              {t('settings.foodManagerButton')}
            </Button>
          </Card.Content>
        </Card>

        {/* Exercise Manager */}
        <Card style={[styles.card, shadows.sm]}>
          <Card.Content style={styles.cardContent}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="dumbbell" size={20} color={c.primary} />
              <View style={styles.cardHeaderText}>
                <Text variant="titleMedium" style={styles.sectionTitle}>{t('settings.exerciseManager')}</Text>
                <Text variant="bodySmall" style={styles.sectionSubtitle}>{t('settings.exerciseManagerDescription')}</Text>
              </View>
            </View>
            <Button
              mode="outlined"
              icon="play-circle-outline"
              onPress={() => router.push('/exercise-manager')}
              style={styles.supportButton}
              contentStyle={styles.supportButtonContent}
              textColor={c.primary}
              labelStyle={styles.supportButtonLabel}
            >
              {t('settings.exerciseManagerButton')}
            </Button>
          </Card.Content>
        </Card>

        {/* How it works */}
        <Card style={[styles.card, shadows.sm]}>
          <Card.Content style={styles.cardContent}>
            <Button mode="outlined" icon="information-outline" onPress={() => router.push('/info')} style={styles.supportButton} contentStyle={styles.supportButtonContent} textColor={c.primary} labelStyle={styles.supportButtonLabel}>
              {t('settings.howItWorks')}
            </Button>
          </Card.Content>
        </Card>

        {/* Export CSV */}
        <Card style={[styles.card, shadows.sm]}>
          <Card.Content style={styles.cardContent}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="file-export-outline" size={20} color={c.primary} />
              <View style={styles.cardHeaderText}>
                <Text variant="titleMedium" style={styles.sectionTitle}>{t('settings.exportCsv')}</Text>
                <Text variant="bodySmall" style={styles.sectionSubtitle}>{t('settings.exportCsvDescription')}</Text>
              </View>
            </View>
            <Button
              mode="outlined"
              icon="download"
              onPress={handleExportCsv}
              loading={exporting}
              disabled={exporting}
              style={styles.supportButton}
              contentStyle={styles.supportButtonContent}
              textColor={c.primary}
              labelStyle={styles.supportButtonLabel}
            >
              {exporting ? t('settings.exporting') : t('settings.exportCsv')}
            </Button>
          </Card.Content>
        </Card>

        {/* Support */}
        <Card style={[styles.card, shadows.sm]}>
          <Card.Content style={styles.cardContent}>
            <Button mode="outlined" icon="email-outline" onPress={handleSupport} style={styles.supportButton} contentStyle={styles.supportButtonContent} textColor={c.text} labelStyle={styles.supportButtonLabel}>
              {t('settings.contactSupport')}
            </Button>
          </Card.Content>
        </Card>

        {/* Logout */}
        <Button mode="contained" icon="logout" onPress={handleLogout} style={styles.logoutButton} contentStyle={styles.logoutButtonContent} buttonColor={c.error} textColor="#FFFFFF" labelStyle={styles.logoutButtonLabel}>
          {t('settings.logout')}
        </Button>
      </ScrollView>

      {/* Calorie Goal Dialog */}
      <Portal>
        <Dialog visible={goalDialogVisible} onDismiss={() => setGoalDialogVisible(false)} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>{t('settings.calorieGoal')}</Dialog.Title>
          <Dialog.Content>
            <TextInput label={t('settings.calorieGoalLabel')} value={goalInput} onChangeText={setGoalInput} keyboardType="number-pad" mode="outlined" autoFocus outlineColor={c.border} activeOutlineColor={c.primary} />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setGoalDialogVisible(false)} textColor={c.textSecondary}>{t('common.cancel')}</Button>
            <Button mode="contained" onPress={handleGoalSave} style={styles.dialogButton}>{t('common.save')}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
      {/* Height Dialog */}
      <Portal>
        <Dialog visible={heightDialogVisible} onDismiss={() => setHeightDialogVisible(false)} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>{t('settings.heightCm')}</Dialog.Title>
          <Dialog.Content>
            <TextInput label={t('settings.heightCm')} value={heightInput} onChangeText={setHeightInput} keyboardType="numeric" mode="outlined" autoFocus outlineColor={c.border} activeOutlineColor={c.primary} />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setHeightDialogVisible(false)} textColor={c.textSecondary}>{t('common.cancel')}</Button>
            <Button mode="contained" onPress={handleHeightSave} style={styles.dialogButton}>{t('common.save')}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
      {/* Weight Dialog */}
      <Portal>
        <Dialog visible={weightDialogVisible} onDismiss={() => setWeightDialogVisible(false)} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>{t('settings.weightKg')}</Dialog.Title>
          <Dialog.Content>
            <TextInput label={t('settings.weightKg')} value={weightInput} onChangeText={setWeightInput} keyboardType="decimal-pad" mode="outlined" autoFocus outlineColor={c.border} activeOutlineColor={c.primary} />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setWeightDialogVisible(false)} textColor={c.textSecondary}>{t('common.cancel')}</Button>
            <Button mode="contained" onPress={handleWeightSave} style={styles.dialogButton}>{t('common.save')}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}
