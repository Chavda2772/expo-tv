import React, { useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { COLORS, TV_SAFE } from '../constants';

interface TVFocusableProps extends Omit<PressableProps, 'style' | 'children'> {
  children: React.ReactNode | ((state: { focused: boolean; pressed: boolean }) => React.ReactNode);
  style?: StyleProp<ViewStyle>;
  focusedStyle?: StyleProp<ViewStyle>;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'chip';
  hasTVPreferredFocus?: boolean;
  scaleOnFocus?: number;
}

/**
 * TV remote / D-pad friendly pressable with clear cyan focus ring and gentle scale animation.
 * Preserves high contrast visibility from a 10-foot viewing distance.
 */
export const TVFocusable: React.FC<TVFocusableProps> = ({
  children,
  style,
  focusedStyle,
  variant = 'secondary',
  disabled = false,
  hasTVPreferredFocus = false,
  scaleOnFocus = 1.035,
  onFocus,
  onBlur,
  ...rest
}) => {
  const [focused, setFocused] = useState(false);
  const [scaleAnim] = useState(() => new Animated.Value(1));

  const animateTo = (toValue: number) => {
    Animated.spring(scaleAnim, {
      toValue,
      useNativeDriver: true,
      speed: 28,
      bounciness: 4,
    }).start();
  };

  const variantBase =
    variant === 'primary'
      ? styles.primary
      : variant === 'danger'
        ? styles.danger
        : variant === 'ghost'
          ? styles.ghost
          : variant === 'chip'
            ? styles.chip
            : styles.secondary;

  const variantFocus =
    variant === 'danger'
      ? styles.dangerFocused
      : variant === 'primary'
        ? styles.primaryFocused
        : styles.defaultFocused;

  const pressableProps = rest as PressableProps & { hasTVPreferredFocus?: boolean };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <Pressable
        {...pressableProps}
        disabled={disabled}
        focusable={!disabled}
        hasTVPreferredFocus={hasTVPreferredFocus}
        onFocus={(e) => {
          setFocused(true);
          animateTo(scaleOnFocus);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          animateTo(1);
          onBlur?.(e);
        }}
        style={({ pressed }) => [
          styles.base,
          variantBase,
          focused && variantFocus,
          focused && focusedStyle,
          pressed && styles.pressed,
          disabled && styles.disabled,
          style,
        ]}
      >
        {({ pressed }) =>
          typeof children === 'function' ? children({ focused, pressed }) : children
        }
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  primary: {
    backgroundColor: COLORS.cyan,
    paddingHorizontal: 28,
    paddingVertical: 16,
    borderRadius: TV_SAFE.radiusMd,
  },
  primaryFocused: {
    borderColor: '#FFFFFF',
    shadowColor: COLORS.cyan,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.75,
    shadowRadius: 16,
    elevation: 10,
  },
  secondary: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: TV_SAFE.radiusMd,
  },
  danger: {
    backgroundColor: COLORS.redSoft,
    borderColor: COLORS.redBorder,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: TV_SAFE.radiusMd,
  },
  dangerFocused: {
    borderColor: COLORS.red,
    backgroundColor: 'rgba(239, 68, 68, 0.28)',
    shadowColor: COLORS.red,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.65,
    shadowRadius: 14,
    elevation: 8,
  },
  ghost: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: TV_SAFE.radiusSm,
  },
  chip: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: TV_SAFE.radiusSm,
  },
  defaultFocused: {
    borderColor: COLORS.focusRing,
    backgroundColor: COLORS.surfaceHover,
    shadowColor: COLORS.focusRing,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 14,
    elevation: 8,
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.45,
  },
});
