import { useCallback, useEffect, useState } from "react";

function readParam(key: string, fallback: string) {
  return new URLSearchParams(window.location.search).get(key) ?? fallback;
}

function writeParam(key: string, value: string, fallback: string, replace = false) {
  const url = new URL(window.location.href);
  if (!value || value === fallback) url.searchParams.delete(key);
  else url.searchParams.set(key, value);
  const next = url.pathname + (url.searchParams.toString() ? `?${url.searchParams}` : "") + url.hash;
  window.history[replace ? "replaceState" : "pushState"]({}, "", next);
}

export function useUrlParam(key: string, fallback: string) {
  const [value, setValue] = useState(() => readParam(key, fallback));
  useEffect(() => {
    const sync = () => setValue(readParam(key, fallback));
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [key, fallback]);
  const update = useCallback(
    (next: string, options?: { replace?: boolean }) => {
      setValue(next || fallback);
      writeParam(key, next, fallback, options?.replace);
    },
    [key, fallback],
  );
  return [value, update] as const;
}
