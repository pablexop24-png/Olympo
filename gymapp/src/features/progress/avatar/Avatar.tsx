import React, { useEffect, useId, useMemo, useRef } from 'react';
import {
  Animated,
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from 'react-native';
import Svg, { Defs, Ellipse, G, RadialGradient, Stop } from 'react-native-svg';
import { MUSCLE_GROUPS, type MuscleGroup } from '@/lib/types';
import {
  getAvatarRankSummary,
  type MuscleLevel,
  type MuscleLevelsMap,
} from './levels';

export type AvatarView = 'front' | 'back';

export interface AvatarProps {
  levels: MuscleLevelsMap;
  /** Altura total del avatar en píxeles (relación de aspecto 2:3). */
  size?: number;
  view?: AvatarView;
  highlightedGroups?: readonly MuscleGroup[];
}

const OVERLAY_W = 200;
const OVERLAY_H = 300;
const ASPECT_RATIO = OVERLAY_W / OVERLAY_H;

const AVATAR_IMAGES: Record<AvatarView, Record<MuscleLevel, ImageSourcePropType>> = {
  front: {
    0: require('../../../../assets/avatar/avatar-front-0.jpg'),
    1: require('../../../../assets/avatar/avatar-front-1.jpg'),
    2: require('../../../../assets/avatar/avatar-front-2.jpg'),
    3: require('../../../../assets/avatar/avatar-front-3.jpg'),
  },
  back: {
    0: require('../../../../assets/avatar/avatar-back-0.jpg'),
    1: require('../../../../assets/avatar/avatar-back-1.jpg'),
    2: require('../../../../assets/avatar/avatar-back-2.jpg'),
    3: require('../../../../assets/avatar/avatar-back-3.jpg'),
  },
};

interface GlowSpot {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

/**
 * Coordenadas anatómicas en espacio 200x300 alineadas exactamente a los renders 3D (560x840)
 * para iluminar suavemente cada grupo muscular al seleccionarlo o subir de nivel.
 */
const MUSCLE_GLOW_ZONES: Record<AvatarView, Record<MuscleGroup, readonly GlowSpot[]>> = {
  front: {
    chest: [
      { cx: 84, cy: 100, rx: 19, ry: 14 },
      { cx: 116, cy: 100, rx: 19, ry: 14 },
    ],
    back: [
      { cx: 72, cy: 114, rx: 12, ry: 17 },
      { cx: 128, cy: 114, rx: 12, ry: 17 },
    ],
    shoulders: [
      { cx: 63, cy: 96, rx: 18, ry: 16 },
      { cx: 137, cy: 96, rx: 18, ry: 16 },
    ],
    arms: [
      { cx: 54, cy: 122, rx: 14, ry: 20 },
      { cx: 146, cy: 122, rx: 14, ry: 20 },
      { cx: 44, cy: 148, rx: 11, ry: 16 },
      { cx: 156, cy: 148, rx: 11, ry: 16 },
    ],
    core: [{ cx: 100, cy: 129, rx: 22, ry: 23 }],
    legs: [
      { cx: 81, cy: 206, rx: 16, ry: 25 },
      { cx: 119, cy: 206, rx: 16, ry: 25 },
      { cx: 77, cy: 247, rx: 12, ry: 21 },
      { cx: 123, cy: 247, rx: 12, ry: 21 },
    ],
  },
  back: {
    chest: [
      { cx: 75, cy: 104, rx: 11, ry: 13 },
      { cx: 125, cy: 104, rx: 11, ry: 13 },
    ],
    back: [
      { cx: 100, cy: 96, rx: 28, ry: 19 },
      { cx: 77, cy: 115, rx: 17, ry: 20 },
      { cx: 123, cy: 115, rx: 17, ry: 20 },
    ],
    shoulders: [
      { cx: 63, cy: 96, rx: 18, ry: 16 },
      { cx: 137, cy: 96, rx: 18, ry: 16 },
    ],
    arms: [
      { cx: 54, cy: 122, rx: 14, ry: 20 },
      { cx: 146, cy: 122, rx: 14, ry: 20 },
      { cx: 44, cy: 148, rx: 11, ry: 16 },
      { cx: 156, cy: 148, rx: 11, ry: 16 },
    ],
    core: [{ cx: 100, cy: 136, rx: 20, ry: 15 }],
    legs: [
      { cx: 81, cy: 208, rx: 16, ry: 24 },
      { cx: 119, cy: 208, rx: 16, ry: 24 },
      { cx: 77, cy: 246, rx: 13, ry: 22 },
      { cx: 123, cy: 246, rx: 13, ry: 22 },
    ],
  },
};

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '');
}

export const Avatar = React.memo(function Avatar({
  levels,
  size = 180,
  view = 'front',
  highlightedGroups = [],
}: AvatarProps) {
  const rawId = useId();
  const idPrefix = useMemo(() => `av3d_${sanitizeId(rawId)}`, [rawId]);

  const stageLevel: MuscleLevel = useMemo(
    () => getAvatarRankSummary(levels).averageLevel,
    [levels]
  );

  const highlightSet = useMemo(
    () => new Set<MuscleGroup>(highlightedGroups),
    [highlightedGroups]
  );
  const hasHighlights = highlightSet.size > 0;

  const pulseOpacity = useRef(new Animated.Value(0.85)).current;
  const pulseScale = useRef(new Animated.Value(1)).current;
  const stageFade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    stageFade.setValue(0.75);
    const anim = Animated.timing(stageFade, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [stageLevel, view, stageFade]);

  useEffect(() => {
    if (!hasHighlights) {
      pulseOpacity.setValue(0.85);
      pulseScale.setValue(1);
      return;
    }

    const loop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pulseOpacity, {
            toValue: 1,
            duration: 520,
            useNativeDriver: true,
          }),
          Animated.timing(pulseOpacity, {
            toValue: 0.45,
            duration: 520,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(pulseScale, {
            toValue: 1.025,
            duration: 520,
            useNativeDriver: true,
          }),
          Animated.timing(pulseScale, {
            toValue: 1,
            duration: 520,
            useNativeDriver: true,
          }),
        ]),
      ])
    );

    loop.start();
    return () => {
      loop.stop();
      pulseOpacity.setValue(0.85);
      pulseScale.setValue(1);
    };
  }, [hasHighlights, pulseOpacity, pulseScale]);

  const width = Math.round(size * ASPECT_RATIO);
  const height = Math.round(size);
  const source = AVATAR_IMAGES[view][stageLevel];
  const zones = MUSCLE_GLOW_ZONES[view];

  const activeGlowGrad = `url(#${idPrefix}_hl)`;
  const subtleGlowGrad = `url(#${idPrefix}_sub)`;

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          width,
          height,
          opacity: stageFade,
          transform: [{ scale: pulseScale }],
        },
      ]}
      accessibilityLabel={`Avatar 3D Olympo nivel ${stageLevel}, vista ${view === 'front' ? 'frontal' : 'espalda'}`}
    >
      <Image
        source={source}
        style={[styles.image, { width, height }]}
        resizeMode="contain"
        fadeDuration={140}
      />

      {/* Resplandor orgánico sutil según el nivel individual de cada músculo */}
      {!hasHighlights ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg
            width={width}
            height={height}
            viewBox={`0 0 ${OVERLAY_W} ${OVERLAY_H}`}
          >
            <Defs>
              <RadialGradient
                id={`${idPrefix}_sub`}
                cx="50%"
                cy="50%"
                rx="50%"
                ry="50%"
              >
                <Stop offset="0%" stopColor="#86EFAC" stopOpacity="0.45" />
                <Stop offset="55%" stopColor="#22C55E" stopOpacity="0.16" />
                <Stop offset="100%" stopColor="#22C55E" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            {MUSCLE_GROUPS.map((group) => {
              const lvl = levels[group];
              if (lvl <= 0) return null;
              const groupOpacity = lvl === 1 ? 0.14 : lvl === 2 ? 0.24 : 0.36;
              return (
                <G key={group} opacity={groupOpacity}>
                  {zones[group].map((spot, idx) => (
                    <Ellipse
                      key={`${group}-${idx}`}
                      cx={spot.cx}
                      cy={spot.cy}
                      rx={spot.rx}
                      ry={spot.ry}
                      fill={subtleGlowGrad}
                    />
                  ))}
                </G>
              );
            })}
          </Svg>
        </View>
      ) : null}

      {/* Resplandor pulsante para músculo seleccionado (B7) o subida de nivel (B8) */}
      {hasHighlights ? (
        <Animated.View
          style={[StyleSheet.absoluteFill, { opacity: pulseOpacity }]}
          pointerEvents="none"
        >
          <Svg
            width={width}
            height={height}
            viewBox={`0 0 ${OVERLAY_W} ${OVERLAY_H}`}
          >
            <Defs>
              <RadialGradient
                id={`${idPrefix}_hl`}
                cx="50%"
                cy="50%"
                rx="50%"
                ry="50%"
              >
                <Stop offset="0%" stopColor="#ECFDF5" stopOpacity="0.78" />
                <Stop offset="40%" stopColor="#4ADE80" stopOpacity="0.48" />
                <Stop offset="78%" stopColor="#22C55E" stopOpacity="0.16" />
                <Stop offset="100%" stopColor="#22C55E" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            {highlightedGroups.map((group) => (
              <G key={group}>
                {zones[group].map((spot, idx) => (
                  <Ellipse
                    key={`${group}-hl-${idx}`}
                    cx={spot.cx}
                    cy={spot.cy}
                    rx={spot.rx * 1.15}
                    ry={spot.ry * 1.15}
                    fill={activeGlowGrad}
                  />
                ))}
              </G>
            ))}
          </Svg>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: 12,
  },
  image: {
    backgroundColor: '#131A26',
  },
});
