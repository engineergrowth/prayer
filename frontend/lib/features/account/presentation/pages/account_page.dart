import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/providers/auth_provider.dart';
import '../../../main/presentation/widgets/bottom_navigation.dart';
import '../../../bible/providers/bible_provider.dart';

class AccountPage extends ConsumerStatefulWidget {
  const AccountPage({super.key});

  @override
  ConsumerState<AccountPage> createState() => _AccountPageState();
}

class _AccountPageState extends ConsumerState<AccountPage> {
  int _currentNavIndex = 4; // Explore tab
  bool _isLoggingOut = false;

  Future<void> _handleLogout() async {
    if (_isLoggingOut) return;

    setState(() {
      _isLoggingOut = true;
    });

    try {
      await ref.read(authStateProvider.notifier).logout();
      if (mounted) {
        context.go('/auth/login');
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to sign out. Please try again.'),
            backgroundColor: Theme.of(context).colorScheme.error,
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isLoggingOut = false;
        });
      }
    }
  }

  void _showComingSoon(String title) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('$title is coming soon'),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final authState = ref.watch(authStateProvider);
    final versionsAsync = ref.watch(bibleVersionsProvider);
    final currentVersionAsync = ref.watch(currentBibleVersionProvider);
    final theme = Theme.of(context);
    final textTheme = theme.textTheme;

    final sectionCards = [
      _AccountSection(
        icon: Icons.person_outline,
        title: 'Profile & Preferences',
        description: 'Update your personal information and app preferences',
        onTap: () => context.push('/profile/edit'),
      ),
      _AccountSection(
        icon: Icons.help_outline,
        title: 'Support & Feedback',
        description: 'Contact the team or share ideas to help others grow',
        onTap: () => _showComingSoon('Support & Feedback'),
      ),
    ];

    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(24, 24, 24, 120),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Account',
                style: textTheme.headlineMedium?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Manage your presence and preferences across Christ Growth.',
                style: textTheme.bodyMedium?.copyWith(
                  color: theme.colorScheme.onSurface.withOpacity(0.6),
                  height: 1.5,
                ),
              ),
              const SizedBox(height: 24),

              // Bible Version quick change card
              Card(
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                elevation: 0,
                color: theme.colorScheme.surfaceVariant.withOpacity(0.35),
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Icon(Icons.menu_book, color: theme.colorScheme.primary),
                          const SizedBox(width: 8),
                          Text('Bible Version', style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                        ],
                      ),
                      const SizedBox(height: 12),
                      versionsAsync.when(
                        data: (versions) {
                          final items = versions
                              .map((v) => DropdownMenuItem<String>(
                                    value: v['abbreviation'],
                                    child: Text('${v['abbreviation']} - ${v['name']}'),
                                  ))
                              .toList();
                          return currentVersionAsync.when(
                            data: (current) {
                              // Only use current value if it exists in the versions list
                              final currentExists = versions.any((v) => v['abbreviation'] == current);
                              final displayValue = currentExists ? current : (versions.isNotEmpty ? versions.first['abbreviation'] : null);

                              return DropdownButtonFormField<String>(
                                value: displayValue,
                                items: items,
                              onChanged: (val) async {
                                if (val == null) return;
                                try {
                                  final svc = ref.read(bibleServiceProvider);
                                  await svc.updateVersion(val);
                                  if (!context.mounted) return;
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text('Bible version updated to $val'),
                                      backgroundColor: theme.colorScheme.primary,
                                    ),
                                  );
                                } catch (e) {
                                  if (!context.mounted) return;
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text('Failed to update Bible version'),
                                      backgroundColor: theme.colorScheme.error,
                                    ),
                                  );
                                }
                              },
                              decoration: InputDecoration(
                                filled: true,
                                fillColor: theme.colorScheme.surface.withOpacity(0.6),
                                border: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(12),
                                  borderSide: BorderSide.none,
                                ),
                              ),
                              );
                            },
                            loading: () => const LinearProgressIndicator(minHeight: 2),
                            error: (e, _) => Text('Error loading current version', style: textTheme.bodySmall),
                          );
                        },
                        loading: () => const LinearProgressIndicator(minHeight: 2),
                        error: (e, _) => Text('Error loading versions', style: textTheme.bodySmall),
                      ),
                    ],
                  ),
                ),
              ),

              const SizedBox(height: 24),

              // Profile summary card
              Card(
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                elevation: 0,
                color: theme.colorScheme.primaryContainer.withOpacity(0.4),
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: authState.when(
                    data: (user) {
                      if (user == null) {
                        return Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'You are signed out',
                              style: textTheme.titleMedium?.copyWith(
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              'Sign in again to access your profile settings.',
                              style: textTheme.bodyMedium,
                            ),
                          ],
                        );
                      }

                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              CircleAvatar(
                                backgroundColor: theme.colorScheme.primary.withOpacity(0.15),
                                radius: 26,
                                child: Icon(
                                  Icons.person,
                                  color: theme.colorScheme.primary,
                                  size: 28,
                                ),
                              ),
                              const SizedBox(width: 16),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      user.displayName ?? 'Friend of Christ Growth',
                                      style: textTheme.titleMedium?.copyWith(
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      user.email ?? 'Email not available',
                                      style: textTheme.bodyMedium?.copyWith(
                                        color: theme.colorScheme.onSurface.withOpacity(0.7),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 16),
                          Text(
                            'Stay connected daily in Scripture, prayer, and community encouragement.',
                            style: textTheme.bodyMedium?.copyWith(
                              color: theme.colorScheme.onSurface.withOpacity(0.75),
                              height: 1.5,
                            ),
                          ),
                        ],
                      );
                    },
                    loading: () => const Center(child: CircularProgressIndicator()),
                    error: (_, __) => Text(
                      'Unable to load your profile right now.',
                      style: textTheme.bodyMedium?.copyWith(
                        color: theme.colorScheme.error,
                      ),
                    ),
                  ),
                ),
              ),

              const SizedBox(height: 24),

              ...sectionCards.map(
                (section) => Padding(
                  padding: const EdgeInsets.only(bottom: 16),
                  child: _AccountSectionCard(section: section),
                ),
              ),

              const SizedBox(height: 24),

              // Elegant sign out button
              Center(
                child: OutlinedButton.icon(
                  onPressed: _isLoggingOut ? null : _handleLogout,
                  style: OutlinedButton.styleFrom(
                    foregroundColor: theme.colorScheme.error,
                    side: BorderSide(color: theme.colorScheme.error.withOpacity(0.5)),
                    padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  icon: _isLoggingOut
                      ? SizedBox(
                          height: 16,
                          width: 16,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            valueColor: AlwaysStoppedAnimation<Color>(theme.colorScheme.error),
                          ),
                        )
                      : Icon(Icons.logout, size: 20),
                  label: Text(
                    _isLoggingOut ? 'Signing out…' : 'Sign Out',
                    style: textTheme.labelLarge?.copyWith(
                      color: theme.colorScheme.error,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
      bottomNavigationBar: BottomNavigation(
        currentIndex: _currentNavIndex,
        onTap: (index) {
          // Navigate to main page with the selected tab
          context.go('/main?tab=$index');
        },
      ),
    );
  }
}

class _AccountSection {
  final IconData icon;
  final String title;
  final String description;
  final VoidCallback onTap;

  _AccountSection({
    required this.icon,
    required this.title,
    required this.description,
    required this.onTap,
  });
}

class _AccountSectionCard extends StatelessWidget {
  final _AccountSection section;

  const _AccountSectionCard({required this.section});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final textTheme = theme.textTheme;

    return InkWell(
      onTap: section.onTap,
      borderRadius: BorderRadius.circular(20),
      child: Ink(
        decoration: BoxDecoration(
          color: theme.colorScheme.surfaceVariant.withOpacity(0.35),
          borderRadius: BorderRadius.circular(20),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 18),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: theme.colorScheme.primary.withOpacity(0.12),
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  section.icon,
                  size: 24,
                  color: theme.colorScheme.primary,
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      section.title,
                      style: textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      section.description,
                      style: textTheme.bodyMedium?.copyWith(
                        color: theme.colorScheme.onSurface.withOpacity(0.65),
                        height: 1.45,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              Icon(
                Icons.chevron_right,
                color: theme.colorScheme.onSurface.withOpacity(0.4),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
