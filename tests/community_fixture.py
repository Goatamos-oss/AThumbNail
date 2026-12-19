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
    print(json.dumps(dict(port=test.api.server_address[1], cookies=cookies)), flush=True)
    sys.stdin.readline()
finally:
    test.doCleanups()
