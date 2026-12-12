# CloudHub translations

Edit `locales/en.json` and `locales/vi.json` together. Every message belongs to a top-level group and has exactly one key within that group. Store `emptyFolder` inside the `explorer` object and look it up with `t('explorer.emptyFolder')`.

Use i18next interpolation, such as `{{count}}`, for dynamic text and plural suffixes such as `_one` and `_other` for counts. Run `pnpm test` from the repository root to check matching keys, key depth, and fallback.
