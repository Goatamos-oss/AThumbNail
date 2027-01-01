"""Loopback backend for community-browser.cjs. Nothing is ever sent to GitHub."""
import json
import sys
from community_api import CommunityTests, account

test = CommunityTests()
test.setUp()
try:
    cookies = []
    for client, uid, name in ((test.a, 5012, 'TestMaker'), (test.mod, account.OWNER, 'SiteTester'),
                              (test.b, 9021, 'TestFan')):
        client.login(uid, name)
        cookies.append({'name': account.SESSION, 'value': client.cookies[account.SESSION]})
    if '--legacy' in sys.argv or '--submission' in sys.argv:
        test.mod.call('/admin/reviewers', {'id':'5012','enabled':True})
    if '--submission' in sys.argv:
        from contextlib import closing
        from community import catalog
        with closing(catalog.connect(test.api.database)) as db, db:
            db.execute('INSERT INTO reviewer_badges VALUES(5012)')
    if '--creator' in sys.argv:
        from community_api import post
        sample = test.a.call('/posts', post(title='雪夜测试'), 201)
        path = '/posts/'+str(sample['id'])+'/action'
        live = test.mod.call(path, dict(action='pick', version=1))
        for action in ('like', 'save'):
            test.b.call(path, dict(action=action, version=live['version'], on=True))
        for client, text in ((test.b, '测试评论'), (test.a, '谢谢观看')):
            client.call('/comments/'+str(sample['id']), dict(body=text))
    if '--dashboard' in sys.argv:
        import time
        from contextlib import closing
        from community import catalog
        from community_api import post
        with closing(catalog.connect(test.api.database)) as db, db:
            db.executemany('INSERT INTO accounts(id,login,alias,joined) VALUES (?,?,?,?)',
                           [(-100-i, 'member'+str(i), '测试创作者'+str(i),
                             int(time.time())-(i*i*13667)%600000) for i in range(25)])
        sample = test.a.call('/posts', post(title='冬夜的灯光'), 201)
        path = '/posts/'+str(sample['id'])+'/action'
        live = test.mod.call(path, dict(action='pick', version=1))
        test.b.call(path, dict(action='like', version=live['version'], on=True))
        test.b.call('/comments/'+str(sample['id']), dict(body='窗户里的暖光很好看！用的是什么材质？'))
        test.b.call(path, dict(action='report', version=live['version'], reason='测试举报'))
        test.a.call('/posts', post(idx=2, title='向雪山出发'), 201)
    if '--email' in sys.argv:
        from community import email_login
        email_login.CONFIG = dict(domains=list(email_login.DOMAINS), key=b'test-only'*4)

        def mailbox(address, code):
            # In-process test inbox. Pass the code only to the parent test
            # runner through its private pipe, never to an HTTP client.
            print(json.dumps(dict(inbox=code)), flush=True)

        email_login.deliver = mailbox
    if '--support' in sys.argv:
        from contextlib import closing
        from community import catalog, support
        from community_api import post
        support.CONFIG = dict(home='https://afdian.com/a/EXAMPLE_ONLY', binding_key='48'*32,
                              creator='EXAMPLE_ONLY', theme=b'{}', preview=None)
        with closing(catalog.connect(test.api.database)) as db, db:
            db.execute('INSERT INTO support_members VALUES (?,?,?,?,?)',
                       (9021, 'fixture', 'plan', support.now()+3600, support.now()))
        sample = test.b.call('/posts', post(video='BV17VCSzfEKP'), 201)
        test.mod.call('/posts/'+str(sample['id'])+'/action', dict(action='pick', version=1))
    print(json.dumps(dict(port=test.api.server_address[1], cookies=cookies)), flush=True)
    sys.stdin.readline()
finally:
    test.doCleanups()
