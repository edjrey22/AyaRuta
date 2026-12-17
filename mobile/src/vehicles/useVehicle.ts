import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_VEHICLE, type VehicleId, VEHICLES } from './vehicles';

export const VEHICLE_KEY = 'vehiculo';

/** Vehículo elegido, recordado entre sesiones en el almacenamiento del dispositivo. */
export function useVehicle(): [VehicleId, (v: VehicleId) => void] {
  const [vehicle, setVehicle] = useState<VehicleId>(DEFAULT_VEHICLE);
  useEffect(() => {
    let alive = true;
    SecureStore.getItemAsync(VEHICLE_KEY)
      .then((v) => { if (alive && VEHICLES.some((x) => x.id === v)) setVehicle(v as VehicleId); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, []);
  const choose = useCallback((v: VehicleId) => {
    setVehicle(v);
    SecureStore.setItemAsync(VEHICLE_KEY, v).catch(() => undefined);
  }, []);
  return [vehicle, choose];
}
