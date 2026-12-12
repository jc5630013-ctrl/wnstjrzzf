"""artifact.html(화면 시안) → web/index.html(Supabase 연결 버전) 변환.
화면 코드를 한 벌만 유지하기 위해, 저장소/로그인 부분만 치환합니다. 치환이 안 맞으면 즉시 멈춥니다."""
import re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent
s = (root.parent / "artifact.html").read_text(encoding="utf-8")

def rep(a, b, n=1):
    global s
    if s.count(a) != n: sys.exit(f"치환 실패({s.count(a)}개 발견): {a[:80]!r}")
    s = s.replace(a, b)
def cut(start, end, new):
    global s
    i = s.index(start); j = s.index(end, i)
    s = s[:i] + new + s[j:]

# 1) 외부 스크립트
rep("<script>\n/* ===== 설정", '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>\n<script src="config.js"></script>\n<script src="supa-db.js"></script>\n<script>\n/* ===== 설정')
s = re.sub(r'<meta name="claude:search"[^>]*>\n', "", s)

# 2) 연결: 아티팩트 DB → Supabase (설정이 비어 있으면 로컬 모드)
cut("async function connect(){", "async function W(", '''let sb=null;
async function loadProfile(){try{const p=await db.doc("profiles/"+uid).get();myName=p.exists?p.data().name:null}catch{}renderWho()}
async function connect(){
  const cfg=window.JP_CONFIG||{};
  if(cfg.SUPABASE_URL&&cfg.SUPABASE_ANON_KEY&&window.supabase){
    sb=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);
    db=window.createSupaDb(sb);real=true;
    const {data}=await sb.auth.getSession();uid=data.session?data.session.user.id:null;
    if(uid)await loadProfile();
    sb.auth.onAuthStateChange(async(_e,session)=>{const nu=session?session.user.id:null;if(nu!==uid){uid=nu;myName=null;if(uid)await loadProfile();renderWho();changed()}});
    netStatus("ok","서버 연결됨 (Supabase)");
  }else{
    db=makeMock();const m=store.get("me",null);uid=m?m.id:null;myName=m?m.name:null;
    netStatus("wait","로컬 모드 · config.js에 Supabase 정보를 넣으면 서버에 연결돼요");
  }
  renderWho();
  for(const [path,key] of [["works","works"],["sales","sales"],["comments","comments"],["clikes","clikes"],["reports","reports"],["favs","favs"]])
    db.collection(path).onSnapshot(sn=>{S[key]=sn.docs.map(x=>({id:x.id,...x.data()}));if(key==="works")connected=true;changed()},e=>{console.warn(path,e&&e.code)});
  changed();
}
''')
rep("""toast(e&&(e.code==="invalid_argument"||e.code==="revoked"||e.code==="not_granted")?"저장 권한이 없어요 (공유 설정에서 '기여자' 권한이 필요해요)":""", """toast(e&&(e.code==="invalid_argument"||e.code==="revoked"||e.code==="not_granted")?"저장 권한이 없어요. 로그인 상태와 내 작품인지 확인해 주세요.":""")

# 3) 로그인: 이메일 일회용 코드(OTP)
cut("const me=()=>uid&&myName", "const openMenu=", '''const me=()=>uid&&myName?{id:uid,name:myName}:null;
async function setName(n){myName=n;if(real){await W(()=>db.doc("profiles/"+uid).set({name:n}))}else store.set("me",{id:uid,name:n});renderWho()}
const askText=(title,ph,type)=>modal(`<p><b>${title}</b></p><input id="tx" ${type?`type="${type}"`:""} placeholder="${ph}" autocomplete="${type==="email"?"email":"one-time-code"}"><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="ghost" data-n>취소</button><button data-y>확인</button></div>`,(bg,d)=>{const i=$("#tx",bg);i.focus();$("[data-n]",bg).onclick=()=>d("");$("[data-y]",bg).onclick=()=>d(i.value.trim());i.onkeydown=e=>{if(e.key==="Enter")d(i.value.trim())}});
async function loginFlow(){
  const email=await askText("이메일로 로그인","you@example.com","email");if(!email)return false;
  const r=await sb.auth.signInWithOtp({email});if(r.error){toast("메일을 보내지 못했어요: "+r.error.message);return false}
  const code=await askText("메일로 받은 인증 코드를 입력하세요","인증 코드");if(!code)return false;
  const v=await sb.auth.verifyOtp({email,token:code,type:"email"});if(v.error||!v.data.user){toast("코드가 맞지 않아요");return false}
  uid=v.data.user.id;await loadProfile();toast("로그인했어요");return true}
async function ensureMe(){
  if(me())return me();
  if(real){if(!uid&&!await loginFlow())return null;if(!myName){const n=await askName();if(!n)return null;await setName(n)}return me()}
  const n=await askName();if(!n)return null;uid=store.get("me",null)?.id||"U"+Math.random().toString(36).slice(2,7);myName=n;store.set("me",{id:uid,name:n});renderWho();return me()}
function renderWho(){const w=$("#who");w.textContent=uid?`👤 ${myName||"닉네임 설정"} ▾`:"👤 로그인"}
$("#who").onclick=async()=>{closeMenu();
  if(!uid){await ensureMe();route();return}
  const act=await modal(`<p><b>${esc(myName||"내 계정")}</b></p><div style="display:grid;gap:8px"><button data-a="name">닉네임 변경</button><button class="ghost" data-a="out">로그아웃</button><button class="ghost" data-a="">닫기</button></div>`,(bg,d)=>bg.querySelectorAll("[data-a]").forEach(b=>b.onclick=()=>d(b.dataset.a)));
  if(act==="name"){const n=await askName(myName);if(n){await setName(n);toast("닉네임을 바꿨어요")}}
  if(act==="out"){if(real)await sb.auth.signOut();else{store.set("me",null);uid=null;myName=null}myName=null;uid=null;renderWho();toast("로그아웃");route()}};
''')

# 4) 목록 집계는 서버 뷰의 숫자를 사용 (구매자 정보는 노출하지 않음)
rep("const salesOf=w=>(w.sample?w.sales:0)+S.sales.filter(s=>s.wid===w.id).length;",
    "const salesOf=w=>(w.sample?w.sales:0)+(w.salesCount!=null?w.salesCount:S.sales.filter(s=>s.wid===w.id).length);")
rep("const reportsOf=id=>S.reports.filter(r=>r.wid===id).length;",
    "const reportsOf=id=>{const w=S.works.find(x=>x.id===id);return w&&w.reportCount!=null?w.reportCount:S.reports.filter(r=>r.wid===id).length};")

# 5) 한도는 서버가 계산 (my_usage RPC)
rep("async function usage(){const sn=", 'async function usage(){if(sb){const {data,error}=await sb.rpc("my_usage");if(error)throw error;return {works:+data.works,ch:+data.ch,genCh:+data.genCh,genWorks:+data.genWorks}}\n  const sn=')
rep('<br><a id="rs" style="text-decoration:underline">시연용: 오늘 한도 초기화</a>', "")

(root / "web" / "index.html").write_text(s, encoding="utf-8")
print("web/index.html 생성:", len(s), "bytes")
