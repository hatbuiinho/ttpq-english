"""Trang nghe so sánh tốc độ 0.8 và 0.75 (giọng Heart, cùng cách đọc với doc_am_thanh.py)."""
import os, re, sys, json, base64
H = os.path.dirname(os.path.abspath(__file__)); os.chdir(H); sys.path.insert(0, '../am_thanh')
from ipa2k import conv_word
import kokoro_core as K
s = open('doc_am_thanh.py').read(); exec(s[s.index('def stress('):s.index('def make(')])
D = json.load(open('am_thanh.json')); h = ''
for i in (1006, 1017, 1064, 1120, 1141, 1330):
    x = D[str(i)]; chu = re.findall(r"[A-Za-z'’-]+", x['text'])
    ps = ' '.join(am(c, p) + (br if br != '.' else '') for c, (p, br) in zip(chu, x['sent'])).rstrip('.,:') + '.'
    h += f'<h3>{x["text"]}</h3><div class="g">'
    for sp in (.8, .75):
        f = f'nghe_thu/toc_do_{i}_{sp}.mp3'; a = K.trim(K.synth(ps, sp, 'af_heart')); K.save(a, f); print(i, sp, round(len(a) / 24000, 1))
        h += f'<button onclick="p(this,\'data:audio/mpeg;base64,{base64.b64encode(open(f, "rb").read()).decode()}\')">▶ Tốc độ {sp} <small>({len(a) / 24000:.1f} giây)</small></button>'.replace('0.', '0,', 1)
    h += '</div>'
open('nghe_thu/toc_do.html', 'w').write('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>So sánh tốc độ đọc</title><style>body{font:17px system-ui;max-width:720px;margin:auto;padding:16px}.g{display:grid;grid-template-columns:1fr 1fr;gap:8px}button{font-size:16px;padding:12px;text-align:left;border:1px solid #bbb;border-radius:8px;background:#fff}button.on{background:#d9efe2}small{color:#666}</style><h2>Giọng Heart: tốc độ 0,8 và 0,75</h2>' + h + '<script>const a=new Audio();function p(b,f){document.querySelectorAll(".on").forEach(x=>x.classList.remove("on"));b.classList.add("on");a.src=f;a.play()}</script>')
