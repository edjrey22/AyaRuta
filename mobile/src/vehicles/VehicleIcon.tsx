import React from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { type VehicleId, vehicleById } from './vehicles';

/** Mini imagen de un vehículo (proporción 3:2). Decorativa: el nombre lo lleva el control que la contiene. */
export function VehicleIcon({ id, width = 42 }: { id: VehicleId; width?: number }) {
  const height = (width * 2) / 3;
  return (
    <View testID={`vehicle-icon-${id}`} style={{ width, height }}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SvgXml xml={vehicleById(id).svg} width={width} height={height} />
    </View>
  );
}
