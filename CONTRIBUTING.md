# Contributing

Thanks for improving **dsh-memo-bridge**.

## Development

Requirements: Node.js 22.12+.

```bash
node test/plugin.test.mjs
```

The plugin has no npm runtime dependencies. Tests use Node built-in `node:test`, `node:http`, and `fetch`.

## Pull requests

- Keep the bridge API append/search only; destructive operations need an explicit design discussion.
- Do not commit `bridge.json`, tokens, note bodies, or machine-specific absolute paths.
- Update `README.md` / `docs/PROTOCOL.md` when behavior changes.
- Add or update a test in `test/plugin.test.mjs` for code changes.
- Keep the plugin compatible with the DSH Host plugin mechanism (`ctx.tools.register`).

## Commit style

Short imperative subject; explain *why* in the body when not obvious.

## License

By contributing, you agree that your contributions are licensed under the MIT License.
