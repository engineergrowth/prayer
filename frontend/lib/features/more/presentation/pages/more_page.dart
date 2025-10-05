import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

class MorePage extends StatelessWidget {
  const MorePage({super.key});

  @override
  Widget build(BuildContext context) {
    final menuItems = [
      {'title': 'Account', 'icon': Icons.person_outline, 'route': '/main/account'},
      {'title': 'Bible', 'icon': Icons.menu_book_outlined, 'route': '/main/bible'},
      {'title': 'Bible 101', 'icon': Icons.school_outlined, 'route': '/main/bible-101'},
      {'title': 'Books', 'icon': Icons.book_outlined, 'route': '/main/books'},
      {'title': 'Churches', 'icon': Icons.groups, 'route': '/main/churches'},
      {'title': 'Music', 'icon': Icons.music_note_outlined, 'route': '/main/music'},
      {'title': 'Podcasts', 'icon': Icons.podcasts_outlined, 'route': '/main/podcasts'},
    ];

    return Scaffold(
      appBar: AppBar(
        title: const Text('Explore'),
      ),
      body: ListView.builder(
        itemCount: menuItems.length,
        itemBuilder: (context, index) {
          final item = menuItems[index];
          return ListTile(
            leading: Icon(
              item['icon'] as IconData,
              color: Theme.of(context).primaryColor,
            ),
            title: Text(
              item['title'] as String,
              style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w500,
              ),
            ),
            trailing: Icon(
              Icons.chevron_right,
              color: Colors.grey[400],
            ),
            onTap: () {
              final route = item['route'] as String;
              if (route == '/main/bible') {
                context.go(route);
              } else {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('${item['title']} - Coming soon')),
                );
              }
            },
          );
        },
      ),
    );
  }
}
