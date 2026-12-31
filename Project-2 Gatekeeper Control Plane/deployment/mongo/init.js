// MongoDB initialization for the production-like deployment.
// Runs once on a fresh data volume. Creates the least-privilege application
// user and the required access_events indexes.
const dbName = process.env.MONGO_APP_DATABASE;
const appUser = process.env.MONGO_APP_USER;
const appPassword = process.env.MONGO_APP_PASSWORD;

if (!dbName || !appUser || !appPassword) {
  throw new Error('MongoDB init requires MONGO_APP_DATABASE, MONGO_APP_USER and MONGO_APP_PASSWORD');
}

const appDb = db.getSiblingDB(dbName);

if (appDb.getUser(appUser) === null) {
  appDb.createUser({
    user: appUser,
    pwd: appPassword,
    roles: [{ role: 'readWrite', db: dbName }],
  });
}

if (appDb.getCollectionNames().indexOf('access_events') === -1) {
  appDb.createCollection('access_events');
}

appDb.access_events.createIndex(
  { eventId: 1 },
  { unique: true, name: 'eventId_unique' },
);
appDb.access_events.createIndex(
  { organizationId: 1, occurredAt: -1 },
  { name: 'organizationId_occurredAt_idx' },
);
appDb.access_events.createIndex(
  { organizationId: 1, routeId: 1, occurredAt: -1 },
  { name: 'organizationId_routeId_occurredAt_idx' },
);
