# Contributing

Start with a small example that demonstrates the problem. For a false positive or missed conflict, include the OS, filesystem settings, expected behavior and sanitized paths. Please keep personal paths, tokens and private repository details out of reports.

## Adding a check

1. Add both a failing example and a similar valid name in `test/checker.test.js`. Use in-memory strings so the test works on systems that reject the names.
2. Update `analyze` in `docs/checker.js`. Report an affected directory once, regardless of how many children it has.
3. Describe the affected systems and a concrete remedy. Use warnings for environment-dependent behavior.
4. Update the README checks table and run `node --test` with Node.js 22 or newer.

## Reviewing the interface

Open `docs/index.html` on a small and a large screen. Check the sample's three findings, keyboard navigation, filtering, expanded suggestions, copy and download. Try a real public repository and an invalid URL. Verify that the previous result disappears on failure. Inspect network requests for unexpected third-party calls. Do not add tokens or runtime dependencies for a basic check.

Include test results in your pull request. For visual changes, attach a screenshot of the sample report.
