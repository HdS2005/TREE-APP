import { useCallback, useState } from "react";

export type GeoState =
  | { status: "idle" }
  | { status: "locating" }
  | { status: "ready"; lat: number; lng: number; accuracy: number }
  | { status: "error"; message: string };

const ERROR_TEXT: Record<number, string> = {
  1: "Location permission was blocked. Allow location for this site in your browser settings, then try again.",
  2: "Your device couldn't work out its position. Move to an open area and try again.",
  3: "Finding your location took too long. Try again.",
};

/**
 * Asks the browser for the device's GPS position.
 * It never blocks posting: if this fails, the user can still post (it just won't earn XP).
 */
export function useGeolocation() {
  const [state, setState] = useState<GeoState>({ status: "idle" });

  const request = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setState({ status: "error", message: "This browser doesn't support location." });
      return;
    }
    // Browsers only allow geolocation on HTTPS pages (and on localhost)
    if (!window.isSecureContext) {
      setState({ status: "error", message: "Location only works on a secure (https) page." });
      return;
    }

    setState({ status: "locating" });
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        setState({
          status: "ready",
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        }),
      (err) => setState({ status: "error", message: ERROR_TEXT[err.code] || "Couldn't get your location." }),
      // high accuracy = use GPS if the device has it; maximumAge 0 = never reuse an old position
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }, []);

  return { state, request };
}
