import { Pool } from "pg";

export type Db = {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Runs several statements at once, without parameters. */
  exec(sql: string): Promise<void>;
};

// Safe to run on every start. The advisory lock stops two servers that start
// at the same moment from creating the tables twice.
const SETUP = `
BEGIN;
SELECT pg_advisory_xact_lock(4217);

CREATE TABLE IF NOT EXISTS users (
  id    text PRIMARY KEY,
  name  text NOT NULL,
  email text NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS documents (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   text NOT NULL REFERENCES users(id),
  title      text NOT NULL,
  content    jsonb NOT NULL,
  version    integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS documents_owner_idx ON documents (owner_id);

CREATE TABLE IF NOT EXISTS shares (
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id     text NOT NULL REFERENCES users(id),
  role        text NOT NULL CHECK (role IN ('viewer', 'editor')),
  PRIMARY KEY (document_id, user_id)
);
CREATE INDEX IF NOT EXISTS shares_user_idx ON shares (user_id);

CREATE TABLE IF NOT EXISTS revisions (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  title       text NOT NULL,
  content     jsonb NOT NULL,
  saved_by    text NOT NULL REFERENCES users(id),
  started_at  timestamptz NOT NULL DEFAULT now(),
  saved_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS revisions_document_idx ON revisions (document_id, id);

CREATE TABLE IF NOT EXISTS comments (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  author_id   text NOT NULL REFERENCES users(id),
  quote       text NOT NULL,
  body        text NOT NULL,
  resolved    boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS comments_document_idx ON comments (document_id);

CREATE TABLE IF NOT EXISTS presence (
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id     text NOT NULL REFERENCES users(id),
  seen_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (document_id, user_id)
);

INSERT INTO users (id, name, email) VALUES
  ('ana',   'Ana Reyes',  'ana@example.com'),
  ('ben',   'Ben Carter', 'ben@example.com'),
  ('chloe', 'Chloe Tan',  'chloe@example.com')
ON CONFLICT DO NOTHING;

WITH sample AS (
  INSERT INTO documents (owner_id, title, content)
  SELECT 'ana', 'Welcome: start here', '{"type":"doc","content":[
    {"type":"heading","attrs":{"level":1},"content":[{"type":"text","text":"Try it in two minutes"}]},
    {"type":"paragraph","content":[{"type":"text","text":"Ana owns this document. "},{"type":"text","marks":[{"type":"bold"}],"text":"Ben can edit it"},{"type":"text","text":" and "},{"type":"text","marks":[{"type":"italic"}],"text":"Chloe can only view it"},{"type":"text","text":"."}]},
    {"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Edit with someone"}]},
    {"type":"orderedList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"Open this as Ana here, and as Ben in a private window."}]}]},{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"Type in this list as Ana, and in the notes below as Ben. Both edits are kept."}]}]},{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"Now change the same line in both within 5 seconds. The second person is asked, and nothing is overwritten."}]}]}]},
    {"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Look around"}]},
    {"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"Version history shows what changed, and can bring back an old version."}]}]},{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"Select some text, then open comments."}]}]},{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"Download this as Markdown, then import the file again."}]}]}]},
    {"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Notes"}]},
    {"type":"paragraph","content":[{"type":"text","text":"Write anything here."}]}
  ]}'::jsonb
  WHERE NOT EXISTS (SELECT 1 FROM documents)
  RETURNING id
)
INSERT INTO shares (document_id, user_id, role)
SELECT id, u.user_id, u.role FROM sample,
  (VALUES ('ben', 'editor'), ('chloe', 'viewer')) AS u(user_id, role);

-- Documents made before history existed start with what they hold now.
INSERT INTO revisions (document_id, title, content, saved_by, started_at, saved_at)
SELECT id, title, content, owner_id, updated_at, updated_at FROM documents d
WHERE NOT EXISTS (SELECT 1 FROM revisions r WHERE r.document_id = d.id);

COMMIT;
`;

export async function createLocalDb(dataDir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const lite = await PGlite.create(dataDir);
  const db: Db = {
    query: async <T>(sql: string, params?: unknown[]) =>
      (await lite.query<T>(sql, params)).rows,
    exec: async (sql) => {
      await lite.exec(sql);
    },
  };
  await db.exec(SETUP);
  return db;
}

async function createServerDb(connectionString: string): Promise<Db> {
  const pool = new Pool({ connectionString, max: 5 });
  // Without a listener, an idle connection that drops would stop the server.
  pool.on("error", (error) => console.error("Database connection lost", error));
  const db: Db = {
    query: async <T>(sql: string, params?: unknown[]) =>
      (await pool.query(sql, params)).rows as T[],
    exec: async (sql) => {
      await pool.query(sql);
    },
  };
  await db.exec(SETUP);
  return db;
}

function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) return createServerDb(url);
  if (process.env.VERCEL) {
    throw new Error("DATABASE_URL is not set. Files on Vercel are not kept.");
  }
  return createLocalDb(process.env.DATA_DIR ?? "./.data");
}

// Kept on globalThis so hot reload in development reuses one connection.
const store = globalThis as typeof globalThis & { appDb?: Promise<Db> };

export async function getDb(): Promise<Db> {
  store.appDb ??= connect();
  try {
    return await store.appDb;
  } catch (error) {
    store.appDb = undefined; // let the next request try again
    throw error;
  }
}
