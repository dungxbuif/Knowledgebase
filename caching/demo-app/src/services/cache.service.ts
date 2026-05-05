import * as redis from 'redis';

/**
 * Service quản lý các thao tác với Redis
 * Cung cấp các phương thức bọc (wrapper) để dễ dàng sử dụng và mở rộng.
 */
class CacheService {
    private client: redis.RedisClientType;

    constructor() {
        this.client = redis.createClient({
            url: 'redis://localhost:6379'
        });

        this.client.on('error', (err) => console.error('Redis Client Error', err));
    }

    /**
     * Khởi tạo kết nối tới Redis server
     */
    async connect() {
        if (!this.client.isOpen) {
            await this.client.connect();
        }
    }

    /**
     * Lấy dữ liệu từ cache
     * @param key Cache key
     */
    async get(key: string): Promise<string | null> {
        return await this.client.get(key);
    }

    /**
     * Kiểm tra sự tồn tại của key
     * @param key Cache key
     */
    async exists(key: string): Promise<boolean> {
        const result = await this.client.exists(key);
        return result === 1;
    }

    /**
     * Lưu dữ liệu vào cache với thời gian hết hạn (TTL)
     * @param key Cache key
     * @param seconds Thời gian hết hạn tính bằng giây
     * @param value Dữ liệu cần lưu (String)
     */
    async setEx(key: string, seconds: number, value: string) {
        await this.client.setEx(key, seconds, value);
    }

    /**
     * Thiết lập một key với các tùy chọn nâng cao (như NX - Only Set if Not Exists)
     * Thường dùng cho Distributed Lock.
     * @param key Cache key
     * @param value Giá trị
     * @param options Các tùy chọn của Redis (TTL, NX,...)
     */
    async set(key: string, value: string, options?: any) {
        return await this.client.set(key, value, options);
    }

    /**
     * Xóa một hoặc nhiều key khỏi cache
     * @param keys Danh sách các key cần xóa
     */
    async del(keys: string | string[]) {
        await this.client.del(keys);
    }

    /**
     * Đóng kết nối Redis
     */
    async quit() {
        await this.client.quit();
    }
}

// Export một instance duy nhất (Singleton Pattern)
export const cacheService = new CacheService();
