"""Đọc lại từ bằng Kokoro theo đúng phiên âm IPA trên thẻ (app/data.js), tạo nhiều biến thể để nghe chọn.

Cách dùng (chạy trong thư mục tools/am_thanh):
    python kokoro_gen.py --data ../../app/data.js --out ra 59 228 249 404 410 426 54
    python kokoro_gen.py --data ../../app/data.js --out ra --file danh_sach.txt   # mỗi dòng một số thứ tự từ

Mỗi từ ra nhiều file: ra/w0059__af_heart__0.85.mp3 ... và ra/index.html để nghe so sánh.
Chọn được bản nào thì đổi tên thành w0059.k1.mp3, chép vào app/audio/ rồi báo Claude gắn vào app.

Tuỳ chọn:
    --voices af_heart,af_bella,af_sarah,am_michael   giọng Kokoro (mặc định 4 giọng Mỹ)
    --speeds 0.8,0.9,1.0                              tốc độ đọc
    --ps "w0059=tˈɪkəts"                              tự đặt chuỗi âm Kokoro cho một từ (khi IPA trên thẻ chưa ổn)
"""
import re, argparse, json, os
from ipa2k import word_ps

ap = argparse.ArgumentParser()
ap.add_argument('ids', nargs='*', type=int)
ap.add_argument('--data', default='../../app/data.js')
ap.add_argument('--out', default='ra')
ap.add_argument('--file')
ap.add_argument('--voices', default='af_heart,af_bella,af_sarah,am_michael')
ap.add_argument('--speeds', default='0.8,0.9,1.0')
ap.add_argument('--ps', action='append', default=[])
ap.add_argument('--carrier', default='sˈeɪ. ', help='từ đệm đọc trước rồi cắt bỏ; để rỗng "" nếu không dùng')
args = ap.parse_args()

src = open(args.data, encoding='utf-8').read()
W = {w['id']: w for w in json.loads(src[src.index('{'):src.rindex('}') + 1])['words']}
ids = list(args.ids)
if args.file: ids += [int(x.split()[0]) for x in open(args.file) if x.strip() and x.strip()[0].isdigit()]
custom = dict(x.split('=', 1) for x in args.ps)
os.makedirs(args.out, exist_ok=True)

from kokoro_core import synth, cut_prevoicing, trim, save

voices = args.voices.split(','); speeds = [float(x) for x in args.speeds.split(',')]
rows = []
for i in ids:
    w = W[i]; key = f'w{i:04d}'; ps = custom.get(key) or word_ps(w['ipa'])
    files = []
    for v in voices:
        for sp in speeds:
            f = f'{key}__{v}__{sp}.mp3'
            a = synth(ps, sp, v, args.carrier)
            if not args.carrier: a = cut_prevoicing(a, ps)
            save(trim(a), os.path.join(args.out, f)); files.append((v, sp, f))
    rows.append((i, w['w'], w['ipa'], ps, files)); print(key, w['w'], ps, flush=True)

PAGE = r"""<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Nghe chọn bản Kokoro</title><style>
body{font:15px system-ui,sans-serif;margin:0;background:#f6f6f4;color:#222}
header{position:sticky;top:0;background:#fff;border-bottom:1px solid #ddd;padding:10px 16px;display:flex;gap:12px;align-items:center;z-index:2}
header b{flex:1}main{padding:12px 16px;max-width:980px}
.w{background:#fff;border:1px solid #e2e2e2;border-radius:10px;padding:12px;margin-bottom:10px}
.w.done{border-color:#7bb07b}.h{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}
.h .t{font-size:20px;font-weight:600}.h small{color:#777}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;margin-top:8px}
.o{display:flex;border:1px solid #ccc;border-radius:8px;overflow:hidden}.o button{border:0;background:#f3f3f3;padding:7px 8px;cursor:pointer}
.o button.pl{flex:1;text-align:left;background:#fff}.o.sel{border-color:#2e7d32;box-shadow:0 0 0 2px #2e7d3233}.o.sel button.ch{background:#2e7d32;color:#fff}
input.n{width:100%;margin-top:8px;padding:6px 8px;border:1px solid #ccc;border-radius:6px;box-sizing:border-box}
.cmp{margin-top:6px;font-size:13px}.cmp button{margin-right:4px}
</style><header><b>Nghe chọn bản Kokoro mới — <span id="cnt"></span></b><button onclick="exp()">Xuất kết quả</button></header><main id="m"></main>
<script>
const D=__DATA__, K='tp.kokoro.v1', st=JSON.parse(localStorage[K]||'{}'), au=new Audio();
const play=f=>{au.src=f+'?v='+Date.now();au.play()};
function render(){let h='',n=0;for(const w of D){const s=st[w.k]||{};if(s.f||s.n)n++;
h+=`<div class="w ${s.f||s.n?'done':''}"><div class="h"><span>#${w.i}</span><span class="t">${w.w}</span><span>${w.ipa}</span><small>${w.ps}</small></div>
<div class="cmp">So sánh: <button onclick="play('../audio/${w.k}.mp3')">Bản gốc</button>${w.cur?`<button onclick="play('../audio/${w.cur}')">Bản app đang dùng</button>`:''}</div><div class="g">`;
for(const [v,sp,f] of w.f)h+=`<div class="o ${s.f===f?'sel':''}"><button class="pl" onclick="play('${f}')">▶ ${v.replace(/^a[fm]_/,'')} ${sp}</button><button class="ch" onclick="pick('${w.k}','${f}')">chọn</button></div>`;
h+=`</div><input class="n" placeholder="Ghi chú (nếu không bản nào ổn)" value="${(s.n||'').replace(/"/g,'&quot;')}" onchange="note('${w.k}',this.value)"></div>`}
m.innerHTML=h;cnt.textContent=n+'/'+D.length+' từ'}
function save(){localStorage[K]=JSON.stringify(st);render()}
function pick(k,f){st[k]=st[k]||{};st[k].f=st[k].f===f?'':f;save()}
function note(k,v){st[k]=st[k]||{};st[k].n=v;localStorage[K]=JSON.stringify(st);cnt.textContent=Object.values(st).filter(s=>s.f||s.n).length+'/'+D.length+' từ'}
function exp(){let t='# Chọn bản Kokoro mới\n\n| # | Từ | Bản chọn | Ghi chú |\n|---|---|---|---|\n';
for(const w of D){const s=st[w.k]||{};t+=`| ${w.i} | ${w.w} | ${s.f||'—'} | ${s.n||''} |\n`}
navigator.clipboard.writeText(t).catch(()=>{});const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/markdown'}));a.download='chon_kokoro.md';a.click();alert('Đã chép vào bộ nhớ tạm và tải file chon_kokoro.md')}
render();
</script>"""
def current_file(i):
    """File app đang phát cho từ i (đọc từ app/audio-v2.js nếu có), để so sánh."""
    try:
        js = open(os.path.join(os.path.dirname(os.path.abspath(args.data)), 'audio-v2.js'), encoding='utf-8').read()
    except OSError: return ''
    def L(n):
        m = re.search(n + r' = "([^"]*)"', js)
        return set(m.group(1).split()) if m else set()
    k = f'w{i:04d}'
    if k in L('AUDIO_CHON_THAY'):
        return k + ('.e1.mp3' if k in L('AUDIO_E1') else '.v4.mp3' if k in L('AUDIO_V4') else '.v3.mp3' if k in L('AUDIO_V3') else '.mp3')
    return k + ('.t2.mp3' if k in L('AUDIO_T2') else '.t1.mp3' if k in L('AUDIO_T1') else '.mp3')
data = [dict(i=i, k=f'w{i:04d}', w=wd, ipa=ipa, ps=ps, cur=current_file(i), f=files) for i, wd, ipa, ps, files in rows]
with open(os.path.join(args.out, 'index.html'), 'w', encoding='utf-8') as h:
    h.write(PAGE.replace('__DATA__', json.dumps(data, ensure_ascii=False)))
print('Xong. Mở', os.path.join(args.out, 'index.html'), 'để nghe.')
