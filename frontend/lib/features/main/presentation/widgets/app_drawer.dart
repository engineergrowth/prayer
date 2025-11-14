import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

class AppDrawer extends StatelessWidget {
  const AppDrawer({super.key});

  @override
  Widget build(BuildContext context) {
    final menuItems = [
      {
        'title': 'Account',
        'icon': Icons.person_outline,
        'description': 'Manage your profile',
      },
      {
        'title': 'Bible 101',
        'icon': Icons.school_outlined,
        'description': 'Learn the foundations',
      },
      {
        'title': 'Books',
        'icon': Icons.book_outlined,
        'description': 'Christian literature',
      },
      {
        'title': 'Music',
        'icon': Icons.music_note_outlined,
        'description': 'Worship music',
      },
      {
        'title': 'About',
        'icon': Icons.info_outline,
        'description': 'News & credits',
      },
      // COMMENTED OUT FOR MVP - Will be added post-launch
      // {
      //   'title': 'People',
      //   'icon': Icons.people_outline,
      //   'description': 'Inspiring Christian voices',
      // },
      // {
      //   'title': 'Podcasts',
      //   'icon': Icons.podcasts_outlined,
      //   'description': 'Discover Christian podcasts',
      // },
    ];

    return Drawer(
      child: SafeArea(
        child: Column(
          children: [
            // Header
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    Icons.explore,
                    size: 40,
                    color: Theme.of(context).colorScheme.primary,
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'Explore',
                    style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                      fontWeight: FontWeight.bold,
                      color: Theme.of(context).colorScheme.primary,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Discover more content',
                    style: TextStyle(
                      color: Colors.grey[600],
                      fontSize: 14,
                    ),
                  ),
                ],
              ),
            ),

            // Menu items
            Expanded(
              child: ListView.builder(
                padding: const EdgeInsets.symmetric(vertical: 8),
                itemCount: menuItems.length,
                itemBuilder: (context, index) {
                  final item = menuItems[index];
                  return ListTile(
                    contentPadding: const EdgeInsets.symmetric(
                      horizontal: 24,
                      vertical: 4,
                    ),
                    leading: Container(
                      width: 48,
                      height: 48,
                      decoration: BoxDecoration(
                        color: Theme.of(context)
                            .colorScheme
                            .primary
                            .withOpacity(0.1),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Icon(
                        item['icon'] as IconData,
                        color: Theme.of(context).colorScheme.primary,
                        size: 24,
                      ),
                    ),
                    title: Text(
                      item['title'] as String,
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    subtitle: Text(
                      item['description'] as String,
                      style: TextStyle(
                        fontSize: 13,
                        color: Colors.grey[600],
                      ),
                    ),
                    trailing: Icon(
                      Icons.chevron_right,
                      color: Colors.grey[400],
                    ),
                    onTap: () {
                      Navigator.pop(context);
                      switch (item['title']) {
                        case 'Account':
                          context.go('/main/account');
                          break;
                        case 'Bible 101':
                          context.go('/main/bible101');
                          break;
                        case 'Books':
                          context.go('/main/books');
                          break;
                        case 'Music':
                          context.go('/main/music');
                          break;
                        case 'About':
                          context.go('/main/about');
                          break;
                        default:
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text('${item['title']} - Coming soon'),
                              behavior: SnackBarBehavior.floating,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(10),
                              ),
                            ),
                          );
                      }
                    },
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}
