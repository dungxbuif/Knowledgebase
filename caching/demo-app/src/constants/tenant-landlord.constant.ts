/**
 * Hằng số cho nghiệp vụ Tenant & Landlord
 */
export const TL_CONSTANTS = {
    // Các loại vai trò người dùng
    USER_ROLE: {
        TENANT: 'tenant',
        LANDLORD: 'landlord',
        AGENT: 'agent',
        PROSPECT: 'prospect',
    },

    // Trạng thái của Property/Unit
    STATUS: {
        ACTIVE: 'active',
        INACTIVE: 'inactive',
        DELETED: 'deleted',
    },

    // Cấu hình Caching cho module này
    CACHE_CONFIG: {
        FRESH_TTL: 60,    // 1 phút (giây)
        STALE_TTL: 1800,  // 30 phút (giây)
    }
};

/**
 * Hằng số hệ thống chung
 */
export const APP_CONSTANTS = {
    SYNC_SOURCE: {
        EXTERNAL_API: 'external_api',
        MANUAL_IMPORT: 'manual_import',
    }
};
