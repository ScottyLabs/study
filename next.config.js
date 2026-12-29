/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
await import("./src/env.js");

/** @type {import("next").NextConfig} */
const config = {
   // kennel runs the built server directly
   output: "standalone",
   images: {
        maximumDiskCacheSize: 256_000_000,
   },
   typescript: {
        ignoreBuildErrors: true,
   },
};

export default config;
