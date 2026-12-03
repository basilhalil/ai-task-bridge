# Contributing

Open a task using the shared protocol in `.ai/PROTOCOL.md`. Put work plans and checkpoints in the task file. Update product templates in `templates/` and keep this checkout's installation in sync.

Use Node.js 22 or newer. Run `npm test`, `node bin/atb.js doctor --budget`, and `npm pack --dry-run` before asking for review. Describe the change, test evidence, and any behavior that needs special attention.


## Release preparation

After review and release approval, set the package repository URL to the public GitHub repository. Arrange the initial registration of the package name in npm and authorize `release.yml` for direct publishing in the package's Trusted Publisher settings. Use Node 24 with npm 11.5.1 or newer for the tagged workflow. Confirm the package version and tag match. [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/)
