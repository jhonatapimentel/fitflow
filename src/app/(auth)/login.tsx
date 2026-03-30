import { useState, useMemo } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { Text, TextInput, Button, Snackbar, Divider } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { GradientView } from '../../components/GradientView';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useAuthStore } from '../../stores/authStore';
import { ColorScheme, shadows, borderRadius } from '../../theme';
import { useAppColors } from '../../theme/ThemeContext';

const loginSchema = z.object({
  name: z.string().min(1, 'auth.nameRequired'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginScreen() {
  const { t } = useTranslation();
  const localLogin = useAuthStore((s) => s.localLogin);
  const { colors: c } = useAppColors();
  const styles = useMemo(() => createStyles(c), [c]);
  const [loading, setLoading] = useState(false);
  const [snackVisible, setSnackVisible] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { name: '' },
  });

  const onSubmit = async (data: LoginForm) => {
    setLoading(true);
    const success = await localLogin(data.name);
    setLoading(false);
    if (!success) {
      setSnackVisible(true);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        {/* Gradient header area */}
        <GradientView
          colors={[c.primaryDark, c.primaryLight]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroArea}
        >
          <View style={styles.logoContainer}>
            <View style={styles.logoCircle}>
              <MaterialCommunityIcons name="dumbbell" size={36} color={c.primary} />
            </View>
            <Text style={styles.logo}>FitFlow</Text>
            <Text style={styles.subtitle}>{t('auth.welcome')}</Text>
          </View>
        </GradientView>

        {/* Card area */}
        <View style={styles.cardWrapper}>
          <View style={[styles.card, shadows.lg]}>
            <Text variant="headlineSmall" style={styles.cardTitle}>
              {t('auth.login')}
            </Text>

            {/* Google login button (placeholder) */}
            <Button
              mode="outlined"
              icon="google"
              onPress={() => {}}
              disabled
              style={styles.googleButton}
              contentStyle={styles.googleButtonContent}
              labelStyle={styles.googleButtonLabel}
            >
              {t('auth.loginWithGoogle')}
            </Button>

            <View style={styles.dividerRow}>
              <Divider style={styles.divider} />
              <Text style={styles.dividerText}>{t('auth.or')}</Text>
              <Divider style={styles.divider} />
            </View>

            {/* Local login - just name */}
            <Controller
              control={control}
              name="name"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  label={t('auth.name')}
                  mode="outlined"
                  autoCapitalize="words"
                  autoComplete="name"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={!!errors.name}
                  style={styles.input}
                  outlineStyle={styles.inputOutline}
                  outlineColor={c.border}
                  activeOutlineColor={c.primary}
                  left={<TextInput.Icon icon="account-outline" color={c.textSecondary} />}
                />
              )}
            />
            {errors.name && (
              <Text style={styles.errorText}>{t(errors.name.message!)}</Text>
            )}

            <Button
              mode="contained"
              onPress={handleSubmit(onSubmit)}
              loading={loading}
              disabled={loading}
              style={styles.button}
              contentStyle={styles.buttonContent}
              labelStyle={styles.buttonLabel}
            >
              {t('auth.enterButton')}
            </Button>
          </View>
        </View>
      </ScrollView>

      <Snackbar
        visible={snackVisible}
        onDismiss={() => setSnackVisible(false)}
        duration={3000}
        style={styles.snackbar}
      >
        {t('auth.loginError')}
      </Snackbar>
    </KeyboardAvoidingView>
  );
}

function createStyles(c: ColorScheme) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    scrollContent: {
      flexGrow: 1,
    },
    heroArea: {
      paddingTop: 80,
      paddingBottom: 60,
      alignItems: 'center',
    },
    logoContainer: {
      alignItems: 'center',
    },
    logoCircle: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
      elevation: 4,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
    },
    logo: {
      fontSize: 36,
      fontWeight: '800',
      color: '#FFFFFF',
      letterSpacing: 1,
    },
    subtitle: {
      fontSize: 16,
      color: 'rgba(255,255,255,0.85)',
      marginTop: 6,
    },
    cardWrapper: {
      flex: 1,
      marginTop: -32,
      paddingHorizontal: 20,
      paddingBottom: 32,
    },
    card: {
      borderRadius: borderRadius.xl,
      padding: 28,
      backgroundColor: c.surface,
    },
    cardTitle: {
      fontWeight: '700',
      color: c.text,
      marginBottom: 24,
      textAlign: 'center',
    },
    googleButton: {
      borderRadius: borderRadius.sm,
      borderColor: c.border,
    },
    googleButtonContent: {
      paddingVertical: 8,
    },
    googleButtonLabel: {
      fontSize: 15,
      fontWeight: '600',
    },
    dividerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginVertical: 20,
    },
    divider: {
      flex: 1,
      backgroundColor: c.border,
    },
    dividerText: {
      marginHorizontal: 12,
      color: c.textSecondary,
      fontSize: 13,
    },
    input: {
      marginBottom: 4,
      backgroundColor: c.surface,
    },
    inputOutline: {
      borderRadius: borderRadius.sm,
    },
    errorText: {
      color: c.error,
      fontSize: 12,
      marginBottom: 8,
      marginLeft: 4,
    },
    button: {
      marginTop: 20,
      borderRadius: borderRadius.sm,
    },
    buttonContent: {
      paddingVertical: 8,
    },
    buttonLabel: {
      fontSize: 16,
      fontWeight: '700',
      letterSpacing: 0.5,
    },
    snackbar: {
      backgroundColor: c.error,
    },
  });
}
