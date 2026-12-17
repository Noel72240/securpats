import json
import urllib.request
from pathlib import Path

env = {}
for line in Path('.env').read_text(encoding='utf-8').splitlines():
    if not line or line.startswith('#') or '=' not in line:
        continue
    i = line.index('=')
    env[line[:i]] = line[i + 1 :]

url = env['VITE_SUPABASE_URL']
key = env.get('SUPABASE_SERVICE_ROLE_KEY') or env.get('VITE_SUPABASE_ANON_KEY')

req = urllib.request.Request(
    f'{url}/rest/v1/site_settings?id=eq.global&select=settings',
    headers={'apikey': key, 'Authorization': f'Bearer {key}'},
)
rows = json.load(urllib.request.urlopen(req))
hero = rows[0]['settings'].get('home', {}).get('heroImage', '')
print('hero', hero)

# list storage
body = json.dumps({'prefix': 'images', 'limit': 100}).encode()
req2 = urllib.request.Request(
    f'{url}/storage/v1/object/list/site-assets',
    data=body,
    headers={
        'apikey': key,
        'Authorization': f'Bearer {key}',
        'Content-Type': 'application/json',
    },
    method='POST',
)
try:
    items = json.load(urllib.request.urlopen(req2))
    for it in sorted(items, key=lambda x: x.get('name', '')):
        meta = it.get('metadata') or {}
        print(it.get('name'), meta.get('size'))
except Exception as e:
    print('list err', e)

if hero:
    out = Path('public/hero-home-current.png')
    urllib.request.urlretrieve(hero, out)
    print('saved', out, out.stat().st_size)
