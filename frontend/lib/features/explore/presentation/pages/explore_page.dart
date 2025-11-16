import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../widgets/more_menu_card.dart';

class ExplorePage extends StatelessWidget {
  const ExplorePage({super.key});

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: SingleChildScrollView(
        child: Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SizedBox(height: 12),
              Text(
                'More',
                style: Theme.of(context).textTheme.displaySmall?.copyWith(
                      fontWeight: FontWeight.bold,
                      color: Theme.of(context).colorScheme.primary,
                      letterSpacing: -0.5,
                      fontSize: 32,
                    ),
              ),
              const SizedBox(height: 24),
              MoreMenuCard(
                icon: Icons.auto_awesome_outlined,
                title: 'Reflect',
                subtitle: 'Guided responses with scripture',
                onTap: () => context.go('/main/reflect'),
              ),
              const SizedBox(height: 16),
              MoreMenuCard(
                icon: Icons.library_books_outlined,
                title: 'Books',
                subtitle: 'Recommended reading',
                onTap: () => context.go('/main/books'),
              ),
              const SizedBox(height: 16),
              MoreMenuCard(
                icon: Icons.calendar_today_outlined,
                title: 'Concerts',
                subtitle: 'Live concert information',
                onTap: () => context.go('/main/concerts'),
              ),
              const SizedBox(height: 16),
              MoreMenuCard(
                icon: Icons.menu_book_outlined,
                title: 'Mini-Courses',
                subtitle: 'Intro lessons for beginners',
                onTap: () => context.go('/main/mini-courses'),
              ),
              const SizedBox(height: 16),
              MoreMenuCard(
                icon: Icons.person_outline,
                title: 'Account',
                subtitle: 'Manage your profile',
                onTap: () => context.go('/main/account'),
              ),
              const SizedBox(height: 16),
              MoreMenuCard(
                icon: Icons.info_outline,
                title: 'About',
                subtitle: 'App news and credits',
                onTap: () => context.go('/main/about'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
