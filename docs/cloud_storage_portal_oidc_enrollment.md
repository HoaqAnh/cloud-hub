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
