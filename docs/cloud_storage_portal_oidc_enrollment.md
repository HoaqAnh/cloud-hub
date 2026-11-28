# Cấp quyền đăng nhập Google cho tài khoản CloudHub

Google OIDC dùng OAuth client loại Web Application riêng. Bật `CLOUDHUB_GOOGLE_LOGIN_ENABLED`, đặt client ID, client secret và đăng ký chính xác URL ngoài trình duyệt tại `CLOUDHUB_GOOGLE_LOGIN_REDIRECT_URI`. Callback có đường dẫn `/api/auth/oidc/google/callback`. SPA và các API dùng cùng origin. Dùng HTTPS và cookie Secure trên staging và production.

CloudHub chỉ cho đăng nhập các danh tính mà người vận hành đã cấp quyền. Để chuyển admin cũ, xác minh quyền kiểm soát tài khoản Google của admin qua kênh đã xác thực, ví dụ phiên hướng dẫn trực tiếp có xác nhận danh tính. Dùng ứng dụng OIDC được tin cậy của tổ chức để lấy `sub` từ ID token do tài khoản đó đăng nhập, sau khi xác minh chữ ký Google, issuer, audience, thời hạn và nonce của yêu cầu. Giữ ID token trong công cụ xác minh. Dùng `sub` của token đã được xác minh và UUID hiện có từ bảng `users`.

Người vận hành sao lưu cơ sở dữ liệu và ghi ánh xạ trong một giao dịch. Ví dụ dưới đây dùng biến `psql` làm tham số SQL.

```sql
BEGIN;
SELECT id, username FROM users WHERE id = :'verified_cloudhub_uuid'::uuid FOR UPDATE;
INSERT INTO oidc_identities (issuer, subject, user_id)
VALUES ('https://accounts.google.com', :'verified_google_subject', :'verified_cloudhub_uuid'::uuid);
COMMIT;
```

Nếu đã có ánh xạ, kiểm tra UUID đã được lưu trước khi xác nhận. Tạo tài khoản mới qua quy trình cấp quyền của người vận hành trước khi thêm ánh xạ. Email Google không tham gia tra cứu tài khoản CloudHub. Các liên kết lưu trữ tiếp tục tham chiếu UUID hiện có. Google Drive dùng bộ cấu hình OAuth riêng.

## JWT CloudHub

Cấu hình `CLOUDHUB_JWT_ISSUER` (URL HTTPS của môi trường), `CLOUDHUB_JWT_AUDIENCE`, và khóa ký riêng `CLOUDHUB_JWT_KEY` (Base64 của ít nhất 32 byte ngẫu nhiên, lưu trong secret store). Đặt `CLOUDHUB_JWT_KEY_ID` riêng cho mỗi khóa. TTL mặc định là 5 phút qua `CLOUDHUB_JWT_TTL=PT5M`. Đồng bộ đồng hồ của các replica để kiểm tra thời hạn.

Để xoay khóa khi triển khai cuốn chiếu, phân phối ID và khóa mới bằng `CLOUDHUB_JWT_ALTERNATE_KEY_ID` và `CLOUDHUB_JWT_ALTERNATE_KEY` cho mọi replica. Sau đó chuyển khóa mới sang vị trí ký chính và khóa cũ sang vị trí phụ. Chờ hết TTL kể từ lần ký cuối bằng khóa cũ rồi xóa khóa phụ. Khi khóa bị lộ, bỏ khóa đó khỏi danh sách xác minh ngay và để client làm mới phiên.

## Phiên web

Mặc định phiên có thời hạn tuyệt đối 7 ngày và hết hạn sau 1 ngày không làm mới. Điều chỉnh qua `CLOUDHUB_SESSION_MAX_AGE` và `CLOUDHUB_SESSION_IDLE_TIMEOUT`. Mỗi lần đăng nhập tạo khóa ngẫu nhiên mới. Backend chỉ lưu bản băm và giữ khóa ổn định trong vòng đời phiên để các tab có thể refresh đồng thời. Refresh và thu hồi tuần tự theo bản ghi phiên. Khi logout, backend thu hồi riêng phiên hiện tại. JWT đã phát hành vẫn có thể dùng đến lúc hết hạn.
