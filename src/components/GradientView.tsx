import React from 'react';
import { View, ViewStyle, StyleProp } from 'react-native';

interface GradientViewProps {
  colors: string[];
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  start?: { x: number; y: number };
  end?: { x: number; y: number };
}

export function GradientView({ colors: gradientColors, style, children }: GradientViewProps) {
  return (
    <View style={[{ backgroundColor: gradientColors[0] }, style]}>
      {children}
    </View>
  );
}
