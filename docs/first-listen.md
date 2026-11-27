# Êm 0.8: mở lên nghe ngay

## Thay đổi

- Nút **Bắt đầu** có nhãn trực quan trên desktop; trên màn hình cảm ứng, nút phát, âm lượng và hẹn giờ vẫn lộ diện. Các điều khiển ít dùng nằm trong **⋯**. Ảnh đồng cỏ được ưu tiên tải; WebGL khởi tạo sau khi giao diện có cơ hội vẽ. Âm thanh không chờ model 3D. Không tự phát.
- **⋯ → Tùy chọn → Chế độ hiển thị**: **Tự động** giữ cách thích ứng hiện tại; **Nhẹ** giới hạn độ phân giải render ở 0,8 DPR và giảm tải cảnh/bóng; **Chỉ âm thanh** dùng ảnh tĩnh và không tạo WebGL hay tải GLB ở lần mở mới. Chuyển chế độ không dừng tiếng, đổi bản phối hay đặt lại hẹn giờ. Lựa chọn lưu trên thiết bị. Ảnh mặt vẫn chỉ ở phiên hiện tại; không thay đổi cách xử lý ảnh.
- Khi tải bản thu chậm, giao diện hiện trạng thái và nút **Dùng Mưa nhẹ**. Khi mới bắt đầu, lớp mưa tổng hợp tạm thời vẫn chạy nếu đợi thu âm quá lâu. Nếu chọn bản thu mới và nó thất bại, giữ lại âm đang nghe được thay vì chuyển sang mưa; nếu bản phối mới còn kênh chạy được, các kênh đó vẫn tiếp tục. Khi nguồn duy nhất đang chạy hỏng, vẫn có đường lui sang mưa. Giao diện nhắc rằng khóa màn hình có thể ngắt tiếng.
- Âm lượng tổng, tắt tiếng, fade cuối phiên và đường nối vòng lặp vẫn dùng các đường gain riêng. Chỉ chỉnh mức từng bản thu, không ghi lại hoặc thay các file gốc. Kiểm tra LUFS/true peak bằng FFmpeg; âm miệng vẫn chủ ý nhỏ hơn do chênh lớn giữa mức trung bình và đỉnh. Cần nghe thử tai nghe trên thiết bị thật trước khi tinh chỉnh thêm.

## Đo và kiểm thử lại

Mốc gốc: `5600d599635b325766d1519bf274d411efcaab2b`. Build và phục vụ mỗi phiên bản ở cổng riêng hoặc lần lượt trên một cổng. Dùng cùng một Chromium và cùng cấu hình giữa hai lần đo.

```sh
npm ci
npm run build
npm run preview
# Terminal khác
node scripts/first-listen-benchmark.mjs http://127.0.0.1:4173/ /tmp/em-auto.json
EM_MODES=auto,light,audio node scripts/first-listen-benchmark.mjs http://127.0.0.1:4173/ /tmp/em-modes.json
node scripts/first-listen-soak.mjs http://127.0.0.1:4173/ /tmp/em-soak.json
npm test
npm run demo
npm run verify:offline
npm run verify:source
```

Các script nhận `CHROMIUM_PATH` nếu Chromium không ở đường dẫn hệ thống. Độ trễ phát là từ thao tác đến khi ứng dụng báo phát sau khi engine sẵn sàng, không phải từ thao tác đến âm ra loa. Bài đo bổ sung kiểm tra nút Bắt đầu có nhận con trỏ ở tâm, đếm request GLB, lượt vẽ và tam giác cùng số mẫu khung hình lúc kéo cảnh. Mẫu ngắn có thể dao động; SwiftShader và viewport cảm ứng không đại diện cho GPU Windows/Android hay Safari iPhone.

## Kết quả đo trên Chromium mô phỏng

- Ở kích thước cảm ứng 390 × 844 (DPR 2), cụm nút cảnh trên bản gốc nhận chạm thay nút **Bắt đầu**; bản 0.8 nhận chạm vào đúng nút. Phép đo độ trễ phát dùng Enter trên cả hai bản để không lẫn lỗi bố cục với thời gian mở tiếng.
- Từ thao tác đến lúc app báo đang phát, một lượt đo ghi nhận **1.255 → 525 ms** ở desktop Tự động và **1.727 → 1.174 ms** ở cấu hình cảm ứng Tự động. Mẫu nhỏ, tiến trình khác chạy cùng máy và thời gian kéo cảnh dao động; không dùng hai mẫu này để cam kết phần trăm tăng tốc.
- Desktop 1366 × 768, DPR 1: **Nhẹ** vẽ 670.488 pixel thay vì 1.049.088 ở **Tự động** (giảm khoảng 36%) và tắt render bóng. Đây là giảm kích thước vùng vẽ, không phải tuyên bố FPS tăng 36%.
- Bản gốc và Tự động đều cần 17 request GLB trong mẫu; **Chỉ âm thanh** không tạo canvas hay request GLB. Không kết luận tốc độ khung hình trên phần cứng thật từ các mẫu mô phỏng.
- Chế độ Nhẹ chạy đủ **10 phút thực** trong một phiên. Ứng dụng vẫn phát tại mỗi lần lấy mẫu, thời gian còn lại giảm từ khoảng 30 xuống 20 phút và cảnh tiếp tục sinh khung hình.
- Đo các đoạn vòng lặp gốc bằng FFmpeg: mưa cửa sổ −27,08 LUFS; âm miệng −45,54 LUFS; LEGO −15,90 LUFS. Gain lần lượt từ 1 / 1,4 / 0,7 thành 0,72 / 1,75 / 0,4 để hạ tiếng LEGO đột ngột, giữ khoảng dự phòng đỉnh cho mưa và nâng nhẹ âm miệng. Không cố nâng âm miệng bằng gain lớn vì bản thu có đỉnh −8,57 dBTP dù mức trung bình thấp.

## Nghiệm thu trên thiết bị thật

1. **Windows/Chrome, Android/Chrome:** tải mới trang, thử với cache trống và 4G chậm, cùng góc cảnh. Bấm Bắt đầu khi 3D còn tải; tạm dừng được ngay. Đo lại Tự động/Nhẹ/Chỉ âm thanh, kéo cảnh và chạy 10 phút.
2. **Safari iPhone:** bật một bản thu, thử đổi âm, tắt/bật tiếng, fade khi hết giờ và khóa/mở màn hình. Kiểm tra ứng dụng không tự phát ngoài ý muốn sau khi mở máy. Đối chiếu cảm nhận độ lớn và đường nối âm thanh bằng tai nghe.
3. **Offline:** ba âm tổng hợp vẫn chạy; bản thu trực tuyến không nằm trong HTML. Kiểm tra cả chế độ chỉ âm thanh và phục hồi nguồn từ bản HTML.
