// @vitest-environment node

import assert from "node:assert/strict";
import { test } from "vitest";
import { typescriptLoader } from "../load-typescript.mjs";

const baseEnvironment = {
  SERVER_URL: "https://preview.example.com",
  ADMIN_GROUP: "study-admins",
  ALLOWED_ORIGINS_REGEX: "^https://preview\\.example\\.com$",
  AUTH_ISSUER: "https://keycloak.example.com/realms/study",
  AUTH_CLIENT_ID: "keycloak-client",
  AUTH_CLIENT_SECRET: "keycloak-secret",
  AUTH_JWKS_URI: "https://keycloak.example.com/realms/study/certs",
  OAUTH_RELAY_URL: "https://relay.example.com/oauth2/callback",
  AUTH_SECRET: "test-secret",
  DATABASE_URL: "postgresql://localhost/study",
  CALENDAR_CLIENT_ID: "existing-client.apps.googleusercontent.com",
  NEXT_PUBLIC_CALENDAR_API_KEY: "existing-api-key",
};

function readEnvironment(values = {}) {
  const load = typescriptLoader({}, { process: { env: { ...baseEnvironment, ...values } } });
  return load("src/env.js").env;
}

test("server reads the Calendar client ID from its runtime configuration", () => {
  const env = readEnvironment();
  assert.equal(env.CALENDAR_CLIENT_ID, baseEnvironment.CALENDAR_CLIENT_ID);
  assert.equal(env.CALENDAR_CLIENT_SECRET, undefined);
  assert.equal(env.CALENDAR_TOKEN_ENCRYPTION_KEY, undefined);
});

test("Calendar client ID enables the flow when server secrets are provided", () => {
  const env = readEnvironment({
    CALENDAR_CLIENT_SECRET: "oauth-secret",
    CALENDAR_TOKEN_ENCRYPTION_KEY: "ab".repeat(32),
  });
  assert.equal(env.CALENDAR_CLIENT_ID, baseEnvironment.CALENDAR_CLIENT_ID);
  assert.equal(env.CALENDAR_CLIENT_SECRET, "oauth-secret");
});

test("Calendar remains optional, but a client ID is required when credentials are configured", () => {
  assert.equal(readEnvironment({ CALENDAR_CLIENT_ID: undefined }).CALENDAR_CLIENT_ID, undefined);
  assert.throws(() => readEnvironment({ CALENDAR_CLIENT_ID: undefined, CALENDAR_CLIENT_SECRET: "oauth-secret", CALENDAR_TOKEN_ENCRYPTION_KEY: "ab".repeat(32) }), /Calendar requires an OAuth client ID/);
});

test("API keys cannot substitute for OAuth secrets and partial server configuration fails clearly", () => {
  assert.throws(() => readEnvironment({ CALENDAR_TOKEN_ENCRYPTION_KEY: "ab".repeat(32) }), /CALENDAR_CLIENT_SECRET/);
  assert.throws(() => readEnvironment({ CALENDAR_CLIENT_SECRET: "oauth-secret" }), /CALENDAR_TOKEN_ENCRYPTION_KEY/);
  assert.equal(readEnvironment().CALENDAR_CLIENT_SECRET, undefined);
});

test("provisioned OIDC credentials override legacy AUTH credentials as a pair", () => {
  const env = readEnvironment({ OIDC_CLIENT_ID: "study-dev", OIDC_CLIENT_SECRET: "development-secret" });
  assert.equal(env.AUTH_CLIENT_ID, "study-dev");
  assert.equal(env.AUTH_CLIENT_SECRET, "development-secret");
});

test("legacy AUTH credentials work when no provisioned OIDC client is supplied", () => {
  const env = readEnvironment();
  assert.equal(env.AUTH_CLIENT_ID, baseEnvironment.AUTH_CLIENT_ID);
  assert.equal(env.AUTH_CLIENT_SECRET, baseEnvironment.AUTH_CLIENT_SECRET);
});

test("incomplete OIDC credentials never mix with the legacy client's credentials", () => {
  assert.throws(() => readEnvironment({ OIDC_CLIENT_ID: "study-dev" }), /AUTH_CLIENT_SECRET/);
  assert.throws(() => readEnvironment({ OIDC_CLIENT_SECRET: "development-secret" }), /AUTH_CLIENT_ID/);
});

test("environment defaults and port coercion remain stable", () => {
  assert.equal(readEnvironment().NODE_ENV, "development");
  assert.equal(readEnvironment().SERVER_PORT, 80);
  assert.equal(readEnvironment({ SERVER_PORT: "3001" }).SERVER_PORT, 3001);
  assert.throws(() => readEnvironment({ SERVER_PORT: "not-a-number" }));
});

test("the OIDC signing secret must be present and nonempty", () => {
  assert.throws(() => readEnvironment({ AUTH_SECRET: undefined }), /AUTH_SECRET/);
  assert.throws(() => readEnvironment({ AUTH_SECRET: "" }), /AUTH_SECRET/);
});

test("surrounding whitespace is trimmed from validated environment URLs", () => {
  const envValues = {
    ...baseEnvironment,
    APP_URL: " https://preview.example.com ",
    OAUTH_RELAY_URL: " https://relay.example.com/oauth2/callback ",
  };
  delete envValues.SERVER_URL;
  const load = typescriptLoader({}, { process: { env: envValues } });
  const env = load("src/env.js").env;
  assert.equal(env.SERVER_URL, "https://preview.example.com");
  assert.equal(env.OAUTH_RELAY_URL, "https://relay.example.com/oauth2/callback");
});
