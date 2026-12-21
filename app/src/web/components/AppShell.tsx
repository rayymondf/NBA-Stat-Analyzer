import { Link, useCanGoBack, useRouter, useRouterState } from "@tanstack/react-router";
import { type ReactNode, useEffect, useState } from "react";
import { Icon, type IconName } from "./Icon.tsx";
import { IconButton } from "./m3.tsx";

const DESTINATIONS: {
  to: "/" | "/players" | "/games" | "/compare" | "/model";
  label: string;
  icon: IconName;
  active: IconName;
}[] = [
  { to: "/", label: "Home", icon: "home", active: "homeFill" },
  { to: "/players", label: "Players", icon: "person", active: "personFill" },
  { to: "/games", label: "Games", icon: "scoreboard", active: "scoreboardFill" },
  { to: "/compare", label: "Compare", icon: "compare", active: "compareFill" },
  { to: "/model", label: "Model", icon: "analytics", active: "analyticsFill" },
];

type Theme = "light" | "dark";

function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const saved = localStorage.getItem("theme");
      if (saved === "light" || saved === "dark") return saved;
    } catch {}
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("theme", theme);
    } catch {}
  }, [theme]);
  return [theme, () => setTheme((t) => (t === "dark" ? "light" : "dark"))];
}

function isActive(path: string, to: string) {
  return to === "/" ? path === "/" : path.startsWith(to);
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [theme, toggleTheme] = useTheme();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  // Detail pages (a player, a game) get a back arrow; without in-app history it goes
  // to the section's list instead of leaving the app.
  const parent = /^\/players\/[^/]+/.test(path)
    ? "/players"
    : /^\/games\/[^/]+/.test(path)
      ? "/games"
      : null;
  const back = () => {
    if (canGoBack) router.history.back();
    else if (parent) router.navigate({ to: parent });
  };

  return (
    <div className="min-h-dvh bg-surface text-on-surface md:pl-20">
      {/* Navigation rail: medium and expanded windows (>= 768px). */}
      <nav
        aria-label="Main"
        className="fixed inset-y-0 left-0 z-20 hidden w-20 flex-col items-center gap-3 bg-surface pt-6 md:flex"
      >
        <Icon name="basketball" size={28} className="mb-6 text-primary" />
        {DESTINATIONS.map((d) => {
          const active = isActive(path, d.to);
          return (
            <Link
              key={d.to}
              to={d.to}
              className="group flex w-full flex-col items-center gap-1 py-1"
            >
              <span
                className={`state-layer flex h-8 w-14 items-center justify-center rounded-full ${
                  active
                    ? "bg-secondary-container text-on-secondary-container"
                    : "text-on-surface-variant"
                }`}
              >
                <Icon name={active ? d.active : d.icon} />
              </span>
              <span
                className={`label-medium ${active ? "text-on-surface" : "text-on-surface-variant"}`}
              >
                {d.label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Top app bar */}
      <header className="sticky top-0 z-10 flex h-16 items-center gap-2 bg-surface px-4 md:px-6">
        {parent ? (
          <IconButton icon="arrowBack" label="Back" onClick={back} />
        ) : (
          <Icon name="basketball" size={24} className="text-primary md:hidden" />
        )}
        <span className="title-large flex-1">NBA Stat Analyzer</span>
        <IconButton
          icon={theme === "dark" ? "lightMode" : "darkMode"}
          label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          onClick={toggleTheme}
        />
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pb-28 md:px-6 md:pb-10">{children}</main>

      {/* Navigation bar: compact windows (phones). */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 flex h-20 bg-surface-container pb-[env(safe-area-inset-bottom,0px)] md:hidden"
      >
        {DESTINATIONS.map((d) => {
          const active = isActive(path, d.to);
          return (
            <Link
              key={d.to}
              to={d.to}
              className="flex flex-1 flex-col items-center justify-center gap-1"
            >
              <span
                className={`state-layer flex h-8 w-16 items-center justify-center rounded-full ${
                  active
                    ? "bg-secondary-container text-on-secondary-container"
                    : "text-on-surface-variant"
                }`}
              >
                <Icon name={active ? d.active : d.icon} />
              </span>
              <span
                className={`label-medium ${active ? "text-on-surface" : "text-on-surface-variant"}`}
              >
                {d.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
