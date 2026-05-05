/**
 * Tiện ích quản lý Cache Keys
 * Giúp đảm bảo tính nhất quán của các key trong toàn bộ hệ thống.
 */

export const CACHE_PREFIX = 'tl'; // tenant-landlord

export const CacheKeys = {
    /**
     * Tạo key lưu trữ dữ liệu thực tế (Stale data)
     * @param companyId ID của công ty
     * @param page Số trang
     */
    getDataKey: (companyId: string, page: number | string = 0) => 
        `${CACHE_PREFIX}:data:company:${companyId}:page:${page}`,

    /**
     * Tạo key đánh dấu độ "tươi" của dữ liệu (Fresh marker)
     * Key này thường có TTL ngắn.
     * @param companyId ID của công ty
     * @param page Số trang
     */
    getFreshKey: (companyId: string, page: number | string = 0) => 
        `${CACHE_PREFIX}:fresh:company:${companyId}:page:${page}`,

    /**
     * Tạo key dùng cho Distributed Lock
     * Ngăn chặn nhiều request cùng refresh một tài nguyên.
     * @param companyId ID của công ty
     * @param page Số trang
     */
    getLockKey: (companyId: string, page: number | string = 0) => 
        `${CACHE_PREFIX}:lock:company:${companyId}:page:${page}`,
};
