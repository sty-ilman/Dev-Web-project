import { drizzle } from "drizzle-orm/neon-http";
import postgres from "postgres";
import * as schema from "./schema.js";

const client = postgres(process.env.DATABASE_URL);
export const db = drizzle({ client, schema });
