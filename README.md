# Will It Clone?

[Open the live scanner](https://mrperfect95.github.io/will-it-clone/) · [Report a filename issue](https://github.com/Mrperfect95/will-it-clone/issues/new/choose) · [Contribute](CONTRIBUTING.md)

**Catch filename conflicts before checkout.** Paste a public GitHub repository URL to see which paths might break on Windows, macOS or Linux. Filter by platform, open any finding for a suggested fix, and copy or download the report for a maintainer.

No sign-in, backend, analytics, build step or runtime dependencies.

![Sample report highlighting reserved names, case collisions and symbolic links](assets/preview.png)

## Try it

Open [docs/index.html](docs/index.html) in a browser **after downloading the project**. The built-in sample starts offline. Select **macOS** to isolate the case collision, then expand the row to see a fix. Choose **All platforms** to restore the full report.

To serve it locally from the project root with Python 3, run

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory docs
```

Open [localhost:8080](http://localhost:8080). Enter a public repository such as `octocat/Hello-World` and select **Scan repository**. An internet connection is required for live scans.

## What it checks

| Check | Example | Commonly affected systems |
| --- | --- | --- |
| Reserved device names | `src/aux/index.js`, `NUL.txt` | Windows |
| Forbidden characters and trailing dots or spaces | `notes:old.md` | Windows |
| Case-insensitive collisions | `Logo.svg` and `logo.svg` | Windows, macOS |
| Unicode normalization collisions | Two spellings of café using different code points | macOS |
| Long components and checkout paths | A path of 240 or more UTF-16 units | Windows |
| Component byte length | A name over 255 UTF-8 bytes | Common Linux filesystems |
| Symlink support | Git mode `120000` | Windows |

A single finding can affect multiple platforms. The overview counts findings once, so the platform totals may overlap. The report includes the tree ID when available.

## Limits and privacy

The browser requests repository metadata and the recursive Git tree from [GitHub](https://docs.github.com/en/rest/git/trees#get-a-tree). Only the default branch is scanned. GitHub receives the repository name, IP address and usual HTTP metadata. The app stores no scan history, requests no file contents and never executes repository code. Reports can contain path names. Review them before sharing.

GitHub can truncate a large tree. In that case the report is explicitly partial, and platforms without findings remain **Incomplete**. Anonymous [rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) apply. An API failure clears the report.

This is a portability estimate. The engine approximates case folding with JavaScript lowercase and macOS normalization with NFD. Filesystem settings, path prefixes and Git configuration differ. File counts include symlinks and submodule entries but exclude folders. The scanner does not descend into submodules or check network access, LFS objects, permissions, disk space or build compatibility.

## Development

Use Node.js 22 or newer. No package installation is required.

```sh
node --test
```

The tests use fixtures and simulated browser controls. They make no network calls. See [CONTRIBUTING.md](CONTRIBUTING.md) for manual checks and guidance on adding a rule.

- `docs/checker.js` contains the analysis engine, GitHub client and text formatter.
- `docs/app.js` manages the sample, live scans, filters and report exports.
- `docs/index.html` and `docs/style.css` contain the responsive interface.
- `test/` holds engine and UI tests. To enable GitHub Actions on pushes and pull requests, move the [workflow template](.github/test.yml.example) to `.github/workflows/test.yml`.

## Hosting

Publish the repository to GitHub. In **Settings → Pages**, choose **Deploy from a branch**, then **main** and **/docs**. Save and wait for the first Pages build. All asset URLs are relative, so project subpaths work without configuration. See [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Maintainer

[@Mrperfect95](https://github.com/Mrperfect95)

## License

[MIT](LICENSE) © 2026 Will It Clone? contributors
