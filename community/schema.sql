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
CREATE TABLE IF NOT EXISTS reviewers (
    user INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
    granted INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    sid TEXT PRIMARY KEY,
    user INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS session_owner ON sessions(user);
-- Redeeming a short-lived desktop code grants read access only to public
-- resources. Revoking or expiring the browser session ends that access too.
CREATE TABLE IF NOT EXISTS desktop_grants (
    digest TEXT PRIMARY KEY,
    sid TEXT NOT NULL REFERENCES sessions(sid) ON DELETE CASCADE,
    issued INTEGER NOT NULL,
    pending INTEGER NOT NULL CHECK(pending IN (0,1))
);
CREATE INDEX IF NOT EXISTS desktop_session ON desktop_grants(sid,pending,issued);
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
CREATE TABLE IF NOT EXISTS reviewer_badges (
    user INTEGER PRIMARY KEY REFERENCES reviewers(user) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS post_approvals (
    post INTEGER PRIMARY KEY REFERENCES posts(id) ON DELETE CASCADE,
    actor INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
    approved INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS post_receipts (
    post INTEGER PRIMARY KEY REFERENCES posts(id) ON DELETE CASCADE,
    token TEXT NOT NULL,
    request_hash TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS receipt_lookup ON post_receipts(token);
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
CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recipient INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    actor INTEGER REFERENCES accounts(id) ON DELETE CASCADE,
    post INTEGER REFERENCES posts(id) ON DELETE CASCADE,
    comment INTEGER REFERENCES comments(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK(kind IN ('like','comment','featured','published','returned','attached','revision','follow','mention')),
    created INTEGER NOT NULL,
    seen INTEGER NOT NULL DEFAULT 0 CHECK(seen IN (0,1)),
    CHECK(actor IS NULL OR actor<>recipient),
    CHECK((kind='follow' AND actor IS NOT NULL AND post IS NULL AND comment IS NULL)
          OR (kind<>'follow' AND (post IS NOT NULL OR comment IS NOT NULL))),
    UNIQUE(recipient,comment)
);
CREATE INDEX IF NOT EXISTS inbox_list ON notifications(recipient,created DESC,id DESC);
CREATE INDEX IF NOT EXISTS inbox_badge ON notifications(recipient,seen,id);
CREATE INDEX IF NOT EXISTS inbox_post ON notifications(post);
CREATE UNIQUE INDEX IF NOT EXISTS inbox_like ON notifications(post,actor) WHERE kind='like';
CREATE UNIQUE INDEX IF NOT EXISTS inbox_follow ON notifications(recipient,actor) WHERE kind='follow';
CREATE INDEX IF NOT EXISTS inbox_comment ON notifications(comment) WHERE comment IS NOT NULL;
CREATE INDEX IF NOT EXISTS public_handle ON accounts(login COLLATE NOCASE);
CREATE TABLE IF NOT EXISTS inbox_setup (singleton INTEGER PRIMARY KEY CHECK(singleton=1));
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
-- Email addresses, verification codes and network addresses are never stored
-- in plaintext. Positive account ids belong exclusively to GitHub.
CREATE TABLE IF NOT EXISTS email_settings (
    singleton INTEGER PRIMARY KEY CHECK(singleton=1),
    stamp TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS email_identities (
    identity TEXT PRIMARY KEY,
    user INTEGER UNIQUE NOT NULL REFERENCES accounts(id) ON DELETE CASCADE CHECK(user < 0)
);
CREATE TABLE IF NOT EXISTS email_challenges (
    identity TEXT PRIMARY KEY,
    browser TEXT NOT NULL,
    proof TEXT NOT NULL,
    expires INTEGER NOT NULL,
    attempts INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS login_activity (
    bucket TEXT NOT NULL,
    moment INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS login_bucket ON login_activity(bucket,moment);
CREATE INDEX IF NOT EXISTS login_expiry ON login_activity(moment);
PRAGMA user_version=1;
