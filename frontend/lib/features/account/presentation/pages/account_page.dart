import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:purchases_flutter/purchases_flutter.dart';

import '../../../../core/config/app_flags.dart';
import '../../../../core/di/injection.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/providers/auth_provider.dart';
import '../../../../core/providers/subscription_provider.dart';
import '../../../../core/payments/revenuecat.dart';
import '../../../main/presentation/widgets/bottom_navigation.dart';

class AccountPage extends ConsumerStatefulWidget {
  const AccountPage({super.key});

  @override
  ConsumerState<AccountPage> createState() => _AccountPageState();
}

class _AccountPageState extends ConsumerState<AccountPage> {
  int _currentNavIndex = 4;
  bool _isLoggingOut = false;
  bool _isDeletingAccount = false;

  String _capitalizeFirstLetter(String text) {
    final trimmed = text.trim();
    if (trimmed.isEmpty) return trimmed;
    return trimmed[0].toUpperCase() + trimmed.substring(1).toLowerCase();
  }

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
            content: const Text('Failed to sign out. Please try again.'),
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

  void _showManageAccountSheet() {
    final theme = Theme.of(context);
    showModalBottomSheet<void>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (sheetContext) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(height: 12),
            Container(
              width: 36,
              height: 4,
              decoration: BoxDecoration(
                color: theme.colorScheme.onSurface.withOpacity(0.2),
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            const SizedBox(height: 8),
            ListTile(
              leading: Icon(Icons.logout, color: theme.colorScheme.onSurface),
              title: const Text('Sign Out'),
              onTap: () {
                Navigator.of(sheetContext).pop();
                _handleLogout();
              },
            ),
            ListTile(
              leading: Icon(Icons.delete_forever_outlined, color: theme.colorScheme.error),
              title: Text(
                'Delete Account',
                style: TextStyle(color: theme.colorScheme.error),
              ),
              subtitle: const Text('Permanently erase your account and data'),
              onTap: () {
                Navigator.of(sheetContext).pop();
                _handleDeleteAccount();
              },
            ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }

  Future<void> _handleDeleteAccount() async {
    if (_isDeletingAccount) return;

    final theme = Theme.of(context);
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: const Text('Delete your account?'),
        content: const Text(
          'This permanently erases your profile, prayer requests, reflections, and notes. It cannot be undone.\n\n'
          'If you have an active subscription, deleting your account does not cancel it — manage that in your App Store or Google Play settings.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            style: TextButton.styleFrom(foregroundColor: theme.colorScheme.error),
            child: const Text('Delete Account'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    setState(() {
      _isDeletingAccount = true;
    });

    try {
      await getIt<ApiClient>().deleteAccount();
      // The server has removed both the account data and the Firebase user;
      // clear the local session and return to login.
      await ref.read(authStateProvider.notifier).logout();
      if (mounted) {
        context.go('/auth/login');
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: const Text('Failed to delete account. Please try again or contact support@christgrowth.com.'),
            backgroundColor: Theme.of(context).colorScheme.error,
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isDeletingAccount = false;
        });
      }
    }
  }

  Future<void> _openEditProfileDialog() async {
    final apiClient = getIt<ApiClient>();
    String firstName = '';
    String city = '';
    String state = '';
    String country = '';

    try {
      final res = await apiClient.getMe();
      final me = res.data as Map<String, dynamic>;
      final profile = me['profile'] as Map<String, dynamic>?;

      if (profile != null) {
        firstName = _capitalizeFirstLetter((profile['firstName'] ?? '').toString());
        city = _capitalizeFirstLetter((profile['city'] ?? '').toString());
        state = (profile['state'] ?? '').toString();
        country = (profile['country'] ?? '').toString();
      } else {
        final displayName = me['displayName'] as String?;
        if (displayName != null && displayName.trim().isNotEmpty) {
          final parts = displayName.trim().split(' ');
          firstName = _capitalizeFirstLetter(parts[0]);
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Unable to load profile: $e'),
            backgroundColor: Theme.of(context).colorScheme.error,
          ),
        );
      }
    }

    if (!mounted) return;

    final firstNameController = TextEditingController(text: firstName);
    final cityController = TextEditingController(text: city);
    final stateController = TextEditingController(text: state);
    final countryController = TextEditingController(text: country);
    final formKey = GlobalKey<FormState>();

    try {
      await showModalBottomSheet(
        context: context,
        isScrollControlled: true,
        backgroundColor: Colors.white,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
        builder: (sheetContext) {
          bool saving = false;

          return StatefulBuilder(
            builder: (sheetContext, setState) {
              final showStateField =
                  countryController.text.trim().toLowerCase() == 'united states';
              final sheetHeight = MediaQuery.of(sheetContext).size.height * 0.75;

              return Padding(
                padding: EdgeInsets.only(
                  left: 20,
                  right: 20,
                  top: 18,
                  bottom: MediaQuery.of(sheetContext).viewInsets.bottom + 20,
                ),
                child: SizedBox(
                  height: sheetHeight,
                  child: SingleChildScrollView(
                    child: Form(
                      key: formKey,
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Center(
                            child: Container(
                              width: 36,
                              height: 4,
                              margin: const EdgeInsets.only(bottom: 14),
                              decoration: BoxDecoration(
                                color: Colors.grey.shade300,
                                borderRadius: BorderRadius.circular(8),
                              ),
                            ),
                          ),
                          Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.all(10),
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  gradient: LinearGradient(
                                    colors: [
                                      Theme.of(sheetContext).colorScheme.primary,
                                      Theme.of(sheetContext)
                                          .colorScheme
                                          .primary
                                          .withOpacity(0.85),
                                    ],
                                  ),
                                ),
                                child: const Icon(Icons.person, color: Colors.white),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Edit Profile',
                                      style: Theme.of(sheetContext).textTheme.titleMedium?.copyWith(
                                            fontWeight: FontWeight.w800,
                                            color: Theme.of(sheetContext).colorScheme.primary,
                                          ),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      'Update your name and location without leaving this page.',
                                      style: Theme.of(sheetContext).textTheme.bodySmall?.copyWith(
                                            color: Theme.of(sheetContext)
                                                .colorScheme
                                                .onSurface
                                                .withOpacity(0.7),
                                            height: 1.4,
                                          ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 16),
                          TextFormField(
                            controller: firstNameController,
                            decoration: const InputDecoration(
                              labelText: 'First name',
                              border: OutlineInputBorder(),
                            ),
                            validator: (value) =>
                                value == null || value.trim().isEmpty ? 'Please enter your first name' : null,
                          ),
                          const SizedBox(height: 12),
                          TextFormField(
                            controller: cityController,
                            decoration: const InputDecoration(
                              labelText: 'City',
                              border: OutlineInputBorder(),
                            ),
                            validator: (value) =>
                                value == null || value.trim().isEmpty ? 'Please enter your city' : null,
                          ),
                          const SizedBox(height: 12),
                          TextFormField(
                            controller: countryController,
                            decoration: const InputDecoration(
                              labelText: 'Country',
                              border: OutlineInputBorder(),
                            ),
                            onChanged: (_) => setState(() {}),
                            validator: (value) =>
                                value == null || value.trim().isEmpty ? 'Please enter your country' : null,
                          ),
                          if (showStateField) ...[
                            const SizedBox(height: 12),
                            TextFormField(
                              controller: stateController,
                              decoration: const InputDecoration(
                                labelText: 'State',
                                border: OutlineInputBorder(),
                              ),
                              validator: (value) {
                                if (countryController.text.trim().toLowerCase() == 'united states' &&
                                    (value == null || value.trim().isEmpty)) {
                                  return 'Please enter your state';
                                }
                                return null;
                              },
                            ),
                          ],
                          const SizedBox(height: 14),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.end,
                            children: [
                              TextButton(
                                onPressed: saving ? null : () => Navigator.of(sheetContext).pop(),
                                child: const Text('Cancel'),
                              ),
                              const SizedBox(width: 8),
                              ElevatedButton(
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: Theme.of(sheetContext).colorScheme.primary,
                                  foregroundColor: Colors.white,
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                                ),
                                onPressed: saving
                                    ? null
                                    : () async {
                                        if (!formKey.currentState!.validate()) return;
                                        setState(() {
                                          saving = true;
                                        });
                                        try {
                                          final trimmedCountry = countryController.text.trim();
                                          final trimmedState = stateController.text.trim();
                                          await apiClient.updateProfile(
                                            firstName: _capitalizeFirstLetter(firstNameController.text),
                                            lastName: null,
                                            city: _capitalizeFirstLetter(cityController.text),
                                            state: trimmedCountry.toLowerCase() == 'united states' &&
                                                    trimmedState.isNotEmpty
                                                ? trimmedState
                                                : null,
                                            country: trimmedCountry,
                                          );
                                          if (mounted) {
                                            Navigator.of(sheetContext).pop(true);
                                            ScaffoldMessenger.of(this.context).showSnackBar(
                                              SnackBar(
                                                content: const Text('Profile updated successfully'),
                                                backgroundColor:
                                                    Theme.of(this.context).colorScheme.primary,
                                              ),
                                            );
                                          }
                                        } catch (e) {
                                          if (mounted) {
                                            ScaffoldMessenger.of(this.context).showSnackBar(
                                              SnackBar(
                                                content: Text('Failed to update profile: $e'),
                                                backgroundColor:
                                                    Theme.of(this.context).colorScheme.error,
                                              ),
                                            );
                                          }
                                        } finally {
                                          setState(() {
                                            saving = false;
                                          });
                                        }
                                      },
                                child: saving
                                    ? const SizedBox(
                                        width: 16,
                                        height: 16,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                          valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                                        ),
                                      )
                                    : const Text('Save'),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              );
            },
          );
        },
      );
    } finally {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        firstNameController.dispose();
        cityController.dispose();
        stateController.dispose();
        countryController.dispose();
      });
    }
  }

  Future<void> _openSupportDialog() async {
    final apiClient = getIt<ApiClient>();
    final formKey = GlobalKey<FormState>();
    final descController = TextEditingController();
    const categories = [
      'Feature Request',
      'Bug Report',
      'Report Inappropriate Content',
      'General Question',
    ];
    String category = categories.first;

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (sheetContext) {
        bool saving = false;
        final sheetHeight = MediaQuery.of(sheetContext).size.height * 0.72;

        return StatefulBuilder(
          builder: (sheetContext, setState) {
            return Padding(
              padding: EdgeInsets.only(
                left: 20,
                right: 20,
                top: 18,
                bottom: MediaQuery.of(sheetContext).viewInsets.bottom + 20,
              ),
              child: SizedBox(
                height: sheetHeight,
                child: SingleChildScrollView(
                  child: Form(
                    key: formKey,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Center(
                          child: Container(
                            width: 36,
                            height: 4,
                            margin: const EdgeInsets.only(bottom: 14),
                            decoration: BoxDecoration(
                              color: Colors.grey.shade300,
                              borderRadius: BorderRadius.circular(8),
                            ),
                          ),
                        ),
                        Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                gradient: LinearGradient(
                                  colors: [
                                    Theme.of(sheetContext).colorScheme.primary,
                                    Theme.of(sheetContext)
                                        .colorScheme
                                        .primary
                                        .withOpacity(0.85),
                                  ],
                                ),
                              ),
                              child: const Icon(Icons.support_agent, color: Colors.white),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Support & Feedback',
                                    style: Theme.of(sheetContext).textTheme.titleMedium?.copyWith(
                                          fontWeight: FontWeight.w800,
                                          color: Theme.of(sheetContext).colorScheme.primary,
                                        ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    'Send us ideas, bugs, or concerns without leaving your account.',
                                    style: Theme.of(sheetContext).textTheme.bodySmall?.copyWith(
                                          color: Theme.of(sheetContext)
                                              .colorScheme
                                              .onSurface
                                              .withOpacity(0.7),
                                          height: 1.4,
                                        ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 16),
                        DropdownButtonFormField<String>(
                          value: category,
                          decoration: const InputDecoration(
                            labelText: 'Category',
                            border: OutlineInputBorder(),
                          ),
                          items: categories
                              .map(
                                (c) => DropdownMenuItem(
                                  value: c,
                                  child: Text(c),
                                ),
                              )
                              .toList(),
                          onChanged: saving
                              ? null
                              : (value) {
                                  setState(() {
                                    category = value ?? category;
                                  });
                                },
                        ),
                        const SizedBox(height: 12),
                        TextFormField(
                          controller: descController,
                          minLines: 6,
                          maxLines: 12,
                          maxLength: 2000,
                          decoration: const InputDecoration(
                            labelText: 'Message',
                            hintText: 'Message',
                            border: OutlineInputBorder(),
                          ),
                          validator: (value) => value == null || value.trim().length < 10
                              ? 'Please share a few more details'
                              : null,
                        ),
                        const SizedBox(height: 12),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.end,
                          children: [
                            TextButton(
                              onPressed: saving ? null : () => Navigator.of(sheetContext).pop(),
                              child: const Text('Cancel'),
                            ),
                            const SizedBox(width: 8),
                            ElevatedButton(
                              style: ElevatedButton.styleFrom(
                                backgroundColor: Theme.of(sheetContext).colorScheme.primary,
                                foregroundColor: Colors.white,
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                              ),
                              onPressed: saving
                                  ? null
                                  : () async {
                                      if (!formKey.currentState!.validate()) return;
                                      setState(() {
                                        saving = true;
                                      });
                                      try {
                                        await apiClient.createSupportTicket(
                                          category: category,
                                          subject: category,
                                          description: descController.text.trim(),
                                        );
                                        if (mounted) {
                                          Navigator.of(sheetContext).pop(true);
                                          ScaffoldMessenger.of(this.context).showSnackBar(
                                            SnackBar(
                                              content: const Text('Thanks! Your message has been sent.'),
                                              backgroundColor:
                                                  Theme.of(this.context).colorScheme.primary,
                                            ),
                                          );
                                        }
                                      } catch (e) {
                                        if (mounted) {
                                          ScaffoldMessenger.of(this.context).showSnackBar(
                                            SnackBar(
                                              content: Text('Failed to send: $e'),
                                              backgroundColor:
                                                  Theme.of(this.context).colorScheme.error,
                                            ),
                                          );
                                        }
                                      } finally {
                                        setState(() {
                                          saving = false;
                                        });
                                      }
                                    },
                              child: saving
                                  ? const SizedBox(
                                      width: 16,
                                      height: 16,
                                      child: CircularProgressIndicator(
                                        strokeWidth: 2,
                                        valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                                      ),
                                    )
                                  : const Text('Send'),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            );
          },
        );
      },
    );
    WidgetsBinding.instance.addPostFrameCallback((_) {
      descController.dispose();
    });
  }

  Future<void> _openPreferencesDialog() async {
    final apiClient = getIt<ApiClient>();
    bool enabled = true;
    bool emailOnMessage = true;

    try {
      final res = await apiClient.getMe();
      final profile = res.data['profile'] as Map<String, dynamic>?;
      enabled = profile?['encouragementAiEnabled'] is bool
          ? profile!['encouragementAiEnabled'] as bool
          : true;
      emailOnMessage = profile?['notifyOnPrayerMessage'] is bool
          ? profile!['notifyOnPrayerMessage'] as bool
          : true;
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Unable to load preferences: $e'),
            backgroundColor: Theme.of(context).colorScheme.error,
          ),
        );
      }
    }

    if (!mounted) return;

    await showDialog(
      context: context,
      builder: (dialogContext) {
        bool saving = false;

        return StatefulBuilder(
          builder: (context, setState) {
            return Dialog(
              backgroundColor: Colors.white,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 22),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            gradient: LinearGradient(
                              colors: [
                                Theme.of(context).colorScheme.primary,
                                Theme.of(context).colorScheme.primary.withOpacity(0.85),
                              ],
                            ),
                          ),
                          child: const Icon(Icons.tune, color: Colors.white),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Preferences',
                                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                                      fontWeight: FontWeight.w800,
                                      color: Theme.of(context).colorScheme.primary,
                                    ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                'Manage AI encouragement and email alerts for prayer messages.',
                                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                      color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
                                      height: 1.4,
                                    ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Text(
                            'AI encouragement',
                            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                  fontWeight: FontWeight.w700,
                                  color: Theme.of(context).colorScheme.onSurface.withOpacity(0.8),
                                ),
                          ),
                        ),
                        Switch(
                          value: enabled,
                          onChanged: saving
                              ? null
                              : (value) {
                                  setState(() {
                                    enabled = value;
                                  });
                                },
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Text(
                            'Email when someone leaves a prayer message',
                            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                  fontWeight: FontWeight.w700,
                                  color: Theme.of(context).colorScheme.onSurface.withOpacity(0.8),
                                ),
                          ),
                        ),
                        Switch(
                          value: emailOnMessage,
                          onChanged: saving
                              ? null
                              : (value) {
                                  setState(() {
                                    emailOnMessage = value;
                                  });
                                },
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        TextButton(
                          onPressed: saving
                              ? null
                              : () {
                                  Navigator.of(dialogContext).pop();
                                },
                          child: const Text('Cancel'),
                        ),
                        const SizedBox(width: 8),
                        ElevatedButton(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: Theme.of(context).colorScheme.primary,
                            foregroundColor: Colors.white,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                          onPressed: saving
                              ? null
                              : () async {
                                  setState(() {
                                    saving = true;
                                  });
                                  try {
                                    await apiClient.updatePreferences({
                                      'encouragementAiEnabled': enabled,
                                      'encouragementAiNoted': true,
                                      'notifyOnPrayerMessage': emailOnMessage,
                                    });
                                    if (mounted) Navigator.of(dialogContext).pop();
                                  } catch (e) {
                                    if (mounted) {
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        SnackBar(
                                          content: Text('Failed to save: $e'),
                                          backgroundColor: Theme.of(context).colorScheme.error,
                                        ),
                                      );
                                    }
                                  } finally {
                                    setState(() {
                                      saving = false;
                                    });
                                  }
                                },
                          child: saving
                              ? SizedBox(
                                  width: 16,
                                  height: 16,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                                  ),
                                )
                              : const Text('Save'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  Future<void> _openSubscriptionDialog() async {
    if (!mounted) return;

    showDialog(
      context: context,
      builder: (dialogContext) {
        return FutureBuilder(
          future: Future.wait([
            RevenueCatService.getCustomerInfo(),
            RevenueCatService.isInTrialPeriod(),
          ]),
          builder: (context, AsyncSnapshot<List<dynamic>> snapshot) {
            if (!snapshot.hasData) {
              return Dialog(
                backgroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
                child: const Padding(
                  padding: EdgeInsets.all(40),
                  child: Center(
                    child: CircularProgressIndicator(),
                  ),
                ),
              );
            }

            final customerInfo = snapshot.data![0] as CustomerInfo?;
            final isInTrial = snapshot.data![1] as bool;
            final theme = Theme.of(context);

            if (customerInfo == null) {
              return Dialog(
                backgroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.error_outline, size: 48, color: Colors.red),
                      const SizedBox(height: 16),
                      const Text(
                        'Unable to load subscription details',
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                      ),
                      const SizedBox(height: 24),
                      TextButton(
                        onPressed: () => Navigator.pop(context),
                        child: const Text('Close'),
                      ),
                    ],
                  ),
                ),
              );
            }

            final entitlement = customerInfo.entitlements.active[RevenueCatService.premiumEntitlementId];
            final expirationDate = entitlement?.expirationDate;
            final productIdentifier = entitlement?.productIdentifier ?? 'Unknown';
            final willRenew = entitlement?.willRenew ?? false;

            return Dialog(
              backgroundColor: Colors.white,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Header
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            gradient: LinearGradient(
                              colors: [
                                theme.colorScheme.primary,
                                theme.colorScheme.primary.withOpacity(0.85),
                              ],
                            ),
                          ),
                          child: Icon(
                            isInTrial ? Icons.celebration : Icons.workspace_premium,
                            color: Colors.white,
                            size: 28,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                isInTrial ? 'Free Trial' : 'Premium',
                                style: TextStyle(
                                  fontSize: 20,
                                  fontWeight: FontWeight.bold,
                                  color: theme.colorScheme.primary,
                                ),
                              ),
                              Text(
                                'Christ Growth',
                                style: TextStyle(
                                  fontSize: 14,
                                  color: theme.colorScheme.onSurface.withOpacity(0.6),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),

                    const SizedBox(height: 24),
                    const Divider(),
                    const SizedBox(height: 16),

                    // Subscription Details
                    _buildDetailRow('Status', isInTrial ? 'Trial Active' : 'Active'),
                    const SizedBox(height: 12),
                    _buildDetailRow(
                      'Plan',
                      productIdentifier.toLowerCase().contains('yearly') ? 'Yearly' : 'Monthly',
                    ),
                    const SizedBox(height: 12),
                    if (expirationDate != null) ...[
                      _buildDetailRow(
                        isInTrial ? 'Trial Ends' : (willRenew ? 'Renews On' : 'Expires On'),
                        _formatDate(expirationDate),
                      ),
                      const SizedBox(height: 12),
                    ],
                    _buildDetailRow(
                      'Auto-Renew',
                      willRenew ? 'Enabled' : 'Disabled',
                    ),

                    const SizedBox(height: 24),

                    // Info message
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: theme.colorScheme.primary.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Icon(
                            Icons.info_outline,
                            size: 20,
                            color: theme.colorScheme.primary,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'Manage your subscription through the App Store or Google Play Store.',
                              style: TextStyle(
                                fontSize: 13,
                                color: theme.colorScheme.onSurface.withOpacity(0.7),
                                height: 1.4,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),

                    const SizedBox(height: 20),

                    // Close button
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: () => Navigator.pop(context),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: theme.colorScheme.primary,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 14),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                        child: const Text('Close'),
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  Widget _buildDetailRow(String label, String value) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          label,
          style: TextStyle(
            fontSize: 14,
            color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
          ),
        ),
        Text(
          value,
          style: const TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
  }

  String _formatDate(String dateString) {
    try {
      final date = DateTime.parse(dateString);
      final months = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
      ];
      return '${months[date.month - 1]} ${date.day}, ${date.year}';
    } catch (e) {
      return dateString;
    }
  }

  @override
  Widget build(BuildContext context) {
    final authState = ref.watch(authStateProvider);
    final theme = Theme.of(context);
    final textTheme = theme.textTheme;

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 40),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.center,
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 96,
                  height: 96,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: LinearGradient(
                      colors: [
                        theme.colorScheme.primary,
                        theme.colorScheme.primary.withOpacity(0.85),
                      ],
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: theme.colorScheme.primary.withOpacity(0.22),
                        blurRadius: 18,
                        offset: const Offset(0, 8),
                      ),
                    ],
                  ),
                  child: const Center(
                    child: Icon(Icons.person, color: Colors.white, size: 44),
                  ),
                ),
                const SizedBox(height: 22),
                Text(
                  'Account',
                  style: textTheme.displaySmall?.copyWith(
                    color: theme.colorScheme.primary,
                    fontWeight: FontWeight.w700,
                    letterSpacing: -0.5,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 12),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 560),
                  child: Text(
                    'Manage your information or reach out to support.',
                    style: textTheme.bodyMedium?.copyWith(
                      color: theme.colorScheme.onSurface.withOpacity(0.72),
                      height: 1.6,
                    ),
                    textAlign: TextAlign.center,
                  ),
                ),
                const SizedBox(height: 32),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 520),
                  child: Column(
                    children: [
                      InkWell(
                        borderRadius: BorderRadius.circular(18),
                        onTap: _openEditProfileDialog,
                        child: Ink(
                          width: double.infinity,
                          padding: const EdgeInsets.all(18),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(color: theme.colorScheme.primary.withOpacity(0.25)),
                            boxShadow: [
                              BoxShadow(
                                color: theme.colorScheme.primary.withOpacity(0.08),
                                blurRadius: 12,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: Row(
                            children: [
                              Icon(Icons.person_outline, color: theme.colorScheme.primary),
                              const SizedBox(width: 14),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Edit Profile',
                                      style: TextStyle(
                                        color: theme.colorScheme.primary,
                                        fontSize: 16,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    const Text(
                                      'Update your personal details',
                                      style: TextStyle(color: Color(0xFF6B7280), fontSize: 13),
                                    ),
                                  ],
                                ),
                              ),
                              Icon(Icons.chevron_right, color: theme.colorScheme.onSurface.withOpacity(0.4)),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                      InkWell(
                        borderRadius: BorderRadius.circular(18),
                        onTap: _openSupportDialog,
                        child: Ink(
                          width: double.infinity,
                          padding: const EdgeInsets.all(18),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(color: theme.colorScheme.primary.withOpacity(0.25)),
                            boxShadow: [
                              BoxShadow(
                                color: theme.colorScheme.primary.withOpacity(0.08),
                                blurRadius: 12,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: Row(
                            children: [
                              Icon(Icons.help_outline, color: theme.colorScheme.primary, size: 24),
                              const SizedBox(width: 14),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Support & Feedback',
                                      style: TextStyle(
                                        color: theme.colorScheme.primary,
                                        fontSize: 16,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    SizedBox(height: 4),
                                    const Text(
                                      'Contact our team or share ideas',
                                      style: TextStyle(color: Color(0xFF6B7280), fontSize: 13),
                                    ),
                                  ],
                                ),
                              ),
                              Icon(Icons.chevron_right, color: theme.colorScheme.onSurface.withOpacity(0.4)),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                      InkWell(
                        borderRadius: BorderRadius.circular(18),
                        onTap: _openPreferencesDialog,
                        child: Ink(
                          width: double.infinity,
                          padding: const EdgeInsets.all(18),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(color: theme.colorScheme.primary.withOpacity(0.25)),
                            boxShadow: [
                              BoxShadow(
                                color: theme.colorScheme.primary.withOpacity(0.08),
                                blurRadius: 12,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: Row(
                            children: [
                              Icon(Icons.tune, color: theme.colorScheme.primary),
                              const SizedBox(width: 14),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Preferences',
                                      style: TextStyle(
                                        color: theme.colorScheme.primary,
                                        fontSize: 16,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    const Text(
                                      'AI encouragement + email alerts',
                                      style: TextStyle(color: Color(0xFF6B7280), fontSize: 13),
                                    ),
                                  ],
                                ),
                              ),
                              Icon(Icons.chevron_right, color: theme.colorScheme.onSurface.withOpacity(0.4)),
                            ],
                          ),
                        ),
                      ),
                      // Subscription Management Card — hidden while the app
                      // is free (see app_flags.dart)
                      if (monetizationEnabled) ...[
                      const SizedBox(height: 16),
                      FutureBuilder<bool>(
                        future: RevenueCatService.isInTrialPeriod(),
                        builder: (context, trialSnapshot) {
                          final isInTrial = trialSnapshot.data ?? false;

                          return InkWell(
                            borderRadius: BorderRadius.circular(18),
                            onTap: _openSubscriptionDialog,
                            child: Ink(
                              width: double.infinity,
                              padding: const EdgeInsets.all(18),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                borderRadius: BorderRadius.circular(18),
                                border: Border.all(color: theme.colorScheme.primary.withOpacity(0.25)),
                                boxShadow: [
                                  BoxShadow(
                                    color: theme.colorScheme.primary.withOpacity(0.08),
                                    blurRadius: 12,
                                    offset: const Offset(0, 4),
                                  ),
                                ],
                              ),
                              child: Row(
                                children: [
                                  Icon(
                                    isInTrial ? Icons.celebration : Icons.workspace_premium,
                                    color: theme.colorScheme.primary,
                                  ),
                                  const SizedBox(width: 14),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          isInTrial ? 'Free Trial Active' : 'Manage Subscription',
                                          style: TextStyle(
                                            color: theme.colorScheme.primary,
                                            fontSize: 16,
                                            fontWeight: FontWeight.w700,
                                          ),
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          isInTrial
                                              ? 'View trial details and subscription'
                                              : 'View your subscription details',
                                          style: const TextStyle(
                                            color: Color(0xFF6B7280),
                                            fontSize: 13,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  Icon(
                                    Icons.chevron_right,
                                    color: theme.colorScheme.onSurface.withOpacity(0.4),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: 40),
                if (authState.value?.email != null) ...[
                  Text(
                    'Signed in as',
                    style: textTheme.bodySmall?.copyWith(
                      color: theme.colorScheme.onSurface.withOpacity(0.6),
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    authState.value!.email,
                    style: textTheme.bodyMedium?.copyWith(
                      color: theme.colorScheme.onSurface.withOpacity(0.8),
                    ),
                  ),
                  const SizedBox(height: 26),
                ],
                Center(
                  child: OutlinedButton.icon(
                    onPressed: (_isLoggingOut || _isDeletingAccount)
                        ? null
                        : _showManageAccountSheet,
                    style: OutlinedButton.styleFrom(
                      foregroundColor: theme.colorScheme.onSurface.withOpacity(0.8),
                      side: BorderSide(color: theme.colorScheme.onSurface.withOpacity(0.25)),
                      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    icon: (_isLoggingOut || _isDeletingAccount)
                        ? SizedBox(
                            height: 16,
                            width: 16,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              valueColor: AlwaysStoppedAnimation<Color>(
                                theme.colorScheme.onSurface.withOpacity(0.6),
                              ),
                            ),
                          )
                        : const Icon(Icons.manage_accounts_outlined, size: 20),
                    label: Text(
                      _isLoggingOut
                          ? 'Signing out…'
                          : _isDeletingAccount
                              ? 'Deleting account…'
                              : 'Manage Account',
                      style: textTheme.labelLarge?.copyWith(
                        color: theme.colorScheme.onSurface.withOpacity(0.8),
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
      bottomNavigationBar: BottomNavigation(
        currentIndex: _currentNavIndex,
        onTap: (index) {
          context.go('/main?tab=$index');
        },
      ),
    );
  }
}
