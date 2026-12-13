import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// One workspace per authenticated visitor. The revision is used for conditional writes.
export const workspaces = sqliteTable("workspaces", {
  owner: text("owner").primaryKey(),
  revision: integer("revision").notNull(),
  contents: text("contents").notNull(),
});
