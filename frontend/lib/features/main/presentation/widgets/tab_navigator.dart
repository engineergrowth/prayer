import 'package:flutter/material.dart';

import '../../../prayer/presentation/pages/prayer_page.dart';
import '../../../bible/presentation/pages/bible_page.dart';
import '../../../nav/presentation/pages/nav_page.dart';
import '../../../explore/presentation/pages/explore_page.dart';
import '../../../verse_of_day/presentation/pages/verse_of_day_page.dart';

class TabNavigator extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int> onTabChanged;

  const TabNavigator({
    super.key,
    required this.currentIndex,
    required this.onTabChanged,
  });

  @override
  Widget build(BuildContext context) {
    return IndexedStack(
      index: currentIndex,
      children: [
        PrayerPage(isActive: currentIndex == 0), // Index 0 - Pray
        const VerseOfDayPage(), // Index 1 - Verse of Day
        NavPage(), // Index 2 - Compass
        BiblePage(), // Index 3 - Bible
        ExplorePage(), // Index 4 - More
      ],
    );
  }
}
