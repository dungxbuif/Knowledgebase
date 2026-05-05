import * as fs from 'fs';
import * as path from 'path';
import { Company } from './db.service';
import { cacheService } from './cache.service';
import { CACHE_PREFIX } from '../utils/cache.util';

/**
 * Service giả lập việc đồng bộ dữ liệu từ hệ thống bên ngoài (RM/PropertyTree)
 */
export class SyncService {
    private dataPath = path.join(__dirname, '../../data/database.json');

    /**
     * Giả lập việc thay đổi dữ liệu trong DB và Invalidate Cache
     */
    async syncFromExternal(companyId: string) {
        console.log(`[Sync] 🔄 Bắt đầu đồng bộ dữ liệu cho công ty ${companyId}...`);

        // 1. Đọc "Database" hiện tại
        const rawData = fs.readFileSync(this.dataPath, 'utf-8');
        const companies: Company[] = JSON.parse(rawData);

        // 2. Tìm công ty và thay đổi ngẫu nhiên dữ liệu (giả lập update)
        const companyIndex = companies.findIndex(c => c.companyId === companyId);
        if (companyIndex !== -1) {
            // Thay đổi timestamp hoặc dữ liệu ngẫu nhiên
            companies[companyIndex].properties[0].name += ` (Updated ${new Date().getSeconds()})`;
            fs.writeFileSync(this.dataPath, JSON.stringify(companies, null, 2));
            console.log(`[Sync] ✅ Đã cập nhật dữ liệu vào database.json`);
        }

        // 3. CHIẾN LƯỢC 2: ACTIVE INVALIDATION
        // Sau khi DB thay đổi, ta phải xóa sạch cache liên quan đến công ty này
        await this.invalidateAllCompanyCache(companyId);
    }

    /**
     * Xóa toàn bộ cache keys liên quan đến 1 công ty cụ thể
     * Sử dụng mô hình SCAN để tìm và xóa các keys theo pattern.
     */
    private async invalidateAllCompanyCache(companyId: string) {
        // Pattern: tl:*:company:1:*
        const pattern = `${CACHE_PREFIX}:*:company:${companyId}:*`;
        console.log(`[Cache Invalidation] 🗑️ Đang xóa toàn bộ cache keys theo pattern: ${pattern}`);
        
        // Lưu ý: Trong thực tế ta sẽ dùng Redis SCAN để tránh block server
        // Ở demo này ta thực hiện xóa nhanh các key chính
        // tl:data:company:1:page:0, tl:fresh:company:1:page:0, etc.
        
        // Giả lập việc tìm và xóa hàng loạt
        const keysToRemove = [
            `${CACHE_PREFIX}:data:company:${companyId}:page:0`,
            `${CACHE_PREFIX}:fresh:company:${companyId}:page:0`
        ];

        await cacheService.del(keysToRemove);
        console.log(`[Cache Invalidation] ✅ Đã dọn dẹp xong cache cho công ty ${companyId}`);
    }
}

export const syncService = new SyncService();
