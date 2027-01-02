"""Owner-only reports from one SQLite read snapshot. No individual tracking."""
from datetime import datetime, timedelta, timezone
import time

from . import account, catalog, email_login
from .wire import need, string

ZONE = timezone(timedelta(hours=8))
DAY = 86400
PAGE_SIZE = 20
# Match the public and review queues. Never expose a private draft or a
# returned project, even if a report predates the change in visibility.
POSTS = """ FROM posts p JOIN accounts a ON a.id=p.owner
    LEFT JOIN project_queue q ON q.post=p.id AND q.code<>'' AND p.state='published'
    WHERE p.state IN ('published','pending')"""
POST_FLAGS = """SELECT 'post' kind, p.id target, p.title title, '' body, p.owner author,
    r.reason reason, r.created created, r.user reporter, p.id subject
    FROM reports r JOIN posts p ON p.id=r.post WHERE p.state='published'"""
COMMENT_FLAGS = """SELECT 'comment' kind, coalesce(c.post,c.sample) target,
    coalesce(p.title,c.sample) title, c.body body, c.author author,
    r.reason reason, r.created created, r.user reporter, c.id subject
    FROM comment_reports r JOIN comments c ON c.id=r.comment LEFT JOIN posts p ON p.id=c.post
    WHERE p.state='published' OR c.sample IS NOT NULL"""


def scalar(db, sql, *values):
    return db.execute(sql, values).fetchone()[0]


def tasks(db, uid):
    if uid != account.OWNER:
        return dict(pending=scalar(db, "SELECT count(*) FROM posts WHERE state='pending'"),
                    attachment=scalar(db, """SELECT count(*) FROM project_queue q JOIN posts p ON q.post=p.id
                                              WHERE p.state='published' AND p.owner=? AND q.code<>''""", uid))
    return dict(pending=scalar(db, "SELECT count(*) FROM posts WHERE state='pending'"),
                attachment=scalar(db, """SELECT count(*) FROM project_queue q JOIN posts p ON q.post=p.id
                                         WHERE p.state='published' AND q.code<>''"""),
                postFlags=scalar(db, 'SELECT count(*) FROM (' + POST_FLAGS + ')'),
                commentFlags=scalar(db, 'SELECT count(*) FROM (' + COMMENT_FLAGS + ')'))


def set_reviewer(db, user, data):
    need(catalog.active(user) == account.OWNER, 'forbidden', 403)
    need(data.keys() == {'id', 'enabled'} and type(data['enabled']) is bool and type(data['id']) is str)
    uid = catalog.creator_id(data['id'])
    need(uid != account.OWNER, 'forbidden', 403)
    with db:
        db.execute('BEGIN IMMEDIATE')
        target = db.execute('SELECT blocked FROM accounts WHERE id=?', (uid,)).fetchone()
        need(target, 'unknownAccount', 404)
        if data['enabled']:
            need(not target['blocked'], 'blocked', 403)
            db.execute('INSERT OR IGNORE INTO reviewers(user,granted) VALUES(?,?)', (uid, int(time.time())))
        else:
            db.execute('DELETE FROM reviewers WHERE user=?', (uid,))
    return dict(id=uid, reviewer=data['enabled'])


def paged(db, query, fields, source, order, args=()):
    page = catalog.number(query.get('page', '1'), 10000000)
    total = scalar(db, 'SELECT count(*)' + source, *args)
    page = min(page, max(1, (total + PAGE_SIZE - 1) // PAGE_SIZE))
    rows = db.execute('SELECT ' + fields + source + ' ORDER BY ' + order + ' LIMIT ? OFFSET ?',
                      (*args, PAGE_SIZE, (page - 1) * PAGE_SIZE))
    return dict(total=total, page=page, size=PAGE_SIZE, items=[dict(row) for row in rows])


def accounts(db, query):
    need(query.keys() <= {'page', 'q', 'provider', 'sort', 'role', 'id'})
    provider = query.get('provider', 'all')
    sort = query.get('sort', 'new')
    need(provider in ('all', 'email', 'github') and sort in ('new', 'old'))
    source = ' FROM accounts a LEFT JOIN reviewers r ON r.user=a.id WHERE 1=1'
    args = ()
    if 'role' in query:
        need(query['role'] == 'reviewer')
        source += ' AND r.user IS NOT NULL'
    if 'id' in query:
        need(len(query) == 1)
        source += ' AND a.id=?'
        args = (catalog.creator_id(query['id']),)
    if provider != 'all':
        source += ' AND a.id<0' if provider == 'email' else ' AND a.id>0'
    term = string(query.get('q', ''), 64).lstrip('@')
    if term:
        source += """ AND (instr(lower(a.login),lower(?)) OR instr(lower(a.alias),lower(?))
                          OR cast(a.id AS TEXT)=?)"""
        args = (term, term, term)
    return paged(db, query, """a.id, a.login, coalesce(nullif(a.alias,''),a.login) name, a.joined,r.granted,
        a.blocked, a.color, (SELECT count(*) FROM posts p WHERE p.owner=a.id AND p.state='published') published,
        (SELECT count(*) FROM follows f WHERE f.creator=a.id) followers""",
                 source, 'a.joined DESC,a.id DESC' if sort == 'new' else 'a.joined,a.id', args)


def posts(db, query):
    need(query.keys() <= {'page', 'state', 'q'})
    state = query.get('state', 'all')
    need(state in ('all', 'published', 'pending', 'featured', 'attachment'))
    filters = {'all': '', 'published': " AND p.state='published'", 'pending': " AND p.state='pending'",
               'featured': " AND p.state='published' AND p.featured IS NOT NULL",
               'attachment': ' AND q.ticket IS NOT NULL'}
    source = POSTS + filters[state]
    term = string(query.get('q', ''), 64)
    args = ()
    if term:
        source += ' AND (instr(lower(p.title),lower(?)) OR instr(lower(a.login),lower(?)) OR instr(lower(a.alias),lower(?)))'
        args = (term, term, term)
    return paged(db, query, """p.id,p.title,p.kind,p.state,p.featured,p.has_project project,
        coalesce(q.created,p.updated) updated, q.ticket IS NOT NULL attachment, a.login,
        coalesce(nullif(a.alias,''),a.login) author,
        (SELECT count(*) FROM reactions r WHERE r.post=p.id AND r.action='like') likes,
        (SELECT count(*) FROM comments c JOIN accounts b ON c.author=b.id WHERE c.post=p.id AND b.blocked=0) comments""",
                 source, 'updated DESC,p.id DESC', args)


def reports(db, query):
    need(query.keys() <= {'page', 'kind'})
    kind = query.get('kind', 'all')
    need(kind in ('all', 'post', 'comment'))
    source = ' FROM (' + POST_FLAGS + ' UNION ALL ' + COMMENT_FLAGS + ') r JOIN accounts a ON a.id=r.author'
    if kind != 'all':
        source += ' WHERE r.kind=?'
    return paged(db, query, 'r.kind,r.target,r.title,r.body,r.reason,r.created,a.login',
                 source, 'r.created DESC,r.kind,r.subject,r.reporter',
                 () if kind == 'all' else (kind,))


def overview(db, query, now):
    need(query.keys() <= {'days'} and query.get('days', '7') in ('7', '30', '90'))
    days = int(query.get('days', '7'))
    today = datetime.fromtimestamp(now, ZONE).replace(hour=0, minute=0, second=0, microsecond=0)
    midnight = int(today.timestamp())
    start = midnight - (days - 1) * DAY
    trend = [dict(time=start + i * DAY, joined=0, published=0, comments=0) for i in range(days)]
    series = (
        ('joined', 'a.joined', 'accounts a', '1'),
        ('published', 'p.published', 'posts p', "p.state='published'"),
        ('comments', 'c.created', '''comments c JOIN accounts a ON c.author=a.id
         LEFT JOIN posts p ON c.post=p.id''', "a.blocked=0 AND (c.sample IS NOT NULL OR p.state='published')"))
    for key, stamp, source, condition in series:
        sql = f'''SELECT ({stamp}-?)/86400 AS bucket,count(*) FROM {source}
                  WHERE {stamp} BETWEEN ? AND ? AND {condition} GROUP BY bucket'''
        for day, value in db.execute(sql, (start, start, now)):
            trend[day][key] = value
    totals = dict(db.execute('''SELECT count(*) accounts,count(CASE WHEN id<0 THEN 1 END) email,
        count(CASE WHEN joined>=? THEN 1 END) today,count(CASE WHEN joined>=? THEN 1 END) week,
        count(CASE WHEN joined>=? THEN 1 END) month FROM accounts''',
        (midnight, midnight - today.weekday() * DAY, int(today.replace(day=1).timestamp()))).fetchone())
    totals.update(db.execute("""SELECT count(CASE WHEN p.state='published' THEN 1 END) published,
        count(CASE WHEN p.state='published' AND p.has_project=1 THEN 1 END) projects,
        count(CASE WHEN p.state='published' AND p.featured IS NOT NULL THEN 1 END) featured""" + POSTS).fetchone())
    totals.update(tasks(db, account.OWNER))
    newest = db.execute("""SELECT id,login,coalesce(nullif(alias,''),login) name,color,joined
                        FROM accounts ORDER BY joined DESC,id DESC LIMIT 5""")
    return dict(totals=totals, trend=trend, newest=[dict(row) for row in newest])


def health(db, query, now):
    need(not query)
    # These are reserved send slots (including failures), never delivery or
    # identity records. A live session is not evidence of online presence.
    return dict(github=bool(account.credentials(db)), mail=bool(email_login.CONFIG),
                domains=list(email_login.CONFIG['domains']) if email_login.CONFIG else [],
                signedIn=scalar(db, 'SELECT count(DISTINCT user) FROM sessions WHERE expires>?', now),
                hour=scalar(db, "SELECT count(*) FROM login_activity WHERE bucket='all' AND moment>?", now-3600),
                day=scalar(db, "SELECT count(*) FROM login_activity WHERE bucket='all' AND moment>?", now-DAY),
                hourLimit=email_login.HOUR_LIMIT, dayLimit=email_login.DAY_LIMIT)


def read(db, user, view, query):
    uid = catalog.active(user)
    need(uid == account.OWNER, 'forbidden', 403)
    now = int(time.time())
    if view == 'overview':
        result = overview(db, query, now)
    elif view == 'health':
        result = health(db, query, now)
    else:
        views = {'accounts': accounts, 'posts': posts, 'reports': reports}
        need(view in views, 'missing', 404)
        result = views[view](db, query)
    return dict(result, now=now)
