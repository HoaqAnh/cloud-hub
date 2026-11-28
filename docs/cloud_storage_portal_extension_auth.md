# Hợp đồng xác thực cho Chrome extension

Cấu hình đúng ID của extension được phân phối ở từng môi trường. Để trống `CLOUDHUB_EXTENSION_CALLBACK_URLS` để tắt luồng. Khi bật, khai báo danh sách callback chính xác, phân tách bằng dấu phẩy. Thiết lập `CLOUDHUB_GOOGLE_LOGIN_ENABLED=true` và cấu hình đăng nhập Google theo tài liệu cấp quyền OIDC.

| Môi trường | Callback của ứng dụng Google | Callback của extension |
| --- | --- | --- |
| Dev | `http://localhost:5173/api/auth/oidc/google/callback` | `https://<dev-extension-id>.chromiumapp.org/cloudhub/auth` |
| Staging | `https://<staging-host>/api/auth/oidc/google/callback` | `https://<staging-extension-id>.chromiumapp.org/cloudhub/auth` |
| Production | `https://<production-host>/api/auth/oidc/google/callback` | `https://<production-extension-id>.chromiumapp.org/cloudhub/auth` |

Thay mỗi placeholder bằng giá trị của bản triển khai. Backend so khớp cả URL, gồm đường dẫn và dấu gạch chéo cuối. Dùng chính xác URL trả về từ `chrome.identity.getRedirectURL('cloudhub/auth')`. Google chỉ đăng ký callback của backend.

1. Client tạo PKCE verifier ngẫu nhiên theo RFC 7636 (43–128 ký tự) và tạo challenge `BASE64URL(SHA256(verifier))` không có padding. Giữ verifier trong bộ nhớ trong lúc đăng nhập.
2. Gọi `chrome.identity.launchWebAuthFlow` với URL `GET /api/auth/extension/start` và query `redirect_uri`, `code_challenge`, `code_challenge_method=S256`. Sau khi Google và ánh xạ đã được xác minh, trình duyệt trở về callback với duy nhất tham số `code`. Client so khớp origin và đường dẫn đã yêu cầu trước khi đọc mã.
3. Gửi JSON tới `POST /api/auth/extension/exchange` với `{"code":"…","codeVerifier":"…"}`. Mã hết hạn sau 60 giây và chỉ đổi được một lần. Phản hồi 200 trả `{"accessToken":"…","expiresAt":"<ISO 8601>","sessionKey":"…"}`.
4. Dùng access token qua `Authorization: Bearer …` cho API nghiệp vụ. Khi hết hạn, gửi JSON `{"sessionKey":"…"}` tới `POST /api/auth/extension/refresh`; phản hồi 200 chứa `accessToken` và `expiresAt`. Gửi cùng kiểu JSON tới `POST /api/auth/extension/logout` để thu hồi phiên; phản hồi 204, kể cả khi phiên đã hết hạn. Access token đã phát hành còn hiệu lực đến `expiresAt`.

Các POST dành cho extension dùng `Content-Type: application/json` và không gửi cookie. Client gọi từ extension service worker, với host permission chỉ cho origin CloudHub được cấu hình. Giữ access token trong bộ nhớ. Nếu cần phục hồi qua lần service worker dừng, giữ verifier và khóa phiên trong `chrome.storage.session` giới hạn ở trusted contexts, và xóa sau khi sử dụng hoặc logout. Tránh truyền khóa cho content script, trang web hoặc `chrome.storage.sync`.

| HTTP | Hành vi |
| --- | --- |
| 400 | Tham số start/callback hoặc JSON không hợp lệ, hoặc luồng Google bị hủy sau khi bắt đầu. |
| 403 | Danh tính Google chưa có ánh xạ CloudHub. |
| 404 | Điểm vào extension đang tắt. |
| 401 `INVALID_EXCHANGE` | Mã không hợp lệ, đã dùng, hết hạn hoặc verifier không khớp. |
| 401 `SESSION_INVALID` | Phiên extension không hợp lệ, hết hạn hoặc đã thu hồi. |

Lỗi đăng nhập được trả tại CloudHub. Callback tương tác thành công chỉ mang mã trao đổi. Luồng này tạo phiên riêng với web.
