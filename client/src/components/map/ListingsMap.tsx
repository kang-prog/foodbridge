import { useEffect } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import type { Listing } from '../../types';
import { FOOD_TYPE_LABELS, formatTimeLeft } from '../../utils/format';
import { useNow } from '../../hooks/useNow';

function createPinIcon(color: string, label: string, size = 34) {
  return L.divIcon({
    className: '',
    html: `<div class="fb-pin" style="background:${color};width:${size}px;height:${size}px;">${label}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function RecenterMap({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom(), { animate: true });
  }, [center[0], center[1], map]);
  return null;
}

export function ListingsMap({
  center,
  listings,
  onClaim,
  claimingId,
  canClaim,
}: {
  center: [number, number];
  listings: Listing[];
  onClaim?: (id: string) => void;
  claimingId?: string | null;
  canClaim?: boolean;
}) {
  const now = useNow(10000);
  const originIcon = createPinIcon('#1c1917', 'HQ', 36);

  return (
    <div className="h-[440px] w-full overflow-hidden rounded-2xl border border-stone-200 shadow-card lg:h-[600px]">
      <MapContainer center={center} zoom={13} className="h-full w-full" scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <RecenterMap center={center} />

        <Marker position={center} icon={originIcon}>
          <Popup>
            <p className="text-xs font-bold text-stone-900">Your pickup hub</p>
          </Popup>
        </Marker>

        {listings.map((item) => {
          const timer = formatTimeLeft(item.pickupDeadline, now);
          const pinColor = timer.isUrgent ? '#ea580c' : '#16a34a';
          const pin = createPinIcon(pinColor, `${item.estimatedMeals}`, 36);

          return (
            <Marker key={item.id} position={[item.latitude, item.longitude]} icon={pin}>
              <Popup minWidth={210}>
                <div className="space-y-1.5">
                  <p className="text-sm font-bold text-stone-900">{item.title}</p>
                  <p className="text-xs text-stone-600">{item.restaurantName}</p>
                  <p className="text-xs text-stone-600">
                    {FOOD_TYPE_LABELS[item.foodType]} · {item.estimatedMeals} meals ·{' '}
                    {item.quantityKg} kg
                  </p>
                  <p
                    className={`text-xs font-semibold tabular-nums ${
                      timer.isUrgent ? 'text-harvest-700' : 'text-brand-700'
                    }`}
                  >
                    {timer.label}
                    {item.distanceKm !== undefined ? ` · ${item.distanceKm} km` : ''}
                  </p>
                  {onClaim && item.status === 'AVAILABLE' && !timer.isExpired && (
                    <button
                      type="button"
                      disabled={!canClaim || claimingId === item.id}
                      onClick={() => onClaim(item.id)}
                      className="mt-2 w-full rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-stone-300"
                    >
                      {claimingId === item.id ? 'Claiming...' : 'Claim pickup'}
                    </button>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}

function ClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
}

export function LocationPicker({
  latitude,
  longitude,
  onChange,
}: {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
}) {
  const pinIcon = createPinIcon('#ea580c', '●', 28);

  return (
    <div className="space-y-1.5">
      <div className="h-56 w-full overflow-hidden rounded-xl border border-stone-300">
        <MapContainer
          center={[latitude, longitude]}
          zoom={12}
          className="h-full w-full"
          scrollWheelZoom={false}
        >
          <TileLayer
            attribution='&copy; OpenStreetMap'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <RecenterMap center={[latitude, longitude]} />
          <ClickHandler onPick={onChange} />
          <Marker position={[latitude, longitude]} icon={pinIcon} />
        </MapContainer>
      </div>
      <p className="text-xs text-stone-500 tabular-nums">
        Click the map to adjust the pickup pin ({latitude.toFixed(4)}, {longitude.toFixed(4)})
      </p>
    </div>
  );
}
