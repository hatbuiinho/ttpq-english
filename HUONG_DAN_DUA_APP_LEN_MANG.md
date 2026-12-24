# Hướng dẫn đưa app "Luyện Phiên Âm" lên mạng

Toàn bộ app nằm trong thư mục **`app/`** (khoảng 40 MB, 2.003 file âm thanh).
App chỉ cài được lên điện thoại khi mở qua một đường link **https**, nên cần đưa thư mục này lên một dịch vụ lưu trữ web miễn phí.

## Cách 0 (khuyên dùng): Vercel, tự cập nhật từ GitHub

Mã nguồn đã có trên GitHub: https://github.com/hatbuiinho/ttpq-english

1. Vào https://vercel.com/signup, chọn **Continue with GitHub**.
2. Chọn **Add New… → Project**, rồi **Import** repo `ttpq-english`.
3. Ở màn hình cấu hình:
   - **Root Directory:** bấm **Edit**, chọn thư mục **`app`**. Đây là bước quan trọng nhất.
   - **Framework Preset:** chọn **Other**.
   - **Build Command** và **Output Directory:** để trống / mặc định.
4. Bấm **Deploy**. Vercel cấp link production dạng `https://ttpq-english.vercel.app`.

Lưu ý:
- Mỗi lần push lên nhánh `main`, Vercel tự đăng bản mới; app đã cài trên điện thoại tự nhận bản mới khi có mạng.
- Hãy gửi cho người học **link production** (`….vercel.app` hoặc tên miền riêng), **không** gửi link preview có chuỗi ký tự ngẫu nhiên: link preview mặc định bắt đăng nhập Vercel.
- File `app/vercel.json` đã cấu hình sẵn bộ nhớ đệm: âm thanh và icon được giữ lâu (tiết kiệm băng thông), còn mã app luôn được kiểm tra bản mới.
- Gói miễn phí (Hobby) có khoảng 100 GB băng thông mỗi tháng (mỗi lượt "Tải toàn bộ âm thanh" tốn ~36 MB) và chỉ dành cho mục đích phi thương mại.

## Cách 1: Netlify, kéo thả thư mục

1. Vào https://app.netlify.com/signup và tạo tài khoản miễn phí (có thể đăng nhập bằng Google hoặc GitHub).
2. Vào https://app.netlify.com/drop
3. Mở Finder, **kéo cả thư mục `app`** thả vào ô "Drag and drop your site output folder here".
4. Chờ tải lên xong (khoảng 1–3 phút), Netlify cấp một link dạng `https://ten-ngau-nhien.netlify.app`.
5. (Tuỳ chọn) Vào **Site configuration → Change site name** để đổi thành tên dễ nhớ, ví dụ `luyen-phien-am.netlify.app`.

**Cập nhật về sau:** vào trang site trên Netlify, chọn tab **Deploys**, rồi kéo thả lại thư mục `app` vào ô "Need to update your site?".

## Cách 2: Cloudflare Pages

1. Tạo tài khoản tại https://dash.cloudflare.com/sign-up
2. Vào **Workers & Pages → Create → Pages → Upload assets**.
3. Đặt tên project, kéo thả thư mục `app`, bấm **Deploy**.
4. Link có dạng `https://ten-project.pages.dev`.

> Không nên dùng cách tải file lên GitHub qua trình duyệt: GitHub chỉ cho tải tối đa 100 file mỗi lần, trong khi app có hơn 2.000 file âm thanh.

## Cài app lên điện thoại

- **iPhone/iPad:** mở link bằng **Safari**, bấm nút **Chia sẻ** (ô vuông có mũi tên lên), chọn **Thêm vào MH chính**.
- **Android:** mở link bằng **Chrome**, bấm menu **⋮**, chọn **Cài đặt ứng dụng** hoặc **Thêm vào màn hình chính**.

Sau khi cài, vào **Cài đặt** (bánh răng góc phải) và bấm **Tải toàn bộ âm thanh (~36 MB)** để học được khi không có mạng.

## Ghi chú

- Tiến độ học lưu ngay trên từng điện thoại. Nếu xoá app hoặc xoá dữ liệu trình duyệt thì tiến độ sẽ mất. Vào **Cài đặt → Sao lưu dữ liệu → Lưu ra file** để giữ lại, và **Khôi phục** để nạp lại hoặc chuyển sang máy khác.
- Trên iPhone, app mở từ màn hình chính và app mở trong Safari lưu tiến độ riêng. Nên học bằng app đã cài.
- Chạy thử trên máy tính: mở Terminal tại thư mục `TTPQEnglish` và chạy `python3 -m http.server 8765 -d app`, rồi vào http://localhost:8765
