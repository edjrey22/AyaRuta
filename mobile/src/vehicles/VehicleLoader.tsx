import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { colors, font, space, type } from '../theme/tokens';
import { useReduceMotion } from '../utils/useReduceMotion';
import { vehicleDuration } from './motion';
import { VehicleIcon } from './VehicleIcon';
import type { VehicleId } from './vehicles';

const ICON = 36;

/** Espera del cálculo de ruta: el vehículo elegido recorre una pista punteada (estático con «Reducir movimiento»). */
export function VehicleLoader({ vehicle, text }: { vehicle: VehicleId; text: string }) {
  const reduce = useReduceMotion();
  const [w, setW] = useState(0);
  const t = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const ms = vehicleDuration('loaderLap', reduce);
    if (!w || ms === 0) { t.setValue(0); return; }
    // Siempre hacia adelante: cruza la pista, se desvanece al final y vuelve a entrar por la izquierda.
    const loop = Animated.loop(
      Animated.timing(t, { toValue: 1, duration: ms * 2, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [w, reduce, t]);

  const travel = Math.max(0, w - ICON);
  const translateX = t.interpolate({ inputRange: [0, 1], outputRange: [0, travel] });
  const opacity = reduce ? 1 : t.interpolate({ inputRange: [0, 0.12, 0.88, 1], outputRange: [0, 1, 1, 0] });

  return (
    <View testID="vehicle-loader" accessibilityRole="progressbar" accessibilityLabel={text}>
      <View testID="vehicle-track" style={s.track} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        <View style={s.road} />
        <Animated.View style={{ opacity, transform: [{ translateX }] }}>
          <VehicleIcon id={vehicle} width={ICON} />
        </Animated.View>
      </View>
      <Text style={s.hint}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  track: { height: 30, justifyContent: 'flex-end', marginBottom: space.xs },
  road: {
    position: 'absolute', left: 0, right: 0, bottom: 2, borderBottomWidth: 2, borderStyle: 'dashed', borderColor: colors.line,
  },
  hint: { fontFamily: font.regular, fontSize: type.body, color: colors.inkSoft },
});
