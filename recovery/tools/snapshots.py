import json, glob, re, os
R='/home/user/wnstjrzzf/recovery'
D='/root/.claude/projects/-home-user-wnstjrzzf/b81970ef-b4ff-5363-af12-5a591bf39837/tool-results'
dec=json.JSONDecoder()
def walk(o):
    if isinstance(o,dict):
        yield o
        for v in o.values(): yield from walk(v)
    elif isinstance(o,list):
        for v in o: yield from walk(v)
snaps={}  # path -> list of (time, kind, content)
npages=0
for f in glob.glob(D+'/mcp-claude-code-remote-list_events-*.txt'):
    try:
        txt=open(f,encoding='utf-8').read()
        i=txt.index('{"ccr"'); c,_=dec.raw_decode(txt[i:]); c=c['ccr']
    except Exception: continue
    npages+=1
    for e in c.get('data',[]):
        if 'user' not in e: continue
        t=e['created_at']
        for w in walk(e['user']):
            if 'originalFile' in w and isinstance(w.get('originalFile'),str) and isinstance(w.get('filePath'),str):
                snaps.setdefault(w['filePath'],[]).append((t,'orig',w['originalFile']))
            elif isinstance(w.get('file'),dict) and isinstance(w['file'].get('content'),str) and isinstance(w['file'].get('filePath'),str):
                snaps.setdefault(w['file']['filePath'],[]).append((t,'read',w['file']['content']))
out=open(R+'/store/snapshots.jsonl','w',encoding='utf-8')
cnt=0
for p,l in snaps.items():
    if not re.search('godot|frontline',p,re.I): continue
    seen=set()
    for t,k,c in sorted(l):
        h=hash(c)
        if h in seen: continue
        seen.add(h); cnt+=1
        out.write(json.dumps({'time':t,'kind':k,'file_path':p,'content':c},ensure_ascii=False)+'\n')
print(npages,'pages;',cnt,'snapshots;',len([p for p in snaps if re.search('godot|frontline',p,re.I)]),'files')
