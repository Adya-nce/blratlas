import {useCallback, useRef, useState} from 'react';
import {useMapsLibrary} from '@vis.gl/react-google-maps';
import type {LatLngLiteral, StartupPlace} from '../types/startup';
import {reportQuotaIfExhausted} from '../utils/quotaDefense';

function extractLatLng(
  loc: google.maps.LatLng | google.maps.LatLngLiteral | null | undefined
): LatLngLiteral | null {
  if (!loc) return null;
  const candidate = loc as {
    lat: number | (() => number);
    lng: number | (() => number);
  };
  const lat =
    typeof candidate.lat === 'function' ? candidate.lat() : candidate.lat;
  const lng =
    typeof candidate.lng === 'function' ? candidate.lng() : candidate.lng;
  if (typeof lat === 'number' && typeof lng === 'number') {
    return {lat, lng};
  }
  return null;
}

export function placeToStartupPlace(
  place: google.maps.places.Place,
  detailsLoaded = false
): StartupPlace | null {
  const coords = extractLatLng(place.location);
  if (!coords) return null;

  const photos = (place.photos ?? []).slice(0, 4).map((photo) => {
    const attr = photo.authorAttributions?.[0];
    return {
      uri: photo.getURI({maxWidth: 720, maxHeight: 440}),
      authorName: attr?.displayName || 'Google Maps Contributor',
      authorUri: attr?.uri || '',
    };
  });

  const reviews = (place.reviews ?? []).slice(0, 4).map((rev) => ({
    rating: rev.rating ?? undefined,
    text: rev.text || '',
    relativePublishTime: rev.relativePublishTimeDescription || undefined,
    authorName: rev.authorAttribution?.displayName || 'Google User',
    authorUri: rev.authorAttribution?.uri || undefined,
  }));

  const attributions = (place.attributions ?? []).map((a) => ({
    provider: a.provider || 'Google Maps',
    providerURI: a.providerURI || undefined,
  }));

  let isOpenNow: boolean | null = null;
  if (place.regularOpeningHours) {
    try {
      // Check periods if available; fallback to undefined
      isOpenNow = place.businessStatus === 'OPERATIONAL' ? null : false;
    } catch {
      isOpenNow = null;
    }
  }

  return {
    id: place.id,
    displayName: place.displayName || 'Bengaluru Startup',
    formattedAddress: place.formattedAddress || 'Bengaluru, Karnataka',
    location: coords,
    primaryType:
      place.primaryTypeDisplayName ||
      (place.types?.[0] ? place.types[0].replace(/_/g, ' ') : 'Technology Company'),
    types: place.types ?? [],
    rating: place.rating ?? undefined,
    userRatingCount: place.userRatingCount ?? undefined,
    businessStatus: place.businessStatus ?? undefined,
    websiteURI: place.websiteURI ?? undefined,
    googleMapsURI: place.googleMapsURI ?? undefined,
    nationalPhoneNumber: place.nationalPhoneNumber ?? undefined,
    editorialSummary: place.editorialSummary ?? undefined,
    isOpenNow,
    weekdayDescriptions: place.regularOpeningHours?.weekdayDescriptions ?? undefined,
    photos,
    reviews,
    attributions,
    placeInstance: place,
    detailsLoaded,
  };
}

interface CachedSearchEntry {
  results: StartupPlace[];
  expiresAt: number;
}

const SEARCH_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 40;

function buildSearchCacheKey(options: {
  textQuery: string;
  center?: LatLngLiteral;
  radiusMeters?: number;
  bounds?: google.maps.LatLngBounds | null;
  maxResultCount?: number;
  isOpenNow?: boolean;
}): string {
  const normQuery = options.textQuery.trim().toLowerCase();
  const openFlag = options.isOpenNow ? 'open' : 'any';
  const maxRes = options.maxResultCount ?? 18;
  if (options.bounds) {
    const ne = options.bounds.getNorthEast();
    const sw = options.bounds.getSouthWest();
    return `${normQuery}|b:${sw.lat().toFixed(2)},${sw.lng().toFixed(2)},${ne.lat().toFixed(2)},${ne.lng().toFixed(2)}|${openFlag}|${maxRes}`;
  }
  if (options.center) {
    return `${normQuery}|c:${options.center.lat.toFixed(3)},${options.center.lng.toFixed(3)}|r:${options.radiusMeters ?? 14000}|${openFlag}|${maxRes}`;
  }
  return `${normQuery}|${openFlag}|${maxRes}`;
}

export function useStartupPlaces() {
  const placesLib = useMapsLibrary('places');
  const [startups, setStartups] = useState<StartupPlace[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const searchCacheRef = useRef<Record<string, CachedSearchEntry>>({});
  const inFlightSearchRef = useRef<Record<string, Promise<StartupPlace[]>>>({});
  const inFlightDetailsRef = useRef<Record<string, Promise<StartupPlace>>>({});
  const searchSeqRef = useRef(0);

  const searchStartups = useCallback(
    async (options: {
      textQuery: string;
      center?: LatLngLiteral;
      radiusMeters?: number;
      bounds?: google.maps.LatLngBounds | null;
      maxResultCount?: number;
      isOpenNow?: boolean;
    }): Promise<StartupPlace[]> => {
      if (!placesLib) return [];

      const seq = ++searchSeqRef.current;
      const cacheKey = buildSearchCacheKey(options);
      const cached = searchCacheRef.current[cacheKey];
      if (cached && cached.expiresAt > Date.now()) {
        if (seq === searchSeqRef.current) {
          setStartups(cached.results);
          setSearchError(null);
          setIsSearching(false);
        }
        return cached.results;
      }

      setIsSearching(true);
      setSearchError(null);

      let pendingPromise = inFlightSearchRef.current[cacheKey];
      if (!pendingPromise) {
        const request: google.maps.places.SearchByTextRequest = {
          textQuery: options.textQuery,
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'primaryTypeDisplayName',
            'types',
            'rating',
            'userRatingCount',
            'businessStatus',
            'websiteURI',
            'googleMapsURI',
            'photos',
          ],
          language: 'en',
          region: 'IN',
          maxResultCount: options.maxResultCount ?? 18,
          ...(options.isOpenNow ? {isOpenNow: true} : {}),
          ...(options.bounds
            ? {locationRestriction: options.bounds}
            : options.center
              ? {
                  locationBias: {
                    center: options.center,
                    radius: options.radiusMeters ?? 14000,
                  },
                }
              : {}),
        };

        pendingPromise = placesLib.Place.searchByText(request)
          .then(({places}) => {
            const mapped = places
              .map((p) => placeToStartupPlace(p, false))
              .filter((item): item is StartupPlace => item !== null);

            const keys = Object.keys(searchCacheRef.current);
            if (keys.length >= MAX_CACHE_ENTRIES) {
              delete searchCacheRef.current[keys[0]];
            }
            searchCacheRef.current[cacheKey] = {
              results: mapped,
              expiresAt: Date.now() + SEARCH_CACHE_TTL_MS,
            };
            return mapped;
          })
          .finally(() => {
            delete inFlightSearchRef.current[cacheKey];
          });

        inFlightSearchRef.current[cacheKey] = pendingPromise;
      }

      try {
        const mapped = await pendingPromise;
        if (seq === searchSeqRef.current) {
          setStartups(mapped);
          setIsSearching(false);
        }
        return mapped;
      } catch (err) {
        reportQuotaIfExhausted(err);
        if (seq === searchSeqRef.current) {
          setSearchError(
            err instanceof Error
              ? err.message
              : 'Unable to query Google Places right now.'
          );
          setIsSearching(false);
        }
        return [];
      }
    },
    [placesLib]
  );

  const enrichStartupDetails = useCallback(
    async (startup: StartupPlace): Promise<StartupPlace> => {
      if (!placesLib || startup.detailsLoaded) return startup;

      const existing = inFlightDetailsRef.current[startup.id];
      if (existing) {
        return existing;
      }

      const promise = (async () => {
        try {
          const place = startup.placeInstance;
          await place.fetchFields({
            fields: [
              'displayName',
              'formattedAddress',
              'location',
              'primaryTypeDisplayName',
              'types',
              'rating',
              'userRatingCount',
              'businessStatus',
              'websiteURI',
              'googleMapsURI',
              'nationalPhoneNumber',
              'regularOpeningHours',
              'editorialSummary',
              'photos',
              'reviews',
              'attributions',
            ],
          });

          let openNow: boolean | null = null;
          try {
            if (typeof place.isOpen === 'function') {
              openNow = (await place.isOpen()) ?? null;
            }
          } catch {
            openNow = null;
          }

          const updated = placeToStartupPlace(place, true);
          if (!updated) return startup;
          updated.isOpenNow = openNow;

          setStartups((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item))
          );
          return updated;
        } catch (err) {
          reportQuotaIfExhausted(err);
          return startup;
        } finally {
          delete inFlightDetailsRef.current[startup.id];
        }
      })();

      inFlightDetailsRef.current[startup.id] = promise;
      return promise;
    },
    [placesLib]
  );

  const upsertStartupFromPlace = useCallback(
    async (place: google.maps.places.Place): Promise<StartupPlace | null> => {
      try {
        await place.fetchFields({
          fields: [
            'displayName',
            'formattedAddress',
            'location',
            'primaryTypeDisplayName',
            'types',
            'rating',
            'userRatingCount',
            'businessStatus',
            'websiteURI',
            'googleMapsURI',
            'nationalPhoneNumber',
            'regularOpeningHours',
            'editorialSummary',
            'photos',
            'reviews',
            'attributions',
          ],
        });

        let openNow: boolean | null = null;
        try {
          if (typeof place.isOpen === 'function') {
            openNow = (await place.isOpen()) ?? null;
          }
        } catch {
          openNow = null;
        }

        const converted = placeToStartupPlace(place, true);
        if (!converted) return null;
        converted.isOpenNow = openNow;

        setStartups((prev) => {
          const exists = prev.some((p) => p.id === converted.id);
          if (exists) {
            return prev.map((p) => (p.id === converted.id ? converted : p));
          }
          return [converted, ...prev];
        });
        return converted;
      } catch (err) {
        reportQuotaIfExhausted(err);
        return null;
      }
    },
    []
  );

  return {
    startups,
    isSearching,
    searchError,
    searchStartups,
    enrichStartupDetails,
    upsertStartupFromPlace,
    placesReady: Boolean(placesLib),
  };
}
