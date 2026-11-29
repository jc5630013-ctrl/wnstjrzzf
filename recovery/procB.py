import json,sys,base64,os,glob
p=sys.argv[1]
t=open(p).read()
c=json.loads(t[t.index('{"ccr"'):t.rindex('}')+1])["ccr"]
R="/home/user/wnstjrzzf/recovery/"
def walk(o):
    yield o
    if isinstance(o,dict):
        for v in o.values(): yield from walk(v)
    elif isinstance(o,list):
        for v in o: yield from walk(v)
nw=ne=ni=0
out=open(R+"store/B_old.jsonl","a")
for e in c["data"]:
    ts=e["created_at"]; k=[x for x in e if x!="created_at"][0]; ev=e[k]; uid=ev.get("uuid")
    n=0
    for o in walk(ev):
        if not isinstance(o,dict): continue
        if k=="assistant" and o.get("type")=="tool_use" and o.get("name") in("Write","Edit","MultiEdit"):
            i=o.get("input",{}); fp=i.get("file_path","")
            if "godot" in fp.lower() or "frontline" in fp.lower():
                r={"time":ts,"uuid":uid,"tool":o["name"],"file_path":fp}
                for f in("content","old_string","new_string","replace_all","edits"):
                    if f in i: r[f]=i[f]
                out.write(json.dumps(r,ensure_ascii=False)+"\n")
                if o["name"]=="Write": nw+=1
                else: ne+=1
        if o.get("type")=="image" and isinstance(o.get("source"),dict) and o["source"].get("type")=="base64":
            mt=o["source"].get("media_type","image/jpeg"); ext="png" if "png" in mt else "jpg"
            n+=1
            fn=R+"screenshots/B_%s_%d.%s"%(ts.replace(":","").replace("-",""),n,ext)
            open(fn,"wb").write(base64.b64decode(o["source"]["data"])); ni+=1
out.close()
open(R+"store/B_old.progress","w").write(c["first_id"]+"\n")
print(nw,ne,ni,c["has_more"],c["first_id"],len(c["data"]))
