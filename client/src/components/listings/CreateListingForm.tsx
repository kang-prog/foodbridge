import { useState, type FormEvent } from 'react';
import { ImagePlus, Loader2 } from 'lucide-react';
import type { FoodType } from '../../types';
import { DEFAULT_CENTER, FOOD_TYPE_LABELS } from '../../utils/format';
import { LocationPicker } from '../map/ListingsMap';

function defaultDeadlineValue() {
  const date = new Date(Date.now() + 3 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function CreateListingForm({
  defaultAddress,
  defaultLat,
  defaultLng,
  submitting,
  error,
  onSubmit,
}: {
  defaultAddress: string;
  defaultLat: number | null;
  defaultLng: number | null;
  submitting: boolean;
  error: string | null;
  onSubmit: (formData: FormData) => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [foodType, setFoodType] = useState<FoodType>('COOKED_MEALS');
  const [quantityKg, setQuantityKg] = useState('10');
  const [estimatedMeals, setEstimatedMeals] = useState('30');
  const [pickupAddress, setPickupAddress] = useState(defaultAddress);
  const [pickupDeadline, setPickupDeadline] = useState(defaultDeadlineValue);
  const [latitude, setLatitude] = useState(defaultLat ?? DEFAULT_CENTER[0]);
  const [longitude, setLongitude] = useState(defaultLng ?? DEFAULT_CENTER[1]);
  const [photo, setPhoto] = useState<File | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('title', title);
    if (description.trim()) formData.append('description', description.trim());
    formData.append('foodType', foodType);
    formData.append('quantityKg', quantityKg);
    formData.append('estimatedMeals', estimatedMeals);
    formData.append('pickupAddress', pickupAddress);
    formData.append('latitude', String(latitude));
    formData.append('longitude', String(longitude));
    formData.append('pickupDeadline', new Date(pickupDeadline).toISOString());
    if (photo) formData.append('photo', photo);
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          {error}
        </div>
      )}

      <div>
        <label htmlFor="listing-title" className="block text-sm font-semibold text-stone-800">
          Listing title
        </label>
        <input
          id="listing-title"
          required
          minLength={3}
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Fresh Veg Biryani & Raita Trays"
          className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-200"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="listing-type" className="block text-sm font-semibold text-stone-800">
            Food type
          </label>
          <select
            id="listing-type"
            value={foodType}
            onChange={(e) => setFoodType(e.target.value as FoodType)}
            className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-200"
          >
            {Object.entries(FOOD_TYPE_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="listing-kg" className="block text-sm font-semibold text-stone-800">
            Weight (kg)
          </label>
          <input
            id="listing-kg"
            type="number"
            min="0.5"
            step="0.5"
            required
            value={quantityKg}
            onChange={(e) => setQuantityKg(e.target.value)}
            className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-200"
          />
        </div>

        <div>
          <label htmlFor="listing-meals" className="block text-sm font-semibold text-stone-800">
            Est. meals
          </label>
          <input
            id="listing-meals"
            type="number"
            min="1"
            step="1"
            required
            value={estimatedMeals}
            onChange={(e) => setEstimatedMeals(e.target.value)}
            className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-200"
          />
        </div>
      </div>

      <div>
        <label htmlFor="listing-desc" className="block text-sm font-semibold text-stone-800">
          Notes for pickup <span className="font-normal text-stone-500">(optional)</span>
        </label>
        <textarea
          id="listing-desc"
          rows={2}
          maxLength={1000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Packaging details, allergens, storage temperature..."
          className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-200"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="listing-deadline" className="block text-sm font-semibold text-stone-800">
            Pickup deadline
          </label>
          <input
            id="listing-deadline"
            type="datetime-local"
            required
            value={pickupDeadline}
            onChange={(e) => setPickupDeadline(e.target.value)}
            className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-200"
          />
        </div>

        <div>
          <label htmlFor="listing-photo" className="block text-sm font-semibold text-stone-800">
            Photo <span className="font-normal text-stone-500">(JPEG/PNG/WebP, max 3 MB)</span>
          </label>
          <label
            htmlFor="listing-photo"
            className="mt-1 flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-600 hover:border-brand-500 hover:bg-brand-50/40"
          >
            <ImagePlus className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
            <span className="truncate">{photo ? photo.name : 'Choose food photo...'}</span>
            <input
              id="listing-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>
      </div>

      <div>
        <label htmlFor="listing-address" className="block text-sm font-semibold text-stone-800">
          Pickup address
        </label>
        <input
          id="listing-address"
          required
          minLength={4}
          value={pickupAddress}
          onChange={(e) => setPickupAddress(e.target.value)}
          className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-200"
        />
      </div>

      <LocationPicker
        latitude={latitude}
        longitude={longitude}
        onChange={(lat, lng) => {
          setLatitude(lat);
          setLongitude(lng);
        }}
      />

      <button
        type="submit"
        disabled={submitting}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-brand-700 disabled:bg-stone-300"
      >
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        {submitting ? 'Publishing & alerting nearby NGOs...' : 'Publish surplus listing'}
      </button>
    </form>
  );
}
