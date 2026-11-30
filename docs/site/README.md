# Documentation maintenance

Run pnpm install --frozen-lockfile, then pnpm docs:check. Open [the generated guide](build/index.html)
directly or serve docs/site/build. The output is one self-contained index.html and .nojekyll:
styles, browser controls, checked TypeScript recipes and the complete public API reference are
included without CDN, fonts or runtime network. The Node.js/Electron SDK is never imported or
executed in the browser. The request planner only formats host configuration.

## Sources and checks

- index.html owns the accessible shell, navigation and insertion markers.
- chapters/ contains the six owned usage chapters; recipes/ holds the five actual SDK TypeScript
  examples displayed verbatim. tsconfig.examples.json checks these recipes against compiled public
  package exports, while the library/example emit scope stays unchanged.
- sources/interface.ts owns theme, search, copy and request planning; the strict root
  tsconfig.documentation.json checks this DOM-only script. sources/styles.css defines a distinct indigo/violet light/dark palette,
  retaining the responsive documentation layout shared with audio-analyzer.
- scripts/documentation renders the guide; reference/ derives every root export from build/index.d.ts
  through the TypeScript checker. Inherited fields and private constituent types are resolved,
  while schema documentation links to its public value type instead of dumping dependency internals.

The documentation gate checks types, template completion, package version, unique IDs, local
links/fragments, self-contained assets, inline script syntax and exact public-export coverage.
Lint, Knip and jscpd include authored documentation code. Generator regressions protect inherited
and intersected private shapes. Keep outputs ignored; do not hand-edit the generated guide.

## Local build and GitHub Pages

The **Documentation Pages** workflow follows audio-analyzer: manually starting it builds and
checks the guide, uploads only docs/site/build, then deploys that artifact. There is no separate
deploy input and no automatic push/PR trigger. A manual run is a documentation deployment, not
a package publication. GitHub Pages serves the artifact below its repository prefix without a
base-path rewrite. The SDK runtime and package installation do not need the site.

For the first deployment:

1. Make the reviewed source and .github/workflows/documentation-pages.yml available on the
   GitHub repository's default branch. Manual dispatch requires the workflow on that branch.
2. In karoly-pfaff/video-export, select **Settings → Pages → Build and deployment → Source:
   GitHub Actions**.
3. Check that the **github-pages** environment's deployment policy permits the intended ref
   and configure any desired reviewers in repository settings.
4. Select **Actions → Documentation Pages → Run workflow**, choose the intended reviewed ref
   and start the run. Its deploy job publishes only after the checked build succeeds.
5. Check the workflow's deployment URL and the published site at
   https://karoly-pfaff.github.io/video-export/.

The build has contents:read only, uses the pinned Node.js/pnpm versions and frozen lockfile,
and needs no registry token because all installed dependencies come from the public npm registry.
The deploy job alone has pages:write and id-token:write and reports its page_url through the
github-pages environment. Runs are serialized and do not cancel an in-progress deployment.
Never commit credentials or enable registry publication as part of this workflow.

See GitHub's [custom Pages workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
and [manual workflow instructions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow).

Keep tokens out of source/logs, API semantics in the guide, and maintainer build/deploy instructions
here. Change sources/styles.css to maintain the theme, then rebuild. The theme starts light and
is not persisted. Text, API declarations and navigation remain readable without JavaScript.
Clipboard writes may require a secure context; copy buttons fall back to manual selection.
