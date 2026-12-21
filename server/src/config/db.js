
import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000
});

pool.on("error", (error) => {
  console.error("PostgreSQL pool error:", error.message);
});

export async function testDatabaseConnection() {
  const result = await pool.query(`
    SELECT
      NOW() AS current_time,
      current_database() AS database_name
  `);

  return result.rows[0];
}
