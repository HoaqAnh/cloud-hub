# Nghiệm thu MVP CloudHub

Chạy trên CloudHub local với tài khoản thử nghiệm Google Drive, Dropbox và OneDrive cá nhân. Dùng một thư mục riêng trên mỗi dịch vụ, một ảnh, một PDF và một tệp mẫu 100 MB. Chỉ di chuyển hoặc đưa vào thùng rác các tệp mẫu dùng cho đợt nghiệm thu.

## Dịch vụ lưu trữ thật

| Ca kiểm tra | Kết quả mong đợi | Google Drive | Dropbox | OneDrive |
| --- | --- | --- | --- | --- |
| Kết nối, kết nối lại, ngắt kết nối | Hiển thị đúng trạng thái. Kết nối lại giữ liên kết cũ. Ngắt kết nối loại bỏ liên kết khỏi CloudHub. | Chờ kiểm tra | Chờ kiểm tra | Chờ kiểm tra |
| Duyệt thư mục và phân trang | Breadcrumb đúng. Có thể tải trang tiếp theo khi thư mục còn mục chưa hiển thị. | Chờ kiểm tra | Chờ kiểm tra | Chờ kiểm tra |
| Tìm kiếm, lọc và sắp xếp | Tìm được tệp mẫu theo tên, đúng nhóm dịch vụ và đúng bộ lọc, thứ tự đã chọn. | Chờ kiểm tra | Chờ kiểm tra | Chờ kiểm tra |
| Upload và download 100 MB | Tải lên hoàn tất. Tệp tải về có cùng SHA-256 với tệp gốc. | Chờ kiểm tra | Chờ kiểm tra | Chờ kiểm tra |
| Tạo thư mục, đổi tên, đưa vào thùng rác | Danh sách cập nhật sau từng thao tác. Hủy hộp thoại xác nhận giữ nguyên tệp mẫu. | Chờ kiểm tra | Chờ kiểm tra | Chờ kiểm tra |
| Xem trước ảnh/PDF | Mở được ảnh và PDF trong CloudHub. | Chờ kiểm tra | Chờ kiểm tra | Chờ kiểm tra |
| Quota | Dashboard hiển thị dung lượng của tài khoản kết nối. | Đạt | Đạt | Đạt |

Đăng nhập CloudHub bằng Google, tải lại trang để kiểm tra khôi phục phiên rồi đăng xuất. Khi một dịch vụ không phản hồi hoặc yêu cầu kết nối lại, kiểm tra Explorer và tìm kiếm vẫn dùng được với hai dịch vụ còn lại. Ghi kết quả cùng commit được kiểm tra và `X-Request-ID` nếu có lỗi.

Kiểm tra ngày 05/12/2026 trên bản ứng dụng `506ffbe`: Explorer mở được trong phiên đã đăng nhập. Dashboard hiển thị cả ba dịch vụ đang kết nối và có số liệu quota cho cả ba tài khoản. Các thao tác thay đổi dữ liệu chờ xác định thư mục dành riêng cho nghiệm thu.

## Di chuyển giữa các tài khoản

| Ca kiểm tra | Kết quả mong đợi | Cách kiểm tra |
| --- | --- | --- |
| Di chuyển thành công | Tệp đích khớp SHA-256. Tệp nguồn nằm trong thùng rác. | Tài khoản thật, dùng tệp mẫu |
| Upload đích thất bại | Tệp nguồn còn nguyên. | Mô phỏng lỗi upload trong `TransferServiceTest` |
| Upload đích thành công nhưng xóa nguồn thất bại | Thử lại chỉ xử lý tệp nguồn. Gọi thử lại lần nữa không tải lên hoặc xóa thêm lần nào. | Mô phỏng lỗi xóa trong `TransferServiceTest` |
