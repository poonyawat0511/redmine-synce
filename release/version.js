//demo version
// const fs = require('fs');
// const path = require('path');
// const { GoogleSpreadsheet } = require('google-spreadsheet');
// const { JWT } = require('google-auth-library');
// const axios = require('axios');
// const inquirer = require('inquirer');

// // --- 🔒 โหลดกุญแจที่ฝังไว้ในไฟล์ .exe ---
// const serviceAccount = require('./credentials.json');

// // --- ⚙️ Config ไฟล์เก็บค่าเริ่มต้น ---
// const CONFIG_FILENAME = 'redmine-config.json';
// const CONFIG_PATH = path.join(process.cwd(), CONFIG_FILENAME);
// const REDMINE_BASE_URL = 'https://redmine.ochi.link'; // IP ภายในบริษัท

// // ฟังก์ชันรอปิดโปรแกรม
// const waitExit = async () => {
//     console.log('\n🔵 กด Enter เพื่อปิดโปรแกรม...');
//     await inquirer.prompt([{ name: 'exit', type: 'input', message: '' }]);
// };

// async function main() {
//     console.clear();
//     console.log('==================================================');
//     console.log('   🚀 REDMINE AUTO SYNC (Linux/Win Edition) 🚀   ');
//     console.log('   Develop by Poonyawat Contact: poonyawat.kh@ocean.co.th                           ');
//     console.log('==================================================\n');

//     // 1. ตรวจสอบ Config ของ User (หา Sheet ID)
//     let userConfig = {};

//     if (fs.existsSync(CONFIG_PATH)) {
//         userConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
//         console.log(`✅ พบไฟล์ตั้งค่าเดิม: เชื่อมต่อ Sheet ID: ...${userConfig.sheetId.slice(-5)}`);
//     } else {
//         console.log('⚠️  ไม่พบการตั้งค่า (ใช้งานครั้งแรก)');
//         console.log('โปรดวาง Link Google Sheet ของคุณ (ที่แชร์ให้ Bot แล้ว)');

//         const answers = await inquirer.prompt([
//             {
//                 type: 'input',
//                 name: 'sheetInput',
//                 message: 'URL หรือ ID ของ Sheet:',
//                 validate: (input) => input.length > 5 ? true : 'กรุณากรอกข้อมูลให้ถูกต้อง'
//             }
//         ]);

//         let sheetId = answers.sheetInput;
//         const match = sheetId.match(/\/d\/([a-zA-Z0-9-_]+)/);
//         if (match) sheetId = match[1];

//         userConfig = { sheetId };
//         fs.writeFileSync(CONFIG_PATH, JSON.stringify(userConfig, null, 2));
//         console.log(`✅ บันทึกการตั้งค่าแล้ว!`);
//     }

//     try {
//         // 2. เชื่อมต่อ Google Sheet
//         const auth = new JWT({
//             email: serviceAccount.client_email,
//             key: serviceAccount.private_key,
//             scopes: ['https://www.googleapis.com/auth/spreadsheets'],
//         });

//         const doc = new GoogleSpreadsheet(userConfig.sheetId, auth);
//         await doc.loadInfo();
//         console.log(`📄 เชื่อมต่อสำเร็จ: "${doc.title}"`);

//         // 3. อ่านค่า Config จาก Tab "Settings" (API Key + ชื่อ Tab เดือน)
//         const settingsSheet = doc.sheetsByTitle['Settings'];
//         if (!settingsSheet) throw new Error('ไม่พบ Tab ชื่อ "Settings" ใน Google Sheet');

//         // **จุดสำคัญ: โหลดข้อมูลทีเดียวช่วง B1 ถึง B3**
//         await settingsSheet.loadCells('B1:B3'); 
        
//         const userApiKey = settingsSheet.getCellByA1('B1').value;
//         const targetSheetName = settingsSheet.getCellByA1('B3').value; // อ่านชื่อ Tab เดือนจากช่อง B3

//         // ตรวจสอบค่าที่ได้
//         if (!userApiKey) throw new Error('❌ ไม่พบ API Key ในช่อง B1 ของหน้า Settings');
//         if (!targetSheetName) throw new Error('❌ ไม่พบชื่อ Tab เดือน (เช่น 2026-02) ในช่อง B3 ของหน้า Settings');

//         console.log(`🔑 API Key: พบแล้ว`);
//         console.log(`📅 Target Tab: "${targetSheetName}"`);

//         // 4. ไปโหลด Tab เดือนนั้นๆ มาทำงาน
//         const workSheet = doc.sheetsByTitle[targetSheetName];
//         if (!workSheet) throw new Error(`❌ ไม่พบ Tab ชื่อ "${targetSheetName}" (กรุณาเช็คว่าสร้าง Tab หรือยัง)`);

//         const rows = await workSheet.getRows();
//         console.log(`🔍 พบรายการทั้งหมด ${rows.length} แถว... กำลังตรวจสอบงานใหม่\n`);

//         let successCount = 0;
//         let failCount = 0;

//         for (const row of rows) {
//             // อ่านค่าจากแต่ละคอลัมน์ (ตามหัวตาราง)
//             const status = row.get('Status');
//             const issueId = row.get('Issue ID');
//             const hours = row.get('Hours');
//             const date = row.get('Date');
//             const activityId = row.get('Activity ID') || 9; // Default Activity
//             const comment = row.get('Comment') || '';

//             // ถ้ายังไม่ Synced และมีข้อมูลครบ
//             if (status !== 'Synced' && issueId && hours) {
//                 process.stdout.write(`   ⏳ กำลังส่ง Issue ${issueId} (${hours} ชม.)... `);

//                 try {
//                     // ยิงเข้า Redmine
//                     await axios.post(
//                         `${REDMINE_BASE_URL}/time_entries.json`,
//                         {
//                             time_entry: {
//                                 issue_id: issueId,
//                                 spent_on: date,
//                                 hours: parseFloat(hours),
//                                 activity_id: activityId,
//                                 comments: comment
//                             }
//                         },
//                         {
//                             headers: {
//                                 'X-Redmine-API-Key': userApiKey,
//                                 'Content-Type': 'application/json'
//                             }
//                         }
//                     );

//                     // อัปเดตสถานะกลับไปที่ Sheet
//                     row.set('Status', 'Synced');
//                     await row.save();
//                     console.log('✅ สำเร็จ!');
//                     successCount++;

//                 } catch (error) {
//                     console.log('❌ พลาด!');
//                     console.error(`      Error: ${error.message}`);
//                     // ถ้า Error 422 (Unprocessable Entity) อาจเพราะ Issue ปิดไปแล้ว หรือข้อมูลผิด
//                     row.set('Status', `Failed: ${error.response?.status || error.message}`);
//                     await row.save();
//                     failCount++;
//                 }
//             }
//         }

//         console.log('\n==================================================');
//         console.log(`🎉 สรุปผลการทำงาน:`);
//         console.log(`✅ สำเร็จ: ${successCount} รายการ`);
//         console.log(`❌ ล้มเหลว: ${failCount} รายการ`);
//         console.log('==================================================');

//     } catch (error) {
//         console.error('\n❌ เกิดข้อผิดพลาด:');
//         console.error(error.message);
//         if (error.message.includes('403')) {
//             console.log('\n💡 คำแนะนำ: อย่าลืมกด Share ไฟล์ Sheet ให้กับ Email บอทด้วยนะครับ!');
//             console.log(`📧 Email บอท: ${serviceAccount.client_email}`);
//         }
//     }

//     await waitExit();
// }

// main();

// version 1.0.0 - 2026-02-01
// แก้ให้สูตรใน row ไม่หายเมื่ออัปเดตสถานะ (ใช้ loadCells + saveUpdatedCells แทนการแก้แบบ row.save() ที่จะลบสูตร)
const fs = require('fs');
// const path = require('path');
// const { GoogleSpreadsheet } = require('google-spreadsheet');
// const { JWT } = require('google-auth-library');
// const axios = require('axios');
// const inquirer = require('inquirer');

// // --- 🔒 โหลดกุญแจ ---
// const serviceAccount = require('./credentials.json');

// // --- ⚙️ Config ---
// const CONFIG_FILENAME = 'redmine-config.json';
// const CONFIG_PATH = path.join(process.cwd(), CONFIG_FILENAME);
// const REDMINE_BASE_URL = 'https://redmine.ochi.link'; // URL บริษัท

// // ฟังก์ชันรอปิดโปรแกรม (แบบ Manual รอพี่กด Enter เสมอ)
// const waitExit = async () => {
//     console.log('\n🔵 กด Enter เพื่อปิดโปรแกรม...');
//     await inquirer.prompt([{ name: 'exit', type: 'input', message: '' }]);
// };

// async function main() {
//     console.clear();
//     console.log('==================================================');
//     console.log('   🚀 REDMINE AUTO SYNC (Formula Safe Edition) 🚀 ');
//     console.log('   Develop by Poonyawat Contact: poonyawat.kh@ocean.co.th');
//     console.log('==================================================\n');

//     // 1. ตรวจสอบ Config
//     let userConfig = {};

//     if (fs.existsSync(CONFIG_PATH)) {
//         userConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
//         console.log(`✅ พบไฟล์ตั้งค่าเดิม: เชื่อมต่อ Sheet ID: ...${userConfig.sheetId.slice(-5)}`);
//     } else {
//         console.log('⚠️  ไม่พบการตั้งค่า (ใช้งานครั้งแรก)');
//         const answers = await inquirer.prompt([{
//             type: 'input', name: 'sheetInput', message: 'URL หรือ ID ของ Sheet:',
//             validate: (input) => input.length > 5 ? true : 'กรุณากรอกข้อมูลให้ถูกต้อง'
//         }]);
//         let sheetId = answers.sheetInput;
//         const match = sheetId.match(/\/d\/([a-zA-Z0-9-_]+)/);
//         if (match) sheetId = match[1];
//         userConfig = { sheetId };
//         fs.writeFileSync(CONFIG_PATH, JSON.stringify(userConfig, null, 2));
//     }

//     try {
//         // 2. เชื่อมต่อ Google Sheet
//         const auth = new JWT({
//             email: serviceAccount.client_email,
//             key: serviceAccount.private_key,
//             scopes: ['https://www.googleapis.com/auth/spreadsheets'],
//         });
//         const doc = new GoogleSpreadsheet(userConfig.sheetId, auth);
//         await doc.loadInfo();
//         console.log(`📄 เชื่อมต่อสำเร็จ: "${doc.title}"`);

//         // 3. อ่าน Settings
//         const settingsSheet = doc.sheetsByTitle['Settings'];
//         if (!settingsSheet) throw new Error('ไม่พบ Tab ชื่อ "Settings"');

//         await settingsSheet.loadCells('B1:B3');
//         const userApiKey = settingsSheet.getCellByA1('B1').value;
//         let targetSheetName = settingsSheet.getCellByA1('B3').value;
//         if (typeof targetSheetName === 'number') targetSheetName = targetSheetName.toString();

//         if (!userApiKey) throw new Error('❌ ไม่พบ API Key ในช่อง B1 ของหน้า Settings');
//         if (!targetSheetName) throw new Error('❌ ไม่พบชื่อ Tab เดือน ในช่อง B3 ของหน้า Settings');

//         console.log(`🔑 API Key: พบแล้ว`);
//         console.log(`📅 Target Tab: "${targetSheetName}"`);

//         // 4. โหลด Tab เป้าหมาย
//         const workSheet = doc.sheetsByTitle[targetSheetName];
//         if (!workSheet) throw new Error(`❌ ไม่พบ Tab ชื่อ "${targetSheetName}"`);

//         // 🔥 แก้ไขตรงนี้: ระบุช่วงการโหลดให้ครอบคลุมถึงคอลัมน์ Z และแถวที่ 100
//         console.log('⏳ กำลังโหลดข้อมูลและสูตรทั้งหมด...');
//         await workSheet.loadCells({
//             startRowIndex: 0,
//             endRowIndex: 100,      // โหลดเผื่อไว้ 100 แถว
//             startColumnIndex: 0,
//             endColumnIndex: 26      // โหลดถึงคอลัมน์ Z (คอลัมน์ที่ 26) เพื่อให้เจอคอลัมน์ Status แน่นอน
//         });

//         const rows = await workSheet.getRows();
//         console.log(`🔍 พบรายการทั้งหมด ${rows.length} แถว... กำลังตรวจสอบงานใหม่\n`);

//         let successCount = 0;
//         let failCount = 0;

//         // หาตำแหน่งคอลัมน์ Status
//         const statusColIndex = workSheet.headerValues.indexOf('Status');
//         if (statusColIndex === -1) throw new Error('❌ ไม่พบคอลัมน์ชื่อ "Status"');

//         for (const row of rows) {
//             const status = row.get('Status');
//             const issueId = row.get('Issue ID');
//             const hours = row.get('Hours');
//             const date = row.get('Date');
//             const activityId = row.get('Activity ID') || 9;
//             const comment = row.get('Comment') || '';

//             if (status !== 'Synced' && issueId && hours) {
//                 process.stdout.write(`   ⏳ กำลังส่ง Issue ${issueId} (${hours} ชม.)... `);

//                 try {
//                     await axios.post(
//                         `${REDMINE_BASE_URL}/time_entries.json`,
//                         {
//                             time_entry: {
//                                 issue_id: issueId, spent_on: date, hours: parseFloat(hours),
//                                 activity_id: activityId, comments: comment
//                             }
//                         },
//                         { headers: { 'X-Redmine-API-Key': userApiKey, 'Content-Type': 'application/json' } }
//                     );

//                     // 🔥 แก้เฉพาะช่อง Status (สูตรช่องอื่นจะไม่หาย)
//                     const statusCell = workSheet.getCell(row.rowNumber - 1, statusColIndex);
//                     statusCell.value = 'Synced';
//                     await workSheet.saveUpdatedCells(); // บันทึกเฉพาะจุดที่แก้

//                     console.log('✅ สำเร็จ!');
//                     successCount++;

//                 } catch (error) {
//                     console.log('❌ พลาด!');
//                     console.error(`      Error: ${error.message}`);

//                     const statusCell = workSheet.getCell(row.rowNumber - 1, statusColIndex);
//                     statusCell.value = `Error: ${error.response?.status || error.message}`;
//                     await workSheet.saveUpdatedCells();

//                     failCount++;
//                 }
//             }
//         }

//         console.log('\n==================================================');
//         console.log(`🎉 สรุปผลการทำงาน:`);
//         console.log(`✅ สำเร็จ: ${successCount} รายการ`);
//         console.log(`❌ ล้มเหลว: ${failCount} รายการ`);
//         console.log('==================================================');

//     } catch (error) {
//         console.error('\n❌ เกิดข้อผิดพลาด:');
//         console.error(error.message);
//     }

//     // รอพี่กด Enter เสมอ
//     await waitExit();
// }

// main();

// version 1.2.0 - 2026-02-10
// แก้ไขเพิ่มเติม: เพิ่มโหมด Auto สำหรับตั้งเวลา (ไม่ต้องรอ Enter) และปรับปรุงการโหลดข้อมูลให้รักษาสูตรในแผงได้ดีขึ้น
// const fs = require('fs');
// const path = require('path');
// const { GoogleSpreadsheet } = require('google-spreadsheet');
// const { JWT } = require('google-auth-library');
// const axios = require('axios');
// const inquirer = require('inquirer');

// // --- 🔒 โหลดกุญแจที่ฝังไว้ในไฟล์ .exe ---
// const serviceAccount = require('./credentials.json');

// // --- ⚙️ Config ไฟล์เก็บค่าเริ่มต้น ---
// const CONFIG_FILENAME = 'redmine-config.json';
// const CONFIG_PATH = path.join(process.cwd(), CONFIG_FILENAME);
// const REDMINE_BASE_URL = 'https://redmine.ochi.link'; // IP/Domain บริษัท

// // 🔥 จุดที่แก้ 1: ปรับให้รองรับโหมด Auto (ไม่ต้องรอ Enter)
// const waitExit = async () => {
//     // ถ้ามีคำสั่ง --auto ต่อท้ายตอนรัน (เช่นตั้งเวลา) จะปิดโปรแกรมทันที
//     if (process.argv.includes('--auto')) return;

//     console.log('\n🔵 กด Enter เพื่อปิดโปรแกรม...');
//     await inquirer.prompt([{ name: 'exit', type: 'input', message: '' }]);
// };

// async function main() {
//     console.clear();
//     console.log('==================================================');
//     console.log('   🚀 REDMINE AUTO SYNC (Smart Cell Edition) 🚀   ');
//     console.log('   Develop by Poonyawat Contact: poonyawat.kh@ocean.co.th');
//     console.log('==================================================\n');

//     // 1. ตรวจสอบ Config ของ User
//     let userConfig = {};

//     if (fs.existsSync(CONFIG_PATH)) {
//         userConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
//         console.log(`✅ พบไฟล์ตั้งค่าเดิม: เชื่อมต่อ Sheet ID: ...${userConfig.sheetId.slice(-5)}`);
//     } else {
//         console.log('⚠️  ไม่พบการตั้งค่า (ใช้งานครั้งแรก)');
//         console.log('โปรดวาง Link Google Sheet ของคุณ (ที่แชร์ให้ Bot แล้ว)');

//         const answers = await inquirer.prompt([{
//             type: 'input',
//             name: 'sheetInput',
//             message: 'URL หรือ ID ของ Sheet:',
//             validate: (input) => input.length > 5 ? true : 'กรุณากรอกข้อมูลให้ถูกต้อง'
//         }]);

//         let sheetId = answers.sheetInput;
//         const match = sheetId.match(/\/d\/([a-zA-Z0-9-_]+)/);
//         if (match) sheetId = match[1];

//         userConfig = { sheetId };
//         fs.writeFileSync(CONFIG_PATH, JSON.stringify(userConfig, null, 2));
//         console.log(`✅ บันทึกการตั้งค่าแล้ว!`);
//     }

//     try {
//         // 2. เชื่อมต่อ Google Sheet
//         const auth = new JWT({
//             email: serviceAccount.client_email,
//             key: serviceAccount.private_key,
//             scopes: ['https://www.googleapis.com/auth/spreadsheets'],
//         });

//         const doc = new GoogleSpreadsheet(userConfig.sheetId, auth);
//         await doc.loadInfo();
//         console.log(`📄 เชื่อมต่อสำเร็จ: "${doc.title}"`);

//         // 3. อ่านค่า Config
//         const settingsSheet = doc.sheetsByTitle['Settings'];
//         if (!settingsSheet) throw new Error('ไม่พบ Tab ชื่อ "Settings"');

//         await settingsSheet.loadCells('B1:B3'); 
        
//         const userApiKey = settingsSheet.getCellByA1('B1').value;
//         // แปลงเป็น String กันเหนียว (กรณี Sheet ส่งมาเป็นตัวเลข)
//         let targetSheetName = settingsSheet.getCellByA1('B3').value;
//         if (typeof targetSheetName === 'number') targetSheetName = targetSheetName.toString();

//         if (!userApiKey) throw new Error('❌ ไม่พบ API Key ในช่อง B1 ของหน้า Settings');
//         if (!targetSheetName) throw new Error('❌ ไม่พบชื่อ Tab เดือน ในช่อง B3 ของหน้า Settings');

//         console.log(`🔑 API Key: พบแล้ว`);
//         console.log(`📅 Target Tab: "${targetSheetName}"`);

//         // 4. โหลด Tab เป้าหมาย
//         const workSheet = doc.sheetsByTitle[targetSheetName];
//         if (!workSheet) throw new Error(`❌ ไม่พบ Tab ชื่อ "${targetSheetName}"`);

//         // 🔥 จุดที่แก้ 2: เปลี่ยนวิธีโหลดข้อมูล (โหลดทั้งแผงเพื่อรักษา Cell อื่น)
//         console.log('⏳ กำลังโหลดข้อมูลและสูตรทั้งหมด...');
//         await workSheet.loadCells(); 

//         const rows = await workSheet.getRows();
//         console.log(`🔍 พบรายการทั้งหมด ${rows.length} แถว... กำลังตรวจสอบงานใหม่\n`);

//         let successCount = 0;
//         let failCount = 0;

//         // หาตำแหน่งคอลัมน์ Status (กันพลาดถ้าย้ายคอลัมน์)
//         const statusColIndex = workSheet.headerValues.indexOf('Status');
//         if (statusColIndex === -1) throw new Error('❌ ไม่พบคอลัมน์ชื่อ "Status" ในตาราง');

//         for (const row of rows) {
//             const status = row.get('Status');
//             const issueId = row.get('Issue ID');
//             const hours = row.get('Hours');
//             const date = row.get('Date');
//             const activityId = row.get('Activity ID') || 9;
//             const comment = row.get('Comment') || '';

//             // เงื่อนไข: ถ้ายังไม่ Synced และมีข้อมูลครบ
//             if (status !== 'Synced' && issueId && hours) {
//                 process.stdout.write(`   ⏳ กำลังส่ง Issue ${issueId} (${hours} ชม.)... `);

//                 try {
//                     await axios.post(
//                         `${REDMINE_BASE_URL}/time_entries.json`,
//                         {
//                             time_entry: {
//                                 issue_id: issueId,
//                                 spent_on: date,
//                                 hours: parseFloat(hours),
//                                 activity_id: activityId,
//                                 comments: comment
//                             }
//                         },
//                         {
//                             headers: {
//                                 'X-Redmine-API-Key': userApiKey,
//                                 'Content-Type': 'application/json'
//                             }
//                         }
//                     );

//                     // 🔥 จุดที่แก้ 3: อัปเดตเฉพาะช่อง Status (สูตรช่องอื่นจะไม่หาย)
//                     // row.rowIndex คือบรรทัดที่เริ่มจาก 1, แต่ getCell เริ่มจาก 0 จึงต้องลบ 1
//                     const statusCell = workSheet.getCell(row.rowIndex - 1, statusColIndex);
//                     statusCell.value = 'Synced';
                    
//                     // สั่ง Save เฉพาะ Cells ที่เราแก้
//                     await workSheet.saveUpdatedCells();
                    
//                     console.log('✅ สำเร็จ!');
//                     successCount++;

//                 } catch (error) {
//                     console.log('❌ พลาด!');
//                     console.error(`      Error: ${error.message}`);
                    
//                     // บันทึก Error ลงในช่อง Status เหมือนกัน
//                     const statusCell = workSheet.getCell(row.rowIndex - 1, statusColIndex);
//                     statusCell.value = `Error: ${error.response?.status || error.message}`;
//                     await workSheet.saveUpdatedCells();
                    
//                     failCount++;
//                 }
//             }
//         }

//         console.log('\n==================================================');
//         console.log(`🎉 สรุปผลการทำงาน:`);
//         console.log(`✅ สำเร็จ: ${successCount} รายการ`);
//         console.log(`❌ ล้มเหลว: ${failCount} รายการ`);
//         console.log('==================================================');

//     } catch (error) {
//         console.error('\n❌ เกิดข้อผิดพลาด:');
//         console.error(error.message);
//     }

//     await waitExit();
// }

// main();