import { getFirebaseAuth } from '../lib/firebase';
import { getPrismaClient } from '../lib/database';

const email = 'admin@christgrowth.com';
const password = 'admin123';
const displayName = 'Admin User';

async function createAdmin() {
  try {
    const auth = getFirebaseAuth();
    const prisma = getPrismaClient();

    // Create Firebase user
    const firebaseUser = await auth.createUser({
      email,
      password,
      displayName,
    });

    console.log(`✅ Firebase user created: ${firebaseUser.uid}`);

    // Create database user
    const dbUser = await prisma.user.create({
      data: {
        email,
        firebaseUid: firebaseUser.uid,
        displayName,
        role: 'ADMIN',
      },
    });

    // Create user profile
    await prisma.userProfile.create({
      data: {
        userId: dbUser.id,
      },
    });

    console.log(`✅ Database user created: ${dbUser.id}`);
    console.log(`\n🔑 Admin Credentials:`);
    console.log(`   Email: ${email}`);
    console.log(`   Password: ${password}`);
    console.log(`   Role: ADMIN`);

    process.exit(0);
  } catch (error: any) {
    console.error('❌ Error creating admin:', error.message);
    process.exit(1);
  }
}

createAdmin();
