import express, { Request, Response } from 'express';
import { TL_CONSTANTS } from './constants/tenant-landlord.constant';
import { cacheService } from './services/cache.service';
import { mockDatabaseQuery } from './services/db.service';
import { syncService } from './services/sync.service';
import { CacheKeys } from './utils/cache.util';
import { swrManager } from './utils/SWRManager';

const app = express();
const port = 3000;

/**
 * REFACTORED: getTenantLandlords
 */
async function getTenantLandlords(companyId: string, query: any) {
    const page = query.page || 0;

    // Sử dụng Constants để quản lý TTL đồng nhất
    return await swrManager.handle({
        dataKey: CacheKeys.getDataKey(companyId, page),
        freshKey: CacheKeys.getFreshKey(companyId, page),
        lockKey: CacheKeys.getLockKey(companyId, page),
        fetcher: () => mockDatabaseQuery(companyId),
        freshTTL: TL_CONSTANTS.CACHE_CONFIG.FRESH_TTL, 
        staleTTL: TL_CONSTANTS.CACHE_CONFIG.STALE_TTL
    });
}

// --- ROUTES ---

// 1. API lấy dữ liệu (Sử dụng SWR Caching)
app.get('/contacts', async (req: Request, res: Response) => {
    try {
        const { companyId } = req.query;
        if (!companyId) throw new Error("Thiếu companyId");

        const result = await getTenantLandlords(companyId as string, req.query);
        res.json(result);
    } catch (err: any) {
        res.status(400).json({ error: err.message });
    }
});

// 2. API giả lập Sync dữ liệu từ hệ thống ngoài
// Tự động trigger Invalidation sau khi sync thành công
app.post('/sync', async (req: Request, res: Response) => {
    const { companyId } = req.query;
    if (!companyId) return res.status(400).json({ error: "Thiếu companyId" });

    try {
        await syncService.syncFromExternal(companyId as string);
        res.json({ message: `Đồng bộ và xóa cache thành công cho công ty ${companyId}` });
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
});

const startServer = async () => {
    try {
        await cacheService.connect();
        app.listen(port, () => {
            console.log('---------------------------------------------------------');
            console.log(`🚀 HỆ THỐNG DEMO SWR + SYNC + CONSTANTS`);
            console.log(`- API GET: http://localhost:${port}/contacts?companyId=1`);
            console.log(`- API SYNC: curl -X POST http://localhost:${port}/sync?companyId=1`);
            console.log('---------------------------------------------------------');
        });
    } catch (err) {
        console.error('Không thể khởi động server:', err);
    }
};

startServer();
