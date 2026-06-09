import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import '../providers/auth_provider.dart';

class VersionGate extends ConsumerStatefulWidget {
  final Widget child;

  const VersionGate({super.key, required this.child});

  @override
  ConsumerState<VersionGate> createState() => _VersionGateState();
}

class _VersionGateState extends ConsumerState<VersionGate> {
  bool _checking = true;
  bool _updateRequired = false;
  String _storeUrl = '';

  @override
  void initState() {
    super.initState();
    _checkVersion();
  }

  Future<void> _checkVersion() async {
    // Web always has latest — skip check
    if (kIsWeb) {
      if (mounted) setState(() => _checking = false);
      return;
    }

    try {
      final api = ref.read(apiClientProvider);
      final packageInfo = await PackageInfo.fromPlatform();
      final response = await api.getAppVersion();
      final data = response.data as Map<String, dynamic>;

      final platform = Platform.isIOS ? 'ios' : 'android';
      final platformData = data[platform] as Map<String, dynamic>;
      final minVersion = platformData['minVersion'] as String? ?? '1.0.0';
      final storeUrl = platformData['storeUrl'] as String? ?? '';

      final updateRequired = _isOlderVersion(packageInfo.version, minVersion);

      if (mounted) {
        setState(() {
          _checking = false;
          _updateRequired = updateRequired;
          _storeUrl = storeUrl;
        });
      }
    } catch (_) {
      // On any error (network down, server error), let the user through
      if (mounted) setState(() => _checking = false);
    }
  }

  bool _isOlderVersion(String current, String min) {
    final curr = current.split('.').map((s) => int.tryParse(s) ?? 0).toList();
    final minimum = min.split('.').map((s) => int.tryParse(s) ?? 0).toList();
    for (int i = 0; i < 3; i++) {
      final c = i < curr.length ? curr[i] : 0;
      final m = i < minimum.length ? minimum[i] : 0;
      if (c < m) return true;
      if (c > m) return false;
    }
    return false;
  }

  Future<void> _openStore() async {
    if (_storeUrl.isEmpty) return;
    final uri = Uri.parse(_storeUrl);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_checking) return widget.child;
    if (!_updateRequired) return widget.child;

    final theme = Theme.of(context);
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(32),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.system_update_outlined, size: 72, color: theme.colorScheme.primary),
                const SizedBox(height: 24),
                Text(
                  'Update Required',
                  style: theme.textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.bold),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 12),
                Text(
                  'A new version of Christ Growth is available. Please update to continue.',
                  style: theme.textTheme.bodyLarge?.copyWith(
                    color: theme.colorScheme.onSurface.withValues(alpha: 0.7),
                    height: 1.5,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 32),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: _storeUrl.isNotEmpty ? _openStore : null,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: theme.colorScheme.primary,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 18),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                    child: const Text('Update Now', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
