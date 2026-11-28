# Thiết lập đăng nhập Google cho CloudHub

Dùng OAuth client loại Web Application. Đặt `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` dùng chung cho đăng nhập và kết nối Drive, rồi bật `CLOUDHUB_GOOGLE_LOGIN_ENABLED`. Callback có đường dẫn `/api/auth/oidc/google/callback`. SPA và API dùng cùng origin. Dùng HTTPS và cookie Secure trên staging và production.

Khi chạy Vite ở local, mở `http://localhost:5173` và dùng hai giá trị sau trong `.env`. Đăng ký cả hai URL trong **Authorized redirect URIs** của cùng OAuth client trên Google Cloud Console.

```dotenv
CLOUDHUB_GOOGLE_LOGIN_REDIRECT_URI=http://localhost:5173/api/auth/oidc/google/callback
GOOGLE_REDIRECT_URI=http://localhost:5173/api/oauth/google/callback
```

Vite chuyển tiếp callback đến backend. Mỗi luồng dùng origin của callback tương ứng để đưa trình duyệt về frontend. Cookie được gắn với hostname của callback, nên hãy dùng `localhost` nhất quán.

Nếu `.env` cũ có `CLOUDHUB_GOOGLE_LOGIN_CLIENT_ID` và `CLOUDHUB_GOOGLE_LOGIN_CLIENT_SECRET` trùng với cặp dùng chung, có thể xóa hai biến cũ. Môi trường có OAuth client đăng nhập riêng vẫn có thể đặt cả hai biến đó để ghi đè.

Sau khi Google xác thực thành công, CloudHub tự tạo tài khoản ở lần đăng nhập đầu tiên. CloudHub dùng cặp `(issuer, subject)` đã xác minh để trả về cùng UUID ở các lần sau. Các ánh xạ đã có tiếp tục hoạt động. Một danh tính mới nhận tài khoản riêng với danh sách liên kết lưu trữ trống, kể cả khi email trùng với một tài khoản CloudHub khác.

Luồng đăng nhập yêu cầu scope `openid email`. Luồng kết nối Google Drive yêu cầu quyền Drive khi người dùng bấm kết nối.

## JWT CloudHub

Cấu hình `CLOUDHUB_JWT_ISSUER` (URL HTTPS của môi trường), `CLOUDHUB_JWT_AUDIENCE`, và khóa ký riêng `CLOUDHUB_JWT_KEY` (Base64 của ít nhất 32 byte ngẫu nhiên, lưu trong secret store). Đặt `CLOUDHUB_JWT_KEY_ID` riêng cho mỗi khóa. TTL mặc định là 5 phút qua `CLOUDHUB_JWT_TTL=PT5M`. Đồng bộ đồng hồ của các replica để kiểm tra thời hạn.

Để xoay khóa khi triển khai cuốn chiếu, phân phối ID và khóa mới bằng `CLOUDHUB_JWT_ALTERNATE_KEY_ID` và `CLOUDHUB_JWT_ALTERNATE_KEY` cho mọi replica. Sau đó chuyển khóa mới sang vị trí ký chính và khóa cũ sang vị trí phụ. Chờ hết TTL kể từ lần ký cuối bằng khóa cũ rồi xóa khóa phụ. Khi khóa bị lộ, bỏ khóa đó khỏi danh sách xác minh ngay và để client làm mới phiên.

## Phiên web

Mặc định phiên có thời hạn tuyệt đối 7 ngày và hết hạn sau 1 ngày không làm mới. Điều chỉnh qua `CLOUDHUB_SESSION_MAX_AGE` và `CLOUDHUB_SESSION_IDLE_TIMEOUT`. Mỗi lần đăng nhập tạo khóa ngẫu nhiên mới. Backend chỉ lưu bản băm và giữ khóa ổn định trong vòng đời phiên để các tab có thể refresh đồng thời. Refresh và thu hồi tuần tự theo bản ghi phiên. Khi logout, backend thu hồi riêng phiên hiện tại. JWT đã phát hành vẫn có thể dùng đến lúc hết hạn.
