"""Bảng phiên âm: đọc file PowerPoint (ký hiệu, ghi chú, từ ví dụ, âm thanh), đọc lại từ ví dụ bằng Kokoro,
và tạo trang so sánh cũ/mới (ghi chú và âm thanh) với bảng đang có trong app.

Cách dùng (chạy trong thư mục tools/am_thanh):
    python kokoro_bang.py --pptx "~/Downloads/Phiên âm.pptx" --data ../../app/data.js --out ../../app/phien-am-moi

Kết quả: thư mục --out chứa ppt_*.mp3 (âm trong PowerPoint), k_<từ>__<giọng>__<tốc độ>.mp3 (Kokoro),
bang.json (bảng mới đọc từ PowerPoint) và index.html (trang nghe so sánh, chọn bản, xuất kết quả).
Giọng Mỹ (af_*, am_*) đọc theo phiên âm Mỹ; giọng Anh (bf_*, bm_*) đọc theo phiên âm Anh.
"""
import argparse, json, os, re, shutil, zipfile

ap = argparse.ArgumentParser()
ap.add_argument('--pptx', required=True)
ap.add_argument('--data', default='../../app/data.js')
ap.add_argument('--out', default='../../app/phien-am-moi')
ap.add_argument('--voices', default='af_sarah,af_heart,bf_emma,bm_george')
ap.add_argument('--speeds', default='0.8,0.9')
ap.add_argument('--ghichu', default='ghi_chu_bang_moi.json', help='ghi chú đề xuất mới')
ap.add_argument('--dry', action='store_true', help='chỉ đọc PowerPoint và in bảng, không tạo âm')
ap.add_argument('--ps', action='append', default=[], help='tự đặt chuỗi âm: "fan=fˈæn" (giọng Mỹ) hoặc "fan@gb=fˈan" (giọng Anh)')
args = ap.parse_args()
os.makedirs(args.out, exist_ok=True)

# ---- 1. Đọc PowerPoint ----
z = zipfile.ZipFile(os.path.expanduser(args.pptx))
slide = z.read('ppt/slides/slide1.xml').decode()
rels = z.read('ppt/slides/_rels/slide1.xml.rels').decode()
rid = {}
for r in re.findall(r'<Relationship [^>]*/>', rels):
    i, t = re.search(r'Id="([^"]+)"', r).group(1), re.search(r'Target="([^"]+)"', r).group(1)
    rid[i] = t.split('/')[-1]
texts, pics = [], []
for m in re.finditer(r'<p:(sp|pic)>.*?</p:\1>', slide, re.S):
    b = m.group(0); off = re.search(r'<a:off x="(\d+)" y="(\d+)"/>', b)
    if not off: continue
    x, y = int(off.group(1)) // 10000, int(off.group(2)) // 10000
    if m.group(1) == 'sp':
        t = ' / '.join(s for s in (''.join(re.findall(r'<a:t>([^<]*)</a:t>', p)) for p in re.findall(r'<a:p>.*?</a:p>', b, re.S)) if s.strip())
        if t.strip(): texts.append((y, x, t))
    else:
        mp3 = [rid[a] for a in re.findall(r'r:(?:link|embed)="([^"]+)"', b) if rid.get(a, '').endswith('.mp3')]
        name = re.search(r'name="([^"]*)"', b).group(1)
        if mp3: pics.append((y, x, mp3[0], name.replace('Listen:', '').strip()))

heads = [(y, x, t) for y, x, t in texts if '|' in t]
notes = [t for y, x, t in texts if y > 600]
cells = []
for y, x, t in sorted(texts):
    if '|' in t or y < 130 or y > 600: continue
    ex = next((t2 for y2, x2, t2 in texts if x2 == x and 25 < y2 - y < 45), None)
    if ex is None: continue                                  # dòng này là từ ví dụ, không phải ký hiệu
    m = re.match(r'^\s*(\S+)\s*(?:\((.*)\))?\s*$', t)
    sym, note = m.group(1), re.sub(r'\s+', ' ', (m.group(2) or '')).strip()
    if note: note = note[0].lower() + note[1:]
    au = next(((f, n) for y3, x3, f, n in pics if 50 < y3 - y < 75 and 0 <= x3 - x < 60), (None, None))
    # nhóm: nguyên âm đơn (trên, trái), nguyên âm đôi (trên, phải), phụ âm (dưới)
    head = next(h[2] for h in heads if (y > 330) == (h[0] > 330) and (y > 330 or (x >= 700) == (h[1] >= 700)))
    cells.append(dict(head=head, sym=sym, note=note, ex=ex, ppt_audio=au[0], ppt_audio_word=au[1], y=y, x=x))
order = {h[2]: i for i, h in enumerate(sorted(heads, key=lambda h: (h[0], h[1])))}
cells.sort(key=lambda c: (order[c['head']], c['y'], c['x']))
for c in cells:
    if c['ppt_audio']:
        dst = 'ppt_' + c['ppt_audio']
        with open(os.path.join(args.out, dst), 'wb') as f: f.write(z.read('ppt/media/' + c['ppt_audio']))
        c['ppt_audio'] = dst
print(len(cells), 'ô;', sum(1 for c in cells if not c['ppt_audio']), 'ô không có âm thanh')

# ---- 2. Bảng cũ trong app + ghi chú đề xuất mới ----
G = json.load(open(args.ghichu, encoding='utf-8'))
for c in cells: c['new_note'] = G['cells'].get(c['sym'], c['note'])
new_notes = G['notes']
src = open(args.data, encoding='utf-8').read()
D = json.loads(src[src.index('{'):src.rindex('}') + 1])
old = {c['sym'].replace('ɡ', 'g'): c for g in D['chart'] for c in g['cells']}
WORDS = {f"w{w['id']:04d}.mp3": w['w'] for w in D['words']}
for c in cells:
    o = old.get(c['sym'].replace('ɡ', 'g'), {})
    c.update(old_note=o.get('hint', ''), old_ex=o.get('ex', ''), old_audio=o.get('audio', ''),
             old_audio_word=WORDS.get(o.get('audio', ''), o.get('ex', '')))

if args.dry:
    for c in cells: print(f"{c['head'][:10]:10} {c['sym']:4} | cũ: {c['old_note']:22} | mới: {c['note']:26} | đề xuất: {c['new_note']:30} | {c['old_ex']:8}→ {c['ex']:8} | ppt: {c['ppt_audio_word']} | app: {c['old_audio_word']}")
    print(notes); raise SystemExit
# ---- 3. Đọc bằng Kokoro ----
import misaki
from kokoro_core import synth, trim, save
md = os.path.join(os.path.dirname(misaki.__file__), 'data')
LEX = {'us': json.load(open(os.path.join(md, 'us_gold.json'))), 'gb': json.load(open(os.path.join(md, 'gb_gold.json')))}
custom = {}
for p in args.ps:
    k, v = p.split('=', 1); w, _, acc = k.partition('@'); custom[(w.lower(), acc or 'us')] = v
def phon(word, acc):
    if (word.lower(), acc) in custom: return custom[(word.lower(), acc)]
    v = LEX[acc].get(word) or LEX[acc].get(word.lower())
    if isinstance(v, dict): v = v.get('None') or v.get('DEFAULT')
    if 'ˈ' not in v: v = v.replace('ˌ', 'ˈ') if 'ˌ' in v else 'ˈ' + v   # từ đọc riêng: luôn có trọng âm
    return v
voices = args.voices.split(','); speeds = [float(s) for s in args.speeds.split(',')]
done = {}
for c in cells:
    w = c['ex']
    if w not in done:
        files = []
        for v in voices:
            acc = 'gb' if v[0] == 'b' else 'us'; ps = phon(w, acc)
            for sp in speeds:
                f = f'k_{w.lower()}__{v}__{sp}.mp3'
                save(trim(synth(ps, sp, v, 'sˈeɪ. ')), os.path.join(args.out, f)); files.append((v, sp, f))
        done[w] = dict(files=files, us=phon(w, 'us'), gb=phon(w, 'gb'))
        print(w, done[w]['us'], done[w]['gb'], flush=True)
    c.update(new=done[w])

json.dump(dict(cells=cells, notes=notes, old_notes=D['notes'], new_notes=new_notes), open(os.path.join(args.out, 'bang.json'), 'w'), ensure_ascii=False, indent=1)

# ---- 4. Trang so sánh ----
PAGE = r"""<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>So sánh bảng phiên âm cũ / mới</title><style>
body{font:15px system-ui,sans-serif;margin:0;background:#f6f6f4;color:#222}
header{position:sticky;top:0;background:#fff;border-bottom:1px solid #ddd;padding:10px 16px;display:flex;gap:12px;align-items:center;z-index:2;flex-wrap:wrap}
header b{flex:1}main{padding:12px 16px;max-width:1100px}h2{font-size:15px;margin:22px 0 8px;color:#555}
.c{background:#fff;border:1px solid #e2e2e2;border-radius:10px;padding:12px;margin-bottom:10px;display:grid;grid-template-columns:90px 1fr;gap:12px}
.c.done{border-color:#7bb07b}.sym{font-size:30px;font-weight:600;text-align:center;align-self:start}
.row{display:grid;grid-template-columns:110px 1fr 1fr 1.3fr;gap:8px;align-items:center;padding:4px 0;border-bottom:1px dashed #eee}
.row .k{color:#777;font-size:13px}.old{color:#666}.new{font-weight:500}.chg{background:#fff4c2;border-radius:4px;padding:0 4px}
.warn{color:#b3261e;font-size:13px}.btn{border:1px solid #ccc;background:#fff;border-radius:6px;padding:4px 8px;cursor:pointer;margin:2px}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;margin-top:6px}
.o{display:flex;border:1px solid #ccc;border-radius:8px;overflow:hidden}.o button{border:0;background:#f3f3f3;padding:6px 8px;cursor:pointer}
.o button.pl{flex:1;text-align:left;background:#fff}.o.sel{border-color:#2e7d32;box-shadow:0 0 0 2px #2e7d3233}.o.sel button.ch{background:#2e7d32;color:#fff}
.opt{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;font-size:13px}.opt label{border:1px solid #ccc;border-radius:14px;padding:3px 10px;cursor:pointer}
.opt input{display:none}.opt input:checked+span{font-weight:600;color:#2e7d32}
input.n{width:100%;margin-top:8px;padding:6px 8px;border:1px solid #ccc;border-radius:6px;box-sizing:border-box}
.legend{font-size:13px;color:#555}
</style><header><b>Bảng phiên âm: cũ (app) ↔ mới (PowerPoint + Kokoro) — <span id="cnt"></span></b>
<label class="legend"><input type="checkbox" id="onlychg" onchange="render()"> Chỉ hiện ô có thay đổi</label>
<button class="btn" onclick="exp()">Xuất kết quả</button></header><main id="m"></main>
<script>
const B=__DATA__, K='tp.bang.v1', st=JSON.parse(localStorage[K]||'{}'), au=new Audio();
const play=f=>{au.src=f+'?v='+Date.now();au.play()};
const esc=s=>(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const key=c=>c.sym;const B_done=()=>B.cells.filter(c=>{const s=st[c.sym]||{};return s.f||s.n||s.note}).length;
function render(){let h='',head='',n=0;const only=onlychg.checked;
for(const c of B.cells){const s=st[key(c)]||{};const isDone=s.f||s.n||s.note;if(isDone)n++;
 const nc=c.new_note!==c.note||c.note!==c.old_note, ec=c.ex!==c.old_ex;
 if(only&&!nc&&!ec)continue;
 if(c.head!==head){head=c.head;h+=`<h2>${esc(head)}</h2>`}
 h+=`<div class="c ${isDone?'done':''}"><div class="sym">${esc(c.sym)}</div><div>
 <div class="row"><span class="k"></span><span class="k">App hiện tại</span><span class="k">PowerPoint (cũ)</span><span class="k">Đề xuất mới</span></div>
 <div class="row"><span class="k">Ghi chú</span><span class="old">${esc(c.old_note)||'<i>(trống)</i>'}</span><span class="old">${esc(c.note)||'<i>(trống)</i>'}</span><span class="new ${c.new_note!==c.note?'chg':''}">${esc(c.new_note)}</span></div>
 <div class="row"><span class="k">Từ ví dụ</span><span class="old">${esc(c.old_ex)}</span><span class="new ${ec?'chg':''}">${esc(c.ex)}</span><span class="new">${esc(c.ex)}</span></div>
 <div class="row"><span class="k">Âm cũ</span><span><button class="btn" onclick="play('../audio/${c.old_audio}')">▶ app: ${esc(c.old_audio_word)}</button></span>
  <span style="grid-column:span 2">${c.ppt_audio?`<button class="btn" onclick="play('${c.ppt_audio}')">▶ PowerPoint: ${esc(c.ppt_audio_word)}</button>${c.ppt_audio_word.toLowerCase()!==c.ex.toLowerCase()?` <span class="warn">đọc từ khác "${esc(c.ex)}"</span>`:''}`:'<span class="warn">PowerPoint không có âm thanh</span>'}</span></div>
 <div class="row" style="border:0"><span class="k">Âm mới (Kokoro)<br><small>Mỹ: ${esc(c.new.us)}<br>Anh: ${esc(c.new.gb)}</small></span><span style="grid-column:span 3"><div class="g">`;
 for(const [v,sp,f] of c.new.files)h+=`<div class="o ${s.f===f?'sel':''}"><button class="pl" onclick="play('${f}')">▶ ${v[0]==='b'?'🇬🇧':'🇺🇸'} ${v.slice(3)} ${sp}</button><button class="ch" onclick="pick('${key(c)}','${f}')">chọn</button></div>`;
 h+=`</div></span></div>
 <div class="opt">Ghi chú dùng: ${[['mới','đề xuất mới'],['ppt','PowerPoint'],['app','app hiện tại']].map(([v,l])=>`<label><input type="radio" name="n_${esc(key(c))}" ${(s.note||'mới')===v?'checked':''} onchange="setk('${key(c)}','note','${v}')"><span>${l}</span></label>`).join('')}</div>
 <input class="n" placeholder="Ghi chú thêm (ví dụ: sửa lại ghi chú thành …, hoặc không bản Kokoro nào ổn)" value="${esc(s.n)}" onchange="setk('${key(c)}','n',this.value)"></div></div>`}
h+=`<h2>Ghi chú cuối bảng</h2><div class="c"><div class="sym">ℹ︎</div><div><div class="row"><span class="k">App hiện tại</span><span class="old" style="grid-column:span 3">${B.old_notes.map(esc).join('<br>')}</span></div><div class="row"><span class="k">PowerPoint</span><span class="old" style="grid-column:span 3">${B.notes.map(esc).join('<br>')}</span></div><div class="row"><span class="k">Đề xuất mới</span><span class="new chg" style="grid-column:span 3">${B.new_notes.map(esc).join('<br>')}</span></div>
 <div class="opt">Dùng: ${[['mới','đề xuất mới'],['ppt','PowerPoint']].map(([v,l])=>`<label><input type="radio" name="n_cuoi" ${((st._cuoi||{}).note||'mới')===v?'checked':''} onchange="setk('_cuoi','note','${v}')"><span>${l}</span></label>`).join('')}</div>
 <input class="n" placeholder="Ghi chú thêm" value="${esc((st._cuoi||{}).n)}" onchange="setk('_cuoi','n',this.value)"></div></div>`;
m.innerHTML=h;cnt.textContent=n+'/'+B.cells.length+' ô đã xem'}
function save(){localStorage[K]=JSON.stringify(st);render()}
function setk(k,f,v){st[k]=st[k]||{};st[k][f]=v;localStorage[K]=JSON.stringify(st);if(f!=='n')render();else cnt.textContent=B_done()+'/'+B.cells.length+' ô đã xem'}
function pick(k,f){st[k]=st[k]||{};st[k].f=st[k].f===f?'':f;save()}
function exp(){let t='# Bảng phiên âm: kết quả chọn\n\n| Âm | Từ ví dụ | Bản Kokoro chọn | Ghi chú dùng | Ghi chú thêm |\n|---|---|---|---|---|\n';
for(const c of B.cells){const s=st[key(c)]||{};const nt={'mới':c.new_note,ppt:c.note,app:c.old_note}[s.note||'mới'];t+=`| ${c.sym} | ${c.ex} | ${s.f||'—'} | ${s.note||'mới'}: ${nt||'(trống)'} | ${s.n||''} |\n`}
const q=st._cuoi||{};t+=`\n**Ghi chú cuối bảng:** dùng ${(q.note||'mới')==='mới'?'đề xuất mới':'PowerPoint'}${q.n?' — '+q.n:''}\n`;
navigator.clipboard.writeText(t).catch(()=>{});const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/markdown'}));a.download='chon_bang_phien_am.md';a.click();alert('Đã chép vào bộ nhớ tạm và tải file chon_bang_phien_am.md')}
render();
</script>"""
with open(os.path.join(args.out, 'index.html'), 'w', encoding='utf-8') as h:
    h.write(PAGE.replace('__DATA__', json.dumps(dict(cells=cells, notes=notes, old_notes=D['notes'], new_notes=new_notes), ensure_ascii=False)))
print('Xong. Mở', os.path.join(args.out, 'index.html'))
