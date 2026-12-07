import {useCallback, useEffect, useRef, useState} from 'react';
import type {LatLngLiteral, LiveLocationState} from '../types/startup';

const INITIAL_STATE: LiveLocationState = {
  status: 'idle',
  coords: null,
  accuracyMeters: null,
  heading: null,
  speedMps: null,
  updatedAt: null,
  sourceLabel: 'Not tracking',
  errorMessage: null,
};

export function useGeolocationTracker() {
  const [locationState, setLocationState] =
    useState<LiveLocationState>(INITIAL_STATE);
  const watchIdRef = useRef<number | null>(null);

  const clearWatch = useCallback(() => {
    if (
      watchIdRef.current !== null &&
      typeof navigator !== 'undefined' &&
      'geolocation' in navigator
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const stopTracking = useCallback(() => {
    clearWatch();
    setLocationState(INITIAL_STATE);
  }, [clearWatch]);

  const startLiveTracking = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setLocationState({
        ...INITIAL_STATE,
        status: 'error',
        sourceLabel: 'GPS unavailable',
        errorMessage:
          'Geolocation is not supported in this browser. Pick a Bengaluru anchor below.',
      });
      return;
    }

    clearWatch();
    setLocationState((prev) => ({
      ...prev,
      status: 'requesting',
      errorMessage: null,
      sourceLabel: 'Acquiring GPS fix…',
    }));

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setLocationState({
          status: 'active',
          coords: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          },
          accuracyMeters: pos.coords.accuracy ?? null,
          heading: pos.coords.heading ?? null,
          speedMps: pos.coords.speed ?? null,
          updatedAt: pos.timestamp || Date.now(),
          sourceLabel: 'Live GPS',
          errorMessage: null,
        });
      },
      (err) => {
        let message = 'Unable to acquire live location.';
        if (err.code === err.PERMISSION_DENIED) {
          message =
            'Location permission denied. You can choose a Bengaluru hub anchor to preview live distance and routes.';
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          message =
            'GPS signal unavailable here. Choose a Bengaluru hub anchor to preview live routes.';
        } else if (err.code === err.TIMEOUT) {
          message = 'GPS request timed out. Retry or pick a Bengaluru anchor.';
        }
        clearWatch();
        setLocationState((prev) => ({
          ...prev,
          status: 'error',
          sourceLabel: 'Location paused',
          errorMessage: message,
        }));
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 12000,
      }
    );
  }, [clearWatch]);

  const setSimulatedLocation = useCallback(
    (coords: LatLngLiteral, label: string) => {
      clearWatch();
      setLocationState({
        status: 'simulated',
        coords,
        accuracyMeters: 35,
        heading: null,
        speedMps: null,
        updatedAt: Date.now(),
        sourceLabel: `Anchor: ${label}`,
        errorMessage: null,
      });
    },
    [clearWatch]
  );

  useEffect(() => {
    return () => {
      clearWatch();
    };
  }, [clearWatch]);

  return {
    locationState,
    startLiveTracking,
    stopTracking,
    setSimulatedLocation,
  };
}
