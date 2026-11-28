# Kế hoạch chuyển xác thực CloudHub sang Google OIDC và JWT

## Mục tiêu và phạm vi

CloudHub dùng Google OIDC để xác minh danh tính, tự phát hành JWT access token và quản lý phiên làm mới. API nghiệp vụ dùng chung cơ chế bearer JWT cho web và các client tương lai. Đợt này triển khai và nghiệm thu web. Phần Chrome extension gồm hợp đồng xác thực và điểm tích hợp phía backend. Manifest V3, service worker, popup, side panel và các thao tác file trong extension thuộc giai đoạn sau.

CloudHub hiện dùng `HttpSession` để xác thực API và xác định user trong các controller. Đích chuyển đổi giữ nguyên UUID nội bộ, quyền sở hữu tài khoản lưu trữ và luồng cấp quyền truy cập file của Google Drive, Dropbox và OneDrive.

## Luồng xác thực đích

1. **Đăng nhập web.** SPA chuyển trình duyệt tới backend CloudHub để bắt đầu Google OIDC. Backend xử lý Authorization Code + PKCE, xác minh `state`, `nonce` và Google ID token, rồi ánh xạ `(issuer, subject)` về UUID CloudHub. CloudHub tạo tài khoản ở lần đăng nhập thành công đầu tiên nếu danh tính chưa có ánh xạ. Quyền sở hữu tài nguyên vẫn gắn với UUID CloudHub.
2. **Tạo phiên refresh.** Backend lưu phiên theo UUID và loại client, cùng thời hạn tối đa và giới hạn không hoạt động. Web nhận cookie chứa mã phiên ngẫu nhiên, đặt `HttpOnly`, `Secure` và `SameSite` phù hợp với môi trường. Backend lưu bản băm của mã phiên. CloudHub dùng phiên của mình để duy trì đăng nhập, nên luồng này không cần Google refresh token.
3. **Cấp và dùng JWT.** SPA gọi `POST /api/auth/refresh` bằng cookie và thông tin CSRF sau khi đăng nhập, khi reload hoặc khi cần token mới. Backend trả JWT CloudHub. SPA giữ JWT trong bộ nhớ và gửi `Authorization: Bearer <access_token>` khi gọi `/api/auth/me` và API nghiệp vụ. Spring Security xác thực JWT và controller lấy UUID từ principal để kiểm tra quyền sở hữu tài nguyên.
4. **Làm mới và đăng xuất.** SPA gom các request đồng thời cần làm mới vào một lượt refresh. Backend xử lý đồng thời theo phiên và từ chối phiên hết hạn hoặc bị thu hồi. Logout thu hồi phiên phù hợp, xóa cookie và xóa JWT trong bộ nhớ phía client. JWT đã cấp có thể còn hiệu lực tới `exp`.

## Chuẩn bị tích hợp Chrome extension

Backend tái sử dụng luồng Google OIDC, dịch vụ phiên refresh và cơ chế phát hành JWT của web. Khi có cấu hình extension hợp lệ, backend có thể chuyển về callback đã đăng ký với một mã trao đổi ngắn hạn, dùng một lần và ràng buộc với PKCE của client. Client tương lai đổi mã cùng verifier để nhận JWT và khóa phiên riêng. Khóa phiên chỉ dùng cho refresh và logout. API nghiệp vụ nhận JWT CloudHub.

Ghi lại hợp đồng request/response và mã lỗi. Kiểm thử bằng client mô phỏng các trường hợp callback sai, mã hết hạn hoặc dùng lại và verifier không khớp. Điểm vào dành cho extension mặc định tắt khi thiếu cấu hình. Nghiệm thu và cắt chuyển web có thể tiến hành độc lập với phần này.

## Các công việc và phụ thuộc

| Issue | Kết quả cần đạt | Phụ thuộc |
| --- | --- | --- |
| [#14](https://github.com/HoaqAnh/cloud-hub/issues/14) | Đăng nhập Google OIDC và ánh xạ về UUID CloudHub đã xác minh. | Nền tảng danh tính. |
| [#15](https://github.com/HoaqAnh/cloud-hub/issues/15) | Quản lý khóa ký, cấp JWT ngắn hạn, xác thực bearer và chuyển controller sang principal chung. | Nền tảng API. Có thể làm song song với #14. |
| [#16](https://github.com/HoaqAnh/cloud-hub/issues/16) | Lưu, làm mới và thu hồi phiên. Bảo vệ refresh và logout dùng cookie bằng CSRF. | #14, #15 |
| [#17](https://github.com/HoaqAnh/cloud-hub/issues/17) | SPA đăng nhập, khôi phục khi reload, gọi API bằng bearer và đăng xuất. | #14, #15, #16 |
| [#18](https://github.com/HoaqAnh/cloud-hub/issues/18) | Chuẩn bị hợp đồng và luồng xác thực phía backend cho Chrome extension. | #14, #15, #16 |
| [#19](https://github.com/HoaqAnh/cloud-hub/issues/19) | Bắt đầu liên kết tài khoản lưu trữ bằng bearer. Callback dùng giao dịch ngắn hạn, dùng một lần, gắn với user, nhà cung cấp và trình duyệt đã khởi tạo. | #15, phối hợp #17 |
| [#20](https://github.com/HoaqAnh/cloud-hub/issues/20) | Cập nhật tải file, preview và thumbnail. Giữ khả năng tải file lớn mà không phải nạp toàn bộ file vào bộ nhớ hoặc đặt JWT trong URL. | #15, phối hợp #17 |
| [#21](https://github.com/HoaqAnh/cloud-hub/issues/21) | Nghiệm thu web, ghi lại cách rollback và tắt đăng nhập mật khẩu cùng xác thực API bằng session cũ sau khi kiểm tra thành công. | #14, #15, #16, #17, #19, #20 |

## Quyết định trước khi triển khai

- **TTL access token:** đưa vào cấu hình. Mức khởi điểm đề xuất là 5 phút. Nếu chọn 1–2 phút, kiểm tra lệch đồng hồ, độ trễ refresh và hành vi khi trình duyệt ngủ hoặc mất mạng.
- **Phiên refresh:** xác định thời hạn tối đa, giới hạn không hoạt động, cách xử lý refresh đồng thời và chính sách xoay mã phiên nếu áp dụng.
- **Cấu hình và tài khoản:** đăng ký callback Google theo môi trường, lưu client secret và khóa ký bên ngoài repo, tạo tài khoản cho danh tính Google mới sau khi xác minh.
- **File lớn:** chọn cơ chế tải phù hợp với cách triển khai web trước khi bỏ xác thực file bằng cookie.

## Nghiệm thu và cắt chuyển

- [ ] Danh tính Google mới tự tạo một tài khoản CloudHub và dùng lại UUID đó khi đăng nhập sau. Ánh xạ đã có vẫn truy cập được dữ liệu của UUID cũ.
- [ ] SPA đăng nhập, reload, xử lý JWT hết hạn và logout đúng. Phiên hết hạn hoặc bị thu hồi không cấp được JWT mới.
- [ ] API từ chối token sai chữ ký, issuer, audience hoặc thời hạn. Người dùng không truy cập được tài nguyên ngoài quyền sở hữu.
- [ ] Google Drive, Dropbox và OneDrive liên kết lại được. Callback hết hạn, dùng lại hoặc sai ràng buộc bị từ chối.
- [ ] Download file lớn, preview và thumbnail hoạt động trên web.
- [ ] Log không ghi JWT, cookie, mã trao đổi hay khóa phiên. Có phương án rollback trước khi tắt cơ chế xác thực cũ.

Cấu hình triển khai, kịch bản kiểm tra và rollback nằm trong [runbook cắt chuyển web](cloud_storage_portal_auth_cutover.md). Cấu hình tự tạo tài khoản nằm trong [hướng dẫn Google OIDC](cloud_storage_portal_oidc_enrollment.md). Hợp đồng backend cho Chrome extension nằm trong [tài liệu xác thực extension](cloud_storage_portal_extension_auth.md).
