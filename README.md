# Public APIs Directory

Static, searchable web directory built from [`public-apis/public-apis`](https://github.com/public-apis/public-apis).

## Auto-Sync
- `.github/workflows/sync-apis.yml` runs daily at 03:00 UTC (or manually via **Run workflow**) to refresh `data.json` from upstream `README.md`.
- Every push to the connected branch automatically triggers Hostinger deployment when linked via hPanel / `hosting_deploy`.
