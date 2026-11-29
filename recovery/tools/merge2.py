import json, glob, os, re, collections
R='/home/user/wnstjrzzf/recovery'; OUT=R+'/restored'
def rel(p):
    p=p.replace('\\','/'); m=re.search(r'/frontline/(.*)$',p)
    return m.group(1) if m else 'other/'+p.split('/')[-1]
edits=collections.defaultdict(list); writes=collections.defaultdict(list)
seen=set()
for f in glob.glob(R+'/store/[ABA]*.jsonl'):
    for l in open(f,encoding='utf-8'):
        try: r=json.loads(l)
        except: continue
        k=(r.get('uuid'),r.get('tool'),r.get('file_path'),hash(str(r.get('content') or r.get('new_string'))))
        if k in seen: continue
        seen.add(k); p=rel(r['file_path'])
        (writes if r['tool']=='Write' else edits)[p].append(r)
snaps=collections.defaultdict(list)
for l in open(R+'/store/snapshots.jsonl',encoding='utf-8'):
    r=json.loads(l)
    if r['kind']=='orig': snaps[rel(r['file_path'])].append(r)
def apply(s,r):
    old=r.get('old_string') or ''; new=r.get('new_string') or ''
    if old and old in s: return (s.replace(old,new) if r.get('replace_all') else s.replace(old,new,1)),True
    return s,False
rows=[]; allp=set(writes)|set(edits)|set(snaps)
for p in sorted(allp):
    ed=sorted(edits.get(p,[]),key=lambda r:r['time']); wr=sorted(writes.get(p,[]),key=lambda r:r['time'])
    cand=[]
    # (a) latest full snapshot (file before an edit), then replay that edit and later ones
    if snaps.get(p):
        sn=sorted(snaps[p],key=lambda r:r['time'])[-1]; s=sn['content']
        idx=max([i for i,e in enumerate(ed) if e['time']<=sn['time']],default=None)
        start=idx if idx is not None else 0
        ok=bad=0
        for e in ed[start:]:
            s,g=apply(s,e); ok+=g; bad+=(not g)
        cand.append(('snap',s,ok,bad,sn['time']))
    # (b) latest Write then later edits
    if wr:
        w=wr[-1]; s=w['content']; ok=bad=0
        for e in ed:
            if e['time']>w['time']:
                s,g=apply(s,e); ok+=g; bad+=(not g)
        cand.append(('write',s,ok,bad,w['time']))
    if not cand: continue
    best=sorted(cand,key=lambda c:(c[3],-len(c[1])))[0] if len(cand)>1 and cand[0][3]!=cand[1][3] else cand[0]
    if len(cand)>1:  # prefer snapshot when it is not worse (it reflects the real file)
        best=cand[0] if cand[0][3]<=cand[1][3] else cand[1]
    src,s,ok,bad,t=best
    d=os.path.join(OUT,p); os.makedirs(os.path.dirname(d),exist_ok=True)
    open(d,'w',encoding='utf-8',newline='\n').write(s)
    rows.append((p,s.count('\n')+(0 if s.endswith('\n') else 1),src,ok,bad,t))
rep=['# 복원 결과 v2 (전체 파일 스냅샷 + 수정 기록)','',f'- 복원된 파일 {len(rows)}개, 총 {sum(r[1] for r in rows)}줄','','| 파일 | 줄 수 | 출처 | 적용 | 실패 | 기준 시각 |','|---|---|---|---|---|---|']
for r in rows: rep.append('| %s | %d | %s | %d | %d | %s |'%r)
open(R+'/RESTORED_REPORT_v2.md','w',encoding='utf-8').write('\n'.join(rep)+'\n')
print(len(rows),'files',sum(r[1] for r in rows),'lines; failed edits',sum(r[4] for r in rows))
for r in rows:
    if r[0] in ('godot/scripts/World.cs','godot/scripts/Hud.cs','godot/scripts/Main.cs','godot/scripts/Overlay.cs','godot/scripts/WorldBuild.cs','godot/scripts/Ui.cs','godot/scripts/MapData.cs','godot/scripts/Sprites.cs','godot/lang/en.json','godot/lang/ko.json','godot/scripts/MenuScreen.cs','godot/scripts/NewGameScreen.cs','godot/scripts/MapRenderer.cs'): print(r)
