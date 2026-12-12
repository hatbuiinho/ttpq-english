# Việc cần làm trên GPU server

> 12/12/2026: Đã chạy 14 từ ở mục 1 ngay trên Mac (CPU, khoảng 1,5 phút). Đã nghe chọn và gắn vào app thành `AUDIO_K1` (`wNNNN.k1.mp3`). **Cả 14 từ ở mục 1 đã xong.** Server GPU chỉ cần khi phải đọc lại số lượng lớn.

Cập nhật: 12/12/2026, sau khi nghe hết các tab của trang kiểm tra.

## 1. Từ cần đọc lại bằng Kokoro

Tổng hợp từ các lượt nghe kiểm tra, gồm cả hai tab "đọc sai".

| # | Từ | Phiên âm trên thẻ | Chuỗi âm đưa vào Kokoro | Vấn đề | App đang tạm dùng |
|---|---|---|---|---|---|
| 59 | tickets | /ˈtɪkəts/ | `tˈɪkəts` | ghi chú: cần đọc lại bằng Kokoro | bản gốc đã cắt âm đầu |
| 228 | fastest | /ˈfæstɪst/ | `fˈæstɪst` | nghe như "vastest" | bản gốc |
| 249 | cook | /kʊk/ | `kˈʊk` | nghe như "cookie" | bản gốc |
| 283 | fix | /fɪks/ | `fˈɪks` | nghe như "vixes" | bản gốc đã cắt âm đầu |
| 404 | fixed | /fɪkst/ | `fˈɪkst` | nghe như "vixed" / "vict" | bản gốc |
| 410 | finish | /ˈfɪnɪʃ/ | `fˈɪnɪʃ` | nghe như "vinish": chú ý âm f, không phải v | bản gốc |
| 426 | sixth | /sɪksθ/ | `sˈɪksθ` | cả bản gốc và bản đã thay đều sai | bản gốc |
| 497 | picked | /pɪkt/ | `pˈɪkt` | âm k không rõ | bản đã thay |
| 528 | soft | /sɑːft/ | `sˈɑft` | ghi chú: chạy lại bằng Kokoro | bản gốc đã cắt âm đầu |
| 539 | joined | /dʒɔɪnd/ | `ʤˈYnd` | nghe như "giant" | bản gốc |
| 559 | booked | /bʊkt/ | `bˈʊkt` | nghe như "books" | bản gốc |
| 615 | bite | /baɪt/ | `bˈIt` | ghi chú: chạy lại bằng Kokoro | bản gốc |
| 219 | noisy | /ˈnɔɪzi/ | `nˈYzi` | nghe như "an noisy": âm thừa trước /n/ không cắt được | bản gốc |
| 693 | prove | /pruːv/ | `pɹˈuv` | nghe hơi như "prover" (cả bản gốc lẫn bản đã thay đều chưa chuẩn) | bản đã thay |

Chú ý: f trong fastest, fix, fixed, finish đều bị nghe thành v. Khi nghe chọn các bản Kokoro mới, kiểm tra kỹ âm đầu.

Speaks và sings đã bỏ khỏi danh sách. Speaks dùng bản đã thay; sings dùng bản cắt lần 2. Cả hai đều đã nghe lại và ổn.

## 2. Cách chạy

Script nằm trong `tools/am_thanh/`:

- `kokoro_gen.py`: đọc theo IPA trên thẻ, tự dùng GPU nếu có. Mỗi từ tạo nhiều biến thể (giọng × tốc độ), kèm trang `index.html` để nghe so sánh.
- `ipa2k.py`: chuyển IPA trên thẻ sang chuỗi âm của Kokoro.
- `requirements.txt`: phiên bản thư viện đã chạy được (Python 3.12). Cần có thêm `ffmpeg`.

```bash
cd tools/am_thanh
pip install -r requirements.txt   # cài torch bản CUDA trước nếu server dùng NVIDIA
python kokoro_gen.py --data ../../app/data.js --out ra 59 228 249 283 404 410 426 497 528 539 559 615 219 693
```

- Mặc định dùng 4 giọng (af_heart, af_bella, af_sarah, am_michael) × 3 tốc độ (0.8, 0.9, 1.0), tức 12 bản cho mỗi từ.
- Đổi giọng hoặc tốc độ bằng `--voices` / `--speeds`.
- Nếu một từ đọc chưa đúng âm, tự đặt chuỗi âm bằng `--ps "w0228=fˈæstɪst"`. Ví dụ có thể thử viết khác đi cho âm f.
- Kokoro hay chèn tiếng rung ở đầu câu. Vì vậy f bị nghe thành v, và noisy có "an" ở đầu. Script đọc "say, <từ>" rồi cắt bỏ "say": ranh giới lấy từ thời lượng âm Kokoro trả về, sau đó chỉnh theo tiếng xì hoặc chỗ yên lặng. Tắt bằng `--carrier ""`.
- Ngưỡng cắt khoảng lặng ở đầu và cuối tính theo đỉnh âm lượng, để không cắt mất tiếng xì nhỏ của f.

Đã chạy thử trên Mac (CPU) với từ #59: ra file đúng, bắt đầu bằng tiếng bật hơi /t/, không có tiếng rung thừa.

## 3. Đưa kết quả về app

1. Mở `ra/index.html`, nghe và chọn bản tốt nhất cho mỗi từ.
2. Đổi tên bản đã chọn thành `wNNNN.k1.mp3` (ví dụ `w0228.k1.mp3`), rồi chép vào `app/audio/`.
3. Báo Claude gắn vào app. Việc này gồm: thêm danh sách `AUDIO_K1` vào `app/audio-v2.js`, để `wordAudio` trong `app/app.js` ưu tiên file `.k1.mp3`, và tăng số phiên bản `SHELL` trong `app/sw.js` để máy người học tự nhận bản mới.

## 4. Hiện trạng âm thanh từ đơn trong app (để đối chiếu)

Chế độ mặc định là "Bản gốc". Thứ tự app chọn file cho mỗi từ:

0. `AUDIO_K1` (14 từ ở mục 1): bản Kokoro đọc lại, ưu tiên cao nhất ở mọi chế độ.
1. `AUDIO_CHON_THAY` (61 từ): bản đã thay (Kokoro/ElevenLabs cũ), vì khi nghe thấy tốt hơn bản gốc.
2. `AUDIO_T2` (3 từ: took, sings, forgive): bản cắt lần 2, sửa phần đuôi thừa. Đã nghe lại, cả 3 đều ổn. File mang tên mới (`.t2.mp3`) để trình duyệt không phát bản cũ trong bộ nhớ đệm.
3. `AUDIO_T1` (91 từ): bản gốc đã cắt âm thừa ở đầu.
4. Còn lại: bản gốc trong PowerPoint (`wNNNN.mp3`).

Câu ví dụ (`sNNNN`) chưa kiểm tra lại, vẫn dùng như trước.

Các danh sách trên nằm trong `app/audio-v2.js`. Khi thêm `AUDIO_K1`, nhớ bỏ các từ đó khỏi `AUDIO_T1`, `AUDIO_T2` và `AUDIO_CHON_THAY`. Mỗi lần sửa lại một file, hãy đặt tên file mới thay vì ghi đè, để trình duyệt không phát bản cũ.
