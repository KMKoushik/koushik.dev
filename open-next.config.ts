import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import kvIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache";

// Next's page cache lives in Workers KV (NEXT_INC_CACHE_KV in wrangler.jsonc).
// The site has no ISR, so this only holds the prerendered pages from each
// deploy; envshare, shop and cli are rendered per request.
export default defineCloudflareConfig({
  incrementalCache: kvIncrementalCache,
  enableCacheInterception: true,
});
