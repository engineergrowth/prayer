import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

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
                'About',
                style: Theme.of(context).textTheme.displaySmall?.copyWith(
                      fontWeight: FontWeight.bold,
                      color: Theme.of(context).colorScheme.primary,
                      letterSpacing: -0.5,
                      fontSize: 32,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'App news and credits',
                style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                      color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
                      fontSize: 16,
                      height: 1.35,
                    ),
              ),
              const SizedBox(height: 32),
              Text(
                'Quick Links',
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.bold,
                      color: Theme.of(context).colorScheme.primary,
                    ),
              ),
              const SizedBox(height: 16),
              _buildExploreCard(
                context,
                icon: Icons.library_books_outlined,
                title: 'Books',
                subtitle: 'Recommended reading',
                onTap: () => context.go('/main/books'),
              ),
              const SizedBox(height: 16),
              _buildExploreCard(
                context,
                icon: Icons.calendar_today_outlined,
                title: 'Concerts',
                subtitle: 'Live concert information',
                onTap: () => context.go('/main/concerts'),
              ),
              const SizedBox(height: 16),
              _buildExploreCard(
                context,
                icon: Icons.school_outlined,
                title: 'Bible 101',
                subtitle: 'Learn the foundations',
                onTap: () => context.go('/main/bible101'),
              ),
              const SizedBox(height: 16),
              _buildExploreCard(
                context,
                icon: Icons.person_outline,
                title: 'Account',
                subtitle: 'Manage your profile',
                onTap: () => context.go('/main/account'),
              ),
              const SizedBox(height: 16),
              _buildExploreCard(
                context,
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

  Widget _buildExploreCard(
    BuildContext context, {
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.all(20.0),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: const Color(0xFFE5E7EB),
            width: 1,
          ),
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(
                icon,
                color: Theme.of(context).colorScheme.primary,
                size: 28,
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.bold,
                          color: const Color(0xFF111827),
                        ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    subtitle,
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          color: const Color(0xFF6B7280),
                          fontSize: 14,
                        ),
                  ),
                ],
              ),
            ),
            Icon(
              Icons.arrow_forward_ios,
              color: const Color(0xFF9CA3AF),
              size: 18,
            ),
          ],
        ),
      ),
    );
  }
}
