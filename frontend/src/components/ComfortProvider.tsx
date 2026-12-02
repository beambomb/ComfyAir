"use client";

import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  type Dispatch,
  type ReactNode,
} from "react";
import {
  AC_POWER_OPTIONS,
  DEFAULT_MODE,
  ENERGY,
  HUMIDITY,
  OUTDOOR,
  clampOutdoor,
  localRecommendation,
  snapHumidity,
  type Mode,
  type Recommendation,
} from "@/lib/comfort";
import { CITIES, DEFAULT_CITY, findCity, type CityInfo } from "@/lib/cities";
import {
  WS_TELEMETRY_URL,
  fetchBackendWeather,
  fetchHealth,
  fetchMe,
  fetchPrediction,
  fetchPreferences,
  fetchWeatherCities,
  refreshAuthToken,
  type HealthInfo,
  type UserProfile,
} from "@/lib/api";

export type ApiLink = "unknown" | "online" | "offline";

export const AUTH_STORAGE_KEY = "comfyair_auth";
export const THEME_STORAGE_KEY = "comfyair_theme";

export type ThemeMode = "auto" | "light" | "dark";

export type WeatherState =
  | { status: "loading" }
  | {
      status: "live";
      city: string;
      temp: number;
      humidity: number;
      weatherCode: number;
      isDay: boolean;
      sunrise: string;
      sunset: string;
      observedAt: string;
    }
  | { status: "sample" };

export type Controls = {
  outdoorTemp: number;
  humidity: number;
  simulatedMinutes: number | null;
  mode: Mode;
  power: boolean;
  acPowerKw: number;
  tariffPerKwh: number;
  hoursPerNight: number;
  touched: boolean;
};

export type AuthState = {
  status: "guest" | "authenticated";
  ready: boolean;
  user: UserProfile | null;
  accessToken: string | null;
  refreshToken: string | null;
};

export type ComfortState = {
  city: string;
  cities: readonly CityInfo[];
  weather: WeatherState;
  controls: Controls;
  recommendation: Recommendation;
  apiLink: ApiLink;
  predicting: boolean;
  savedPrefs: { acPowerKw: number; tariffPerKwh: number; city: string };
  health: HealthInfo | null;
  backendOffline: boolean;
  themeMode: ThemeMode;
  auth: AuthState;
  wsConnected: boolean;
  feedbackVersion: number;
};

export type ComfortAction =
  | { type: "city/set"; city: string }
  | { type: "cities/set"; cities: CityInfo[] }
  | { type: "weather/loading" }
  | {
      type: "weather/live";
      city: string;
      temp: number;
      humidity: number;
      weatherCode: number;
      isDay: boolean;
      sunrise: string;
      sunset: string;
      observedAt: string;
    }
  | { type: "weather/sample" }
  | { type: "weather/reset" }
  | { type: "temp/step"; delta: 1 | -1 }
  | { type: "temp/set"; value: number }
  | { type: "humidity/step"; delta: 5 | -5 }
  | { type: "humidity/set"; value: number }
  | { type: "time/set"; minutes: number | null }
  | { type: "theme/set"; mode: ThemeMode }
  | { type: "theme/cycle" }
  | { type: "mode/set"; mode: Mode }
  | { type: "power/toggle" }
  | { type: "acPower/set"; value: number }
  | { type: "tariff/set"; value: number }
  | { type: "hours/set"; value: number }
  | { type: "auth/login"; user: UserProfile; accessToken: string; refreshToken: string }
  | { type: "auth/logout" }
  | { type: "auth/ready" }
  | { type: "ws/set"; connected: boolean }
  | { type: "feedback/bump" }
  | { type: "prediction/pending" }
  | { type: "recommendation/set"; recommendation: Recommendation; apiLink: ApiLink }
  | { type: "prefs/synced"; acPowerKw?: number; tariffPerKwh?: number; city?: string }
  | { type: "health/set"; health: HealthInfo | null; offline: boolean };

const initialState: ComfortState = {
  city: DEFAULT_CITY,
  cities: CITIES,
  weather: { status: "loading" },
  controls: {
    outdoorTemp: OUTDOOR.sample,
    humidity: HUMIDITY.sample,
    simulatedMinutes: null,
    mode: DEFAULT_MODE,
    power: true,
    acPowerKw: ENERGY.acPowerKw,
    tariffPerKwh: ENERGY.tariffPerKwh,
    hoursPerNight: ENERGY.hoursPerNight,
    touched: false,
  },
  recommendation: localRecommendation(OUTDOOR.sample, DEFAULT_MODE, HUMIDITY.sample),
  apiLink: "unknown",
  predicting: false,
  savedPrefs: {
    acPowerKw: ENERGY.acPowerKw,
    tariffPerKwh: ENERGY.tariffPerKwh,
    city: DEFAULT_CITY,
  },
  health: null,
  backendOffline: false,
  themeMode: "auto",
  auth: {
    status: "guest",
    ready: false,
    user: null,
    accessToken: null,
    refreshToken: null,
  },
  wsConnected: false,
  feedbackVersion: 0,
};

function clampTo(value: number, bounds: { min: number; max: number }): number {
  return Math.min(bounds.max, Math.max(bounds.min, value));
}

export function pkToKw(pk: number): number {
  const match = AC_POWER_OPTIONS.find((o) => Math.abs(o.pk - pk) < 0.05);
  return match ? match.kw : Math.round(pk * 0.8 * 100) / 100;
}

export function kwToPk(kw: number): number {
  const match = AC_POWER_OPTIONS.find((o) => Math.abs(o.kw - kw) < 0.05);
  return match ? match.pk : Math.round((kw / 0.8) * 100) / 100;
}

function reducer(state: ComfortState, action: ComfortAction): ComfortState {
  const { controls } = state;
  switch (action.type) {
    case "city/set":
      if (action.city === state.city && state.weather.status !== "sample") {
        return state;
      }
      return {
        ...state,
        city: action.city,
        weather: { status: "loading" },
        controls: { ...controls, simulatedMinutes: null, touched: false },
      };
    case "cities/set":
      return { ...state, cities: action.cities };
    case "weather/loading":
      return { ...state, weather: { status: "loading" } };
    case "weather/live": {
      const weather: WeatherState = {
        status: "live",
        city: action.city,
        temp: action.temp,
        humidity: action.humidity,
        weatherCode: action.weatherCode,
        isDay: action.isDay,
        sunrise: action.sunrise,
        sunset: action.sunset,
        observedAt: action.observedAt,
      };
      if (controls.touched) return { ...state, weather };
      return {
        ...state,
        weather,
        controls: {
          ...controls,
          outdoorTemp: clampOutdoor(action.temp),
          humidity: snapHumidity(action.humidity),
        },
      };
    }
    case "weather/sample":
      return { ...state, weather: { status: "sample" } };
    case "weather/reset":
      if (state.weather.status === "live") {
        return {
          ...state,
          controls: {
            ...controls,
            outdoorTemp: clampOutdoor(state.weather.temp),
            humidity: snapHumidity(state.weather.humidity),
            simulatedMinutes: null,
            touched: false,
          },
        };
      }
      return {
        ...state,
        controls: {
          ...controls,
          outdoorTemp: OUTDOOR.sample,
          humidity: HUMIDITY.sample,
          simulatedMinutes: null,
          touched: false,
        },
      };
    case "temp/step":
      return {
        ...state,
        controls: {
          ...controls,
          outdoorTemp: clampTo(controls.outdoorTemp + action.delta, OUTDOOR),
          touched: true,
        },
      };
    case "temp/set":
      return {
        ...state,
        controls: {
          ...controls,
          outdoorTemp: clampOutdoor(action.value),
          touched: true,
        },
      };
    case "humidity/step":
      return {
        ...state,
        controls: {
          ...controls,
          humidity: clampTo(controls.humidity + action.delta, HUMIDITY),
          touched: true,
        },
      };
    case "humidity/set":
      return {
        ...state,
        controls: {
          ...controls,
          humidity: snapHumidity(action.value),
          touched: true,
        },
      };
    case "time/set":
      return {
        ...state,
        controls: {
          ...controls,
          simulatedMinutes: action.minutes,
          touched:
            action.minutes !== null ||
            (state.weather.status === "live"
              ? controls.outdoorTemp !== clampOutdoor(state.weather.temp) ||
                controls.humidity !== snapHumidity(state.weather.humidity)
              : false),
        },
      };
    case "theme/set":
      return { ...state, themeMode: action.mode };
    case "theme/cycle": {
      const next: ThemeMode =
        state.themeMode === "auto" ? "light" : state.themeMode === "light" ? "dark" : "auto";
      return { ...state, themeMode: next };
    }
    case "mode/set":
      return { ...state, controls: { ...controls, mode: action.mode } };
    case "power/toggle":
      return { ...state, controls: { ...controls, power: !controls.power } };
    case "acPower/set":
      return { ...state, controls: { ...controls, acPowerKw: action.value } };
    case "tariff/set":
      return { ...state, controls: { ...controls, tariffPerKwh: action.value } };
    case "hours/set":
      return { ...state, controls: { ...controls, hoursPerNight: action.value } };
    case "auth/login":
      return {
        ...state,
        auth: {
          status: "authenticated",
          ready: true,
          user: action.user,
          accessToken: action.accessToken,
          refreshToken: action.refreshToken,
        },
        feedbackVersion: state.feedbackVersion + 1,
      };
    case "auth/logout":
      return {
        ...state,
        savedPrefs: {
          acPowerKw: ENERGY.acPowerKw,
          tariffPerKwh: ENERGY.tariffPerKwh,
          city: DEFAULT_CITY,
        },
        auth: {
          status: "guest",
          ready: true,
          user: null,
          accessToken: null,
          refreshToken: null,
        },
        feedbackVersion: state.feedbackVersion + 1,
      };
    case "auth/ready":
      return {
        ...state,
        auth: { ...state.auth, ready: true },
      };
    case "ws/set":
      return { ...state, wsConnected: action.connected };
    case "feedback/bump":
      return { ...state, feedbackVersion: state.feedbackVersion + 1 };
    case "prediction/pending":
      return { ...state, predicting: true };
    case "recommendation/set":
      return {
        ...state,
        predicting: false,
        recommendation: action.recommendation,
        apiLink: action.apiLink,
      };
    case "prefs/synced":
      return {
        ...state,
        savedPrefs: {
          acPowerKw: action.acPowerKw ?? state.savedPrefs.acPowerKw,
          tariffPerKwh: action.tariffPerKwh ?? state.savedPrefs.tariffPerKwh,
          city: action.city ?? state.savedPrefs.city,
        },
      };
    case "health/set":
      return {
        ...state,
        health: action.health,
        backendOffline: action.offline,
      };
  }
}

const StateContext = createContext<ComfortState | null>(null);
const DispatchContext = createContext<Dispatch<ComfortAction> | null>(null);

export function ComfortProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  useEffect(() => {
    const controller = new AbortController();
    fetchWeatherCities(controller.signal)
      .then((cities) => {
        if (!controller.signal.aborted && cities.length > 0) {
          dispatch({ type: "cities/set", cities });
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const cityInfo = findCity(state.city);

    fetchBackendWeather(cityInfo.name, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        dispatch({
          type: "weather/live",
          city: res.city,
          temp: res.temp,
          humidity: res.humidity,
          weatherCode: res.weather_code ?? 0,
          isDay: res.is_day ?? true,
          sunrise: res.sunrise ?? "05.30",
          sunset: res.sunset ?? "17.45",
          observedAt: res.observed_at,
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) dispatch({ type: "weather/sample" });
      });

    return () => controller.abort();
  }, [state.city]);

  useEffect(() => {
    let active = true;
    async function restoreAuth() {
      try {
        const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
        if (!raw) {
          if (active) dispatch({ type: "auth/ready" });
          return;
        }
        const parsed = JSON.parse(raw) as { accessToken?: string; refreshToken?: string };
        const access = parsed.accessToken;
        const refresh = parsed.refreshToken || "";
        if (!access && !refresh) {
          if (active) dispatch({ type: "auth/ready" });
          return;
        }

        const hydrateSession = async (
          user: UserProfile,
          accessToken: string,
          refreshToken: string,
        ) => {
          if (!active) return;
          dispatch({ type: "auth/login", user, accessToken, refreshToken });
          const pref = await fetchPreferences(accessToken).catch(() => null);
          if (!active || !pref) return;
          dispatch({ type: "acPower/set", value: pkToKw(pref.ac_power_pk) });
          dispatch({ type: "tariff/set", value: pref.electricity_rate_per_kwh });
          if (pref.preferred_city) dispatch({ type: "city/set", city: pref.preferred_city });
          dispatch({
            type: "prefs/synced",
            acPowerKw: pkToKw(pref.ac_power_pk),
            tariffPerKwh: pref.electricity_rate_per_kwh,
            city: pref.preferred_city || DEFAULT_CITY,
          });
        };

        try {
          if (!access) throw new Error("missing access token");
          const user = await fetchMe(access);
          await hydrateSession(user, access, refresh);
          return;
        } catch {
          if (!active) return;
          if (refresh) {
            try {
              const refreshed = await refreshAuthToken(refresh);
              if (!active) return;
              window.localStorage.setItem(
                AUTH_STORAGE_KEY,
                JSON.stringify({
                  accessToken: refreshed.access_token,
                  refreshToken: refreshed.refresh_token,
                }),
              );
              await hydrateSession(
                refreshed.user,
                refreshed.access_token,
                refreshed.refresh_token,
              );
              return;
            } catch {
              // Refresh failed, clear stored session below.
            }
          }
          window.localStorage.removeItem(AUTH_STORAGE_KEY);
          if (active) dispatch({ type: "auth/ready" });
        }
      } catch {
        if (active) dispatch({ type: "auth/ready" });
      }
    }
    void restoreAuth();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let socket: WebSocket | null = null;
    const controller = new AbortController();

    fetchHealth(controller.signal)
      .then((health) => {
        if (controller.signal.aborted) return;
        dispatch({ type: "health/set", health, offline: false });
        socket = new WebSocket(WS_TELEMETRY_URL);
        socket.onopen = () => dispatch({ type: "ws/set", connected: true });
        socket.onclose = () => dispatch({ type: "ws/set", connected: false });
        socket.onerror = () => dispatch({ type: "ws/set", connected: false });
        socket.onmessage = (event) => {
          try {
            const msg = JSON.parse(String(event.data)) as { type?: string };
            if (msg?.type === "feedback") {
              dispatch({ type: "feedback/bump" });
            }
          } catch {
            // Ignore non-JSON frames.
          }
        };
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        dispatch({ type: "health/set", health: null, offline: true });
        dispatch({ type: "ws/set", connected: false });
      });

    return () => {
      controller.abort();
      if (socket && socket.readyState <= WebSocket.OPEN) {
        socket.close();
      }
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      dispatch({ type: "prediction/pending" });
      fetchPrediction(
        {
          outdoor_temp: state.controls.outdoorTemp,
          humidity: state.controls.humidity,
          mode: state.controls.mode,
        },
        controller.signal,
        state.auth.accessToken,
      )
        .then((prediction) => {
          if (controller.signal.aborted) return;
          dispatch({
            type: "recommendation/set",
            apiLink: "online",
            recommendation: {
              setpoint: prediction.recommended_setpoint,
              savingsPercent: prediction.estimated_savings_percent,
              source: "api",
              heatIndexC: prediction.heat_index_c,
              rawPredictedTemp: prediction.raw_predicted_temp,
              modelUsed: prediction.model_used,
              modelR2: prediction.model_r2,
              personalBiasC: prediction.personal_bias_c,
              feedbackCount: prediction.feedback_count,
            },
          });
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          dispatch({
            type: "recommendation/set",
            apiLink: "offline",
            recommendation: localRecommendation(
              state.controls.outdoorTemp,
              state.controls.mode,
              state.controls.humidity,
            ),
          });
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    state.controls.outdoorTemp,
    state.controls.humidity,
    state.controls.mode,
    state.auth.accessToken,
    state.feedbackVersion,
  ]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "auto" || saved === "light" || saved === "dark") {
        dispatch({ type: "theme/set", mode: saved });
      }
    } catch {
      // Ignore storage failures.
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, state.themeMode);
    } catch {
      // Ignore storage failures.
    }

    const parseMin = (raw: string, fallback: number) => {
      const parts = raw.replace(":", ".").split(".");
      if (parts.length !== 2) return fallback;
      const h = Number(parts[0]);
      const m = Number(parts[1]);
      return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : fallback;
    };

    const applyTheme = () => {
      let isDark = false;
      if (state.themeMode === "dark") {
        isDark = true;
      } else if (state.themeMode === "light") {
        isDark = false;
      } else {
        const wibDate = new Date(Date.now() + 7 * 60 * 60 * 1000);
        const nowMin =
          state.controls.simulatedMinutes ?? wibDate.getUTCHours() * 60 + wibDate.getUTCMinutes();
        const sunriseMin =
          state.weather.status === "live" ? parseMin(state.weather.sunrise, 330) : 330;
        const sunsetMin =
          state.weather.status === "live" ? parseMin(state.weather.sunset, 1065) : 1065;
        isDark = nowMin < sunriseMin || nowMin >= sunsetMin;
      }
      document.documentElement.dataset.theme = isDark ? "dark" : "light";
    };

    applyTheme();
    if (state.themeMode === "auto" && state.controls.simulatedMinutes === null) {
      const id = window.setInterval(applyTheme, 30_000);
      return () => window.clearInterval(id);
    }
    return undefined;
  }, [state.themeMode, state.controls.simulatedMinutes, state.weather]);

  return (
    <StateContext.Provider value={state}>
      <DispatchContext.Provider value={dispatch}>{children}</DispatchContext.Provider>
    </StateContext.Provider>
  );
}

export function useComfortState(): ComfortState {
  const state = useContext(StateContext);
  if (!state) throw new Error("useComfortState must be used inside <ComfortProvider>");
  return state;
}

export function useComfortDispatch(): Dispatch<ComfortAction> {
  const dispatch = useContext(DispatchContext);
  if (!dispatch) throw new Error("useComfortDispatch must be used inside <ComfortProvider>");
  return dispatch;
}
