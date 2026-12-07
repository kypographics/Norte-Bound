import 'package:flutter/cupertino.dart' show CupertinoIcons;
import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../discovery/domain/lgu.dart';
import '../planner_providers.dart';

String resolvePlannerOriginLabel(PlannerState state, LguDirectory? directory) {
  if (state.usingGps) return 'Current GPS';
  final customName = state.preferences.originName;
  if (customName != null && customName.isNotEmpty) return customName;
  for (final hub in kPhilippineOrigins) {
    if (hub.$1 == state.preferences.originLguCode) return hub.$2;
  }
  final lgu = directory?.lguByCode(state.preferences.originLguCode);
  return lgu?.name ?? 'Laoag City';
}

const kPhilippineOrigins = [
  ('manila', 'Metro Manila', 'NCR Â· Luzon', 14.5995, 120.9842),
  ('quezon-city', 'Quezon City', 'NCR Â· Luzon', 14.6760, 121.0437),
  ('baguio-city', 'Baguio City', 'Benguet Â· Cordillera', 16.4023, 120.5960),
  ('vigan-city', 'Vigan City', 'Ilocos Sur', 17.5747, 120.3869),
  ('la-union', 'San Fernando, La Union', 'Ilocos Region', 16.6159, 120.3209),
  ('pangasinan', 'Dagupan, Pangasinan', 'Ilocos Region', 16.0433, 120.3333),
  (
    'clark-pampanga',
    'Clark / Angeles, Pampanga',
    'Central Luzon',
    15.1859,
    120.5600,
  ),
  (
    'tuguegarao-city',
    'Tuguegarao City',
    'Cagayan Valley',
    17.6132,
    121.7270,
  ),
  (
    'claveria-cagayan',
    'Claveria / Sanchez Mira',
    'Northern Cagayan',
    18.6067,
    121.0831,
  ),
  (
    'cebu-city',
    'Cebu City',
    'Visayas (via Laoag Airport)',
    10.3157,
    123.8854,
  ),
  (
    'davao-city',
    'Davao City',
    'Mindanao (via Laoag Airport)',
    7.1907,
    125.4553,
  ),
];

Future<void> showOriginPickerSheet({
  required BuildContext context,
  required LguDirectory? directory,
  VoidCallback? onUseGps,
  required ValueChanged<String> onSelectLgu,
  required void Function({
    required String code,
    required String name,
    required double latitude,
    required double longitude,
  }) onSelectPhilippineOrigin,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: AppColors.ivorySand,
    shape: const ContinuousRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
    ),
    builder: (sheetContext) => OriginPickerSheet(
      directory: directory,
      onUseGps: onUseGps == null
          ? null
          : () {
              onUseGps();
              Navigator.pop(sheetContext);
            },
      onSelectLgu: (code) {
        onSelectLgu(code);
        Navigator.pop(sheetContext);
      },
      onSelectPhilippineOrigin: ({
        required String code,
        required String name,
        required double latitude,
        required double longitude,
      }) {
        onSelectPhilippineOrigin(
          code: code,
          name: name,
          latitude: latitude,
          longitude: longitude,
        );
        Navigator.pop(sheetContext);
      },
    ),
  );
}

class OriginPickerSheet extends StatefulWidget {
  const OriginPickerSheet({
    super.key,
    required this.directory,
    this.onUseGps,
    required this.onSelectLgu,
    required this.onSelectPhilippineOrigin,
  });

  final LguDirectory? directory;
  final VoidCallback? onUseGps;
  final ValueChanged<String> onSelectLgu;
  final void Function({
    required String code,
    required String name,
    required double latitude,
    required double longitude,
  }) onSelectPhilippineOrigin;

  @override
  State<OriginPickerSheet> createState() => _OriginPickerSheetState();
}

class _OriginPickerSheetState extends State<OriginPickerSheet> {
  final _searchController = TextEditingController();
  String _query = '';

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  (double, double) _inferCoordinatesForCustomPlace(String name) {
    final lower = name.toLowerCase();
    if (lower.contains('cebu') ||
        lower.contains('iloilo') ||
        lower.contains('bacolod') ||
        lower.contains('visayas')) {
      return (10.3157, 123.8854);
    }
    if (lower.contains('davao') ||
        lower.contains('mindanao') ||
        lower.contains('cagayan de oro') ||
        lower.contains('zamboanga')) {
      return (7.1907, 125.4553);
    }
    if (lower.contains('cagayan') ||
        lower.contains('tuguegarao') ||
        lower.contains('apayao') ||
        lower.contains('batanes') ||
        lower.contains('isabela') ||
        lower.contains('claveria')) {
      return (17.6132, 121.7270);
    }
    return (15.4755, 120.5963);
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final needle = _query.trim().toLowerCase();
    final phMatches = kPhilippineOrigins
        .where(
          (h) =>
              needle.isEmpty ||
              h.$2.toLowerCase().contains(needle) ||
              h.$3.toLowerCase().contains(needle),
        )
        .toList(growable: false);
    final lgus = (widget.directory?.clusters.expand((c) => c.lgus) ??
            const <Lgu>[])
        .where((l) => needle.isEmpty || l.name.toLowerCase().contains(needle))
        .toList(growable: false);

    return ConstrainedBox(
      constraints: BoxConstraints(
        maxHeight: MediaQuery.sizeOf(context).height * 0.78,
      ),
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Choose starting location',
                  style: textTheme.headlineSmall,
                ),
                const SizedBox(height: 4),
                Text(
                  'Pick anywhere in the Philippines or inside Ilocos Norte.',
                  style: textTheme.bodySmall?.copyWith(
                    color: AppColors.mutedForest,
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _searchController,
                  onChanged: (v) => setState(() => _query = v),
                  decoration: InputDecoration(
                    hintText:
                        'Search city, town, or province in the Philippines...',
                    prefixIcon: const Icon(CupertinoIcons.search, size: 18),
                    filled: true,
                    fillColor: AppColors.warmSand.withValues(alpha: 0.6),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: const BorderSide(
                        color: AppColors.hairline,
                        width: 0.5,
                      ),
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: const BorderSide(
                        color: AppColors.hairline,
                        width: 0.5,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(12, 0, 12, 24),
              children: [
                if (widget.onUseGps != null) ...[
                  Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 4,
                    ),
                    child: Material(
                      color: AppColors.skyBlueWash,
                      shape: const ContinuousRectangleBorder(
                        borderRadius: BorderRadius.all(Radius.circular(18)),
                      ),
                      child: ListTile(
                        leading: const Icon(
                          CupertinoIcons.location_fill,
                          color: AppColors.deepForest,
                        ),
                        title: Text(
                          'Use current GPS location',
                          style: textTheme.titleSmall?.copyWith(
                            color: AppColors.deepForest,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        subtitle: Text(
                          'Auto-detect your exact starting point',
                          style: textTheme.bodySmall?.copyWith(
                            color: AppColors.deepForest.withValues(alpha: 0.75),
                          ),
                        ),
                        onTap: widget.onUseGps,
                      ),
                    ),
                  ),
                ],
                if (_query.trim().length >= 2)
                  ListTile(
                    leading: const Icon(
                      CupertinoIcons.globe,
                      color: AppColors.terracotta,
                    ),
                    title: Text('Use "${_query.trim()}" as starting point'),
                    subtitle: const Text(
                      'Custom location anywhere in the Philippines',
                    ),
                    onTap: () {
                      final trimmed = _query.trim();
                      final coords = _inferCoordinatesForCustomPlace(trimmed);
                      widget.onSelectPhilippineOrigin(
                        code: 'custom-ph',
                        name: trimmed,
                        latitude: coords.$1,
                        longitude: coords.$2,
                      );
                    },
                  ),
                if (phMatches.isNotEmpty) ...[
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 10, 16, 4),
                    child: Text(
                      'ACROSS THE PHILIPPINES',
                      style: textTheme.labelSmall?.copyWith(
                        color: AppColors.terracotta,
                        letterSpacing: 1.0,
                      ),
                    ),
                  ),
                  for (final hub in phMatches)
                    ListTile(
                      leading: const Icon(
                        CupertinoIcons.airplane,
                        color: AppColors.terracotta,
                        size: 19,
                      ),
                      title: Text(hub.$2),
                      subtitle: Text(hub.$3),
                      onTap: () => widget.onSelectPhilippineOrigin(
                        code: hub.$1,
                        name: hub.$2,
                        latitude: hub.$4,
                        longitude: hub.$5,
                      ),
                    ),
                ],
                if (lgus.isNotEmpty) ...[
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
                    child: Text(
                      'INSIDE ILOCOS NORTE (22 LGUS)',
                      style: textTheme.labelSmall?.copyWith(
                        color: AppColors.mutedForest,
                        letterSpacing: 1.0,
                      ),
                    ),
                  ),
                  for (final lgu in lgus)
                    ListTile(
                      leading: const Icon(
                        CupertinoIcons.map_pin,
                        color: AppColors.deepForest,
                        size: 19,
                      ),
                      title: Text(lgu.name),
                      subtitle: Text(lgu.typeLabel),
                      onTap: () => widget.onSelectLgu(lgu.lguCode),
                    ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

