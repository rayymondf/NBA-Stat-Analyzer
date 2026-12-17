import { createFileRoute } from "@tanstack/react-router";
import { EmptyState } from "../components/m3.tsx";

export const Route = createFileRoute("/")({
  component: () => (
    <EmptyState icon="home" title="Home" body="This screen is built in the next step." />
  ),
});
