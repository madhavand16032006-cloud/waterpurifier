import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, MapPin, Search } from 'lucide-react';

export interface ParsedOsmAddress {
  line1: string;
  city: string;
  state: string;
  postalCode: string;
  fullLabel: string;
}

export interface LocationSelection {
  lat: number;
  lng: number;
  addressLabel?: string;
  parsed?: ParsedOsmAddress;
}

interface OpenStreetMapPickerProps {
  latitude: number;
  longitude: number;
  onLocationChange: (coords: LocationSelection) => void;
}

interface NominatimAddress {
  house_number?: string;
  road?: string;
  pedestrian?: string;
  residential?: string;
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  city_district?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  county?: string;
  state_district?: string;
  state?: string;
  postcode?: string;
}

interface NominatimResult {
  place_id?: number;
  lat: string;
  lon: string;
  display_name: string;
  address?: NominatimAddress;
}

const DEFAULT_LAT = 12.9716;
const DEFAULT_LNG = 77.5946;

function parseNominatimAddress(
  displayName: string,
  addr?: NominatimAddress
): ParsedOsmAddress {
  const streetParts = [
    addr?.house_number,
    addr?.road || addr?.pedestrian || addr?.residential,
    addr?.neighbourhood || addr?.suburb || addr?.quarter,
  ]
    .map((p) => (p || '').trim())
    .filter(Boolean);

  const fallbackParts = displayName
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const line1 = (
    streetParts.length > 0
      ? streetParts.join(', ')
      : fallbackParts.slice(0, 2).join(', ')
  ).slice(0, 180);

  const city = (
    addr?.city ||
    addr?.town ||
    addr?.village ||
    addr?.municipality ||
    addr?.city_district ||
    addr?.county ||
    addr?.state_district ||
    ''
  )
    .trim()
    .slice(0, 80);

  const state = (addr?.state || '').trim().slice(0, 80);
  const postalCode = (addr?.postcode || '').trim().slice(0, 20);

  return {
    line1,
    city,
    state,
    postalCode,
    fullLabel: displayName,
  };
}

async function reverseGeocodeOsm(
  lat: number,
  lng: number
): Promise<{ addressLabel?: string; parsed?: ParsedOsmAddress }> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&accept-language=en&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lng)}`
    );
    if (!res.ok) return {};
    const data = (await res.json()) as {
      display_name?: string;
      address?: NominatimAddress;
    };
    if (!data.display_name) return {};
    return {
      addressLabel: data.display_name,
      parsed: parseNominatimAddress(data.display_name, data.address),
    };
  } catch {
    return {};
  }
}

export const OpenStreetMapPicker: React.FC<OpenStreetMapPickerProps> = ({
  latitude,
  longitude,
  onLocationChange,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const onLocationChangeRef = useRef(onLocationChange);
  onLocationChangeRef.current = onLocationChange;

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<NominatimResult[]>([]);
  const [detectedLabel, setDetectedLabel] = useState<string | null>(null);

  const effectiveLat = Number.isFinite(latitude) && latitude !== 0 ? latitude : DEFAULT_LAT;
  const effectiveLng = Number.isFinite(longitude) && longitude !== 0 ? longitude : DEFAULT_LNG;

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current).setView([effectiveLat, effectiveLng], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.circleMarker([effectiveLat, effectiveLng], {
      radius: 9,
      fillColor: '#0284C7',
      color: '#0B1F3A',
      weight: 3,
      opacity: 1,
      fillOpacity: 0.9,
    }).addTo(map);

    map.on('click', async (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      const roundedLat = Number(lat.toFixed(6));
      const roundedLng = Number(lng.toFixed(6));
      marker.setLatLng([roundedLat, roundedLng]);
      setErrorMessage(null);
      setStatusMessage('Looking up street address...');
      const geo = await reverseGeocodeOsm(roundedLat, roundedLng);
      setStatusMessage(null);
      if (geo.addressLabel) {
        setDetectedLabel(geo.addressLabel);
      }
      onLocationChangeRef.current({
        lat: roundedLat,
        lng: roundedLng,
        addressLabel: geo.addressLabel,
        parsed: geo.parsed,
      });
    });

    mapInstanceRef.current = map;
    markerRef.current = marker;

    // Ensure Leaflet recalculates tile container dimensions after drawer/tab transitions
    const initTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 180);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && mapContainerRef.current) {
      observer = new ResizeObserver(() => {
        map.invalidateSize();
      });
      observer.observe(mapContainerRef.current);
    }

    return () => {
      window.clearTimeout(initTimer);
      observer?.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (
      mapInstanceRef.current &&
      markerRef.current &&
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      latitude !== 0 &&
      longitude !== 0
    ) {
      markerRef.current.setLatLng([latitude, longitude]);
      mapInstanceRef.current.setView([latitude, longitude], Math.max(mapInstanceRef.current.getZoom(), 14), {
        animate: true,
      });
    }
  }, [latitude, longitude]);

  const selectSearchResult = (item: NominatimResult) => {
    const lat = Number(parseFloat(item.lat).toFixed(6));
    const lng = Number(parseFloat(item.lon).toFixed(6));
    const parsed = parseNominatimAddress(item.display_name, item.address);
    setDetectedLabel(item.display_name);
    setSearchResults([]);
    setErrorMessage(null);
    if (mapInstanceRef.current && markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
      mapInstanceRef.current.setView([lat, lng], 16, { animate: true });
    }
    onLocationChangeRef.current({
      lat,
      lng,
      addressLabel: item.display_name,
      parsed,
    });
  };

  const handleGeocodeSearch = async () => {
    const q = searchQuery.trim();
    if (!q) {
      setErrorMessage('Enter an area, street, landmark, or PIN code to search.');
      return;
    }
    setSearching(true);
    setErrorMessage(null);
    setStatusMessage('Searching OpenStreetMap...');
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&accept-language=en&q=${encodeURIComponent(
          q
        )}&limit=5`
      );
      if (!res.ok) {
        setErrorMessage('Map search service is temporarily unavailable. Tap directly on the map to place your pin.');
        return;
      }
      const results = (await res.json()) as NominatimResult[];
      if (!results || results.length === 0) {
        setSearchResults([]);
        setErrorMessage(`No places found for "${q}". Try adding your city or tap directly on the map.`);
        return;
      }
      selectSearchResult(results[0]);
      if (results.length > 1) {
        setSearchResults(results);
      }
    } catch {
      setErrorMessage('Unable to reach OpenStreetMap search. Check your connection or tap the map directly.');
    } finally {
      setSearching(false);
      setStatusMessage(null);
    }
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setErrorMessage('GPS geolocation is not supported by this browser. Search or click the map directly.');
      return;
    }
    setLocatingGps(true);
    setErrorMessage(null);
    setStatusMessage('Detecting your GPS location...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        if (mapInstanceRef.current && markerRef.current) {
          markerRef.current.setLatLng([lat, lng]);
          mapInstanceRef.current.setView([lat, lng], 16, { animate: true });
        }
        setStatusMessage('Resolving street address from GPS...');
        const geo = await reverseGeocodeOsm(lat, lng);
        setLocatingGps(false);
        setStatusMessage(null);
        if (geo.addressLabel) {
          setDetectedLabel(geo.addressLabel);
        }
        onLocationChangeRef.current({
          lat,
          lng,
          addressLabel: geo.addressLabel,
          parsed: geo.parsed,
        });
      },
      (err) => {
        setLocatingGps(false);
        setStatusMessage(null);
        if (err.code === err.PERMISSION_DENIED) {
          setErrorMessage('Location permission denied. Enable browser location or search/click on the map.');
        } else {
          setErrorMessage('Unable to get current GPS fix. Search your area or click directly on the map.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleGeocodeSearch();
                }
              }}
              placeholder="Search street, locality, city, or PIN code"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7]"
            />
          </div>
          <button
            type="button"
            disabled={searching}
            onClick={() => void handleGeocodeSearch()}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {searching ? 'Locating...' : 'Find'}
          </button>
        </div>
        <button
          type="button"
          disabled={locatingGps}
          onClick={handleUseCurrentGps}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0284C7] bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          <LocateFixed className="w-3.5 h-3.5" />
          {locatingGps ? 'Locating...' : 'Use GPS'}
        </button>
      </div>

      {searchResults.length > 1 && (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-36 overflow-y-auto shadow-xs">
          {searchResults.map((item, idx) => (
            <button
              key={`${item.place_id || idx}-${item.lat}`}
              type="button"
              onClick={() => selectSearchResult(item)}
              className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-sky-50 flex items-start gap-2"
            >
              <MapPin className="w-3.5 h-3.5 text-[#0284C7] shrink-0 mt-0.5" />
              <span className="line-clamp-2">{item.display_name}</span>
            </button>
          ))}
        </div>
      )}

      {errorMessage && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {errorMessage}
        </p>
      )}

      {statusMessage && !errorMessage && (
        <p className="text-xs text-[#0284C7] bg-sky-50 border border-sky-200 rounded-lg px-3 py-1.5">
          {statusMessage}
        </p>
      )}

      <div
        ref={mapContainerRef}
        className="w-full h-56 rounded-xl border border-slate-200 overflow-hidden z-0"
      />

      {detectedLabel && (
        <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 leading-snug">
          <span className="font-semibold text-[#0A1D37]">Selected location:</span> {detectedLabel}
        </p>
      )}

      <p className="text-xs text-slate-500 font-mono tabular-nums">
        Pinned OpenStreetMap coordinates: {effectiveLat.toFixed(5)}, {effectiveLng.toFixed(5)} · Click map to adjust pin
      </p>
    </div>
  );
};
