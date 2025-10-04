import { getFirebaseAuth } from '../lib/firebase';

const email = 'blakegeard@gmail.com';
const newPassword = 'admin123'; // Change this to whatever you want

async function resetPassword() {
  try {
    const auth = getFirebaseAuth();

    // Get user by email
    const user = await auth.getUserByEmail(email);

    // Update password
    await auth.updateUser(user.uid, {
      password: newPassword,
    });

    console.log(`✅ Password reset successfully for ${email}`);
    console.log(`New password: ${newPassword}`);
    console.log(`Firebase UID: ${user.uid}`);

    process.exit(0);
  } catch (error: any) {
    console.error('❌ Error resetting password:', error.message);
    process.exit(1);
  }
}

resetPassword();
