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
-- Thread visibility follows the parent post, including later withdrawals.
CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post INTEGER REFERENCES posts(id) ON DELETE CASCADE,
    sample TEXT,
    author INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 500),
    created INTEGER NOT NULL,
    CHECK((post IS NULL) <> (sample IS NULL))
);
CREATE INDEX IF NOT EXISTS comment_thread ON comments(post,sample,id);
CREATE INDEX IF NOT EXISTS comment_author ON comments(author,created);
CREATE TABLE IF NOT EXISTS comment_reports (
    comment INTEGER NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
    user INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    created INTEGER NOT NULL,
    PRIMARY KEY(comment,user)
);
CREATE INDEX IF NOT EXISTS comment_flags ON comment_reports(created,comment);
-- A public cover and its last accepted file stay online while a replacement
-- is reviewed. A ticket id prevents stale tabs approving a later upload.
CREATE TABLE IF NOT EXISTS project_queue (
    ticket INTEGER PRIMARY KEY AUTOINCREMENT,
    post INTEGER NOT NULL UNIQUE REFERENCES posts(id) ON DELETE CASCADE,
    created INTEGER NOT NULL,
    code TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    CHECK((code='') <> (note=''))
);
-- Optional Afdian integration. Never persist a raw order, message, private
-- profile, amount, email address, or an unredeemed plaintext binding code.
CREATE TABLE IF NOT EXISTS support_codes (
    user INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
    digest TEXT NOT NULL UNIQUE,
    issued INTEGER NOT NULL,
    expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS support_members (
    user INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
    donor TEXT NOT NULL UNIQUE,
    plan TEXT NOT NULL,
    expires INTEGER NOT NULL,
    checked INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS support_orders (
    digest TEXT PRIMARY KEY,
    user INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    received INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS support_videos (
    post INTEGER PRIMARY KEY REFERENCES posts(id) ON DELETE CASCADE,
    bvid TEXT NOT NULL
);
PRAGMA user_version=1;
