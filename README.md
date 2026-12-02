
 ghostenv 👻

<img width="960" height="540" alt="demo-short" src="https://github.com/user-attachments/assets/ee585e86-c734-4789-bd99-d31753c90dbd" />


Find the environment variables your code reads but your `.env.example` forgets.

![demo](docs/demo.gif)

## Install & run

```bash
npx ghostenv
```

## Example output

```
$ npx ghostenv
Scanned 3 source files, found 5 env vars.

✖ 3 variable(s) used but not documented:
  REDIS_TLS_CA              src/cache.py:3
  FEATURE_FLAG_BETA         src/config.go:5
  STRIPE_WEBHOOK_SECRET     src/app.js:2

⚠ 1 documented variable(s) no longer used:
  LEGACY_API_URL            .env.example:2
```

Exit code is `1` when undocumented variables are found, so it fails CI automatically.

## Usage

```bash
ghostenv                        # scan current directory
ghostenv --env .env.template    # use another template file
ghostenv --ignore "CI_*,NODE_ENV"
ghostenv --json                 # machine-readable output
ghostenv --fix                  # append missing vars to the template
```

## Supported languages

- JavaScript / TypeScript (`process.env.X`, `process.env["X"]`, `import.meta.env.X`)
- Python (`os.environ[...]`, `os.environ.get`, `os.getenv`)
- Go (`os.Getenv`, `os.LookupEnv`)
- Ruby (`ENV["X"]`, `ENV.fetch`)

## GitHub Action

```yaml
- uses: your-username/ghostenv@v0
  with:
    env-file: .env.example
```

## How it works

1. Walks the project tree, skipping `node_modules`, build output and `.gitignore`d directories.
2. Matches language-specific patterns for env var access.
3. Parses `.env.example` (commented-out variables count as documented).
4. Diffs the two sets and reports the result.

It is a static scan: it never reads your real `.env` and never runs your code.

## Contributing

Adding a language is usually one regex in `src/scan.js` plus a test. PRs welcome.

## License

MIT
