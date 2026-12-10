import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  InfoWindow,
  Map,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  CheckCircle2,
  Compass,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
} from 'lucide-react';
import type { CustomerLocationInfo, ShopLocation, ShopSettings } from '../types';

export const GMP_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

export function checkQuotaExhaustionError(err: unknown): boolean {
  if (!err) return false;
  const text =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'object'
        ? JSON.stringify(err)
        : String(err);
  const hit =
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('OverQuotaMapError') ||
    text.includes('429');
  if (hit && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
  return hit;
}

export async function reverseGeocodeArea(
  geocodingLib: google.maps.GeocodingLibrary | null,
  lat: number,
  lng: number
): Promise<string> {
  if (!geocodingLib) return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  try {
    const geocoder = new geocodingLib.Geocoder();
    const response = await geocoder.geocode({ location: { lat, lng } });
    const first = response?.results?.[0];
    if (first?.formatted_address) {
      return first.formatted_address;
    }
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  } catch (err) {
    checkQuotaExhaustionError(err);
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  }
}

function toShopLocationFromPlace(
  place: google.maps.places.Place,
  fallbackName: string,
  fallbackAddress: string
): ShopLocation | null {
  const loc = place.location;
  if (!loc) return null;
  const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
  const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    placeId: place.id || undefined,
    name: place.displayName || fallbackName,
    formattedAddress: place.formattedAddress || fallbackAddress,
    lat,
    lng,
    googleMapsUri: place.googleMapsURI || undefined,
  };
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function MapViewportFollower({
  center,
  customerLocation,
}: {
  center: { lat: number; lng: number };
  customerLocation: CustomerLocationInfo | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    if (customerLocation) {
      const bounds = new google.maps.LatLngBounds();
      bounds.extend(center);
      bounds.extend({ lat: customerLocation.lat, lng: customerLocation.lng });
      map.fitBounds(bounds, 70);
    } else {
      map.panTo(center);
      map.setZoom(16);
    }
  }, [map, center.lat, center.lng, customerLocation?.lat, customerLocation?.lng]);

  return null;
}

function PickerMapFollower({ center }: { center: { lat: number; lng: number } }) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    map.panTo(center);
  }, [map, center.lat, center.lng]);

  return null;
}

interface ShopGoogleMapSectionProps {
  settings: ShopSettings;
  hasMapsKey: boolean;
  customerLocation: CustomerLocationInfo | null;
  locationLoading: boolean;
  onRequestLocation: () => void;
}

export function ShopGoogleMapSection({
  settings,
  hasMapsKey,
  customerLocation,
  locationLoading,
  onRequestLocation,
}: ShopGoogleMapSectionProps) {
  const apiStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');

  const [resolvedPlace, setResolvedPlace] = useState<ShopLocation | null>(
    settings.shopLocation ?? null
  );
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [customerInfoOpen, setCustomerInfoOpen] = useState(false);
  const [shopMarkerRef, shopMarker] = useAdvancedMarkerRef();
  const [customerMarkerRef, customerMarker] = useAdvancedMarkerRef();

  const lastSearchedKeyRef = useRef<string | null>(null);
  const inFlightKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (settings.shopLocation) {
      setResolvedPlace(settings.shopLocation);
      setLookupError(null);
    }
  }, [settings.shopLocation]);

  // Ground showroom coordinates directly via Places API (New) when not explicitly pinned by manager
  useEffect(() => {
    if (settings.shopLocation) return;
    if (!hasMapsKey || !placesLib) return;

    const primaryQuery = `${settings.shopName} ${settings.address}`.trim();
    const requestKey = primaryQuery;
    if (lastSearchedKeyRef.current === requestKey || inFlightKeyRef.current === requestKey) {
      return;
    }

    inFlightKeyRef.current = requestKey;
    let active = true;
    setSearchingPlace(true);
    setLookupError(null);

    const runLookup = async () => {
      try {
        const res = await placesLib.Place.searchByText({
          textQuery: primaryQuery,
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'googleMapsURI'],
          language: 'en',
          region: 'in',
          maxResultCount: 3,
          internalUsageAttributionIds: [GMP_ATTRIBUTION_ID],
        });

        let candidate = res.places?.[0]
          ? toShopLocationFromPlace(res.places[0], settings.shopName, settings.address)
          : null;

        if (!candidate && settings.address) {
          const fallbackRes = await placesLib.Place.searchByText({
            textQuery: settings.address,
            fields: ['id', 'displayName', 'formattedAddress', 'location', 'googleMapsURI'],
            language: 'en',
            region: 'in',
            maxResultCount: 3,
            internalUsageAttributionIds: [GMP_ATTRIBUTION_ID],
          });
          candidate = fallbackRes.places?.[0]
            ? toShopLocationFromPlace(fallbackRes.places[0], settings.shopName, settings.address)
            : null;
        }

        if (!active) return;
        lastSearchedKeyRef.current = requestKey;
        if (candidate) {
          setResolvedPlace(candidate);
        } else {
          setLookupError('Use the Staff Portal map picker to pin your exact storefront coordinates.');
        }
      } catch (err) {
        if (!active) return;
        lastSearchedKeyRef.current = requestKey;
        checkQuotaExhaustionError(err);
        setLookupError('Unable to locate showroom coordinates on Google Maps right now.');
      } finally {
        if (active) {
          inFlightKeyRef.current = null;
          setSearchingPlace(false);
        }
      }
    };

    void runLookup();
    return () => {
      active = false;
    };
  }, [hasMapsKey, placesLib, settings.shopLocation, settings.shopName, settings.address]);

  const activeShop = settings.shopLocation ?? resolvedPlace;

  const computedDistanceKm =
    activeShop && customerLocation
      ? customerLocation.distanceKm ??
        haversineKm(customerLocation.lat, customerLocation.lng, activeShop.lat, activeShop.lng)
      : null;

  const directionsHref = activeShop
    ? customerLocation
      ? `https://www.google.com/maps/dir/?api=1&origin=${customerLocation.lat},${customerLocation.lng}&destination=${activeShop.lat},${activeShop.lng}${
          activeShop.placeId ? `&destination_place_id=${encodeURIComponent(activeShop.placeId)}` : ''
        }`
      : activeShop.googleMapsUri ||
        `https://www.google.com/maps/search/?api=1&query=${activeShop.lat},${activeShop.lng}${
          activeShop.placeId ? `&query_place_id=${encodeURIComponent(activeShop.placeId)}` : ''
        }`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${settings.shopName}, ${settings.address}`
      )}`;

  return (
    <section id="location" className="bg-[#faf6f0] border-t border-[#e8dfd3] py-16 md:py-20 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-[#956a25]">
              Flagship Showroom · Live Google Map
            </p>
            <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#2b1d1d] mt-1">
              Find {settings.shopName} on Google Maps
            </h2>
            <p className="text-sm text-[#6d5c5a] mt-1.5 max-w-2xl">
              {activeShop?.formattedAddress || settings.address}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onRequestLocation}
              disabled={locationLoading}
              className="px-4 py-2.5 bg-white border border-[#dcc7a1] hover:border-[#832729] text-xs uppercase tracking-widest text-[#832729] flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
            >
              <LocateFixed className="w-4 h-4 text-[#b88635]" />
              <span>
                {locationLoading
                  ? 'Detecting Location...'
                  : customerLocation
                    ? 'Refresh My Location'
                    : 'Check My Distance'}
              </span>
            </button>
            <a
              href={directionsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2.5 bg-[#832729] hover:bg-[#5d1a1c] text-white text-xs uppercase tracking-widest flex items-center gap-2 transition-colors"
            >
              <Navigation className="w-4 h-4" />
              <span>Get Directions</span>
            </a>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-8 bg-white border border-[#e8dfd3] overflow-hidden relative">
            {!hasMapsKey || apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE ? (
              <div className="h-[380px] md:h-[440px] flex flex-col items-center justify-center p-8 text-center bg-[#f7efe2]/60 space-y-3">
                <MapPin className="w-8 h-8 text-[#832729]" />
                <h3 className="font-display text-2xl text-[#2b1d1d]">{settings.shopName}</h3>
                <p className="text-sm text-[#6d5c5a] max-w-md">{settings.address}</p>
                <a
                  href={directionsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-2.5 bg-[#832729] text-white text-xs uppercase tracking-widest inline-flex items-center gap-2"
                >
                  <span>Open in Google Maps</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ) : !activeShop ? (
              <div className="h-[380px] md:h-[440px] flex flex-col items-center justify-center p-8 text-center bg-[#f7efe2]/50 space-y-2">
                <Compass className="w-7 h-7 text-[#b88635] animate-spin" />
                <p className="text-sm font-medium text-[#2b1d1d]">
                  {searchingPlace
                    ? 'Locating showroom on Google Maps...'
                    : lookupError || 'Preparing Google Maps showroom pin...'}
                </p>
                <a
                  href={directionsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-[#832729] underline underline-offset-4"
                >
                  Open Showroom Address on Google Maps
                </a>
              </div>
            ) : (
              <div className="w-full h-[380px] md:h-[440px]">
                <Map
                  mapId="DEMO_MAP_ID"
                  defaultCenter={{ lat: activeShop.lat, lng: activeShop.lng }}
                  defaultZoom={16}
                  gestureHandling="greedy"
                  internalUsageAttributionIds={[GMP_ATTRIBUTION_ID]}
                  className="w-full h-full"
                >
                  <MapViewportFollower
                    center={{ lat: activeShop.lat, lng: activeShop.lng }}
                    customerLocation={customerLocation}
                  />

                  <AdvancedMarker
                    ref={shopMarkerRef}
                    position={{ lat: activeShop.lat, lng: activeShop.lng }}
                    title={activeShop.name || settings.shopName}
                    onClick={() => setInfoOpen(true)}
                  >
                    <Pin
                      background="#832729"
                      borderColor="#eed7a1"
                      glyphColor="#eed7a1"
                      scale={1.25}
                    />
                  </AdvancedMarker>

                  {infoOpen && shopMarker && (
                    <InfoWindow anchor={shopMarker} onCloseClick={() => setInfoOpen(false)}>
                      <div className="p-1 max-w-[230px] space-y-1 text-[#2b1d1d]">
                        <p className="font-display text-base font-semibold text-[#832729]">
                          {activeShop.name || settings.shopName}
                        </p>
                        <p className="text-xs text-[#6d5c5a] leading-snug">
                          {activeShop.formattedAddress || settings.address}
                        </p>
                        <p className="text-xs font-medium tabular-nums">{settings.phone}</p>
                        <a
                          href={directionsHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#832729] underline pt-1"
                        >
                          <span>Navigate via Google Maps</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </InfoWindow>
                  )}

                  {customerLocation && (
                    <>
                      <AdvancedMarker
                        ref={customerMarkerRef}
                        position={{ lat: customerLocation.lat, lng: customerLocation.lng }}
                        title="Your Location"
                        onClick={() => setCustomerInfoOpen(true)}
                      >
                        <Pin
                          background="#1d4ed8"
                          borderColor="#ffffff"
                          glyphColor="#ffffff"
                          scale={1.05}
                        />
                      </AdvancedMarker>
                      {customerInfoOpen && customerMarker && (
                        <InfoWindow
                          anchor={customerMarker}
                          onCloseClick={() => setCustomerInfoOpen(false)}
                        >
                          <div className="p-1 max-w-[210px] space-y-1 text-[#2b1d1d]">
                            <p className="text-xs font-semibold text-blue-800">Your Shared Location</p>
                            <p className="text-xs text-[#6d5c5a]">{customerLocation.areaLabel}</p>
                            {computedDistanceKm !== null && (
                              <p className="text-xs font-medium tabular-nums text-[#832729]">
                                {computedDistanceKm} km from {settings.shopName}
                              </p>
                            )}
                          </div>
                        </InfoWindow>
                      )}
                    </>
                  )}
                </Map>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 bg-white border border-[#e8dfd3] p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="border-b border-[#e8dfd3] pb-4">
                <p className="text-xs uppercase tracking-[0.2em] text-[#956a25]">Showroom Details</p>
                <h3 className="font-display text-2xl text-[#832729] mt-1">{settings.shopName}</h3>
                <p className="text-sm text-[#2b1d1d] mt-2 leading-relaxed">
                  {activeShop?.formattedAddress || settings.address}
                </p>
                {activeShop && (
                  <p className="text-[11px] font-mono text-[#6d5c5a] mt-2 tabular-nums">
                    Pin: {activeShop.lat.toFixed(5)}, {activeShop.lng.toFixed(5)}
                  </p>
                )}
              </div>

              <div className="bg-[#faf6f0] border border-[#dcc7a1] p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs uppercase tracking-widest text-[#832729] font-medium">
                    Your Location Status
                  </span>
                  {customerLocation && (
                    <span className="text-[11px] text-emerald-800 font-medium flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Active
                    </span>
                  )}
                </div>

                {customerLocation ? (
                  <div className="space-y-1">
                    <p className="text-xs text-[#2b1d1d] leading-snug">
                      {customerLocation.areaLabel}
                    </p>
                    {computedDistanceKm !== null && (
                      <p className="text-sm font-semibold text-[#832729] tabular-nums">
                        Approx. {computedDistanceKm} km from showroom
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#6d5c5a] leading-relaxed">
                    Share your current location to see exact travel distance and turn-by-turn Google
                    Maps directions to our Araria showroom.
                  </p>
                )}

                <button
                  type="button"
                  onClick={onRequestLocation}
                  disabled={locationLoading}
                  className="w-full mt-1 py-2.5 bg-white border border-[#832729] text-[#832729] hover:bg-[#832729] hover:text-white text-xs uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-50"
                >
                  {locationLoading
                    ? 'Locating...'
                    : customerLocation
                      ? 'Update My Location'
                      : 'Allow Location Access'}
                </button>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#e8dfd3]">
              <p className="text-xs text-[#6d5c5a] whitespace-pre-line">{settings.hours}</p>
              <a
                href={directionsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 bg-[#b88635] hover:bg-[#956a25] text-white text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-colors"
              >
                <Navigation className="w-4 h-4" />
                <span>Navigate in Google Maps</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

interface ShopLocationPickerProps {
  token: string;
  settings: ShopSettings;
  hasMapsKey: boolean;
  onSaved: (updated: ShopSettings) => void;
  onSessionExpired?: () => void;
}

export function ShopLocationPicker({
  token,
  settings,
  hasMapsKey,
  onSaved,
  onSessionExpired,
}: ShopLocationPickerProps) {
  const placesLib = useMapsLibrary('places');
  const geocodingLib = useMapsLibrary('geocoding');
  const apiStatus = useApiLoadingStatus();

  const [query, setQuery] = useState(`${settings.shopName}, ${settings.address}`);
  const [results, setResults] = useState<ShopLocation[]>([]);
  const [draftPin, setDraftPin] = useState<ShopLocation | null>(settings.shopLocation ?? null);
  const [updateShowroomAddress, setUpdateShowroomAddress] = useState(false);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const lastInitialAutoKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (settings.shopLocation) {
      setDraftPin(settings.shopLocation);
    }
  }, [settings.shopLocation]);

  const performSearch = useCallback(
    async (searchText: string) => {
      if (!placesLib || !searchText.trim()) return;
      setSearching(true);
      setStatusMessage(null);
      try {
        const res = await placesLib.Place.searchByText({
          textQuery: searchText.trim(),
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'googleMapsURI'],
          language: 'en',
          region: 'in',
          maxResultCount: 5,
          internalUsageAttributionIds: [GMP_ATTRIBUTION_ID],
        });
        const mapped: ShopLocation[] = [];
        for (const p of res.places ?? []) {
          const item = toShopLocationFromPlace(p, settings.shopName, settings.address);
          if (item) mapped.push(item);
        }
        setResults(mapped);
        if (mapped.length > 0) {
          setDraftPin(mapped[0]);
        } else {
          setStatusMessage('No matching places found on Google Maps. Try adding city/landmark.');
        }
      } catch (err) {
        checkQuotaExhaustionError(err);
        setStatusMessage('Google Maps search could not complete right now.');
      } finally {
        setSearching(false);
      }
    },
    [placesLib, settings.shopName, settings.address]
  );

  // Auto-populate once on first open if shopLocation has never been pinned yet
  useEffect(() => {
    if (settings.shopLocation || draftPin || !placesLib) return;
    const autoKey = `${settings.shopName}|${settings.address}`;
    if (lastInitialAutoKeyRef.current === autoKey) return;
    lastInitialAutoKeyRef.current = autoKey;
    void performSearch(`${settings.shopName} ${settings.address}`);
  }, [settings.shopLocation, settings.shopName, settings.address, draftPin, placesLib, performSearch]);

  async function handleMapClick(lat: number, lng: number) {
    const area = await reverseGeocodeArea(geocodingLib, lat, lng);
    setDraftPin({
      name: settings.shopName,
      formattedAddress: area,
      lat,
      lng,
      googleMapsUri: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    });
    setStatusMessage('Pin moved on map. Click "Save Shop Pin" below to publish.');
  }

  async function handleSaveLocation() {
    if (!draftPin) return;
    setSaving(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/settings/location', {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...draftPin,
          updateShowroomAddress,
        }),
      });
      if (res.status === 401) {
        onSessionExpired?.();
        throw new Error('Staff session expired. Please sign in again.');
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save shop location.');
      onSaved(data as ShopSettings);
      setStatusMessage('Verified Google Maps shop location published live to website & apps!');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to save location.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-white border border-[#e8dfd3] p-6 space-y-5">
      <div>
        <h2 className="font-display text-2xl text-[#832729]">
          Find &amp; Pin Shop Location on Google Maps
        </h2>
        <p className="text-xs text-[#6d5c5a] mt-0.5">
          Search Google Maps for your Araria showroom or click anywhere on the map to place the exact
          storefront pin for customer navigation.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#6d5c5a] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void performSearch(query);
              }
            }}
            placeholder="Search shop name or landmark (e.g. Ajay Jewellers Kali Mandir Chowk Araria)"
            className="w-full pl-9 pr-3 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm text-[#2b1d1d]"
          />
        </div>
        <button
          type="button"
          onClick={() => void performSearch(query)}
          disabled={searching || !placesLib}
          className="px-5 py-2.5 bg-[#832729] hover:bg-[#5d1a1c] disabled:opacity-50 text-white text-xs uppercase tracking-widest whitespace-nowrap shrink-0 cursor-pointer"
        >
          {searching ? 'Searching Maps...' : 'Find on Google Map'}
        </button>
      </div>

      {results.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-2.5">
          {results.map((item, idx) => {
            const active =
              draftPin &&
              Math.abs(draftPin.lat - item.lat) < 0.00001 &&
              Math.abs(draftPin.lng - item.lng) < 0.00001;
            return (
              <button
                key={`${item.placeId || idx}-${item.lat}`}
                type="button"
                onClick={() => setDraftPin(item)}
                className={`text-left p-3 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#f7efe2] border-[#832729]'
                    : 'bg-[#faf6f0] border-[#e8dfd3] hover:border-[#b88635]'
                }`}
              >
                <p className="text-xs font-semibold text-[#832729] truncate">{item.name}</p>
                <p className="text-xs text-[#6d5c5a] mt-0.5 line-clamp-2">
                  {item.formattedAddress}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {hasMapsKey && apiStatus !== APILoadingStatus.FAILED && apiStatus !== APILoadingStatus.AUTH_FAILURE && draftPin ? (
        <div className="space-y-3">
          <div className="w-full h-[320px] border border-[#e8dfd3] overflow-hidden">
            <Map
              mapId="DEMO_MAP_ID"
              defaultCenter={{ lat: draftPin.lat, lng: draftPin.lng }}
              defaultZoom={17}
              gestureHandling="greedy"
              internalUsageAttributionIds={[GMP_ATTRIBUTION_ID]}
              onClick={(ev) => {
                const ll = ev.detail?.latLng;
                if (ll) void handleMapClick(ll.lat, ll.lng);
              }}
              className="w-full h-full"
            >
              <PickerMapFollower center={{ lat: draftPin.lat, lng: draftPin.lng }} />
              <AdvancedMarker
                position={{ lat: draftPin.lat, lng: draftPin.lng }}
                title={draftPin.name}
              >
                <Pin background="#832729" borderColor="#eed7a1" glyphColor="#eed7a1" scale={1.25} />
              </AdvancedMarker>
            </Map>
          </div>
          <div className="bg-[#faf6f0] border border-[#dcc7a1] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#832729] truncate">{draftPin.name}</p>
              <p className="text-xs text-[#2b1d1d] truncate">{draftPin.formattedAddress}</p>
              <p className="text-[11px] font-mono text-[#6d5c5a] tabular-nums mt-0.5">
                {draftPin.lat.toFixed(6)}, {draftPin.lng.toFixed(6)} · Click map to fine-tune pin
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleSaveLocation()}
              disabled={saving}
              className="px-5 py-2.5 bg-[#b88635] hover:bg-[#956a25] disabled:opacity-50 text-white text-xs uppercase tracking-widest whitespace-nowrap shrink-0 cursor-pointer"
            >
              {saving ? 'Saving Pin...' : 'Save Shop Pin'}
            </button>
          </div>
          <label className="flex items-center gap-2 text-xs text-[#6d5c5a] cursor-pointer">
            <input
              type="checkbox"
              checked={updateShowroomAddress}
              onChange={(e) => setUpdateShowroomAddress(e.target.checked)}
              className="accent-[#832729]"
            />
            <span>Also overwrite printed Showroom Address field with this Google Maps address</span>
          </label>
        </div>
      ) : (
        <div className="p-5 bg-[#faf6f0] border border-[#e8dfd3] text-xs text-[#6d5c5a]">
          Click &ldquo;Find on Google Map&rdquo; above to search your showroom on Google Maps and
          drop your exact pin.
        </div>
      )}

      {statusMessage && (
        <p className="text-xs text-[#832729] bg-[#f7efe2] border border-[#dcc7a1] px-3 py-2">
          {statusMessage}
        </p>
      )}
    </div>
  );
}
