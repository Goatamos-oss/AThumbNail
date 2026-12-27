"""Exercise the desktop read-only credential and guest boundaries in isolation."""
import unittest
import community_api as fixture
from community import account, catalog, wire, desktop_access


class Access(unittest.TestCase):
    stop = fixture.CommunityTests.stop

    def setUp(self):
        fixture.CommunityTests.setUp(self)
        self.a.login(441,'maker')
        self.b.login(442,'other')
        self.mod.login(account.OWNER, 'owner')
        self.db = catalog.connect(self.api.database)
        self.addCleanup(self.db.close)

    def desktop(self, op, token, status=200, origin=None, **kw):
        result = self.guest.call('/desktop/read',dict(action=op,token=token,**kw),status,
            {'Origin':origin or desktop_access.ORIGINS[0], 'Content-Type':'text/plain;charset=UTF-8'})
        if status != 403:
            self.assertEqual(self.guest.last.get('Access-Control-Allow-Origin'),origin or desktop_access.ORIGINS[0])
        return result

    def issue(self):
        code = self.b.call('/desktop/code',{})['code']
        self.assertTrue(code.startswith('ATH-'))
        return code[4:]

    def test_desktop_scope(self):
        self.guest.call('/desktop/code',{},401)
        self.b.call('/desktop/code',{},403,{'X-Ath-CSRF':'wrong'})
        code = self.issue()
        self.desktop('redeem',code,403,origin='https://other.invalid')
        self.desktop('status',code,401)
        grant=self.desktop('redeem',code)
        self.desktop('redeem',code,401)
        key=grant['token']
        self.assertEqual(self.desktop('status',key,origin=desktop_access.ORIGINS[1])['name'],'other')
        self.desktop('admin',key,400)
        self.desktop('post',key,400,id=1,user=441)
        recipe=wire.pack_recipe(dict(type='template',name='A',desc='',version=1,
            data=dict(version=1,light={},army={},background=dict(kind='empty'),actors=[],fx=[],labels=[])))
        row=self.a.call('/posts',fixture.post(kind='template',share=True,code=recipe),201)
        self.desktop('post',key,404,id=row['id'])
        url='/posts/'+str(row['id'])
        self.mod.call(url+'/action',dict(action='publish',version=1))
        self.assertEqual(self.desktop('post',key,id=row['id'])['code'],recipe)
        self.a.call(url+'/action',dict(action='withdraw',version=2))
        self.desktop('post',key,404,id=row['id'])
        self.b.call('/logout',{})
        self.desktop('status',key,401)

    def test_expiry_revocation(self):
        first=self.issue()
        second=self.issue()
        self.desktop('redeem',first,401)
        with self.db:
            self.db.execute('UPDATE desktop_grants SET issued=0')
        self.desktop('redeem',second,401)
        key=self.desktop('redeem',self.issue())['token']
        self.desktop('logout',key)
        self.desktop('status',key,401)
        key=self.desktop('redeem',self.issue())['token']
        with self.db:
            self.db.execute('UPDATE accounts SET blocked=1 WHERE id=442')
        self.desktop('status',key,401)

    def test_guest_theme(self):
        sample='ATUI1_studio_blue_0_12_0_pixel_000'
        row=self.a.call('/posts',fixture.post(caption='About\n'+sample),201)
        url='/posts/'+str(row['id'])
        self.mod.call(url+'/action',dict(action='pick',version=1))
        for path in (url,'/posts?feed=latest','/posts?feed=featured','/posts?q=ATUI1_'):
            self.assertNotIn(sample,str(self.guest.call(path)))
        self.assertTrue(self.guest.call(url)['theme'])
        self.assertTrue(self.guest.call(url)['locked'])
        self.assertIn(sample,self.b.call(url)['caption'])


if __name__ == '__main__':
    unittest.main(verbosity=2)
