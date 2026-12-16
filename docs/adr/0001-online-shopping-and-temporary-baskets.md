# Require a connection for shopping and keep the V1 basket in memory

Gofti's first release requires the price API and holds the active basket in the running app. This keeps grocery estimates available to any shopper without registration and avoids operating a user database during the pilot. History remains a visible preview, and shoppers can explicitly share or copy basket text before leaving.

Keep the installable app and use a service worker for a minimal localized connection screen and retirement of the old Gofti caches. Existing browser records stay untouched and the updated app stops using them. Future accounts can save baskets and immutable estimates in a separate user database, while FastAPI continues to read the independently published price snapshot.

See the [V1 specification](../../SPECIFICATION.md) for recovery, caching and upgrade behavior.
