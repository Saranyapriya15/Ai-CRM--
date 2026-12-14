# Nova CRM
A private sales CRM prototype implemented in React and TypeScript. The app loads its own fictional data on first access. No external AI, messaging or billing service is used.

## Hosted application
The client is in crm/. Data access uses GET and PUT /api/workspace. The owner ID comes from the private site's trusted identity headers. The development server has a local demo identity. Every write checks the current revision. A stale client receives HTTP 409 and must reload. The database stores one versioned JSON workspace per user. See db/schema.ts and drizzle/ for the database migration. The mobile board supports dragging from the handle and moving a card via its stage selector. Demo settings allow exporting records or resetting the workspace after confirmation.

## Development
Use Node 22.13+ and npm ci. Run npm run build, then apply the local schema once with the following command.

    node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_motionless_manta.sql

Run npm run dev. To run the logic checks use node --experimental-strip-types --test tests/logic.test.mjs.
 
## Limitations
Keep this demo on private hosting. A maximum of 500 records and 1.5 MB per workspace are supported. One customer has one current deal. Historical stage and score comparisons are estimates computed using present fields and creation and win dates. No live AI inference or email delivery is performed. The font license is in public/Geist-LICENSE.txt.

## Source export

This archive includes the deployed React application, hosted workspace API, D1 schema and migrations. The private deployment ID has been removed from the hosting manifest. The source includes no live records, Git history or credentials. The hosted API relies on authentication via the hosting platform. Keep the development server on loopback. For a conventional Python backend, start with the separate React and Django project.
![NovaCRM dashboard](docs/scrnshot/dashboard.png)
# 🎬 Project Demo
[▶ Watch NovaCRM Demo](docs/NovaCRM.mp4)