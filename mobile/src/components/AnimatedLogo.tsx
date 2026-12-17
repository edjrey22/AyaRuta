import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';

/**
 * Logotipo animado de AyaRuta: el Arco del Triunfo se levanta, el camino se abre bajo el arco
 * y «yaRuta» entra letra a letra desde la izquierda (las tres capas comparten el mismo lienzo).
 * Si el usuario pidió reducir el movimiento, el logo aparece ya completo.
 */
const RATIO = 1200 / 360;

export function AnimatedLogo({ width = 220, onDone }: { width?: number; onDone?: () => void }) {
  const arco = useRef(new Animated.Value(0)).current;
  const camino = useRef(new Animated.Value(0)).current;
  const letras = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (!alive) return;
        if (reduce) {
          [arco, camino, letras].forEach((v) => v.setValue(1));
          onDone?.();
          return;
        }
        Animated.sequence([
          Animated.spring(arco, { toValue: 1, friction: 6, tension: 70, useNativeDriver: true }),
          Animated.timing(camino, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
          Animated.timing(letras, { toValue: 1, duration: 480, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        ]).start(({ finished }) => finished && onDone?.());
      });
    return () => { alive = false; };
  }, [arco, camino, letras, onDone]);

  const height = width / RATIO;
  const layer = { width, height };
  return (
    <View testID="animated-logo" accessible accessibilityRole="image" accessibilityLabel="AyaRuta" style={layer}>
      <Animated.Image
        source={require('../../assets/logo_arco.png')}
        resizeMode="contain"
        style={[s.layer, layer, {
          opacity: arco,
          transform: [
            { translateY: arco.interpolate({ inputRange: [0, 1], outputRange: [height * 0.25, 0] }) },
            { scale: arco.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) },
          ],
        }]}
      />
      <Animated.Image
        source={require('../../assets/logo_camino.png')}
        resizeMode="contain"
        style={[s.layer, layer, {
          opacity: camino,
          transform: [{ translateY: camino.interpolate({ inputRange: [0, 1], outputRange: [height * 0.08, 0] }) }],
        }]}
      />
      <Animated.Image
        source={require('../../assets/logo_letras.png')}
        resizeMode="contain"
        style={[s.layer, layer, {
          opacity: letras,
          transform: [{ translateX: letras.interpolate({ inputRange: [0, 1], outputRange: [-width * 0.08, 0] }) }],
        }]}
      />
    </View>
  );
}

const s = StyleSheet.create({ layer: { position: 'absolute', left: 0, top: 0 } });
