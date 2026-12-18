/** Material Symbols (Rounded, weight 400) inlined as SVG: only the icons listed here ship. */

import add from "@material-symbols/svg-400/rounded/add.svg?raw";
import analytics from "@material-symbols/svg-400/rounded/analytics.svg?raw";
import analyticsFill from "@material-symbols/svg-400/rounded/analytics-fill.svg?raw";
import arrowBack from "@material-symbols/svg-400/rounded/arrow_back.svg?raw";
import arrowDropDown from "@material-symbols/svg-400/rounded/arrow_drop_down.svg?raw";
import calendar from "@material-symbols/svg-400/rounded/calendar_month.svg?raw";
import check from "@material-symbols/svg-400/rounded/check.svg?raw";
import chevronLeft from "@material-symbols/svg-400/rounded/chevron_left.svg?raw";
import chevronRight from "@material-symbols/svg-400/rounded/chevron_right.svg?raw";
import close from "@material-symbols/svg-400/rounded/close.svg?raw";
import compare from "@material-symbols/svg-400/rounded/compare_arrows.svg?raw";
import compareFill from "@material-symbols/svg-400/rounded/compare_arrows-fill.svg?raw";
import darkMode from "@material-symbols/svg-400/rounded/dark_mode.svg?raw";
import error from "@material-symbols/svg-400/rounded/error.svg?raw";
import event from "@material-symbols/svg-400/rounded/event.svg?raw";
import home from "@material-symbols/svg-400/rounded/home.svg?raw";
import homeFill from "@material-symbols/svg-400/rounded/home-fill.svg?raw";
import info from "@material-symbols/svg-400/rounded/info.svg?raw";
import leaderboard from "@material-symbols/svg-400/rounded/leaderboard.svg?raw";
import lightMode from "@material-symbols/svg-400/rounded/light_mode.svg?raw";
import person from "@material-symbols/svg-400/rounded/person.svg?raw";
import personFill from "@material-symbols/svg-400/rounded/person-fill.svg?raw";
import scoreboard from "@material-symbols/svg-400/rounded/scoreboard.svg?raw";
import scoreboardFill from "@material-symbols/svg-400/rounded/scoreboard-fill.svg?raw";
import search from "@material-symbols/svg-400/rounded/search.svg?raw";
import basketball from "@material-symbols/svg-400/rounded/sports_basketball.svg?raw";
import stadium from "@material-symbols/svg-400/rounded/stadium.svg?raw";
import trendingDown from "@material-symbols/svg-400/rounded/trending_down.svg?raw";
import trendingUp from "@material-symbols/svg-400/rounded/trending_up.svg?raw";

const ICONS = {
  add,
  analytics,
  analyticsFill,
  arrowBack,
  arrowDropDown,
  basketball,
  calendar,
  check,
  chevronLeft,
  chevronRight,
  close,
  compare,
  compareFill,
  darkMode,
  error,
  event,
  home,
  homeFill,
  info,
  leaderboard,
  lightMode,
  person,
  personFill,
  scoreboard,
  scoreboardFill,
  search,
  stadium,
  trendingDown,
  trendingUp,
};
export type IconName = keyof typeof ICONS;

/** Pull the <path> data out of the package SVG once, at module load. */
const PATHS = Object.fromEntries(
  Object.entries(ICONS).map(([k, svg]) => [k, /<path d="([^"]+)"/.exec(svg)?.[1] ?? ""]),
) as Record<IconName, string>;

export function Icon({
  name,
  size = 24,
  className = "",
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 -960 960 960"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
