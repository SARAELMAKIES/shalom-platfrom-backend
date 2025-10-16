const db = require('./src/config/db');

async function fixImages() {
    const [rows] = await db.query('SELECT id, images FROM locations');
    for (const row of rows) {
        let images = [];
        try {
            images = JSON.parse(row.images);
        } catch {
            continue;
        }
        // השאר רק את שם הקובץ
        const fixedImages = images.map(img => {
            if (typeof img === 'string') {
                return img.split('/').pop().split('\\').pop();
            }
            return img;
        });
        await db.query('UPDATE locations SET images = ? WHERE id = ?', [JSON.stringify(fixedImages), row.id]);
        console.log(`Fixed images for location ${row.id}:`, fixedImages);
    }
    process.exit();
}

fixImages();
