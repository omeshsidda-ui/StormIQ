# VayuAlert

VayuAlert is a mobile review desk for following a small software change from task to test to review. The first prototype uses one fictional college event, one prebuilt change, and no paid model or server API.

## Start

Use Node.js 24.

```sh
npm ci
npm run dev
```

Open the address printed by Vite. Tap **Run guided demo** to check a failing export, apply the fix, verify the result, and download the patch. The browser runs the checks against bundled sample data and remembers the run on this device. This mode does not run AI or connect to GitHub.

## Try the private Git demo

```sh
npm run demo:local -- --pause-after-apply
npm run demo:local
```

These commands operate inside a disposable sample Git repository and worktree under `.vayualert-demo`. The second command resumes the same job, verifies the export and creates one local commit. No remote push or pull request is sent. Repeat the second command to check that recovery does not create another commit.

## Verify and deploy

```sh
npm test
npm run build
```

Import this repository to Vercel as a Vite project. The output directory is `dist`; there are no environment variables, secrets, or hosted workers. The private Git demo stays on your computer and is not exposed by the deployed site.
