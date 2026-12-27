import { defineWorkersConfig } from "@cloudflare/vitest-pool-workers/config";

export default defineWorkersConfig({
	test: {
		poolOptions: {
			workers: {
				wrangler: { configPath: "./wrangler.jsonc" },
				// The companion worker doesn't exist in tests.
				miniflare: { serviceBindings: { KHATA: () => new Response("", { status: 500 }) } },
			},
		},
	},
});
