"""Phần dùng chung để đọc bằng Kokoro: tạo âm, cắt từ đệm, cắt khoảng lặng, lưu mp3.
Dùng bởi kokoro_gen.py (từ vựng) và kokoro_bang.py (bảng phiên âm)."""
import subprocess, tempfile
import numpy as np, soundfile as sf, torch
from huggingface_hub import hf_hub_download
from kokoro import KModel

dev = 'cuda' if torch.cuda.is_available() else 'cpu'
print('Thiết bị:', dev)
model = KModel(repo_id='hexgrad/Kokoro-82M').to(dev).eval()
packs = {}
def synth(ps, speed, voice, carrier=''):
    """Kokoro hay chèn tiếng rung ("ơ") ở đầu câu, làm âm đầu từ sai (f nghe thành v, có "an" trước noisy).
    Vì vậy đọc "<từ đệm> <từ>" rồi cắt bỏ từ đệm: lấy ranh giới từ thời lượng âm Kokoro trả về (pred_dur)."""
    if voice not in packs:
        packs[voice] = torch.load(hf_hub_download('hexgrad/Kokoro-82M', f'voices/{voice}.pt'), weights_only=True).to(dev)
    full = carrier + ps
    with torch.no_grad():
        o = model(full, packs[voice][len(full) - 1], speed, return_output=True)
    a = o.audio.detach().cpu().numpy()
    if not carrier: return a
    dur = o.pred_dur.numpy(); hop = len(a) / dur.sum()
    b = int(dur[:1 + len(carrier)].sum() * hop)      # token 0 là phần đệm đầu câu
    return refine_cut(a, b, ps)

VOICELESS = set('sʃfθʧtkph')
fq = np.fft.rfftfreq(480, 1 / 24000)
def cut_prevoicing(a, ps):
    """Kokoro đôi khi chèn tiếng "ơ" trước phụ âm vô thanh đầu từ: cắt từ chỗ bắt đầu tiếng xì / bật hơi.
    (Cùng tiêu chí đã dùng để kiểm tra file gốc: âm đầu tiên của từ bắt đầu bằng s, sh, ch, f, th, t, k, p, h
    phải là tiếng ồn, không được là tiếng rung.)"""
    if ps.replace('ˈ', '').replace('ˌ', '')[:1] not in VOICELESS: return a
    pk = np.max(np.abs(a)) + 1e-9; fr = []
    for i in range(0, len(a) - 480, 120):
        s = a[i:i + 480] / pk * np.hanning(480); S = np.abs(np.fft.rfft(s)) ** 2; tot = S.sum() + 1e-12
        fr.append((i, 10 * np.log10(tot / 480 + 1e-12), S[fq > 2500].sum() / tot, S[(fq > 80) & (fq < 900)].sum() / tot))
    voiced = lambda f: f[1] > -28 and f[3] > 0.55
    noise = lambda f: f[1] > -50 and f[2] > 0.30 and f[3] < 0.5
    fv = next((k for k, f in enumerate(fr) if voiced(f)), None)
    fn = next((k for k, f in enumerate(fr) if noise(f)), None)
    if fv is None or fn is None or fn <= fv or (fn - fv) * 5 > 200: return a
    out = a[fr[fn][0]:].copy(); out[:120] *= np.linspace(0, 1, 120)
    return out

def refine_cut(a, b, ps):
    """Chỉnh điểm cắt quanh ranh giới b (lấy từ pred_dur, thường lệch vài chục ms).
    Từ đệm kết thúc bằng dấu chấm nên có khoảng lặng thật trước từ chính: cắt ở cuối khoảng lặng đó.
    Nếu không thấy khoảng lặng (từ đệm có dấu phẩy): phụ âm xì cắt trước tiếng xì đầu tiên, còn lại cắt ở chỗ yên nhất."""
    F, H = 240, 48; fqs = np.fft.rfftfreq(F, 1 / 24000); pk = np.max(np.abs(a)) + 1e-9
    lo_i, hi_i = max(0, b - int(.25 * 24000)), min(len(a) - F, b + int(.06 * 24000))
    fr = []
    for i in range(lo_i, hi_i, H):
        x = a[i:i + F] / pk; S = np.abs(np.fft.rfft(x * np.hanning(F))) ** 2; t = S.sum() + 1e-12
        fr.append((i, 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9), S[fqs > 2500].sum() / t, S[(fqs > 80) & (fqs < 900)].sum() / t))
    sil = [k for k, f in enumerate(fr) if f[1] < -45]
    if sil:
        k = sil[-1]                                   # khung lặng cuối cùng trước khi từ bắt đầu
        while k + 1 < len(fr) and fr[k + 1][1] < -45: k += 1
        c = fr[k][0] + F - 120                        # giữ ~5 ms lặng trước âm đầu
    else:
        first = ps.replace('ˈ', '').replace('ˌ', '')[:1]; c = None
        if first in set('sʃfθʧh'):
            c = next((i for i, db, hi, lo in fr if i >= b - int(.1 * 24000) and db > -45 and hi > lo), None)
        if c is None: c = min(fr, key=lambda f: f[1])[0] + F // 2
        c -= 72
    out = a[max(0, c):].copy(); out[:120] *= np.linspace(0, 1, 120)
    return out

def trim(a, lead=0.06, tail=0.12):
    env = np.convolve(np.abs(a), np.ones(240) / 240, 'same')
    idx = np.where(env > np.max(env) * 10 ** (-45 / 20))[0]   # ngưỡng so với đỉnh, để không cắt mất tiếng xì nhỏ của f
    if len(idx): a = a[max(0, idx[0] - 240): idx[-1] + 480]
    return np.concatenate([np.zeros(int(lead * 24000)), a, np.zeros(int(tail * 24000))]).astype(np.float32)

def save(a, path):
    with tempfile.NamedTemporaryFile(suffix='.wav') as t:
        sf.write(t.name, a, 24000)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', t.name, '-af', 'highpass=f=70,loudnorm=I=-18:TP=-1.5:LRA=11',
                        '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', path], check=True)

