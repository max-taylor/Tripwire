import { useCallback, useEffect, useState } from "react";

/** The bench runs from the CLI, so the page can't know when a run starts. It polls in dev; a deploy serves a fixed snapshot, so it loads once. */
const POLL_MS = 1000;
const IS_LIVE = process.env.NODE_ENV === "development";

const getJson = async <T>(url: string): Promise<T> => {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return (await response.json()) as T;
};

/** Loads JSON from `url` now, and in dev every second after. */
export const usePolling = <T>(url: string) => {
  const [data, setData] = useState<T | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setData(await getJson<T>(url));
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : String(error));
    }
  }, [url]);

  useEffect(() => {
    void refresh();
    if (!IS_LIVE) return;
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  return { data, loadError };
};
