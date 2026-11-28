# Thiết lập đăng nhập Google cho CloudHub

Dùng OAuth client loại Web Application. Bật `CLOUDHUB_GOOGLE_LOGIN_ENABLED`, đặt client ID và client secret, rồi đăng ký chính xác URL ngoài trình duyệt tại `CLOUDHUB_GOOGLE_LOGIN_REDIRECT_URI`. Callback có đường dẫn `/api/auth/oidc/google/callback`. SPA và API dùng cùng origin. Dùng HTTPS và cookie Secure trên staging và production.

Khi chạy Vite ở local, mở `http://localhost:5173` và đặt `CLOUDHUB_GOOGLE_LOGIN_REDIRECT_URI=http://localhost:5173/api/auth/oidc/google/callback` trong `.env`. Dùng đúng URL này trong **Authorized redirect URIs** của Google Cloud Console. Vite chuyển tiếp callback đến backend. Sau callback, CloudHub dùng origin đã cấu hình để đưa trình duyệt về frontend. Cookie phiên thuộc hostname mà trình duyệt dùng để gọi callback, vì vậy hãy dùng `localhost` nhất quán.

Sau khi Google xác thực thành công, CloudHub tự tạo tài khoản ở lần đăng nhập đầu tiên. CloudHub dùng cặp `(issuer, subject)` đã xác minh để trả về cùng UUID ở các lần sau. Các ánh xạ đã có tiếp tục hoạt động. Một danh tính mới nhận tài khoản riêng với danh sách liên kết lưu trữ trống, kể cả khi email trùng với một tài khoản CloudHub khác.

Luồng đăng nhập yêu cầu scope `openid email`. Luồng kết nối Google Drive dùng cấu hình và callback riêng. Có thể dùng chung OAuth client loại Web Application nếu đã đăng ký cả hai callback.

## JWT CloudHub

Cấu hình `CLOUDHUB_JWT_ISSUER` (URL HTTPS của môi trường), `CLOUDHUB_JWT_AUDIENCE`, và khóa ký riêng `CLOUDHUB_JWT_KEY` (Base64 của ít nhất 32 byte ngẫu nhiên, lưu trong secret store). Đặt `CLOUDHUB_JWT_KEY_ID` riêng cho mỗi khóa. TTL mặc định là 5 phút qua `CLOUDHUB_JWT_TTL=PT5M`. Đồng bộ đồng hồ của các replica để kiểm tra thời hạn.

Để xoay khóa khi triển khai cuốn chiếu, phân phối ID và khóa mới bằng `CLOUDHUB_JWT_ALTERNATE_KEY_ID` và `CLOUDHUB_JWT_ALTERNATE_KEY` cho mọi replica. Sau đó chuyển khóa mới sang vị trí ký chính và khóa cũ sang vị trí phụ. Chờ hết TTL kể từ lần ký cuối bằng khóa cũ rồi xóa khóa phụ. Khi khóa bị lộ, bỏ khóa đó khỏi danh sách xác minh ngay và để client làm mới phiên.

## Phiên web

Mặc định phiên có thời hạn tuyệt đối 7 ngày và hết hạn sau 1 ngày không làm mới. Điều chỉnh qua `CLOUDHUB_SESSION_MAX_AGE` và `CLOUDHUB_SESSION_IDLE_TIMEOUT`. Mỗi lần đăng nhập tạo khóa ngẫu nhiên mới. Backend chỉ lưu bản băm và giữ khóa ổn định trong vòng đời phiên để các tab có thể refresh đồng thời. Refresh và thu hồi tuần tự theo bản ghi phiên. Khi logout, backend thu hồi riêng phiên hiện tại. JWT đã phát hành vẫn có thể dùng đến lúc hết hạn.
