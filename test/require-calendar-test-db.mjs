if (!process.env.CALENDAR_TEST_DATABASE_URL) {
  throw new Error(
    "CALENDAR_TEST_DATABASE_URL is required for this legacy test helper. Set it to a dedicated test database, never the development database.",
  );
}
