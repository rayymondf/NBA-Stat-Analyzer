/** Design review page: every colour role, text style and component. Values are samples. */
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Icon } from "../components/Icon.tsx";
import {
  Button,
  Card,
  EmptyState,
  FilterChip,
  IconButton,
  LinearProgress,
  ListItem,
  PercentileBar,
  SegmentedButton,
  StatTile,
  Tabs,
} from "../components/m3.tsx";

export const Route = createFileRoute("/styleguide")({ component: StyleGuide });

const COLORS = [
  ["primary", "on-primary"],
  ["primary-container", "on-primary-container"],
  ["secondary-container", "on-secondary-container"],
  ["tertiary-container", "on-tertiary-container"],
  ["error-container", "on-error-container"],
  ["surface", "on-surface"],
  ["surface-container-low", "on-surface"],
  ["surface-container", "on-surface"],
  ["surface-container-high", "on-surface"],
  ["surface-container-highest", "on-surface-variant"],
] as const;

const TYPE = [
  "display-small",
  "headline-medium",
  "headline-small",
  "title-large",
  "title-medium",
  "title-small",
  "body-large",
  "body-medium",
  "body-small",
  "label-large",
  "label-medium",
] as const;

function StyleGuide() {
  const [chips, setChips] = useState({ reg: true, po: false });
  const [seg, setSeg] = useState<"reg" | "po">("reg");
  const [tab, setTab] = useState<"overview" | "shooting" | "games" | "impact">("overview");

  return (
    <div className="flex flex-col gap-6 py-4">
      <div>
        <h1 className="headline-medium">Style guide</h1>
        <p className="body-medium text-on-surface-variant">
          Material Design 3 · seed colour #3D6FD9 · Roboto Flex. All numbers on this page are
          samples.
        </p>
      </div>

      <Card title="Colours">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {COLORS.map(([bg, fg]) => (
            <div
              key={bg}
              className="label-medium flex h-20 items-end rounded-sm border border-outline-variant p-2"
              style={{ background: `var(--md-${bg})`, color: `var(--md-${fg})` }}
            >
              {bg}
            </div>
          ))}
        </div>
      </Card>

      <Card title="Type scale" subtitle="Roboto Flex">
        <div className="flex flex-col gap-2">
          {TYPE.map((t) => (
            <p key={t} className={t}>
              {t} · Player 1234
            </p>
          ))}
        </div>
      </Card>

      <Card title="Buttons and chips">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Filled</Button>
          <Button variant="tonal">Tonal</Button>
          <Button variant="outlined">Outlined</Button>
          <Button variant="text">Text</Button>
          <Button icon="compare">With icon</Button>
          <IconButton icon="search" label="Search" />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <FilterChip selected={chips.reg} onClick={() => setChips((c) => ({ ...c, reg: !c.reg }))}>
            Regular season
          </FilterChip>
          <FilterChip selected={chips.po} onClick={() => setChips((c) => ({ ...c, po: !c.po }))}>
            Playoffs
          </FilterChip>
          <SegmentedButton
            label="Season type"
            value={seg}
            onChange={setSeg}
            options={[
              { value: "reg", label: "Regular" },
              { value: "po", label: "Playoffs" },
            ]}
          />
        </div>
      </Card>

      <Card title="Tabs">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "overview", label: "Overview" },
            { value: "shooting", label: "Shooting" },
            { value: "games", label: "Games" },
            { value: "impact", label: "Impact" },
          ]}
        />
      </Card>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Points per game" value="25.0" detail="Sample" />
        <StatTile label="True shooting" value="60.0%" detail="Sample" />
        <StatTile label="vs average shooter" value="+3.0" detail="Sample, pts" tone="good" />
        <StatTile label="vs average shooter" value="−2.0" detail="Sample, pts" tone="bad" />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Percentiles" subtitle="Sample values">
          <div className="flex flex-col gap-3">
            <PercentileBar label="Points" value={92} />
            <PercentileBar label="Assists" value={64} />
            <PercentileBar label="Turnovers" value={18} />
            <PercentileBar label="Blocks" value={null} />
          </div>
        </Card>
        <Card variant="elevated" title="List" subtitle="Elevated card">
          <div className="-mx-4">
            <ListItem
              headline="Sample Player"
              supporting="TEAM · G"
              leading={<Icon name="person" className="text-on-surface-variant" />}
              trailing={<Icon name="chevronRight" className="text-on-surface-variant" />}
            />
            <ListItem
              headline="Another Player"
              supporting="TEAM · C"
              leading={<Icon name="person" className="text-on-surface-variant" />}
              trailing={<Icon name="chevronRight" className="text-on-surface-variant" />}
            />
          </div>
        </Card>
      </div>

      <Card variant="filled" title="Loading and empty states">
        <LinearProgress />
        <EmptyState icon="search" title="No players found" body="Try a different spelling." />
      </Card>
    </div>
  );
}
