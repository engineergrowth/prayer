import 'package:flutter/material.dart';

class BottomNavigation extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int> onTap;
  
  const BottomNavigation({
    super.key,
    required this.currentIndex,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return BottomNavigationBar(
      currentIndex: currentIndex,
      onTap: onTap,
      type: BottomNavigationBarType.fixed,
      items: const [
        BottomNavigationBarItem(
          icon: Icon(Icons.auto_awesome),
          label: 'Reflect',
        ),
        BottomNavigationBarItem(
          icon: Icon(Icons.favorite),
          label: 'Prayer',
        ),
        BottomNavigationBarItem(
          icon: Icon(Icons.church),
          label: 'Church',
        ),
        BottomNavigationBarItem(
          icon: Icon(Icons.menu_book),
          label: 'Bible',
        ),
      ],
    );
  }
}
