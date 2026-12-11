# Hướng dẫn đưa app "Luyện Phiên Âm" lên mạng

Toàn bộ app nằm trong thư mục **`app/`** (khoảng 40 MB, 2.003 file âm thanh).
App chỉ cài được lên điện thoại khi mở qua một đường link **https**, nên cần đưa thư mục này lên một dịch vụ lưu trữ web miễn phí.

## Cách 1 (khuyên dùng): Netlify, kéo thả thư mục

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

- Tiến độ học lưu ngay trên từng điện thoại. Nếu xoá app hoặc xoá dữ liệu trình duyệt thì tiến độ sẽ mất.
- Trên iPhone, app mở từ màn hình chính và app mở trong Safari lưu tiến độ riêng. Nên học bằng app đã cài.
- Chạy thử trên máy tính: mở Terminal tại thư mục `TTPQEnglish` và chạy `python3 -m http.server 8765 -d app`, rồi vào http://localhost:8765
