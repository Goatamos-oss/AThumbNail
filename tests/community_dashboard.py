"""Local, isolated tests for owner analytics and delegated moderation."""
import json
import unittest
from pathlib import Path
from unittest.mock import patch

import community_api as fixture
from community import account, catalog, dashboard, inbox


class Dashboard(unittest.TestCase):
    stop = fixture.CommunityTests.stop

    def setUp(self):
        fixture.CommunityTests.setUp(self)
        self.a.login(31, 'artist')
        self.b.login(41, 'Goatamos-oss')
        self.mod.login(account.OWNER, 'current-owner')
        self.db = catalog.connect(self.api.database)
        self.addCleanup(self.db.close)

    def assign(self, enabled=True, uid='41', status=200, **kw):
        return self.mod.call('/admin/reviewers', {'id': uid, 'enabled': enabled}, status, **kw)

    def test_owner_read_only(self):
        for view in ('overview', 'accounts', 'posts', 'reports', 'health'):
            url = '/admin/' + view
            self.guest.call(url, status=401)
            self.b.call(url, status=403)
            data = self.mod.call(url)
            self.assertIn('no-store', self.mod.last['Cache-Control'])
            self.assertIn('now', data)
            self.mod.call(url, {}, 404)
            for value in ['UNIT_SECRET', 'UNIT_ONLY', 'csrf', 'private@', 'bearer']:
                self.assertNotIn(value, json.dumps(data))
        self.mod.call('/admin/accounts?page=0', status=400)
        self.mod.call('/admin/accounts?provider=owner', status=400)
        self.mod.call('/admin/accounts?id=-1&id=31', status=400)
        self.mod.call('/admin/overview?days=12', status=400)
        self.mod.call('/admin/health?raw=1', status=400)
        self.assertNotIn('queue', self.b.call('/session')['user'])
        self.assertNotIn('queue', self.b.call('/creators/'+str(account.OWNER)))
        self.mod.call('/logout', {})
        self.mod.call('/admin/accounts', status=401)

    def test_trend_and_search(self):
        midnight = 1704038400  # 2024-01-01 00:00 in China.
        with self.db:
            self.db.execute('UPDATE accounts SET joined=?', (midnight-2,))
            self.db.executemany('INSERT INTO accounts(id,login,alias,joined) VALUES(?,?,?,?)',
                                [(-i, 'ath_'+str(i), '画师'+str(i), midnight+i) for i in range(1,25)])
            self.db.execute("INSERT INTO email_identities VALUES('private@notstored.invalid',-3)")
        with patch.object(dashboard.time, 'time', return_value=midnight+59):
            d = self.mod.call('/admin/overview?days=30')
            self.assertEqual(len(d['trend']), 30)
            self.assertEqual([r['joined'] for r in d['trend'][-3:]], [0,3,24])
            for key in ['today', 'week', 'month', 'email']:
                self.assertEqual(d['totals'][key], 24)
            self.assertEqual(d['newest'][0]['id'], -24)
        page = self.mod.call('/admin/accounts?provider=email&page=2')
        self.assertEqual(page['total'], 24)
        self.assertEqual(len(page['items']), 4)
        self.assertNotIn('private@', str(page))
        self.assertEqual(self.mod.call('/admin/accounts?provider=github')['total'], 3)
        for q in ('-3','%40ath_3','%E7%94%BB%E5%B8%883'):
            self.assertEqual(self.mod.call('/admin/accounts?q='+q)['items'][0]['id'], -3)
        self.assertEqual(self.mod.call('/admin/accounts?q=%25')['total'], 0)
        self.assertEqual(self.mod.call('/admin/accounts?id=-3')['items'][0]['name'],'画师3')
        self.assign(uid='-3')
        self.assertEqual(self.mod.call('/admin/accounts?role=reviewer')['items'][0]['id'], -3)

    def test_roles_are_checked_on_every_request(self):
        data = {'id':'41','enabled':True}
        self.b.call('/admin/reviewers', data, 403)
        self.guest.call('/admin/reviewers', data, 401)
        self.assign(headers={'X-Ath-CSRF':'bad'}, status=403)
        self.assign(headers={'Origin':'https://other.invalid'}, status=403)
        self.assign(uid=str(account.OWNER), status=403)
        self.assign(uid='999', status=404)
        for uid in ('', '+41', '0', '041', '--41', '9999999999999999999', 41):
            self.assign(uid=uid, status=400)
        self.assign(enabled='yes', status=400)
        self.mod.call('/admin/reviewers', dict(data, admin=True), 400)
        self.assign()
        self.assign()
        self.assertEqual(self.mod.call('/admin/accounts?role=reviewer')['total'], 1)
        self.assertTrue(self.b.call('/session')['user']['reviewer'])
        self.assertEqual(self.b.call('/session')['user']['queue'], {'pending': 0, 'attachment': 0})
        for url in ('/admin/overview','/admin/accounts','/admin/posts','/admin/reports','/admin/health',
                    '/posts?feed=reports','/comment-reports'):
            self.b.call(url,status=403)
        self.b.call('/admin/reviewers', {'id':'31','enabled':True}, 403)
        post = self.a.call('/posts',fixture.post(),201)
        url = '/posts/'+str(post['id'])
        self.assertEqual(self.b.call('/posts?feed=review')['total'],1)
        self.b.call(url)
        self.b.call(url+'/image')
        self.assign(False)
        self.b.call(url+'/action',{'action':'publish','version':post['version']},404)
        self.b.call(url+'/image',status=404)
        self.b.call('/posts?feed=review',status=403)
        with self.db:
            self.db.execute('UPDATE accounts SET blocked=1 WHERE id=41')
        self.assign(status=403)

    def test_inbox_upgrade_preserves_existing_ids(self):
        # Work entirely in a transient legacy database.
        db=catalog.connect(':memory:')
        self.addCleanup(db.close)
        db.executescript("""
            CREATE TABLE notifications(
              id INTEGER PRIMARY KEY AUTOINCREMENT,recipient INTEGER,actor INTEGER,
              post INTEGER,comment INTEGER UNIQUE,kind TEXT,created INTEGER,seen INTEGER);
            INSERT INTO notifications VALUES(7,31,41,NULL,NULL,'like',4,0);
            DELETE FROM notifications;
        """)
        schema=Path(catalog.__file__).with_name('schema.sql').read_text(encoding='utf-8')
        db.executescript(schema)
        with db:
            db.executemany('INSERT INTO accounts(id,login,joined) VALUES(?,?,?)',[(31,'a',1),(41,'b',1)])
            db.execute('INSERT INTO comments(sample,author,body,created) VALUES(?,?,?,?)',('ice-rush',41,'Hi',1))
            db.execute("INSERT INTO notifications VALUES(3,31,41,NULL,1,'comment',4,0)")
            db.execute('INSERT INTO follows VALUES(41,31,1)')
            db.execute('INSERT INTO inbox_setup VALUES(1)')
        for _ in range(2):
            inbox.initialize(db, schema)
            self.assertEqual(inbox.unread(db,31),1)
            notices=inbox.listing(db,31,{})
            self.assertEqual(len(notices['items']),2)
            self.assertGreater(notices['through'],7)
            self.assertEqual(notices['items'][0]['id'],3)
            self.assertEqual(db.execute('PRAGMA foreign_key_check').fetchall(),[])

    def test_follow_and_public_handle_mentions(self):
        follow='/creators/31/follow'
        for _ in range(2):
            self.b.call(follow, dict(on=True))
        self.assertIn('followers', self.a.call('/session')['user']['messageFilters'])
        fans=self.a.call('/notifications?filter=followers')
        self.assertEqual(fans['total'],1)
        self.assertEqual(fans['items'][0]['actor']['id'],41)
        self.assertEqual(self.b.call('/notifications?filter=followers')['items'],[])
        self.b.call(follow, dict(on=False))
        self.assertEqual(self.a.call('/notifications')['total'],0)
        post=self.a.call('/posts',fixture.post(),201)
        self.mod.call('/posts/'+str(post['id'])+'/action',dict(action='pick',version=post['version']))
        thread='/comments/'+str(post['id'])
        cid=self.b.call(thread,dict(body='@ARTIST @artist @current-owner @Goatamos-oss'))['id']
        for client in (self.a,self.mod):
            data=client.call('/notifications?filter=mentions')
            self.assertEqual(data['total'],1)
            self.assertEqual(data['items'][0]['comment'],cid)
            self.assertEqual(data['items'][0]['target'],post['id'])
            self.assertEqual(client.call('/notifications?filter=comments')['total'],1)
        self.assertEqual(self.b.call('/notifications?filter=mentions')['items'],[])
        self.b.call(thread,dict(action='delete',id=cid))
        self.assertEqual(self.mod.call('/notifications?filter=mentions')['total'],0)
        self.b.call(thread,dict(body='a@current-owner.example and @Goatamos-oss'))
        self.assertEqual(self.mod.call('/notifications?filter=mentions')['total'],0)
        self.assertEqual(self.a.call('/notifications?filter=comments')['total'],1)
        self.a.call('/notifications?filter=forged', status=400)

    def test_private_inbox_read_state_and_cleanup(self):
        self.guest.call('/notifications',status=401)
        self.b.call('/notifications?recipient=31',status=400)
        p=self.a.call('/posts',fixture.post(),201)
        url='/posts/'+str(p['id'])+'/action'
        p=self.mod.call(url,dict(action='pick',version=p['version']))
        read='/notifications/read'
        likes=dict(action='like',version=p['version'],on=True)
        self.a.call(url,likes)
        self.b.call(url,likes)
        self.b.call(url,likes)
        self.b.call(url,dict(likes,action='save'))
        first=self.a.call('/notifications')
        self.assertEqual(first['unread'],2)
        self.assertEqual([n['kind'] for n in first['items']],['like','featured'])
        self.assertNotIn('actor',first['items'][1])
        self.assertNotIn('current-owner',str(first))
        self.assertEqual(self.b.call('/notifications')['items'],[])
        self.a.call(read,{'id':first['through']},403,{'X-Ath-CSRF':''})
        self.b.call(read,{'through':first['through']})
        self.assertEqual(self.a.call('/session')['user']['unread'],2)
        thread='/comments/'+str(p['id'])
        self.a.call(thread,dict(body='self'))
        cid=self.b.call(thread,dict(body='very nice!'))['id']
        self.assertEqual(self.a.call(read,{'through':first['through']})['unread'],1)
        message=self.a.call('/notifications?filter=unread')['items'][0]
        self.assertEqual(message['excerpt'],'very nice!')
        self.assertEqual(message['actor']['id'],41)
        self.assertEqual(self.a.call(read,{'id':message['id']})['unread'],0)
        self.b.call(thread,dict(action='delete',id=cid))
        self.b.call(url,dict(likes,on=False))
        self.assertEqual(self.a.call('/notifications')['total'],1)
        self.a.call(url,dict(action='delete',version=p['version']))
        self.assertEqual(self.a.call('/notifications')['total'],0)

    def test_existing_history_imported_once_as_read(self):
        p=self.a.call('/posts',fixture.post(),201)
        url='/posts/'+str(p['id'])+'/action'
        p=self.mod.call(url,dict(action='pick',version=p['version']))
        self.b.call(url,dict(action='like',version=p['version'],on=True))
        self.b.call('/comments/'+str(p['id']),dict(body='nice'))
        with self.db:
            self.db.execute('DELETE FROM notifications')
            self.db.execute('DELETE FROM inbox_setup')
        catalog.init(self.api.database)
        catalog.init(self.api.database)
        history=self.a.call('/notifications')
        self.assertEqual(history['total'],3)
        self.assertEqual(history['unread'],0)

    def test_reviewer_boundaries_and_queues(self):
        self.assign()
        mine = self.b.call('/posts',fixture.post(),201)
        self.b.call('/posts/'+str(mine['id'])+'/action',dict(action='pick',version=mine['version']),403)
        hidden = self.a.call('/posts',fixture.post('draft',2,title='Private draft'),201)
        self.b.call('/posts/'+str(hidden['id']),status=404)
        p = self.a.call('/posts',fixture.post(),201)
        self.assertEqual(self.mod.call('/session')['user']['queue']['pending'],2)
        self.assertEqual(self.b.call('/session')['user']['queue']['pending'],2)
        pending = self.b.call('/posts?feed=review')
        self.assertEqual(pending['total'],2)
        self.assertEqual({row['id'] for row in pending['items']}, {p['id'], mine['id']})
        self.assertNotIn('Private draft',str(self.mod.call('/admin/posts')))
        url='/posts/'+str(p['id'])+'/action'
        action=lambda key: dict(action=key,version=p['version'])
        p = self.b.call(url,action('pick'))
        self.assertTrue(p['featured'])
        p = self.b.call(url,action('unfeature'))
        self.assertFalse(p['featured'])
        p = self.b.call(url,action('feature'))
        self.a.call(url,dict(action('report'),reason='review flag'))
        for key in ('dismiss','return','delete','withdraw'):
            self.b.call(url,dict(action(key),reason='no'),403)
        self.assertNotIn('reports',self.b.call('/posts/'+str(p['id'])))
        self.assertEqual(self.mod.call('/admin/reports')['items'][0]['reason'],'review flag')
        self.assertEqual(self.mod.call('/admin/overview')['totals']['postFlags'],1)
        self.assertEqual(self.mod.call('/admin/posts?state=featured')['total'],1)
        cid=self.a.call('/comments/ice-rush',{'body':'hello'})['id']
        self.b.call('/comments/ice-rush',dict(action='report',id=cid,reason='comment flag'))
        self.b.call('/comments/ice-rush',dict(action='dismiss',id=cid),403)
        self.assertEqual(self.mod.call('/admin/reports?kind=comment')['total'],1)
        self.assertEqual(self.mod.call('/session')['user']['queue']['commentFlags'],1)
        p=self.a.call('/posts',fixture.post(idx=3),201)
        self.b.call('/posts/'+str(p['id'])+'/action',dict(action('return'),reason='adjust'))
        self.b.call('/posts/'+str(p['id']),status=404)


if __name__=='__main__':
    unittest.main(verbosity=2)
