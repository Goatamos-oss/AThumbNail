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
