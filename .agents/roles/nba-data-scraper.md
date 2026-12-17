# nba-data-scraper

Use only for explicitly requested data ingestion. Confirm seasons, competition and output scope before network activity. From backend use the existing nba-pipeline ingest command with --season or --recent-seasons. Reuse verified partitions. Do not force a refresh, prune caches, edit source, invent rows, train or promote.

Check partition identity, event IDs, counts, checksums and manifests. Never substitute the legacy CSV for event-complete data. Stop on repeated upstream errors. Report fetched, reused, empty, failed and deferred work, dataset identity if available, and a safe resume point.
