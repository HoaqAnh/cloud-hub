# Cắt chuyển và rollback xác thực web CloudHub

## Chuẩn bị triển khai

1. Lưu phiên bản frontend, backend và cấu hình đang chạy. Sao lưu PostgreSQL và ghi lại UUID của admin đã có dữ liệu. Kiểm tra có thể khôi phục bản sao lưu.
2. Đặt SPA và các đường dẫn `/api/` sau cùng một origin HTTPS. Trỏ callback Google sign-in tới `/api/auth/oidc/google/callback` tại origin này. Trỏ callback cho từng nhà cung cấp lưu trữ tới `/api/oauth/google/callback`, `/api/oauth/dropbox/callback` và `/api/oauth/onedrive/callback`. Đăng ký chính xác bốn URL ở đúng OAuth client. Môi trường dev mặc định dùng `http://localhost:5173`.
3. Giữ nguyên `CLOUDHUB_TOKEN_KEY` nếu cần tiếp tục dùng các liên kết lưu trữ hiện có. Đặt `CLOUDHUB_GOOGLE_LOGIN_ENABLED=true`, `CLOUDHUB_GOOGLE_LOGIN_CLIENT_ID`, `CLOUDHUB_GOOGLE_LOGIN_CLIENT_SECRET`, `CLOUDHUB_GOOGLE_LOGIN_REDIRECT_URI`, `CLOUDHUB_JWT_KEY`, `CLOUDHUB_JWT_ISSUER` và `CLOUDHUB_SECURE_COOKIES=true`. Lưu bí mật trong secret store. Chi tiết TTL và xoay khóa ở cuối [hướng dẫn OIDC](cloud_storage_portal_oidc_enrollment.md). Nếu chạy nhiều replica, giữ affinity cho các request bắt đầu đăng nhập Google và callback để dùng cùng phiên bắt tay.
4. Áp dụng Flyway V3–V7. Khi đăng nhập Google thành công, CloudHub tạo tài khoản cho danh tính mới và dùng lại UUID của danh tính đã có ánh xạ. Nếu triển khai web riêng, để trống `CLOUDHUB_EXTENSION_CALLBACK_URLS`.
5. Chuyển web và API sang bản mới cùng lúc. Bản này bỏ đăng nhập mật khẩu và quyền API từ phiên servlet cũ. Cấu hình bảo mật ở reverse proxy phải loại query string, request/response body và các header `Authorization`, `Cookie`, `Set-Cookie`, `Location` khỏi log, trace và APM. Đặt timeout của proxy đủ dài cho file lớn (backend mặc định 30 phút qua `CLOUDHUB_STREAM_TIMEOUT`) và tắt response buffering cho `/api/file-streams/`. Giữ callback và lượt tạo quyền tải file cùng origin với SPA.

## Kịch bản kiểm tra sau triển khai

| Luồng | Kết quả cần kiểm tra |
| --- | --- |
| Google OIDC | Đăng nhập lần đầu tạo tài khoản CloudHub. Đăng nhập lại dùng cùng UUID. Ánh xạ đã tồn tại tiếp tục truy cập dữ liệu của UUID đó. Callback không hợp lệ bị từ chối. |
| Refresh và logout | Reload web khôi phục đăng nhập, nhiều request gom vào một lượt refresh, logout thu hồi đúng phiên. Khi refresh hết hạn, SPA trở lại trang đăng nhập. |
| Bảo vệ API | JWT sai chữ ký, issuer, audience hoặc hết hạn, cookie phiên cũ và truy cập chéo người dùng đều bị từ chối. |
| Kết nối lại | Google Drive, Dropbox và OneDrive cập nhật liên kết thuộc UUID cũ. Callback hết hạn, dùng lại, sai nhà cung cấp hoặc sai trình duyệt bị từ chối. |
| Tệp | Tải file lớn bằng trình tải của trình duyệt, mở preview PDF/ảnh với tài khoản sở hữu và hiển thị thumbnail. Hết hạn quyền tải thì quay lại CloudHub để mở lại. |
| Log | Lấy `X-Request-ID` từ các bước trên. Đối chiếu log ứng dụng, reverse proxy và APM chỉ lưu tuyến, trạng thái và thời gian. Kiểm tra không có JWT, cookie, mã trao đổi hoặc khóa phiên. |

Kiểm thử cục bộ dùng phản hồi nhà cung cấp mô phỏng. Chromium đã kiểm tra khôi phục phiên khi reload, bearer và logout. Bản chạy trên PostgreSQL 17 nâng từ V2 lên V7 và giữ nguyên UUID, hash mật khẩu cũ và liên kết lưu trữ của tài khoản thử nghiệm. Nghiệm thu staging được bỏ qua theo quyết định của chủ repo.

## Rollback

Chuyển lưu lượng về cặp frontend và backend trước cắt chuyển. Phục hồi cấu hình callback của phiên bản đó và nạp mật khẩu admin cũ từ secret store nếu phiên bản cũ yêu cầu. Dùng cơ sở dữ liệu hiện tại, giữ nguyên UUID, các tài khoản lưu trữ và `CLOUDHUB_TOKEN_KEY`. V3–V7 chỉ bổ sung bảng, chỉ mục và một cột tùy chọn, nên giữ lại schema khi rollback. Với phiên bản cũ cấu hình Flyway từ chối các migration mới hơn đã chạy, khởi động bản rollback với `SPRING_FLYWAY_IGNORE_MIGRATION_PATTERNS=*:future` trong thời gian rollback. Kiểm tra health, đăng nhập cũ và một liên kết hiện có trước khi mở lưu lượng trở lại. Nếu phải khôi phục từ snapshot, dùng quy trình khôi phục PostgreSQL và tính đến dữ liệu phát sinh kể từ snapshot.
