import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, Search } from 'lucide-react';

interface OpenStreetMapPickerProps {
  latitude: number;
  longitude: number;
  onLocationChange: (coords: { lat: number; lng: number; addressLabel?: string }) => void;
}

const DEFAULT_LAT = 12.9716;
const DEFAULT_LNG = 77.5946;

export const OpenStreetMapPicker: React.FC<OpenStreetMapPickerProps> = ({
  latitude,
  longitude,
  onLocationChange,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);

  const effectiveLat = latitude || DEFAULT_LAT;
  const effectiveLng = longitude || DEFAULT_LNG;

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
      marker.setLatLng([lat, lng]);
      let addressLabel: string | undefined;
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
        );
        if (res.ok) {
          const data = (await res.json()) as { display_name?: string };
          addressLabel = data.display_name;
        }
      } catch {
        // Reverse geocode optional
      }
      onLocationChange({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), addressLabel });
    });

    mapInstanceRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (mapInstanceRef.current && markerRef.current && latitude && longitude) {
      markerRef.current.setLatLng([latitude, longitude]);
      mapInstanceRef.current.panTo([latitude, longitude]);
    }
  }, [latitude, longitude]);

  const handleGeocodeSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery.trim())}&limit=1`
      );
      if (res.ok) {
        const results = (await res.json()) as Array<{ lat: string; lon: string; display_name: string }>;
        if (results[0]) {
          const lat = Number(parseFloat(results[0].lat).toFixed(6));
          const lng = Number(parseFloat(results[0].lon).toFixed(6));
          onLocationChange({ lat, lng, addressLabel: results[0].display_name });
        }
      }
    } finally {
      setSearching(false);
    }
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      onLocationChange({ lat, lng });
    });
  };

  return (
    <div className="space-y-3">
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
                  handleGeocodeSearch();
                }
              }}
              placeholder="Search neighborhood, street, or city on OpenStreetMap"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7]"
            />
          </div>
          <button
            type="button"
            disabled={searching}
            onClick={handleGeocodeSearch}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            {searching ? 'Locating...' : 'Find'}
          </button>
        </div>
        <button
          type="button"
          onClick={handleUseCurrentGps}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0284C7] bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0"
        >
          <LocateFixed className="w-3.5 h-3.5" />
          Use GPS
        </button>
      </div>
      <div
        ref={mapContainerRef}
        className="w-full h-56 rounded-xl border border-slate-200 overflow-hidden z-0"
      />
      <p className="text-xs text-slate-500 font-mono tabular-nums">
        Pinned OpenStreetMap coordinates: {effectiveLat.toFixed(5)}, {effectiveLng.toFixed(5)} · Click map to adjust pin
      </p>
    </div>
  );
};
