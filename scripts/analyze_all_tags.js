const tags = require('./output/chapter_tags.json');
const tagCounts = {};

// Count tag usage by category
Object.values(tags).forEach(chapter => {
  ['topics', 'feelings', 'challenges', 'lifeStages'].forEach(category => {
    (chapter[category] || []).forEach(tag => {
      if (!tagCounts[tag]) {
        tagCounts[tag] = { count: 0, category };
      }
      tagCounts[tag].count++;
    });
  });
});

// Sort by count (descending)
const sorted = Object.entries(tagCounts).sort((a, b) => b[1].count - a[1].count);

// Group by category
const byCategory = {
  topics: [],
  feelings: [],
  challenges: [],
  lifeStages: []
};

sorted.forEach(([tag, data]) => {
  byCategory[data.category].push({ tag, count: data.count });
});

// Output results
console.log('# Complete Tag Usage Report\n');
console.log(`**Total Chapters:** 1,189`);
console.log(`**Total Unique Tags Assigned:** ${sorted.length} out of 97\n`);

console.log('---\n');

// All tags sorted by count
console.log('## All Tags (Sorted by Usage)\n');
console.log('| Rank | Tag | Count | Category | % of Bible |');
console.log('|------|-----|-------|----------|------------|');
sorted.forEach(([tag, data], index) => {
  const percentage = ((data.count / 1189) * 100).toFixed(1);
  console.log(`| ${index + 1} | ${tag} | ${data.count} | ${data.category} | ${percentage}% |`);
});

console.log('\n---\n');

// By category
console.log('## Topics (36 tags)\n');
console.log('| Tag | Count | % of Bible |');
console.log('|-----|-------|------------|');
byCategory.topics.forEach(({ tag, count }) => {
  const percentage = ((count / 1189) * 100).toFixed(1);
  console.log(`| ${tag} | ${count} | ${percentage}% |`);
});

console.log('\n---\n');

console.log('## Feelings (18 tags)\n');
console.log('| Tag | Count | % of Bible |');
console.log('|-----|-------|------------|');
byCategory.feelings.forEach(({ tag, count }) => {
  const percentage = ((count / 1189) * 100).toFixed(1);
  console.log(`| ${tag} | ${count} | ${percentage}% |`);
});

console.log('\n---\n');

console.log('## Challenges (24 tags)\n');
console.log('| Tag | Count | % of Bible |');
console.log('|-----|-------|------------|');
byCategory.challenges.forEach(({ tag, count }) => {
  const percentage = ((count / 1189) * 100).toFixed(1);
  console.log(`| ${tag} | ${count} | ${percentage}% |`);
});

console.log('\n---\n');

console.log('## Life Stages (19 tags)\n');
console.log('| Tag | Count | % of Bible |');
console.log('|-----|-------|------------|');
byCategory.lifeStages.forEach(({ tag, count }) => {
  const percentage = ((count / 1189) * 100).toFixed(1);
  console.log(`| ${tag} | ${count} | ${percentage}% |`);
});

console.log('\n---\n');

// Summary stats
const totalTags = Object.values(tags).reduce((sum, ch) =>
  sum + (ch.topics||[]).length + (ch.feelings||[]).length + (ch.challenges||[]).length + (ch.lifeStages||[]).length, 0
);

const categoryTotals = {
  topics: byCategory.topics.reduce((sum, t) => sum + t.count, 0),
  feelings: byCategory.feelings.reduce((sum, t) => sum + t.count, 0),
  challenges: byCategory.challenges.reduce((sum, t) => sum + t.count, 0),
  lifeStages: byCategory.lifeStages.reduce((sum, t) => sum + t.count, 0)
};

console.log('## Summary Statistics\n');
console.log(`- **Total tag assignments:** ${totalTags}`);
console.log(`- **Average tags per chapter:** ${(totalTags / 1189).toFixed(1)}`);
console.log(`- **Topics total:** ${categoryTotals.topics} (${((categoryTotals.topics/totalTags)*100).toFixed(1)}%)`);
console.log(`- **Feelings total:** ${categoryTotals.feelings} (${((categoryTotals.feelings/totalTags)*100).toFixed(1)}%)`);
console.log(`- **Challenges total:** ${categoryTotals.challenges} (${((categoryTotals.challenges/totalTags)*100).toFixed(1)}%)`);
console.log(`- **Life Stages total:** ${categoryTotals.lifeStages} (${((categoryTotals.lifeStages/totalTags)*100).toFixed(1)}%)`);
console.log(`\n- **Tags with <5 chapters:** ${sorted.filter(([_, d]) => d.count < 5).length}`);
console.log(`- **Tags with <10 chapters:** ${sorted.filter(([_, d]) => d.count < 10).length}`);
console.log(`- **Tags with >500 chapters:** ${sorted.filter(([_, d]) => d.count > 500).length}`);
