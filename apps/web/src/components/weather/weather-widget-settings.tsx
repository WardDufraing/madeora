"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import type { WidgetConfigs } from "@/dashboard/widgets";

type Config = WidgetConfigs["weather"];

interface PlaceChoice {
  readonly name: string;
  readonly latitude: number;
  readonly longitude: number;
}

async function findPlaces(query: string): Promise<readonly PlaceChoice[]> {
  const response = await fetch(`/api/v1/weather/places?q=${encodeURIComponent(query)}`, {
    credentials: "same-origin",
  });
  if (!response.ok) throw new Error("places_failed");
  const body = (await response.json()) as { places: readonly PlaceChoice[] };
  return body.places;
}

/**
 * The Weather widget's settings: search a place by name and pick one (a city, never an address),
 * and choose Celsius or Fahrenheit. Only the picked name and rounded coordinates are saved.
 */
export function WeatherWidgetSettings({
  config,
  onChange,
}: {
  readonly config: Config;
  readonly onChange: (config: Config) => void;
}) {
  const t = useTranslations("Dashboard");
  const [typed, setTyped] = useState("");
  const [submitted, setSubmitted] = useState("");
  const search = useQuery({
    queryKey: ["weather-places", submitted],
    queryFn: () => findPlaces(submitted),
    enabled: submitted.length >= 2,
    retry: false,
    staleTime: 60_000,
  });

  return (
    <div className="flex flex-col gap-3">
      <p className="text-body" data-testid="weather-current-place" role="status">
        {config.place ? t("weatherPlaceChosen", { place: config.place.name }) : t("weatherChoose")}
      </p>
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(typed.trim());
        }}
      >
        <div className="min-w-0 flex-1">
          <TextField
            label={t("weatherSearch")}
            description={t("weatherSearchHelp")}
            maxLength={60}
            value={typed}
            onChange={(event) => {
              setTyped(event.currentTarget.value);
            }}
            data-testid="weather-search"
          />
        </div>
        <Button type="submit" variant="secondary" disabled={typed.trim().length < 2}>
          {t("weatherSearchButton")}
        </Button>
      </form>
      {search.isFetching ? (
        <p className="text-helper text-fg-muted" role="status">
          {t("weatherSearching")}
        </p>
      ) : search.error ? (
        <FormAlert tone="error" announce>
          {t("weatherSearchFailed")}
        </FormAlert>
      ) : search.data && search.data.length === 0 ? (
        <p className="text-helper text-fg-muted" role="status">
          {t("weatherNoPlaces")}
        </p>
      ) : search.data ? (
        <ul className="flex flex-col gap-1" data-testid="weather-places">
          {search.data.map((place) => (
            <li key={`${place.name}|${String(place.latitude)},${String(place.longitude)}`}>
              <Button
                variant="secondary"
                onClick={() => {
                  onChange({ ...config, place });
                }}
              >
                {place.name}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <SelectField
        label={t("weatherUnit")}
        value={config.unit}
        options={[
          { value: "celsius", label: t("weatherUnitCelsius") },
          { value: "fahrenheit", label: t("weatherUnitFahrenheit") },
        ]}
        onChange={(event) => {
          onChange({
            ...config,
            unit: event.currentTarget.value === "fahrenheit" ? "fahrenheit" : "celsius",
          });
        }}
        data-testid="weather-unit"
      />
    </div>
  );
}
