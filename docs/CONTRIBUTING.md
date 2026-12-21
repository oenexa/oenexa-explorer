# Contributing to `oenexa-explorer`

Thank you for contributing to the OENEXA ecosystem.

## Branching & Commit Workflow

1. Branch from `main` using standard naming: `feat/<ticket>-<description>` or `fix/<ticket>-<description>`.
2. Follow Conventional Commits: `type(scope): description`.
3. Ensure all verification gates pass locally before opening a pull request:
   ```bash
   npm run typecheck
   npm test
   npm run build
   npm run test:e2e
   ```
4. Ensure the pull request conforms to `.github/PULL_REQUEST_TEMPLATE.md` and respects the strict decoupling boundary (`oenexa-explorer` contains no private validator keys, database logic, or synthetic offline telemetry).
