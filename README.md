# Nervana · Bản thử 0.3.0

**Chơi ngay** bằng cách nhấp đúp [Nervana.html](Nervana.html) trên PC. Dùng trình duyệt có WebGL 2, bàn phím và chuột. Chỉ cần gửi file này cho người thử. Đồ họa, âm thanh, phông chữ và trò chơi đã nằm trong file. Khi máy chạy chậm, vào **Cài đặt → Đồ họa → Tiết kiệm**.

## Bàn giao đồ họa V2

[Mẫu Semi-Stylized 3D 70/30](assets/ART.md) · [Ảnh gameplay V2](assets/guardian-v2.jpg) · [So sánh trước và sau](assets/compare.html) (mở file HTML sau khi tải repo).

Game dựng hình bằng mã Three.js. [Khung xương và hoạt ảnh](src/actors.js), [giáp và vật liệu](src/hero/), [môi trường](src/world.js) và [camera](src/scene.js) là các điểm bắt đầu khi thay model. [Nervana-Player.html](Nervana-Player.html) là bản xem nhân vật riêng, dựng lại bằng `node build-player.mjs`. Nhân vật trong game đội mũ kín.

Ưu tiên tiếp theo là giải phẫu và khớp của boss, tán cây và ánh sáng. Khi thay model, giữ các điểm gắn kiếm, trang bị và thời điểm chạm đòn. Dùng sân Đấu tập ở góc xoay 32° để đối chiếu với ảnh V2. Đã chụp cảnh V2 trong Chromium offline. Chưa đo FPS trên GPU vật lý hoặc chạy lại toàn bộ kiểm thử sau đợt nâng cấp model V2.

**Camera tự do** — Di chuột trực tiếp để xoay 360° hoặc nghiêng góc nhìn. Nhấn Tab để dùng con trỏ trên HUD và nhấn lại để xoay tiếp. Menu tự trả con trỏ. Nếu trình duyệt chưa bắt chuột sau khi đóng menu, nhấn Tab hai lần để bắt lại. Lăn chuột để chỉnh khoảng cách, nhấn Home để về góc mặc định. WASD và hướng lăn khi giữ phím di chuyển tính theo camera. Q khóa mục tiêu chiến đấu nhưng vẫn cho phép xoay nhìn.

## Thử nhanh bản 0.3

1. Mở **Đấu tập parry**. Dùng **T** để chọn đòn. Bấm chuột phải khi vạch trắng chạm xanh ngọc để gạt Good. Vùng vàng 90 ms nằm giữa hai vùng xanh, đúng lúc đòn chạm. Chọn **Cài đặt → Cỡ parry** để điều chỉnh từ 80% đến 150%. Dùng **Space** để tránh vùng đỏ. Mũi tên dưới chân chỉ hướng lăn theo WASD hoặc hướng đang nhìn nếu đứng yên.
2. Nhấp trái để đánh thường. Bấm trong lúc kiếm đang vung sẽ không nối đòn. Chờ động tác kết thúc rồi bấm lại trong 0,8 giây. Dừng lâu hơn hoặc hoàn tất đòn thứ năm sẽ đưa chuỗi về đầu.
3. Thử **1 → 2 → 3**. Bấm số đầu để ra chiêu. Khi biểu tượng chiêu tiếp theo hiện bên phải nhân vật, bấm số trên biểu tượng trước khi lớp phủ đen che kín. Đòn nối thứ hai và thứ ba có thêm ánh sáng, vệt chuyển động và âm thanh. Dùng **K** để đổi phím hoặc kéo các biểu tượng vào thứ tự mong muốn. Chọn một kỹ năng rồi bấm số từ 0 đến 9 để gán phím. Nếu phím đã dùng, hai kỹ năng sẽ đổi phím cho nhau. Các thay đổi được lưu cho cả đấu tập và hành trình.
4. Mở **Hành trình**, đến gần NPC và nhấn **E**. Nhận nhiệm vụ ở trưởng làng. Hái hai cây có chồi vàng phía nam rồi kéo thảo dược vào bàn chế thuốc. Trong rừng, hạ hai quái rồi về lò rèn. Đặt kiếm hoặc giáp, mảnh đá và da vào các ô trùng hình. Có thể bấm thay cho kéo thả. Chỉ khi xác nhận mới trừ nguyên liệu và vàng.
5. Hạ đủ ba quái để nhận thưởng và lên cấp. Dùng **C** xem nhân vật 3D, kéo xoay, đổi trang bị và cộng điểm. Dùng **B** xem vật phẩm, **R** uống thuốc, **Q** khóa mục tiêu, **H** xem hướng dẫn, **Esc** mở cài đặt. Các thanh âm lượng tổng, chiến đấu và giao diện đều có công tắc riêng.
6. Đi về phía bắc rừng để vào mê cung. Có thể bỏ qua boss rừng. Trên bản đồ nhỏ, cổng có màu xanh lam, quái đỏ, boss cam, thảo dược xanh lá. Mũi tên trắng là vị trí của bạn.

[Quật](assets/parry-quat.jpg) · [Đâm](assets/parry-dam.jpg) · [Phản công](assets/phan-cong.jpg) · [Né](assets/ne.jpg) · [Kết chuỗi](assets/ket-chuoi.jpg)

[Nhân vật](assets/nhan-vat.jpg) · [Ba lô](assets/ba-lo.jpg) · [Lò rèn](assets/lo-ren.jpg) · [Kỹ năng](assets/ky-nang.jpg) · [Nối chiêu](assets/noi-chieu.jpg) · [Cài đặt](assets/cai-dat.jpg)

## Cấp và kỹ năng

Mỗi quái thường cho 10 XP, boss cho 30 XP. Cấp đầu cần 30 XP. Mỗi cấp tiếp theo cần thêm 10 XP. Đấu tập và quái do boss triệu hồi không cho XP. Mỗi lần lên cấp có 2 điểm tự phân bổ. Một điểm tăng 2 công, 12 máu tối đa hoặc 8 thể lực tối đa. Có thể thử cộng, trừ trước khi xác nhận.

| Kỹ năng chủ động | Phím mặc định | Thể lực | Hồi chiêu | Sát thương thử nghiệm |
| --- | --- | --- | --- | --- |
| Chém cung | 1 | 12 | 4 giây | 160% công |
| Lướt đâm | 2 | 14 | 6 giây | 190% công |
| Chấn địa | 3 | 18 | 8 giây | 240% công |

Mỗi kỹ năng có thể dùng riêng. Biểu tượng nối chiêu xuất hiện ở 36% cuối của chiêu đang thi triển, nhận tối đa một lần nối đúng thứ tự. Phím và thứ tự đổi độc lập. Thanh kỹ năng góc dưới bên phải hiển thị thời gian hồi từng chiêu.

## Phạm vi bản thử

- Ba khu chính, một sân tập riêng, bốn NPC, năm loại quái rừng, ba loại quái mê cung và hai boss. Mỗi boss có chuỗi cận chiến, đòn diện rộng, đòn thẳng, triệu hồi và cuồng bạo khi máu dưới 30%.
- Quật dùng vòng thu. Đâm dùng thanh trượt. Mỗi lần gạt tốn 18 thể lực, không có hồi chiêu. Đoạn chậm trước đòn cận chiến dài khoảng 0,5 giây. Vòng thu từ ngoài vào trong, thanh trượt chạy từ trái sang phải. Hai dạng đều có 5 vùng theo thứ tự Hụt → Good 85 ms → Perfect 90 ms → Good 85 ms → Hụt. Đòn cận chiến chờ 130 ms sau điểm chạm mới trừ máu. Good chặn sát thương, địch có thể đánh tiếp ngay.
- Sau Perfect, môi trường chuyển thành lưới đen trắng. Thế giới và địch chạy ở 10% tốc độ trong 3 giây, bạn vẫn di chuyển và đánh bình thường. Hết giờ, sát thương dồn được tính một lần, màu sắc trở lại. Boss bị gạt còn sống sẽ choáng 0,75 giây sau động tác nhận đòn.
- Năm nhịp thử dài 0,45 / 0,50 / 0,54 / 0,60 / 0,75 giây. Đánh thường chỉ nối sau khi hoàn tất động tác. Giữ chuột không tự đánh.
- Hành trình tự lưu trên trình duyệt của máy đang chơi. Tiếp tục từ đầu khu gần nhất, giữ vật phẩm, nhiệm vụ, trang bị và kết quả boss. Quái thường cùng boss chưa hạ sẽ hồi đầy máu. Vào lại mê cung từ rừng hoặc chọn **Chơi lại mê cung** để đổi bố cục và nhóm quái. Đấu tập độc lập với bản lưu.
- Khi mở bản lưu 0.1, các vật phẩm, vàng, nhiệm vụ, trang bị và kết quả boss cũ được giữ lại. Hệ thống mới bắt đầu từ cấp 1, 0 XP.
- Giữ nguyên đường dẫn file và hồ sơ trình duyệt để tiếp tục. Dùng cửa sổ riêng tư, chuyển file hoặc xóa dữ liệu trình duyệt có thể khiến bản lưu không còn truy cập được. Để làm mới tiến độ, dùng **Cài đặt → Hành trình mới** rồi xác nhận.
- Tên riêng, thông số chiến đấu, phần thưởng, giá và công thức là giá trị để PO chơi thử. Số liệu người chơi thực tế chưa có.

## Buổi thử 15 người

Mỗi người nhận một bản riêng. Không cần gửi dữ liệu qua mạng. Ghi nhận riêng ai đã hạ boss mê cung và ai tự chọn chơi thêm lượt nữa trước khi được gợi ý. Mốc tạm thời là 10/15 và 5/15. Có thể xem kết quả bằng **C** hoặc ở màn hình chiến thắng. Chỉ số thắng boss không tự xác định ý định chơi lại.

## Dành cho đội phát triển

- Dùng Node.js 24 và `npm ci` trong thư mục dự án. `npm run build` tạo lại file phát hành. `npm run preview` mở máy chủ cục bộ ở cổng 4173 nếu cần.
- `npm test` kiểm tra luật combat, kinh tế, lối đi và tiến trình. `npm run test:browser` dùng Chromium của Playwright đã cài để mở file khi tắt mạng, thử điều khiển, kiểm tra lưu và chụp các tình huống. Bản phục vụ kiểm tra trong `test-output/` có điều khiển mô phỏng riêng.
- [Tạo hình nhân vật](src/actors.js), [bối cảnh](src/world.js), [hiệu ứng](src/fx.js), [luật chơi](src/game.js), [bản đồ](src/maps.js), [tranh nền và mô tả tạo ảnh](assets/ART.md). Tranh tĩnh ở trình đơn được tạo bằng ImageGen tích hợp. Cảnh chơi, khớp nhân vật và hoạt ảnh được dựng bằng Three.js. Âm thanh được tổng hợp tại máy.
- Giấy phép Three.js và phông chữ Cinzel, Lora, Be Vietnam Pro được nhúng ở cuối file phát hành.
