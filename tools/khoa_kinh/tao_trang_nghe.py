"""Tạo nghe_kiem_tra.html: nghe lại âm thanh khóa Kinh, xếp các file bị nghi đọc sai lên đầu."""
import glob, json, os, html
H = os.path.dirname(os.path.abspath(__file__)); os.chdir(H)
r = {}
for f in sorted(glob.glob('ket_qua_am_thanh*.json'), key=lambda f: (f != 'ket_qua_am_thanh.json', f)): r.update(json.load(open(f)))
for f in glob.glob('ket_qua_am_thanh.[0-9].json'): os.remove(f)
json.dump(dict(sorted(r.items())), open('ket_qua_am_thanh.json', 'w'), ensure_ascii=False, indent=0)
D = json.load(open('am_thanh.json'))
TEN_RIENG = {'Buddha', 'Sariputta', 'Kanda', 'First Jhana', 'jhana', 'Dharma', 'karma', 'karmic conditions', 'Sangha', 'Namo', 'Shakya Muni Buddha', 'sutra', 'Deer Park'}
row = lambda k: dict(k=k, t=D[str(int(k[1:]))]['w'] if k[0] == 'w' else D[str(int(k[1:]))]['text'], i=D[str(int(k[1:]))]['ipa'] if k[0] == 'w' else '', p=r[k]['per'])
A = [row(k) for k in r]
rieng = [x for x in A if x['k'][0] == 'w' and x['t'] in TEN_RIENG]
nghi = sorted([x for x in A if x not in rieng and x['p'] >= (.25 if x['k'][0] == 'w' else .15)], key=lambda x: -x['p'])
con = [x for x in A if x not in rieng and x not in nghi]
def sec(t, xs): return f'<h2>{t} ({len(xs)})</h2>' + ''.join(f'<div><button onclick="p(\'{x["k"]}\')">▶</button> <b>{html.escape(x["t"])}</b> <i>{x["i"]}</i> <small>{x["k"]}</small> <label><input type="checkbox" data-k="{x["k"]}"> đọc sai</label></div>' for x in xs)
open('nghe_kiem_tra.html', 'w').write('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Nghe kiểm tra khóa Kinh</title><style>body{font:16px system-ui;max-width:760px;margin:auto;padding:16px}div{padding:6px 0;border-bottom:1px solid #ddd}button{font-size:16px}small{color:#777}label{float:right}#o{position:sticky;top:0;background:#fff;padding:8px 0}</style><h1>Nghe kiểm tra khóa Kinh Chánh Tinh Tấn</h1><p>Đánh dấu file đọc sai rồi gửi danh sách ở ô dưới cho Claude.</p><input id="o" readonly style="width:100%" placeholder="Chưa có file nào bị đánh dấu">'
  + sec('Tên riêng, từ Phạn: nghe hết', rieng) + sec('Máy nghi đọc sai', nghi) + sec('Còn lại: nghe thêm nếu muốn', con)
  + '''<script>const a=new Audio(),K='ttpq.nghe.kinh',S=new Set(JSON.parse(localStorage[K]||'[]'));function p(k){a.src='../../app/audio/'+k+'.mp3';a.play()}function u(){o.value=[...S].join(' ');localStorage[K]=JSON.stringify([...S])}document.querySelectorAll('[data-k]').forEach(c=>{c.checked=S.has(c.dataset.k);c.onchange=()=>{c.checked?S.add(c.dataset.k):S.delete(c.dataset.k);u()}});u()</script>''')
print('tên riêng', len(rieng), '| nghi', len(nghi), '| còn lại', len(con)); print([(x['k'], x['t'][:40], x['p'], r[x['k']]['heard']) for x in nghi])
