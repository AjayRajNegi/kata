import path from "node:path";
import dotenv from "dotenv";

// Tests read their own env file so they never touch the development database.
dotenv.config({ path: path.resolve(__dirname, "../.env.test"), quiet: true });

process.env["JWT_SECRET"] ??= "test-jwt-secret";
