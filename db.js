// Database setup script.
// Run this once when installing the system or applying a database update.

const fs = require("fs");
const { Client } = require("pg");

async function prepareDatabase() {
  // Read the connection details from the .env file.
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    // Open the PostgreSQL connection before running the schema.
    await client.connect();

    // The schema uses CREATE TABLE IF NOT EXISTS and safe ALTER statements,
    // so it can also be used to bring an existing installation up to date.
    const schema = fs.readFileSync("schema.sql", "utf8");
    await client.query(schema);

    console.log("Database is ready.");
  } catch (error) {
    console.error("Could not prepare the database:", error.message);
    process.exitCode = 1;
  } finally {
    // Always close the connection, including when a query fails.
    await client.end();
  }
}

prepareDatabase();
