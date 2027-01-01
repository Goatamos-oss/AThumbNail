"""Real local HTTP requests and an isolated SQLite database, no provider traffic."""
import unittest
from concurrent.futures import ThreadPoolExecutor
import community_api as fixture


class Reviews(unittest.TestCase):
    def setUp(self):
        fixture.CommunityTests.setUp(self)
        self.a.login(31, 'Author')
        self.b.login(41, 'Reviewer')
        self.mod.login(fixture.account.OWNER, 'Owner')
        self.db = fixture.catalog.connect(self.api.database)
        self.addCleanup(self.db.close)
        self.grant(True)

    stop = fixture.CommunityTests.stop

    def grant(self, enabled):
        self.mod.call('/admin/reviewers', {'id': '41', 'enabled': enabled})

    def test_reviewer_can_submit_and_never_approve_self(self):
        self.assertNotIn('reviewerBadge', self.b.call('/session')['user'])
        with self.db:
            self.db.execute('INSERT INTO reviewer_badges VALUES(41)')
        data = fixture.post()
        p = self.b.call('/posts', data, 201)
        self.assertTrue(p['author']['reviewerBadge'])
        url = '/posts/'+str(p['id'])
        self.b.call(url+'/action', dict(version=1, action='pick'), 403)
        self.assertEqual(self.mod.call(url+'/review')['reviewer'], None)
        self.mod.call(url+'/action', dict(version=1, action='publish'))
        self.assertTrue(self.guest.call(url)['author']['reviewerBadge'])
        self.assertEqual(self.b.call(url+'/review')['reviewer'], 'Owner')
        self.grant(False)
        self.assertNotIn('reviewerBadge', self.guest.call(url)['author'])
        self.b.call(url+'/review', status=403)
        self.grant(True)
        self.assertNotIn('reviewerBadge', self.b.call('/session')['user'])

    def test_reviewer_identity_only_on_private_route(self):
        p = self.a.call('/posts', fixture.post(), 201)
        url = '/posts/'+str(p['id'])
        review = url+'/review'
        self.assertIsNone(self.b.call(review)['approved'])
        self.a.call(review, status=403)
        self.guest.call(review, status=401)
        pub = self.b.call(url+'/action', dict(version=1, action='publish'))
        before = self.mod.call(review)
        self.assertEqual(before, self.b.call(review))
        self.assertEqual(before['approved'], pub['published'])
        self.assertEqual(before['reviewer'], 'Reviewer')
        self.assertLessEqual(before['uploaded'], before['approved'])
        self.assertIn('no-store', self.b.last['Cache-Control'])
        for client in (self.a, self.mod, self.b, self.guest):
            for entry in (client.call(url+'?review=1'), client.call('/posts?feed=latest')['items'][0]):
                self.assertFalse(set(entry) & {'uploaded', 'created', 'approved', 'review', 'reviewer', 'approval', 'receipt'})
                self.assertEqual(pub['published'], entry['published'])
        self.a.call(review+'?role=reviewer', status=403)
        self.mod.call(url+'/action', dict(version=2, action='feature'))
        self.assertEqual(before, self.b.call(review))
        self.grant(False)
        self.b.call(review, status=403)
        self.assertEqual(before, self.mod.call(review))
        with self.db:
            self.db.execute('DELETE FROM post_approvals')
        self.assertIsNone(self.mod.call(review)['reviewer'])
        self.assertEqual(before['approved'], self.mod.call(review)['approved'])

    def test_withdraw_and_republish(self):
        p = self.a.call('/posts', fixture.post(), 201)
        url = '/posts/'+str(p['id'])
        self.b.call(url+'/action', dict(version=1, action='pick'))
        self.a.call(url+'/action', dict(version=2, action='withdraw'))
        self.b.call(url+'/review', status=404)
        self.a.call(url, fixture.post(version=3))
        self.assertEqual(self.b.call(url+'/review')['reviewer'], None)
        self.mod.call(url+'/action', dict(version=4, action='publish'))
        self.assertEqual(self.b.call(url+'/review')['reviewer'], 'Owner')

    def test_lost_receipt_and_simultaneous_retry(self):
        token = 'ab' * 16
        data = fixture.post(receipt=token)
        with ThreadPoolExecutor(max_workers=2) as pool:
            a, b = list(pool.map(lambda _: self.b.call('/posts', data, 201), range(2)))
        self.assertEqual(a['id'], b['id'])
        self.assertEqual(self.b.call('/posts?feed=mine')['total'], 1)
        url = '/submissions/'+token
        self.assertEqual(self.b.call(url), {'id': a['id'], 'state': 'pending'})
        self.guest.call(url, status=401)
        self.a.call(url, status=404)
        self.mod.call(url, status=404)
        self.b.call('/posts', dict(data, title='Changed'), 409)
        self.b.call('/posts', dict(data, receipt='?'), 400)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM activity WHERE action='submit'").fetchone()[0], 1)

    def test_draft_retry_and_update(self):
        draft = fixture.post(state='draft',receipt='b'*32)
        p = self.a.call('/posts',draft,201)
        url = '/posts/'+str(p['id'])
        update = fixture.post(version=1,receipt='3'*32)
        first = self.a.call(url,update)
        self.assertEqual(self.a.call(url,update)['version'], first['version'])
        self.a.call('/submissions/'+draft['receipt'],status=404)
        self.assertEqual(self.a.call('/submissions/'+update['receipt'])['state'], 'pending')
