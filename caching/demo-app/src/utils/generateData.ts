import * as fs from 'fs';
import * as path from 'path';

interface Contact {
    id: string;
    name: string;
    type: 'Tenant' | 'Landlord' | 'Agent';
    isPrimary: boolean;
}

interface Unit {
    id: string;
    name: string;
    status: 'Active' | 'Inactive' | 'Deleted';
    contacts: Contact[];
}

interface Property {
    id: string;
    name: string;
    address: string;
    units: Unit[];
}

interface Company {
    companyId: string;
    properties: Property[];
}

const generateData = () => {
    const companies: Company[] = [];
    const firstNames = ['John', 'Jane', 'Michael', 'Sarah', 'David', 'Emma', 'Robert', 'Olivia', 'William', 'Sophia'];
    const lastNames = ['Smith', 'Johnson', 'Brown', 'Taylor', 'Miller', 'Wilson', 'Anderson', 'Thomas', 'Jackson', 'White'];

    const getRandomElement = (arr: any[]) => arr[Math.floor(Math.random() * arr.length)];
    const getRandomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

    // Gen dữ liệu cho 3 công ty
    for (let c = 1; c <= 3; c++) {
        const company: Company = {
            companyId: c.toString(),
            properties: []
        };

        // Mỗi công ty có 10-20 Properties
        const propertyCount = getRandomInt(10, 20);
        for (let p = 1; p <= propertyCount; p++) {
            const property: Property = {
                id: `p-${c}-${p}`,
                name: `Building ${String.fromCharCode(64 + p)}`,
                address: `${getRandomInt(100, 999)} Real Estate St, City ${c}`,
                units: []
            };

            // Mỗi Property có 10-30 Units
            const unitCount = getRandomInt(10, 30);
            for (let u = 1; u <= unitCount; u++) {
                const unit: Unit = {
                    id: `u-${c}-${p}-${u}`,
                    name: `Unit ${100 + u}`,
                    status: Math.random() > 0.1 ? 'Active' : (Math.random() > 0.5 ? 'Inactive' : 'Deleted'),
                    contacts: []
                };

                // Mỗi Unit có 1-3 Contacts
                const contactCount = getRandomInt(1, 3);
                for (let con = 1; con <= contactCount; con++) {
                    unit.contacts.push({
                        id: `c-${c}-${p}-${u}-${con}`,
                        name: `${getRandomElement(firstNames)} ${getRandomElement(lastNames)}`,
                        type: getRandomElement(['Tenant', 'Landlord']),
                        isPrimary: con === 1
                    });
                }
                property.units.push(unit);
            }
            company.properties.push(property);
        }
        companies.push(company);
    }

    const dataPath = path.join(__dirname, '../../data/database.json');
    if (!fs.existsSync(path.dirname(dataPath))) {
        fs.mkdirSync(path.dirname(dataPath), { recursive: true });
    }
    fs.writeFileSync(dataPath, JSON.stringify(companies, null, 2));
    console.log(`✅ Đã tạo dữ liệu giả lập tại: ${dataPath}`);
    console.log(`- Quy mô: ${companies.length} Companies, ~50 Properties, ~1000 Units, ~2500 Contacts.`);
};

generateData();
