# 📚 Redis Caching Learning Lab: Chiến lược Tối ưu hiệu năng API phức tạp

Dự án này mô phỏng hành trình tối ưu hóa API `getTenantLandlords` - một trong những API nặng nhất trong hệ thống quản lý bất động sản Multi-tenant. Đây không chỉ là code demo, mà là một giáo trình về tư duy thiết kế hệ thống High-Scalability.

---

## 1. PHÂN TÍCH BÀI TOÁN (The Problem)

### 1.1 Bối cảnh thực tế
API `getTenantLandlords` có nhiệm vụ hiển thị danh sách liên hệ theo phân cấp: 
**Property (Tòa nhà) ➔ Unit (Căn hộ) ➔ Contact (Người thuê/Chủ nhà).**

*   **Dữ liệu khổng lồ:** Một khách hàng Enterprise có thể sở hữu 5,000 Properties, 75,000 Units và ~180,000 Contacts.
*   **Logic phức tạp:** Phải thực hiện Join nhiều bảng, Filter theo nhiều điều kiện (Status, Role, Search, Portfolio) và xử lý Mapping phân cấp ở tầng Application.

### 1.2 Tại sao SQL tối ưu là chưa đủ?
Mặc dù câu lệnh SQL đã được tối ưu (giảm từ 30s xuống ~200ms), hệ thống vẫn đối mặt với:
1.  **Connection Pool Exhaustion:** Mỗi request chiếm 1 kết nối DB. Với High-concurrency, hàng đợi (Wait Queue) sẽ phình to gây timeout.
2.  **Lãng phí CPU/IO:** Việc bắt Database tính toán lại cùng một tập kết quả hàng ngàn lần cho cùng một dữ liệu là cực kỳ lãng phí.
3.  **Giới hạn Scale:** Database là thành phần khó scale ngang nhất. Caching là "lá chắn" bảo vệ Database khỏi các đợt truy cập lặp lại.

---

## 2. PHÂN TÍCH CHI TIẾT CÁC CHIẾN LƯỢC CACHING

Dưới đây là 5 chiến lược phổ biến được cân nhắc cho bài toán này:

### 2.1 Chiến lược 1: Cache-Aside (Lazy Loading)
Đây là chiến lược cơ bản nhất: App tự kiểm tra Redis, nếu không có mới hỏi DB.

```mermaid
graph LR
    App[Application] -- 1. Check Cache --> Redis{Redis}
    Redis -- "Hit" --> Return[Trả kết quả ngay]
    Redis -- "Miss" --> DB[(PostgreSQL)]
    DB -- 2. Lấy dữ liệu --> App
    App -- 3. Ghi vào Cache --> Redis
```
*   **Ưu điểm:** Đơn giản, an toàn (Redis sập vẫn chạy được).
*   **Nhược điểm:** Rủi ro dữ liệu cũ (Stale) cho đến khi TTL hết hạn.

### 2.2 Chiến lược 2: Write-Through / Active Invalidation
Chủ động xóa hoặc cập nhật cache ngay khi dữ liệu gốc thay đổi.

```mermaid
flowchart TD
    Update[PM Cập nhật Tenant] --> DB[(Database)]
    Update --> Invalidate[Xóa Cache Keys liên quan]
    Invalidate --> Redis[(Redis)]
```
*   **Ưu điểm:** Dữ liệu luôn mới (Consistent).
*   **Ứng dụng:** Cực kỳ quan trọng khi hệ thống có chức năng Sync dữ liệu từ bên thứ 3.

### 2.3 Chiến lược 3: Tiered Cache (Phân tầng)
Kết hợp Local RAM (L1) và Redis (L2).

```mermaid
graph TD
    Req[Request] --> L1[Local RAM Cache < 0.01ms]
    L1 -- Miss --> L2[Redis Cache < 1ms]
    L2 -- Miss --> DB[(PostgreSQL)]
```
*   **Ưu điểm:** Tốc độ kinh ngạc, giảm băng thông mạng tới Redis.
*   **Thách thức:** Khó đồng bộ dữ liệu giữa nhiều Pods/Server.

### 2.4 Chiến lược 4: Sliding Window Pagination
Cache toàn bộ danh sách IDs vào Sorted Set của Redis.

```mermaid
sequenceDiagram
    participant App
    participant Redis
    App->>Redis: ZRANGE tl:index:company_1 0 19
    Redis-->>App: Trả về danh sách 20 IDs
    App->>Redis: HMGET tl:detail:company_1 ID1 ID2...
    Redis-->>App: Trả về chi tiết 20 bản ghi
```
*   **Phù hợp:** Các API phân trang, cuộn vô hạn (Infinite scroll).

### 2.5 Chiến lược 5: Stale-While-Revalidate (SWR) + Lock
Trả về dữ liệu cũ (Stale) ngay lập tức và âm thầm cập nhật dữ liệu mới ngầm (Revalidate).

```mermaid
graph TD
    Req[User Request] --> Check{Data trong Cache?}
    Check -- "Fresh" --> Return[Trả ngay < 1ms]
    Check -- "Stale" --> ReturnStale[Trả ngay Data cũ]
    ReturnStale --> Lock[Giành Lock Revalidate]
    Lock -- "Success" --> BG[Gọi DB & Cập nhật Redis ngầm]
```

---

## 3. QUYẾT ĐỊNH KIẾN TRÚC CUỐI CÙNG

Trong bài toán `getTenantLandlords`, chúng ta chọn mô hình **Hybrid: Cache-Aside + Active Invalidation + SWR**.

### Lý do chọn:
1.  **Trải nghiệm người dùng:** Nhờ **SWR**, người dùng luôn nhận được phản hồi ngay lập tức (< 10ms) ngay cả khi cache hết hạn tươi.
2.  **Tính chính xác:** Nhờ **Active Invalidation** tích hợp trong Sync Service, dữ liệu trong cache sẽ được xóa ngay khi hệ thống bên ngoài đồng bộ dữ liệu mới vào.
3.  **An toàn hệ thống:** Nhờ **Distributed Lock**, Database sẽ không bao giờ bị quá tải bởi hiện tượng Cache Stampede.

---

## 4. TRIỂN KHAI (Implementation)

Dự án được cấu trúc theo mô hình OOP chuyên nghiệp để có thể tái sử dụng cho mọi API:

*   **`SWRManager` (Engine lõi):** Xử lý toàn bộ logic phức tạp của SWR, Lock và Revalidation. Đây là thành phần Generic, bạn chỉ cần truyền vào `fetcher` (hàm gọi DB).
*   **`CacheService`:** Wrapper bọc Redis client, cung cấp các phương thức làm việc với cache an toàn.
*   **`SyncService`:** Giả lập luồng nghiệp vụ ghi dữ liệu và thực hiện dọn dẹp cache (Invalidation).
*   **`CacheKeys`:** Tiện ích quản lý tập trung các pattern đặt tên key.

---

## 6. SƠ ĐỒ LUỒNG HOẠT ĐỘNG CỦA DEMO (Demo Operation Flow)

Sơ đồ dưới đây mô tả chính xác cách mà code trong `src/index.ts` và `SWRManager.ts` phối hợp xử lý một Request:

```mermaid
flowchart TD
    %% Tầng nhận yêu cầu
    User((User Request)) --> API[GET /contacts?companyId=1]
    
    subgraph SWR_Engine [SWRManager Engine]
        direction TB
        CheckCache{Kiểm tra Redis}
        CheckCache -- "Có Fresh Key" --> ReturnFresh[1. Trả ngay Data Fresh < 1ms]
        
        CheckCache -- "Chỉ có Data Key (Stale)" --> ReturnStale[2. Trả ngay Data Stale < 1ms]
        ReturnStale --> GetLock{Giành Lock?}
        GetLock -- "Thành công" --> BGTask[Chạy Revalidate ngầm]
        BGTask --> FetchDB[Gọi mockDatabaseQuery 2s]
        FetchDB --> UpdateRedis[Cập nhật Fresh + Data Key]
        UpdateRedis --> ReleaseLock[Giải phóng Lock]
        GetLock -- "Thất bại" --> EndBG((Kết thúc))

        CheckCache -- "Không có gì (Cold Start)" --> GetLockCold{Giành Lock?}
        GetLockCold -- "Thành công" --> BlockingFetch[Gọi mockDatabaseQuery 2s]
        BlockingFetch --> UpdateRedisCold[Cập nhật Fresh + Data Key]
        UpdateRedisCold --> ReturnNew[3. Trả Data mới cho User]
        
        GetLockCold -- "Thất bại" --> Waiting[Đợi 500ms & Thử lấy từ Cache]
        Waiting --> ReturnWait[4. Trả Data do người khác vừa Fetch]
    end

    subgraph Sync_Module [Sync & Invalidation]
        direction TB
        SyncReq[POST /sync] --> UpdateJSON[Update database.json]
        UpdateJSON --> Invalidate[Xóa sạch Fresh + Data Key]
        Invalidate --> ClearDone((Cache Trống))
    end

    %% Kết nối các module
    ReturnFresh --> User
    ReturnStale --> User
    ReturnNew --> User
    ReturnWait --> User
    ClearDone -.-> CheckCache
```

---

## 7. HƯỚNG DẪN THỰC HÀNH

### 5.1 Khởi động
1.  `docker-compose up -d` (Chạy Redis)
2.  `npm install`
3.  `npm run seed` (Tạo database giả lập 2500 contacts)
4.  `npm run dev`

### 5.2 Các kịch bản kiểm chứng (Learning Scenarios)
1.  **Cold Start:** Truy cập API lần đầu. Quan sát độ trễ 2s.
2.  **Zero Latency:** Tải lại trang. Phản hồi < 10ms.
3.  **SWR Magic:** Đợi 60s (hết hạn tươi). Tải lại trang. Bạn sẽ nhận được data ngay, nhưng log terminal sẽ báo `REVALIDATE THÀNH CÔNG` sau đó 2s.
4.  **Sync & Invalidate:** Gọi `POST /sync`. Sau đó gọi lại API GET. Bạn sẽ thấy app phải load lại từ DB vì dữ liệu cũ đã bị xóa chủ động để đảm bảo tính chính xác.

---
*Tài liệu này phục vụ mục đích nghiên cứu về kiến trúc High-scalability.*
