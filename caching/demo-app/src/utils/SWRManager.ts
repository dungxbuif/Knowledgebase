import { cacheService } from '../services/cache.service';

/**
 * Cấu hình cho một tác vụ SWR
 */
interface SWROptions<T> {
    dataKey: string;        // Key lưu dữ liệu (Stale)
    freshKey: string;       // Key đánh dấu độ tươi (Fresh)
    lockKey: string;        // Key dùng cho Distributed Lock
    fetcher: () => Promise<T>; // Hàm thực hiện truy vấn DB thực tế
    freshTTL: number;       // Thời gian dữ liệu được coi là "tươi" (giây)
    staleTTL: number;       // Thời gian dữ liệu được giữ lại trong cache (giây)
}

/**
 * SWRManager - Engine Caching thông minh theo mô hình Stale-While-Revalidate
 * Thiết kế theo OOP để có thể tái sử dụng cho mọi loại dữ liệu/API.
 */
export class SWRManager {
    /**
     * Hàm xử lý chính: Điều phối giữa Cache và Fetcher
     */
    async handle<T>(options: SWROptions<T>): Promise<T> {
        const { dataKey, freshKey, lockKey, fetcher, freshTTL, staleTTL } = options;

        // 1. Kiểm tra trạng thái cache đồng thời
        const [cachedData, isFresh] = await Promise.all([
            cacheService.get(dataKey),
            cacheService.exists(freshKey)
        ]);

        // --- TRƯỜNG HỢP 1: CACHE HIT & FRESH ---
        if (cachedData && isFresh) {
            console.log(`[SWR Engine] HIT & FRESH: ${dataKey}`);
            return JSON.parse(cachedData);
        }

        // --- TRƯỜNG HỢP 2: CACHE HIT NHƯNG STALE (SWR) ---
        if (cachedData && !isFresh) {
            console.log(`[SWR Engine] HIT & STALE: Trả data cũ, trigger revalidate...`);

            // Thử giành Distributed Lock
            const gotLock = await cacheService.set(lockKey, "1", { EX: 10, NX: true });

            if (gotLock) {
                // Thực hiện Revalidate ngầm
                this.revalidate(options).catch(err => console.error('[SWR Engine] Revalidate Error:', err));
            }

            return JSON.parse(cachedData);
        }

        // --- TRƯỜNG HỢP 3: CACHE MISS HOÀN TOÀN (Cold Start) ---
        console.log(`[SWR Engine] MISS: Đang đợi Database cho ${dataKey}...`);
        
        // Tránh Cache Stampede lúc Cold Start: Thử giành lock để query
        const gotLock = await cacheService.set(lockKey, "1", { EX: 15, NX: true });
        
        if (gotLock) {
            try {
                const freshData = await fetcher();
                await this.updateCache(dataKey, freshKey, freshData, freshTTL, staleTTL);
                return freshData;
            } finally {
                await cacheService.del(lockKey);
            }
        } else {
            // Nếu không giành được lock, nghĩa là có người khác đang query.
            // Trong demo, ta sẽ đợi một chút rồi thử lại từ cache.
            return await this.waitForCache(dataKey, fetcher, freshTTL, staleTTL);
        }
    }

    /**
     * Cập nhật dữ liệu mới vào Redis
     */
    private async updateCache<T>(dataKey: string, freshKey: string, data: T, freshTTL: number, staleTTL: number) {
        await Promise.all([
            cacheService.setEx(dataKey, staleTTL, JSON.stringify(data)),
            cacheService.setEx(freshKey, freshTTL, "1")
        ]);
    }

    /**
     * Thực hiện revalidate dữ liệu ngầm
     */
    private async revalidate<T>(options: SWROptions<T>) {
        const { dataKey, freshKey, lockKey, fetcher, freshTTL, staleTTL } = options;
        try {
            const freshData = await fetcher();
            await this.updateCache(dataKey, freshKey, freshData, freshTTL, staleTTL);
            console.log(`[SWR Engine] REVALIDATE THÀNH CÔNG: ${dataKey}`);
        } finally {
            await cacheService.del(lockKey);
        }
    }

    /**
     * Đợi dữ liệu từ request khác đang fetch (Dùng cho kịch bản Cold Start tập trung)
     */
    private async waitForCache<T>(dataKey: string, fetcher: () => Promise<T>, freshTTL: number, staleTTL: number): Promise<T> {
        let attempts = 0;
        while (attempts < 10) {
            await new Promise(res => setTimeout(res, 500)); // Đợi 500ms
            const data = await cacheService.get(dataKey);
            if (data) return JSON.parse(data);
            attempts++;
        }
        // Fallback cuối cùng nếu đợi quá lâu không thấy cache
        return await fetcher();
    }
}

// Export singleton instance
export const swrManager = new SWRManager();
