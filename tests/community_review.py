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

    def test_reviewer_can_approve_but_not_feature_own_post(self):
        self.assertNotIn('reviewerBadge', self.b.call('/session')['user'])
        with self.db:
            self.db.execute('INSERT INTO reviewer_badges VALUES(41)')
        data = fixture.post()
        self.assertTrue(self.b.call('/session')['user']['selfReview'])
        self.assertNotIn('selfReview', self.a.call('/session')['user'])
        p = self.b.call('/posts', data, 201)
        self.assertTrue(p['author']['reviewerBadge'])
        url = '/posts/'+str(p['id'])
        self.b.call(url+'/action', dict(version=1, action='pick'), 403)
        self.assertEqual(self.mod.call(url+'/review')['reviewer'], None)
        result = self.b.call(url+'/action', dict(version=1, action='publish'))
        self.assertEqual(result['state'], 'published')
        self.b.call(url+'/action', dict(version=result['version'], action='feature'), 403)
        self.assertTrue(self.guest.call(url)['author']['reviewerBadge'])
        self.assertEqual(self.b.call(url+'/review')['reviewer'], 'Reviewer')
        self.grant(False)
        self.assertNotIn('reviewerBadge', self.guest.call(url)['author'])
        self.b.call(url+'/review', status=403)
        self.grant(True)
        self.assertNotIn('reviewerBadge', self.b.call('/session')['user'])

    def test_self_decisions_check_live_role_for_post_and_project(self):
        p = self.b.call('/posts', fixture.post(), 201)
        url = '/posts/'+str(p['id'])
        action, files = url+'/action', url+'/attachment'
        decision = dict(action='return', version=p['version'], reason='更新预览')
        self.grant(False)
        self.b.call(action, decision, 403)
        self.b.call('/posts?feed=review', status=403)
        self.grant(True)
        self.b.call(action, decision)
        returned = self.b.call(url)
        self.assertEqual(returned['state'], 'returned')
        pending = self.b.call(action, dict(action='submit', consent=True, version=returned['version']))
        self.b.call(action, decision, 409)
        published = self.b.call(action, dict(action='publish', version=pending['version']))
        code = fixture.wire.pack_recipe(dict(type='template', name='review', desc='', version=1,
            data=dict(version=1, light={}, army={}, background={'kind': 'empty'}, actors=[], fx=[], labels=[])))
        send = dict(action='submit', version=published['version'], consent=True, share=True, code=code)
        self.b.call(files, send)
        other = self.a.call('/posts', fixture.post(idx=2), 201)
        other_url = '/posts/'+str(other['id'])
        self.mod.call(other_url+'/action', dict(version=1, action='publish'))
        self.a.call(other_url+'/attachment', {**send, 'version':2})
        self.assertEqual(self.b.call('/session')['user']['queue'], {'pending':0, 'attachment':1})
        self.assertEqual([v['id'] for v in self.b.call('/posts?feed=review')['items']], [p['id']])
        self.assertEqual(self.mod.call('/posts?feed=review')['total'], 2)
        self.assertNotIn('attachment', self.b.call(other_url))
        other_ticket = self.mod.call(other_url)['attachment']['ticket']
        self.b.call(other_url+'/attachment', dict(action='approve',version=2,ticket=other_ticket), 403)
        self.a.call(other_url+'/attachment', dict(action='approve',version=2,ticket=other_ticket), 403)
        approve = dict(action='approve', version=published['version'], ticket=self.b.call(url)['attachment']['ticket'])
        self.grant(False)
        self.b.call(files, approve, 403)
        self.grant(True)
        self.b.call(files, {**approve, 'action':'return', 'reason':'更新附件'})
        self.assertEqual(self.b.call('/posts?feed=review')['total'], 0)
        self.b.call(files, send)
        self.b.call(files, approve, 409)
        self.b.call(files, {**approve, 'ticket':self.b.call(url)['attachment']['ticket']})
        self.assertEqual(self.b.call(url)['code'], code)
        self.assertEqual(self.b.call('/session')['user']['queue']['attachment'], 0)
        self.assertEqual(self.b.call(url+'/review')['reviewer'], 'Reviewer')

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
