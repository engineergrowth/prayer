import 'package:flutter/material.dart';

import '../../../home/presentation/pages/home_page.dart';
import '../../../reflect/presentation/pages/reflect_page.dart';
import '../../../prayer/presentation/pages/prayer_page.dart';
import '../../../bible/presentation/pages/bible_page.dart';
import '../../../messages/presentation/pages/messages_page.dart';
import '../../../explore/presentation/pages/explore_page.dart';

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
      children: const [
        HomePage(),
        ReflectPage(),
        PrayerPage(),
        BiblePage(),
        MessagesPage(),
        ExplorePage(),
      ],
    );
  }
}
