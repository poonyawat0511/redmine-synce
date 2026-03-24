// version 1.2.0 - 2026-02-10
// แก้ไขเพิ่มเติม: เพิ่มโหมด Auto สำหรับตั้งเวลา (ไม่ต้องรอ Enter) และปรับปรุงการโหลดข้อมูลให้รักษาสูตรในแผงได้ดีขึ้น
const fs = require('fs');
const path = require('path');
const { GoogleSpreadsheet } = require('google-spreadsheet');
const { JWT } = require('google-auth-library');
const axios = require('axios');
const inquirer = require('inquirer');

// --- 🔒 โหลดกุญแจที่ฝังไว้ในไฟล์ .exe ---
const serviceAccount = require('./credentials.json');

// --- ⚙️ Config ไฟล์เก็บค่าเริ่มต้น ---
const CONFIG_FILENAME = 'redmine-config.json';
const CONFIG_PATH = path.join(process.cwd(), CONFIG_FILENAME);
const REDMINE_BASE_URL = 'https://redmine.ochi.link'; // URL บริษัท

// 🚀 รองรับโหมด Auto สำหรับตั้งเวลา (Crontab)
const waitExit = async () => {
    // หากรันด้วยแฟล็ก --auto จะไม่หยุดรอการกด Enter
    if (process.argv.includes('--auto')) return;

    console.log('\n🔵 กด Enter เพื่อปิดโปรแกรม...');
    await inquirer.prompt([{ name: 'exit', type: 'input', message: '' }]);
};

async function main() {
    console.clear();
    console.log('==================================================');
    console.log('   🚀 REDMINE AUTO SYNC (Formula Safe & Auto) 🚀   ');
    console.log('   Develop by Poonyawat Contact: poonyawat.kh@ocean.co.th');
    console.log('==================================================\n');

    // 1. ตรวจสอบ Config ของ User
    let userConfig = {};
    if (fs.existsSync(CONFIG_PATH)) {
        userConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
        console.log(`✅ พบไฟล์ตั้งค่าเดิม: เชื่อมต่อ Sheet ID: ...${userConfig.sheetId.slice(-5)}`);
    } else {
        console.log('⚠️  ไม่พบการตั้งค่า (ใช้งานครั้งแรก)');
        const answers = await inquirer.prompt([{
            type: 'input', name: 'sheetInput', message: 'URL หรือ ID ของ Sheet:',
            validate: (input) => input.length > 5 ? true : 'กรุณากรอกข้อมูลให้ถูกต้อง'
        }]);
        let sheetId = answers.sheetInput;
        const match = sheetId.match(/\/d\/([a-zA-Z0-9-_]+)/);
        if (match) sheetId = match[1];
        userConfig = { sheetId };
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(userConfig, null, 2));
    }

    try {
        // 2. เชื่อมต่อ Google Sheet
        const auth = new JWT({
            email: serviceAccount.client_email,
            key: serviceAccount.private_key,
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
        });
        const doc = new GoogleSpreadsheet(userConfig.sheetId, auth);
        await doc.loadInfo();
        console.log(`📄 เชื่อมต่อสำเร็จ: "${doc.title}"`);

        // 3. อ่านค่า Config จาก Settings
        const settingsSheet = doc.sheetsByTitle['Settings'];
        if (!settingsSheet) throw new Error('ไม่พบ Tab ชื่อ "Settings"');
        await settingsSheet.loadCells('B1:B3'); 
        
        const userApiKey = settingsSheet.getCellByA1('B1').value;
        let targetSheetName = settingsSheet.getCellByA1('B3').value;
        if (typeof targetSheetName === 'number') targetSheetName = targetSheetName.toString();

        if (!userApiKey) throw new Error('❌ ไม่พบ API Key ในช่อง B1 ของหน้า Settings');
        if (!targetSheetName) throw new Error('❌ ไม่พบชื่อ Tab เดือน ในช่อง B3 ของหน้า Settings');

        console.log(`🔑 API Key: พบแล้ว`);
        console.log(`📅 Target Tab: "${targetSheetName}"`);

        // 4. โหลด Tab เป้าหมายแบบระบุช่วง (Range) เพื่อความปลอดภัยของสูตร
        const workSheet = doc.sheetsByTitle[targetSheetName];
        if (!workSheet) throw new Error(`❌ ไม่พบ Tab ชื่อ "${targetSheetName}"`);

        console.log('⏳ กำลังโหลดข้อมูลและสูตรทั้งหมด...');
        // โหลดเผื่อไว้ 100 แถว และถึงคอลัมน์ Z เพื่อรักษาสูตรและคอลัมน์ Status
        await workSheet.loadCells({
            startRowIndex: 0,
            endRowIndex: 100,
            startColumnIndex: 0,
            endColumnIndex: 26
        }); 

        const rows = await workSheet.getRows();
        console.log(`🔍 พบรายการทั้งหมด ${rows.length} แถว... กำลังตรวจสอบงานใหม่\n`);

        let successCount = 0;
        let failCount = 0;

        const statusColIndex = workSheet.headerValues.indexOf('Status');
        if (statusColIndex === -1) throw new Error('❌ ไม่พบคอลัมน์ชื่อ "Status"');

        for (const row of rows) {
            const status = row.get('Status');
            const issueId = row.get('Issue ID');
            const hours = row.get('Hours');
            const date = row.get('Date');
            const activityId = row.get('Activity ID') || 9;
            const comment = row.get('Comment') || '';

            if (status !== 'Synced' && issueId && hours) {
                process.stdout.write(`   ⏳ กำลังส่ง Issue ${issueId} (${hours} ชม.)... `);

                try {
                    await axios.post(
                        `${REDMINE_BASE_URL}/time_entries.json`,
                        {
                            time_entry: {
                                issue_id: issueId, spent_on: date, hours: parseFloat(hours),
                                activity_id: activityId, comments: comment
                            }
                        },
                        { headers: { 'X-Redmine-API-Key': userApiKey, 'Content-Type': 'application/json' } }
                    );

                    // อัปเดตเฉพาะเซลล์ Status โดยใช้ row.rowNumber
                    const rowIndex = row.rowNumber - 1;
                    const statusCell = workSheet.getCell(rowIndex, statusColIndex);
                    statusCell.value = 'Synced';
                    await workSheet.saveUpdatedCells();
                    
                    console.log('✅ สำเร็จ!');
                    successCount++;
                } catch (error) {
                    console.log('❌ พลาด!');
                    const rowIndex = row.rowNumber - 1;
                    const statusCell = workSheet.getCell(rowIndex, statusColIndex);
                    statusCell.value = `Error: ${error.response?.status || error.message}`;
                    await workSheet.saveUpdatedCells();
                    failCount++;
                }
            }
        }

        console.log('\n==================================================');
        console.log(`🎉 สรุปผลการทำงาน:`);
        console.log(`✅ สำเร็จ: ${successCount} รายการ`);
        console.log(`❌ ล้มเหลว: ${failCount} รายการ`);
        console.log('==================================================');

    } catch (error) {
        console.error('\n❌ เกิดข้อผิดพลาด:');
        console.error(error.message);
    }

    await waitExit();
}

main();