import React, { useMemo, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  TextInput,
} from 'react-native';
import { Text, IconButton } from 'react-native-paper';
import { ColorScheme, borderRadius } from '../theme';
import { useAppColors } from '../theme/ThemeContext';

interface NumericStepperProps {
  value: number;
  onChange: (value: number) => void;
  label: string;
  min?: number;
  max?: number;
  step?: number;
  color?: string;
  compact?: boolean;
}

export function NumericStepper({
  value,
  onChange,
  label,
  min = 0,
  max = 9999,
  step = 1,
  color,
  compact,
}: NumericStepperProps) {
  const { colors: c } = useAppColors();
  const resolvedColor = color ?? c.primary;
  const styles = useMemo(() => createStyles(c), [c]);

  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState('');
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clamp = (v: number) => Math.max(min, Math.min(max, v));

  const formatValue = (v: number) => {
    if (v === 0) return '0';
    // Show all meaningful decimal places (e.g. 10.25, 10.5, 10)
    return Number.isInteger(v) ? String(v) : String(parseFloat(v.toFixed(4)));
  };

  const valueRef = useRef(value);
  valueRef.current = value;

  const stopRepeat = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);
    timeoutRef.current = null;
    intervalRef.current = null;
  };

  const startRepeating = (delta: number) => {
    timeoutRef.current = setTimeout(() => {
      intervalRef.current = setInterval(() => {
        const next = clamp(valueRef.current + delta);
        if (next !== valueRef.current) {
          onChange(next);
        }
      }, 100);
    }, 400);
  };

  const handleDecrement = () => {
    const next = clamp(value - step);
    onChange(next);
  };

  const handleIncrement = () => {
    const next = clamp(value + step);
    onChange(next);
  };

  const handleValuePress = () => {
    setEditText(value === 0 ? '' : formatValue(value));
    setEditing(true);
  };

  const handleEditSubmit = () => {
    const parsed = parseFloat(editText);
    if (!isNaN(parsed)) {
      onChange(clamp(parsed));
    }
    setEditing(false);
  };

  const iconSize = compact ? 14 : 20;

  return (
    <View style={compact ? styles.containerCompact : styles.container}>
      {label ? <Text style={[styles.label, { color: c.textSecondary }]}>{label}</Text> : null}
      <View style={[compact ? styles.rowCompact : styles.row, { borderColor: c.border }]}>
        <IconButton
          icon="minus"
          size={iconSize}
          iconColor={value <= min ? c.border : resolvedColor}
          onPress={handleDecrement}
          onPressIn={() => startRepeating(-step)}
          onPressOut={stopRepeat}
          style={compact ? styles.buttonCompact : styles.button}
          disabled={value <= min}
        />
        {editing ? (
          <TextInput
            style={[compact ? styles.valueInputCompact : styles.valueInput, { color: c.text }]}
            value={editText}
            onChangeText={setEditText}
            onBlur={handleEditSubmit}
            onSubmitEditing={handleEditSubmit}
            keyboardType="decimal-pad"
            autoFocus
            selectTextOnFocus
          />
        ) : (
          <Pressable onPress={handleValuePress} style={compact ? styles.valueContainerCompact : styles.valueContainer}>
            <Text style={[compact ? styles.valueCompact : styles.value, { color: c.text }]}>
              {formatValue(value)}
            </Text>
          </Pressable>
        )}
        <IconButton
          icon="plus"
          size={iconSize}
          iconColor={value >= max ? c.border : resolvedColor}
          onPress={handleIncrement}
          onPressIn={() => startRepeating(step)}
          onPressOut={stopRepeat}
          style={compact ? styles.buttonCompact : styles.button}
          disabled={value >= max}
        />
      </View>
    </View>
  );
}

function createStyles(c: ColorScheme) {
  return StyleSheet.create({
    container: {
      flex: 1,
      alignItems: 'center',
    },
    containerCompact: {
      alignItems: 'stretch',
    },
    label: {
      fontSize: 12,
      fontWeight: '600',
      marginBottom: 4,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surfaceVariant,
      borderRadius: borderRadius.sm,
      borderWidth: 1,
      height: 48,
    },
    rowCompact: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.surfaceVariant,
      borderRadius: borderRadius.sm,
      borderWidth: 1,
      height: 30,
    },
    button: {
      margin: 0,
    },
    buttonCompact: {
      margin: 0,
      width: 24,
      height: 24,
    },
    valueContainer: {
      minWidth: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
    valueContainerCompact: {
      minWidth: 28,
      alignItems: 'center',
      justifyContent: 'center',
    },
    value: {
      fontSize: 18,
      fontWeight: '700',
      textAlign: 'center',
    },
    valueCompact: {
      fontSize: 13,
      fontWeight: '700',
      textAlign: 'center',
    },
    valueInput: {
      minWidth: 40,
      fontSize: 18,
      fontWeight: '700',
      textAlign: 'center',
      padding: 0,
    },
    valueInputCompact: {
      minWidth: 28,
      fontSize: 13,
      fontWeight: '700',
      textAlign: 'center',
      padding: 0,
    },
  });
}
