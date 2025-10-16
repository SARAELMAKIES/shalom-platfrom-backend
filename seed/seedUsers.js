```javascript
// seedUsers.js - דוגמה ליצירת משתמשים במסד הנתונים
const bcrypt = require('bcrypt');
const db = require('../src/config/db'); // ודא שזה הנתיב הנכון

const users = [
  // ...משתמשים קיימים אחרים...
  {
    id: 'admin-1', // או firebase_uid אם זה השם בשדה במסד
    name: 'מנהל מערכת',
    email: 'admin2@gmail.com',
    role: 'admin',
    password: 'admin123', // חובה להצפין סיסמה!
    phoneNumber: '',
    city: '',
    created_at: new Date(),
  },
  // ...משתמשים קיימים אחרים...
];

async function seedAdminUser() {
  const password = 'admin123';
  const hashedPassword = await bcrypt.hash(password, 10);

  const adminUser = {
    firebase_uid: 'admin-1', // או ה-UID של המשתמש ב-Firebase
    name: 'מנהל מערכת',
    email: 'admin2@gmail.com',
    role: 'admin',
    password: hashedPassword,
    phoneNumber: '',
    city: '',
    created_at: new Date(),
  };

  // הכנס למסד הנתונים
  await db('users').insert(adminUser);
  console.log('Admin user seeded!');
}

// כאן הקוד הקיים שלך להוספת משתמשים למסד הנתונים

seedAdminUser().catch(console.error);
```
