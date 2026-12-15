import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MUSCLE_GROUP_COLORS, MuscleGroup } from '@/lib/types';
import { useTheme } from '@/lib/theme';

interface ExerciseImageProps {
  imageUrl: string | null;
  muscleGroup: MuscleGroup;
  size?: number;
  width?: number;
  height?: number;
  borderRadius?: number;
}

export function ExerciseImage({
  imageUrl,
  muscleGroup,
  size = 64,
  width,
  height,
  borderRadius = 12,
}: ExerciseImageProps) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);

  const boxWidth = width ?? size;
  const boxHeight = height ?? size;
  const accent = MUSCLE_GROUP_COLORS[muscleGroup];

  if (imageUrl && !failed) {
    return (
      <Image
        source={{ uri: imageUrl }}
        onError={() => setFailed(true)}
        resizeMode="cover"
        style={{
          width: boxWidth,
          height: boxHeight,
          borderRadius,
          backgroundColor: theme.colors.surfaceElevated,
        }}
      />
    );
  }

  const iconSize = Math.max(22, Math.min(44, Math.round(Math.min(boxWidth, boxHeight) * 0.45)));

  return (
    <View
      style={[
        styles.placeholder,
        {
          width: boxWidth,
          height: boxHeight,
          borderRadius,
          backgroundColor: `${accent}18`,
          borderColor: `${accent}40`,
        },
      ]}
    >
      <Ionicons name="barbell-outline" size={iconSize} color={accent} />
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
