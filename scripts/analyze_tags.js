const tags = require('./output/chapter_tags.json');
const tagCounts = {};

// Count tag usage
Object.values(tags).forEach(chapter => {
  ['topics', 'feelings', 'challenges', 'lifeStages'].forEach(category => {
    (chapter[category] || []).forEach(tag => {
      if (!tagCounts[tag]) tagCounts[tag] = { count: 0, category };
      tagCounts[tag].count++;
    });
  });
});

// Show top 15 and bottom 15
const sorted = Object.entries(tagCounts).sort((a, b) => b[1].count - a[1].count);
console.log('TOP 15 MOST USED TAGS:');
sorted.slice(0, 15).forEach(([tag, data]) => {
  console.log(`  ${tag.padEnd(25)} ${data.count.toString().padStart(4)} chapters (${data.category})`);
});

console.log('\nBOTTOM 15 LEAST USED TAGS:');
sorted.slice(-15).forEach(([tag, data]) => {
  console.log(`  ${tag.padEnd(25)} ${data.count.toString().padStart(4)} chapters (${data.category})`);
});

console.log(`\n\nTOTAL: ${sorted.length} unique tags assigned`);
const avgTags = Object.values(tags).reduce((sum, ch) =>
  sum + (ch.topics||[]).length + (ch.feelings||[]).length + (ch.challenges||[]).length + (ch.lifeStages||[]).length, 0
) / Object.keys(tags).length;
console.log(`Average tags per chapter: ${avgTags.toFixed(1)}`);
