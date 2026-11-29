import json, glob, os, re, sys, collections
R = '/home/user/wnstjrzzf/recovery'
OUT = R + '/restored'
recs = []
for f in glob.glob(R + '/store/*.jsonl'):
    for line in open(f, encoding='utf-8'):
        line = line.strip()
        if not line: continue
        try: recs.append(json.loads(line))
        except Exception: pass
# dedupe by uuid+tool+path+content hash, sort by time
seen = set(); uniq = []
for r in recs:
    k = (r.get('uuid'), r.get('tool'), r.get('file_path'), hash(str(r.get('content') or r.get('new_string'))))
    if k in seen: continue
    seen.add(k); uniq.append(r)
uniq.sort(key=lambda r: r.get('time') or '')
def rel(p):
    p = p.replace('\\', '/')
    m = re.search(r'/frontline/(.*)$', p)
    if m: return m.group(1)
    return 'other/' + p.split('/')[-1]
files = {}; fails = collections.defaultdict(list); nedit = collections.Counter(); nwrite = collections.Counter(); base_missing = collections.Counter()
for r in uniq:
    p = rel(r['file_path']); t = r['tool']
    if t == 'Write':
        files[p] = r['content']; nwrite[p] += 1
    elif t == 'Edit':
        nedit[p] += 1
        if p not in files:
            base_missing[p] += 1; continue
        s = files[p]; old = r.get('old_string') or ''; new = r.get('new_string') or ''
        if old and old in s:
            files[p] = s.replace(old, new) if r.get('replace_all') else s.replace(old, new, 1)
        else:
            fails[p].append(r.get('time'))
os.makedirs(OUT, exist_ok=True)
rows = []
for p, c in sorted(files.items()):
    d = os.path.join(OUT, p); os.makedirs(os.path.dirname(d), exist_ok=True)
    open(d, 'w', encoding='utf-8', newline='\n').write(c)
    rows.append((p, c.count('\n') + (0 if c.endswith('\n') else 1), nwrite[p], nedit[p] - base_missing[p] - len(fails[p]), len(fails[p])))
allpaths = set(nwrite) | set(nedit)
nobase = sorted(p for p in allpaths if p not in files)
rep = ['# 복원 결과 (자동 합침)', '', f'- 기록 {len(uniq)}건 합침', f'- 복원된 파일 {len(rows)}개, 총 {sum(r[1] for r in rows)}줄', f'- 바탕(Write) 없이 수정 기록만 있는 파일 {len(nobase)}개', '', '## 복원된 파일', '| 파일 | 줄 수 | Write | 적용된 Edit | 실패한 Edit |', '|---|---|---|---|---|']
for p, n, w, e, f in rows: rep.append(f'| {p} | {n} | {w} | {e} | {f} |')
rep += ['', '## 바탕 없음 (수정 기록만 있음)', '| 파일 | 수정 기록 수 |', '|---|---|']
for p in nobase: rep.append(f'| {p} | {nedit[p]} |')
open(R + '/RESTORED_REPORT.md', 'w', encoding='utf-8').write('\n'.join(rep) + '\n')
print(len(uniq), 'records;', len(rows), 'files restored;', sum(r[1] for r in rows), 'lines;', len(nobase), 'no-base;', sum(len(v) for v in fails.values()), 'failed edits')
