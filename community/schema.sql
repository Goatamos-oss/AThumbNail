-- Private local database. Never place this file's database alongside public assets.
PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS registration (
    singleton INTEGER PRIMARY KEY CHECK(singleton=1),
    client TEXT NOT NULL,
    secret TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY,
    login TEXT NOT NULL,
    joined INTEGER NOT NULL,
    alias TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT 'mint',
    blocked INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (
    sid TEXT PRIMARY KEY,
    user INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS session_owner ON sessions(user);
CREATE TABLE IF NOT EXISTS flows (
    browser TEXT PRIMARY KEY,
    state TEXT NOT NULL,
    verifier TEXT NOT NULL,
    expires INTEGER NOT NULL,
    setup INTEGER NOT NULL,
    destination TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    caption TEXT NOT NULL,
    tags TEXT NOT NULL,
    parent INTEGER REFERENCES posts(id) ON DELETE SET NULL,
    state TEXT NOT NULL CHECK(state IN ('draft','pending','published','returned')),
    version INTEGER NOT NULL DEFAULT 1,
    created INTEGER NOT NULL,
    updated INTEGER NOT NULL,
    published INTEGER,
    featured INTEGER,
    note TEXT NOT NULL DEFAULT '',
    has_project INTEGER NOT NULL,
    sha TEXT NOT NULL,
    UNIQUE(owner,sha)
);
CREATE INDEX IF NOT EXISTS public_feed ON posts(state,published DESC,id DESC);
CREATE INDEX IF NOT EXISTS type_feed ON posts(state,kind,id);
CREATE INDEX IF NOT EXISTS personal_feed ON posts(owner,state,updated);
CREATE INDEX IF NOT EXISTS featured_order ON posts(featured DESC);
CREATE TABLE IF NOT EXISTS assets (
    post INTEGER PRIMARY KEY REFERENCES posts(id) ON DELETE CASCADE,
    image BLOB NOT NULL,
    code TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reactions (
    user INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    post INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    action TEXT NOT NULL CHECK(action IN ('like','save')),
    created INTEGER NOT NULL,
    PRIMARY KEY(user,post,action)
);
CREATE INDEX IF NOT EXISTS likes_count ON reactions(post,action);
CREATE TABLE IF NOT EXISTS follows (
    user INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    creator INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    created INTEGER NOT NULL,
    PRIMARY KEY(user,creator)
);
CREATE INDEX IF NOT EXISTS followers ON follows(creator);
CREATE TABLE IF NOT EXISTS reports (
    user INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    post INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    created INTEGER NOT NULL,
    PRIMARY KEY(user,post)
);
CREATE INDEX IF NOT EXISTS flagged ON reports(post);
CREATE TABLE IF NOT EXISTS activity (
    user INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    moment INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS limits ON activity(user,action,moment);
PRAGMA user_version=1;
