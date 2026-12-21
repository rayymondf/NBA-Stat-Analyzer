import { useEffect } from "react";

const APP = "NBA Stat Analyzer";

/** Browser tab title for the current page, e.g. "Luka Dončić · NBA Stat Analyzer". */
export function useTitle(title: string | null | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP}` : APP;
  }, [title]);
}
