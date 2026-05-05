import * as fs from 'fs';
import * as path from 'path';

export interface Contact {
    id: string;
    name: string;
    type: string;
    isPrimary: boolean;
}

export interface Unit {
    id: string;
    name: string;
    status: string;
    contacts: Contact[];
}

export interface Property {
    id: string;
    name: string;
    address: string;
    units: Unit[];
}

export interface Company {
    companyId: string;
    properties: Property[];
}

/**
 * Giả lập Database Query từ JSON file
 * Đóng vai trò là "vỏ bọc" cho toàn bộ logic SQL/Mapping phức tạp của hệ thống cũ.
 */
export const mockDatabaseQuery = async (companyId: string): Promise<any> => {
    console.log(`[DB] Đang truy vấn và xử lý dữ liệu phức tạp cho công ty: ${companyId}...`);
    
    // Giả lập độ trễ I/O và CPU xử lý join/filter (2 giây)
    await new Promise(resolve => setTimeout(resolve, 2000));

    const dataPath = path.join(__dirname, '../../data/database.json');
    if (!fs.existsSync(dataPath)) {
        throw new Error("Database file không tồn tại. Vui lòng chạy 'npm run seed' trước.");
    }

    const rawData = fs.readFileSync(dataPath, 'utf-8');
    const companies: Company[] = JSON.parse(rawData);

    const company = companies.find(c => c.companyId === companyId);
    if (!company) return null;

    // Giả lập logic xử lý "nặng": Phẳng hóa dữ liệu từ cấu trúc lồng nhau
    const flatList = company.properties.flatMap(prop => 
        prop.units.flatMap(unit => 
            unit.contacts.map(contact => ({
                property: prop.name,
                address: prop.address,
                unit: unit.name,
                unitStatus: unit.status,
                contactName: contact.name,
                contactType: contact.type,
                isPrimary: contact.isPrimary
            }))
        )
    );

    return {
        companyId,
        totalContacts: flatList.length,
        data: flatList,
        timestamp: new Date().toISOString()
    };
};
