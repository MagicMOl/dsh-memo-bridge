# Security policy

## Scope

This plugin is a local bridge between a DeepSeek Harness session and the Sanseji desktop memo application. It handles note content, which may be private.

## Design boundaries

- Only calls endpoints on the `url` in `bridge.json` (expected `http://127.0.0.1:<port>`).
- Sends `Authorization: Bearer <token>` on note endpoints.
- Does not store note content, logs, tokens, or telemetry.
- Exposes only append (`memo_add`) and search (`memo_search`); no delete/update/export.

## Reporting

Please do not open a public issue with tokens, note bodies, or personal data. Use GitHub's private vulnerability reporting for this repository, or contact the maintainer through GitHub (`@MagicMOl`). Include the plugin version, DSH version, and minimal reproduction without real note content.

## Local token

`bridge.json` is created by the Sanseji desktop application and contains a per-process random token. Do not commit, share, or paste this file. If leaked, exit and restart Sanseji to rotate the token. The token is only useful while the desktop app is running.
