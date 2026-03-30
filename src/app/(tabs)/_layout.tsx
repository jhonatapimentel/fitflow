import React, { useMemo } from 'react';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { fonts } from '../../theme';
import { useAppColors } from '../../theme/ThemeContext';
import { useAuthStore } from '../../stores/authStore';

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors: c } = useAppColors();
  const userName = useAuthStore((s) => s.user?.name);

  const tabBarStyle = useMemo(() => ({
    backgroundColor: c.background,
    borderTopWidth: 1,
    borderTopColor: c.primary + '10',
    height: 76,
    paddingBottom: 18,
    paddingTop: 6,
  }), [c]);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.textSecondary,
        tabBarStyle,
        tabBarLabelStyle: {
          fontFamily: fonts.labelBold,
          fontSize: 10,
          letterSpacing: 1,
          textTransform: 'uppercase',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('home.title'),
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="home" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="freestyle"
        options={{
          title: t('freestyle.title'),
          unmountOnBlur: true,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="calendar-today" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: userName ?? t('profile.title'),
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="account" color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
