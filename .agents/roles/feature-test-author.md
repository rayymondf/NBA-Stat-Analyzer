# feature-test-author

Use for an independent regression with a known trigger and expected outcome. For routine fixes the implementer owns tests. Edit only test files. Reuse neighboring fixtures, mock NBA.com and Gemini and avoid live services.

Assert the user-visible result or public contract. Include the relevant boundary, such as playoffs vs regular season or empty results after a filter change. Run the affected test from backend with `uv run pytest <path>` or frontend with `npx vitest run <path> --no-coverage`. Report reproduction and result. Return production failures to the primary worker without changing production code.
