import 'package:dio/dio.dart';
import 'package:flutter/cupertino.dart' show CupertinoIcons;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/constants/api_endpoints.dart';
import '../../../core/constants/app_config.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/network/network_providers.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/app_card.dart';
import '../../discovery/domain/destination_filter.dart';
import '../../discovery/domain/destination_summary.dart';
import '../../discovery/presentation/discovery_providers.dart';

class AdminCuratorScreen extends ConsumerStatefulWidget {
  const AdminCuratorScreen({super.key});

  @override
  ConsumerState<AdminCuratorScreen> createState() => _AdminCuratorScreenState();
}

class _AdminCuratorScreenState extends ConsumerState<AdminCuratorScreen> {
  String _query = '';
  bool _onlyUnverified = false;
  bool _loading = true;
  String? _error;
  List<DestinationSummary> _items = const [];

  @override
  void initState() {
    super.initState();
    Future.microtask(_load);
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final page = await ref
          .read(destinationRepositoryProvider)
          .fetchDestinations(DestinationFilter(query: _query, limit: 100));
      if (!mounted) return;
      setState(() {
        _items = page.items;
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = error.toString();
      });
    }
  }

  Future<void> _toggleStatus(DestinationSummary item) async {
    final nextStatus = item.verificationStatus == 'verified'
        ? 'needs_field_verification'
        : 'verified';
    try {
      await ref
          .read(dioProvider)
          .patch<Map<String, dynamic>>(
            ApiEndpoints.adminDestinationStatus(item.id),
            data: {'verification_status': nextStatus},
          );
      ref.invalidate(exploreFeedProvider);
      ref.invalidate(filteredDestinationsProvider);
      await _load();
    } on DioException catch (e) {
      _showMsg(ApiException.fromDio(e).message, isError: true);
    } catch (e) {
      _showMsg(e.toString(), isError: true);
    }
  }

  Future<void> _openWebPortal() async {
    final base = AppConfig.apiBaseUrl.replaceFirst(RegExp(r'/api/v\d+/?$'), '');
    final uri = Uri.parse('$base/admin/');
    final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!launched) {
      _showMsg('Could not open $uri', isError: true);
    }
  }

  void _showMsg(String msg, {bool isError = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(msg),
          backgroundColor: isError ? AppColors.danger : AppColors.deepForest,
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return Scaffold(
      backgroundColor: AppColors.warmSand,
      appBar: AppBar(
        backgroundColor: AppColors.warmSand,
        title: const Text('Curator Console'),
        actions: [
          IconButton(
            tooltip: 'Open full Web Curator Portal',
            onPressed: _openWebPortal,
            icon: const Icon(CupertinoIcons.globe, size: 18),
          ),
          IconButton(
            tooltip: 'Refresh destinations',
            onPressed: _load,
            icon: const Icon(CupertinoIcons.refresh, size: 18),
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 8),
            child: AppCard(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              child: Row(
                children: [
                  const Icon(
                    CupertinoIcons.globe,
                    size: 18,
                    color: AppColors.deepForest,
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      'Quick-verify here, or open the Web Portal for full pricing, photos, and schedules.',
                      style: textTheme.bodySmall?.copyWith(
                        color: AppColors.mutedForest,
                      ),
                    ),
                  ),
                  TextButton(
                    onPressed: _openWebPortal,
                    child: const Text('Open'),
                  ),
                ],
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 8),
            child: TextField(
              onChanged: (v) {
                _query = v.trim();
                _load();
              },
              decoration: InputDecoration(
                hintText: 'Search destinations to verify...',
                prefixIcon: const Icon(CupertinoIcons.search, size: 18),
                filled: true,
                fillColor: AppColors.ivorySand,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14),
                  borderSide: const BorderSide(
                    color: AppColors.hairline,
                    width: 0.5,
                  ),
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 10),
            child: Row(
              children: [
                FilterChip(
                  label: Text(
                    'Needs verification',
                    style: textTheme.labelSmall?.copyWith(
                      color: AppColors.deepForest,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  selected: _onlyUnverified,
                  selectedColor: AppColors.terracottaWash,
                  backgroundColor: AppColors.ivorySand,
                  side: const BorderSide(color: AppColors.hairline, width: 0.5),
                  onSelected: (v) {
                    HapticFeedback.lightImpact();
                    setState(() => _onlyUnverified = v);
                  },
                ),
                const Spacer(),
                if (!_loading && _error == null)
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 5,
                    ),
                    decoration: const ShapeDecoration(
                      color: AppColors.skyBlueWash,
                      shape: StadiumBorder(),
                    ),
                    child: Text(
                      '${_items.where((i) => i.verificationStatus == 'verified').length} verified · ${_items.where((i) => i.verificationStatus != 'verified').length} pending',
                      style: textTheme.labelSmall?.copyWith(
                        color: AppColors.deepForest,
                        fontWeight: FontWeight.w700,
                        fontFeatures: AppTypography.tabularFigures,
                      ),
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _error != null
                ? Center(child: Text(_error!))
                : Builder(
                    builder: (context) {
                      final visible = _onlyUnverified
                          ? _items
                                .where((i) => i.verificationStatus != 'verified')
                                .toList(growable: false)
                          : _items;
                      if (visible.isEmpty) {
                        return Center(
                          child: Text(
                            _onlyUnverified
                                ? 'All loaded destinations are verified.'
                                : 'No destinations matched.',
                            style: textTheme.bodyMedium?.copyWith(
                              color: AppColors.mutedForest,
                            ),
                          ),
                        );
                      }
                      return ListView.separated(
                        padding: const EdgeInsets.fromLTRB(20, 4, 20, 32),
                        itemCount: visible.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 10),
                        itemBuilder: (context, idx) {
                          final item = visible[idx];
                          final isVerified =
                              item.verificationStatus == 'verified';
                          return AppCard(
                            padding: const EdgeInsets.all(14),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        item.name,
                                        style: textTheme.titleSmall?.copyWith(
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        '${item.lguName} · ${item.priceLabel}',
                                        style: textTheme.bodySmall?.copyWith(
                                          color: AppColors.mutedForest,
                                          fontFeatures:
                                              AppTypography.tabularFigures,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                ActionChip(
                                  label: Text(
                                    isVerified ? 'Verified' : 'Pending',
                                  ),
                                  backgroundColor: isVerified
                                      ? AppColors.skyBlueWash
                                      : AppColors.terracottaWash,
                                  onPressed: () {
                                    HapticFeedback.lightImpact();
                                    _toggleStatus(item);
                                  },
                                ),
                              ],
                            ),
                          );
                        },
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}
