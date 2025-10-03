import { PrismaClient } from '@prisma/client';
import * as admin from 'firebase-admin';
import { readFileSync } from 'fs';
import { join } from 'path';

const prisma = new PrismaClient();

// Initialize Firebase Admin
const serviceAccount = JSON.parse(
  readFileSync(join(__dirname, '../christgrowth-firebase-adminsdk.json'), 'utf8')
);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

async function createFirebaseUser(email: string, displayName: string, password: string = 'password123') {
  try {
    // Try to create user in Firebase
    const userRecord = await admin.auth().createUser({
      email,
      password,
      displayName,
      emailVerified: true, // Auto-verify for test accounts
    });
    return userRecord.uid;
  } catch (error: any) {
    // If user already exists, get their UID
    if (error.code === 'auth/email-already-exists') {
      const userRecord = await admin.auth().getUserByEmail(email);
      return userRecord.uid;
    }
    throw error;
  }
}

async function main() {
  console.log('🌱 Starting database seed...');
  console.log('🔥 Creating Firebase users...');

  // Create Firebase users and get UIDs
  const adminUid = await createFirebaseUser('admin@prayer-app.com', 'System Admin');
  const churchAdminUid = await createFirebaseUser('pastor@gracechurch.com', 'Pastor John S.');
  const user1Uid = await createFirebaseUser('sarah@example.com', 'Sarah J.');
  const user2Uid = await createFirebaseUser('mike@example.com', 'Mike D.');
  const user3Uid = await createFirebaseUser('lisa@example.com', 'Lisa W.');

  console.log('✅ Firebase users created');

  // Create users in database
  const admin_user = await prisma.user.upsert({
    where: { email: 'admin@prayer-app.com' },
    update: {},
    create: {
      email: 'admin@prayer-app.com',
      firebaseUid: adminUid,
      displayName: 'System Admin',
      role: 'ADMIN',
    },
  });

  const churchAdmin = await prisma.user.upsert({
    where: { email: 'pastor@gracechurch.com' },
    update: {},
    create: {
      email: 'pastor@gracechurch.com',
      firebaseUid: churchAdminUid,
      displayName: 'Pastor John S.',
      role: 'CHURCH_ADMIN',
    },
  });

  const user1 = await prisma.user.upsert({
    where: { email: 'sarah@example.com' },
    update: {},
    create: {
      email: 'sarah@example.com',
      firebaseUid: user1Uid,
      displayName: 'Sarah J.',
      role: 'USER',
    },
  });

  const user2 = await prisma.user.upsert({
    where: { email: 'mike@example.com' },
    update: {},
    create: {
      email: 'mike@example.com',
      firebaseUid: user2Uid,
      displayName: 'Mike D.',
      role: 'USER',
    },
  });

  const user3 = await prisma.user.upsert({
    where: { email: 'lisa@example.com' },
    update: {},
    create: {
      email: 'lisa@example.com',
      firebaseUid: user3Uid,
      displayName: 'Lisa W.',
      role: 'USER',
    },
  });

  console.log('✅ Database users created');

  // Create user profiles
  await prisma.userProfile.upsert({
    where: { userId: admin_user.id },
    update: {},
    create: {
      userId: admin_user.id,
      denominations: ['Non-denominational'],
      bibleTranslation: 'NIV',
      includeApocrypha: false,
    },
  });

  await prisma.userProfile.upsert({
    where: { userId: churchAdmin.id },
    update: {},
    create: {
      userId: churchAdmin.id,
      denominations: ['Baptist'],
      bibleTranslation: 'ESV',
      includeApocrypha: false,
    },
  });

  await prisma.userProfile.upsert({
    where: { userId: user1.id },
    update: {},
    create: {
      userId: user1.id,
      denominations: ['Methodist'],
      bibleTranslation: 'NIV',
      includeApocrypha: false,
    },
  });

  await prisma.userProfile.upsert({
    where: { userId: user2.id },
    update: {},
    create: {
      userId: user2.id,
      denominations: ['Catholic'],
      bibleTranslation: 'NRSV',
      includeApocrypha: true,
    },
  });

  await prisma.userProfile.upsert({
    where: { userId: user3.id },
    update: {},
    create: {
      userId: user3.id,
      denominations: ['Presbyterian'],
      bibleTranslation: 'KJV',
      includeApocrypha: false,
    },
  });

  console.log('✅ User profiles created');

  // Create churches
  const graceChurch = await prisma.church.upsert({
    where: { id: 'grace-church-id' },
    update: {},
    create: {
      id: 'grace-church-id',
      name: 'Grace Community Church',
      city: 'Springfield',
      state: 'Illinois',
      country: 'United States',
      website: 'https://gracechurch-springfield.org',
      denomination: 'Baptist',
      imageUrl: 'https://picsum.photos/400/300?random=10',
      managedById: churchAdmin.id,
    },
  });

  const hopeChurch = await prisma.church.upsert({
    where: { id: 'hope-church-id' },
    update: {},
    create: {
      id: 'hope-church-id',
      name: 'Hope Fellowship',
      city: 'Chicago',
      state: 'Illinois',
      country: 'United States',
      website: 'https://hopefellowship-chicago.org',
      denomination: 'Non-denominational',
      imageUrl: 'https://picsum.photos/400/300?random=11',
      managedById: admin_user.id,
    },
  });

  const peaceChurch = await prisma.church.upsert({
    where: { id: 'peace-church-id' },
    update: {},
    create: {
      id: 'peace-church-id',
      name: 'Peace Lutheran Church',
      city: 'Peoria',
      state: 'Illinois',
      country: 'United States',
      website: 'https://peacelutheran-peoria.org',
      denomination: 'Lutheran',
      imageUrl: 'https://picsum.photos/400/300?random=12',
      managedById: admin_user.id,
    },
  });

  console.log('✅ Churches created');

  // Create sermons
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

  // Upcoming sermons
  await prisma.sermon.upsert({
    where: { id: 'sermon-upcoming-1' },
    update: {},
    create: {
      id: 'sermon-upcoming-1',
      churchId: graceChurch.id,
      title: 'Walking in Faith',
      description: 'A message about trusting God in uncertain times and taking steps of faith in our daily lives.',
      imageUrl: 'https://picsum.photos/600/400?random=13',
      startsAt: new Date(tomorrow.getTime() + 10 * 60 * 60 * 1000), // 10 AM tomorrow
      endsAt: new Date(tomorrow.getTime() + 11 * 60 * 60 * 1000), // 11 AM tomorrow
      mode: 'IN_PERSON',
      locationText: 'Main Sanctuary, 123 Church Street, Springfield, IL',
    },
  });

  await prisma.sermon.upsert({
    where: { id: 'sermon-upcoming-2' },
    update: {},
    create: {
      id: 'sermon-upcoming-2',
      churchId: hopeChurch.id,
      title: 'The Power of Prayer',
      description: 'Exploring how prayer transforms our lives and strengthens our relationship with God.',
      imageUrl: 'https://picsum.photos/600/400?random=14',
      startsAt: new Date(nextWeek.getTime() + 9 * 60 * 60 * 1000), // 9 AM next week
      endsAt: new Date(nextWeek.getTime() + 10 * 60 * 60 * 1000), // 10 AM next week
      mode: 'HYBRID',
      livestreamUrl: 'https://youtube.com/watch?v=example1',
      locationText: 'Fellowship Hall, 456 Hope Avenue, Chicago, IL',
    },
  });

  await prisma.sermon.upsert({
    where: { id: 'sermon-upcoming-3' },
    update: {},
    create: {
      id: 'sermon-upcoming-3',
      churchId: peaceChurch.id,
      title: 'Community and Fellowship',
      description: 'Building stronger connections within our church family and reaching out to our community.',
      imageUrl: 'https://picsum.photos/600/400?random=15',
      startsAt: new Date(nextWeek.getTime() + 11 * 60 * 60 * 1000), // 11 AM next week
      endsAt: new Date(nextWeek.getTime() + 12 * 60 * 60 * 1000), // 12 PM next week
      mode: 'LIVESTREAM',
      livestreamUrl: 'https://youtube.com/watch?v=example2',
    },
  });

  // Past sermons
  await prisma.sermon.upsert({
    where: { id: 'sermon-past-1' },
    update: {},
    create: {
      id: 'sermon-past-1',
      churchId: graceChurch.id,
      title: 'Love Your Neighbor',
      description: 'A powerful message about showing Christ\'s love to those around us.',
      imageUrl: 'https://picsum.photos/600/400?random=13',
      startsAt: new Date(lastWeek.getTime() + 10 * 60 * 60 * 1000),
      endsAt: new Date(lastWeek.getTime() + 11 * 60 * 60 * 1000),
      mode: 'IN_PERSON',
      locationText: 'Main Sanctuary, 123 Church Street, Springfield, IL',
      videoUrl: 'https://youtube.com/watch?v=example3',
      audioUrl: 'https://example.com/audio/sermon1.mp3',
    },
  });

  await prisma.sermon.upsert({
    where: { id: 'sermon-past-2' },
    update: {},
    create: {
      id: 'sermon-past-2',
      churchId: hopeChurch.id,
      title: 'Finding Hope in Difficult Times',
      description: 'Encouragement and biblical wisdom for navigating life\'s challenges.',
      imageUrl: 'https://picsum.photos/600/400?random=14',
      startsAt: new Date(twoWeeksAgo.getTime() + 9 * 60 * 60 * 1000),
      endsAt: new Date(twoWeeksAgo.getTime() + 10 * 60 * 60 * 1000),
      mode: 'HYBRID',
      livestreamUrl: 'https://youtube.com/watch?v=example4',
      locationText: 'Fellowship Hall, 456 Hope Avenue, Chicago, IL',
      videoUrl: 'https://youtube.com/watch?v=example4',
      audioUrl: 'https://example.com/audio/sermon2.mp3',
    },
  });

  console.log('✅ Sermons created');

  // Create sample reflections
  await prisma.reflection.createMany({
    data: [
      {
        userId: user1.id,
        mood: 'grateful',
        text: 'Today I\'m feeling so blessed by the community at church. The fellowship and support I\'ve received has been incredible.',
      },
      {
        userId: user1.id,
        mood: 'peaceful',
        text: 'Spent time in prayer this morning and felt such a sense of peace. God\'s presence is so real.',
      },
      {
        userId: user2.id,
        mood: 'worried',
        text: 'Going through a difficult time at work. Praying for guidance and strength to get through this season.',
      },
      {
        userId: user2.id,
        mood: 'hopeful',
        text: 'Despite the challenges, I can see God working in my life. His timing is perfect.',
      },
      {
        userId: user3.id,
        mood: 'joyful',
        text: 'Celebrating answered prayers today! God is so good and faithful.',
      },
    ],
    skipDuplicates: true,
  });

  console.log('✅ Sample reflections created');

  // Create sample prayer requests and matches
  const prayerRequest1 = await prisma.prayerRequest.create({
    data: {
      userId: user1.id,
      title: 'Healing for my mother',
      details: 'My mother is going through chemotherapy and needs prayers for strength and healing.',
      status: 'ACTIVE',
    },
  });

  const prayerRequest2 = await prisma.prayerRequest.create({
    data: {
      userId: user2.id,
      title: 'Job search guidance',
      details: 'Looking for a new job opportunity and need wisdom in making the right decision.',
      status: 'ACTIVE',
    },
  });

  // Create additional prayer requests for testing
  const prayerRequest3 = await prisma.prayerRequest.create({
    data: {
      userId: user3.id,
      title: 'Peace during difficult times',
      details: 'Going through a challenging season and need prayers for peace and strength.',
      status: 'ACTIVE',
    },
  });

  const prayerRequest4 = await prisma.prayerRequest.create({
    data: {
      userId: user1.id,
      title: 'Family reconciliation',
      details: 'Praying for healing in family relationships and restoration of broken bonds.',
      status: 'ACTIVE',
    },
  });

  const prayerRequest5 = await prisma.prayerRequest.create({
    data: {
      userId: user2.id,
      title: 'Financial wisdom',
      details: 'Seeking guidance on important financial decisions and stewardship.',
      status: 'ACTIVE',
    },
  });

  const prayerRequest6 = await prisma.prayerRequest.create({
    data: {
      userId: user3.id,
      title: 'Health recovery',
      details: 'Praying for complete healing and strength during recovery.',
      status: 'ACTIVE',
    },
  });

  const prayerRequest7 = await prisma.prayerRequest.create({
    data: {
      userId: user1.id,
      title: 'Career guidance',
      details: 'Seeking wisdom for career decisions and new opportunities.',
      status: 'ACTIVE',
    },
  });

  // Create some completed prayer matches to unlock posting for users
  const match1 = await prisma.prayerMatch.create({
    data: {
      requestId: prayerRequest1.id,
      intercessorUserId: user2.id,
      status: 'COMPLETED',
      completedAt: new Date(),
    },
  });

  const match2 = await prisma.prayerMatch.create({
    data: {
      requestId: prayerRequest2.id,
      intercessorUserId: user3.id,
      status: 'COMPLETED',
      completedAt: new Date(),
    },
  });

  // Prayer requests are now automatically unlocked (no gate system)

  // Create completed prayer matches with messages for Sarah's requests (for testing)
  const sarahMatch1 = await prisma.prayerMatch.create({
    data: {
      requestId: prayerRequest4.id, // Sarah's "Family reconciliation" request
      intercessorUserId: user2.id, // Mike prayed for her
      status: 'COMPLETED',
      completedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
      message: 'Praying for your family healing. God is a God of restoration and He can mend any broken relationship. Trust in His timing and love.',
    },
  });

  const sarahMatch2 = await prisma.prayerMatch.create({
    data: {
      requestId: prayerRequest7.id, // Sarah's "Career guidance" request
      intercessorUserId: user3.id, // David prayed for her
      status: 'COMPLETED',
      completedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
      message: 'May God grant you wisdom and clarity in your career decisions. He has a perfect plan for your life!',
    },
  });

  // Create a completed match WITHOUT message for Sarah's first request (to test button doesn't appear)
  const sarahMatch3 = await prisma.prayerMatch.create({
    data: {
      requestId: prayerRequest1.id, // Sarah's "Healing for my mother" request
      intercessorUserId: user2.id, // Mike prayed for her
      status: 'COMPLETED',
      completedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
      // No message - this should not show a "View Messages" button
    },
  });

// Mark requests with messages as answered
await prisma.prayerRequest.update({
  where: { id: prayerRequest4.id },
  data: { 
    isAnswered: true, // This request has encouraging messages
  },
});

await prisma.prayerRequest.update({
  where: { id: prayerRequest7.id },
  data: { 
    isAnswered: true, // This request has encouraging messages
  },
});

await prisma.prayerRequest.update({
  where: { id: prayerRequest1.id },
  data: { 
    isAnswered: false, // This request has no messages, so not answered
  },
});

  console.log('✅ Prayer requests and matches created');

  // Create verse of the day for today
  await prisma.verseOfDay.upsert({
    where: { date: new Date(now.getFullYear(), now.getMonth(), now.getDate()) },
    update: {},
    create: {
      reference: 'John 3:16',
      text: 'For God so loved the world that he gave his one and only Son, that whoever believes in him shall not perish but have eternal life.',
      date: new Date(now.getFullYear(), now.getMonth(), now.getDate()),
    },
  });

  console.log('✅ Verse of the day created');

  // Create some Bible passage cache entries
  await prisma.biblePassageCache.createMany({
    data: [
      {
        reference: 'Psalm 23',
        text: 'The Lord is my shepherd, I lack nothing. He makes me lie down in green pastures, he leads me beside quiet waters, he refreshes my soul. He guides me along the right paths for his name\'s sake. Even though I walk through the darkest valley, I will fear no evil, for you are with me; your rod and your staff, they comfort me. You prepare a table before me in the presence of my enemies. You anoint my head with oil; my cup overflows. Surely your goodness and love will follow me all the days of my life, and I will dwell in the house of the Lord forever.',
      },
      {
        reference: 'Matthew 6:9-13',
        text: 'This, then, is how you should pray: \'Our Father in heaven, hallowed be your name, your kingdom come, your will be done, on earth as it is in heaven. Give us today our daily bread. And forgive us our debts, as we also have forgiven our debtors. And lead us not into temptation, but deliver us from the evil one.\'',
      },
    ],
    skipDuplicates: true,
  });

  console.log('✅ Bible passage cache created');

  console.log('🎉 Database seed completed successfully!');
  console.log('\n📋 Sample accounts created:');
  console.log('Admin: admin@prayer-app.com / password123');
  console.log('Church Admin: pastor@gracechurch.com / password123');
  console.log('User 1: sarah@example.com / password123');
  console.log('User 2: mike@example.com / password123');
  console.log('User 3: lisa@example.com / password123');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
