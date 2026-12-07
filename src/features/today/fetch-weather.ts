import { z } from "zod";

const LOCATION_TIMEOUT_MS = 4_000;

const openMeteoResponseSchema = z.object({
  current: z.object({
    temperature_2m: z.number().finite(),
  }),
});

export type WeatherLookupResult =
  | { ok: true; tempF: number }
  | {
      ok: false;
      reason: "unsupported" | "denied" | "timeout" | "unavailable";
      message: string;
    };

function getCurrentPosition(timeoutMs: number): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      reject(new Error("UNSUPPORTED"));
      return;
    }

    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: timeoutMs,
      maximumAge: 300_000,
    });
  });
}

function isGeoError(
  error: unknown,
): error is { code: number; PERMISSION_DENIED: number; TIMEOUT: number } {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "number"
  );
}

export async function fetchLocalTemperatureF(): Promise<WeatherLookupResult> {
  let coords: GeolocationCoordinates;
  try {
    const position = await getCurrentPosition(LOCATION_TIMEOUT_MS);
    coords = position.coords;
  } catch (error) {
    if (error instanceof Error && error.message === "UNSUPPORTED") {
      return {
        ok: false,
        reason: "unsupported",
        message: "Location is not available in this browser. Type °F above.",
      };
    }

    if (isGeoError(error)) {
      if (error.code === 1) {
        return {
          ok: false,
          reason: "denied",
          message: "Location access was denied. Type °F above instead.",
        };
      }
      if (error.code === 3) {
        return {
          ok: false,
          reason: "timeout",
          message: "Location timed out after 4 seconds. Type °F above instead.",
        };
      }
    }

    return {
      ok: false,
      reason: "unavailable",
      message: "Could not read your location. Type °F above instead.",
    };
  }

  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", coords.latitude.toFixed(4));
  url.searchParams.set("longitude", coords.longitude.toFixed(4));
  url.searchParams.set("current", "temperature_2m");
  url.searchParams.set("temperature_unit", "fahrenheit");

  try {
    const response = await fetch(url.toString(), {
      signal: AbortSignal.timeout(LOCATION_TIMEOUT_MS),
    });

    if (!response.ok) {
      return {
        ok: false,
        reason: "unavailable",
        message: "Weather service is unavailable right now. Type °F above.",
      };
    }

    const raw: unknown = await response.json();
    const parsed = openMeteoResponseSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        reason: "unavailable",
        message: "Unexpected weather response. Type °F above instead.",
      };
    }

    return {
      ok: true,
      tempF: Math.round(parsed.data.current.temperature_2m),
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      return {
        ok: false,
        reason: "timeout",
        message: "Weather lookup timed out after 4 seconds. Type °F above.",
      };
    }

    return {
      ok: false,
      reason: "unavailable",
      message: "Weather lookup failed right now. Type °F above instead.",
    };
  }
}
