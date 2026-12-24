# TTPQ English – Phần 7: Luyện tập phiên âm quốc tế

Tài liệu và ứng dụng học **bảng phiên âm quốc tế (44 âm)** và **1000 từ vựng tiếng Anh** có âm thanh, câu mẫu đánh dấu trọng âm, cùng khóa từ vựng theo bài **Kinh Chánh Tinh Tấn**.

## Nội dung

| Đường dẫn | Mô tả |
|---|---|
| `(PHẦN 7) LUYỆN TẬP PHIÊN ÂM QUỐC TẾ.pptx` | Bản PowerPoint gốc (1001 slide, có âm thanh) |
| `(PHẦN 7) … (phương án A).docx / .pdf` | Bản Word để in, dạng bảng 4 cột (54 trang A4) |
| `(PHẦN 7) … (phương án B).docx / .pdf` | Bản Word để in, dạng 2 cột gọn (37 trang A4) |
| `Ban thu Word/` | Các bản thử 10 slide đầu |
| `app/` | Ứng dụng web cài được lên điện thoại (PWA), chạy offline |
| `tools/khoa_kinh/` | Dữ liệu và script tạo khóa Kinh Chánh Tinh Tấn (xem mục bên dưới) |
| `app_fixes.json` | Danh sách lỗi nội dung đã sửa khi đưa vào app |
| `HUONG_DAN_DUA_APP_LEN_MANG.md` | Hướng dẫn đưa app lên mạng và cài lên điện thoại |

## Ứng dụng (thư mục `app/`)

- **Hai khóa học**, chọn ở đầu trang Học: 1000 từ (20 bài × 50 từ) và Kinh Chánh Tinh Tấn (11 bài, 381 từ, câu mẫu trích từ kinh). Tiến độ, ⭐/✓ và lịch ôn lưu theo từ nên dùng chung cho cả hai khóa.
- **Từ nhiều nghĩa:** thẻ của khóa Kinh ghi nghĩa trong kinh và các nghĩa thường gặp khác.
- **Học:** thẻ lật có phiên âm, âm thanh, câu mẫu; nhắc ôn tự động.
- **Cá nhân hoá:** đánh dấu ⭐ Cần học (gom vào "Từ của tôi") hoặc ✓ Đã biết (app bỏ qua), mục tiêu 5/10/20 từ mới mỗi ngày, sao lưu và khôi phục bằng file.
- **Luyện tập:** nghe chọn từ, xem nghĩa chọn từ, nghe câu chọn bản dịch.
- **Phiên âm:** bảng 44 âm, chạm để nghe.
- **Tra cứu:** tìm theo tiếng Anh hoặc tiếng Việt (gõ không dấu được), lọc theo loại từ.
- Cài lên màn hình chính trên Android, iPhone/iPad và máy tính; tải toàn bộ âm thanh (~42 MB) để học offline.

Chạy thử trên máy:

```bash
python3 -m http.server 8765 -d app
```

rồi mở http://localhost:8765

## Khóa Kinh Chánh Tinh Tấn

- `app/khoa-kinh.js` do `tools/khoa_kinh/tao_khoa.py` tạo ra, không sửa tay. `app/data.js` (1000 từ) không bị đụng tới.
- 341 từ mới có id 1001–1341. 40 từ đã có trong 1000 từ dùng lại id cũ nên giữ nguyên tiến độ. Khi học khóa Kinh, các từ này dùng câu mẫu trích từ kinh (`cau_tu_cu.txt`), câu của khóa 1000 từ hiện thành ghi chú nhỏ.
- Sửa nội dung trong `tools/khoa_kinh/`: `danh_sach.json` (từ, nghĩa, bài), `cau_mau.txt` (câu mẫu trích nguyên văn, bản dịch), `ghi_chu.txt` và `ghi_chu_tu_cu.txt` (từ nhiều nghĩa), `ipa_rieng.txt`, `trong_am.txt`, `tu_chuc_nang.txt` (phiên âm, trọng âm).
- **Không chèn, xóa hay đổi thứ tự từ mới trong `danh_sach.json` khi khóa đã đăng**: id sẽ lệch và người học mất tiến độ. Từ mới thêm vào cuối.
- Âm thanh: `doc_am_thanh.py` đọc bằng Kokoro (giọng af_heart, **tốc độ 0.8 cho người mới học**; câu đọc theo âm vị gốc của Kokoro cho tự nhiên, từ nào lệch thì theo phiên âm trên thẻ), tự nghe lại bằng mô hình nhận dạng âm vị và chọn bản khớp phiên âm nhất. Các thẻ có cùng câu mẫu dùng chung một file (trường `sa`). Mở `tools/khoa_kinh/nghe_kiem_tra.html` để nghe lại.

```bash
cd tools/khoa_kinh
python tao_khoa.py            # tạo app/khoa-kinh.js
python doc_am_thanh.py 1317   # đọc lại âm thanh của một số từ
```

Sửa xong nhớ tăng số `SHELL` trong `app/sw.js`.
