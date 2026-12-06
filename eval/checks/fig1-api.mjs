#!/usr/bin/env node
// Moved: the numbers of the figures are computed by figures/make-figures.mjs (npm run figures),
// from the committed tables rather than from the raw run folders, so they can be recomputed in a
// fresh copy of the repository. This file only forwards the old command to it, without drawing:
//
//   node eval/checks/fig1-api.mjs [api run]   ==   node figures/make-figures.mjs [api run] --no-render
process.argv.push('--no-render')
await import('../../figures/make-figures.mjs')
