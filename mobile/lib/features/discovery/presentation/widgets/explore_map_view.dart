import 'package:flutter/cupertino.dart' show CupertinoIcons;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../shared/widgets/app_card.dart';
import '../../domain/destination_summary.dart';
import 'destination_artwork.dart';

/// Interactive Airbnb-style province map view for `Explore`, allowing travelers
/// to filter pins across Ilocos Norte, preview spots, and pin them to a trip.
class ExploreMapView extends StatefulWidget {
  const ExploreMapView({
    super.key,
    required this.destinations,
    required this.lockedIds,
    required this.onOpenDestination,
    required this.onTogglePin,
  });

  final List<DestinationSummary> destinations;
  final List<int> lockedIds;
  final ValueChanged<DestinationSummary> onOpenDestination;
  final ValueChanged<DestinationSummary> onTogglePin;

  @override
  State<ExploreMapView> createState() => _ExploreMapViewState();
}

class _ExploreMapViewState extends State<ExploreMapView> {
  static const _ilocosCenter = LatLng(18.22, 120.62);
  static const _ilocosZoom = 9.6;

  final MapController _mapController = MapController();
  String _filter = 'all';
  DestinationSummary? _selected;

  @override
  void dispose() {
    _mapController.dispose();
    super.dispose();
  }

  List<DestinationSummary> get _visibleDestinations {
    final withCoords = widget.destinations.where(
      (d) => d.latitude != null && d.longitude != null,
    );
    return switch (_filter) {
      'hidden' => withCoords.where((d) => d.isHiddenGem).toList(),
      'nature' => withCoords
          .where((d) => d.categoryCode == 'natural_attraction')
          .toList(),
      'heritage' => withCoords
          .where((d) => d.categoryCode == 'heritage_cultural')
          .toList(),
      'food' => withCoords
          .where((d) => d.categoryCode == 'food_culinary')
          .toList(),
      _ => withCoords.toList(),
    };
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final pins = _visibleDestinations;
    final selected =
        _selected != null && pins.any((d) => d.id == _selected!.id)
            ? _selected
            : (pins.isNotEmpty ? pins.first : null);

    return Stack(
      children: [
        FlutterMap(
          mapController: _mapController,
          options: const MapOptions(
            initialCenter: _ilocosCenter,
            initialZoom: _ilocosZoom,
          ),
          children: [
            TileLayer(
              urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
              userAgentPackageName: 'ph.nortebound.mobile',
            ),
            MarkerLayer(
              markers: [
                for (final spot in pins)
                  Marker(
                    point: LatLng(spot.latitude!, spot.longitude!),
                    width: 44,
                    height: 44,
                    child: GestureDetector(
                      onTap: () {
                        HapticFeedback.lightImpact();
                        setState(() => _selected = spot);
                      },
                      child: AnimatedScale(
                        scale: selected?.id == spot.id ? 1.18 : 1.0,
                        duration: const Duration(milliseconds: 160),
                        child: Container(
                          decoration: BoxDecoration(
                            color: selected?.id == spot.id
                                ? AppColors.terracotta
                                : (spot.isHiddenGem
                                      ? AppColors.deepForest
                                      : AppColors.ivorySand),
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: AppColors.deepForest,
                              width: 1.5,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: AppColors.deepForest.withValues(
                                  alpha: 0.22,
                                ),
                                blurRadius: 8,
                                offset: const Offset(0, 3),
                              ),
                            ],
                          ),
                          child: Icon(
                            spot.categoryCode == 'food_culinary'
                                ? Icons.restaurant_rounded
                                : (spot.isHiddenGem
                                      ? CupertinoIcons.sparkles
                                      : CupertinoIcons.map_pin_ellipse),
                            size: 17,
                            color: selected?.id == spot.id || spot.isHiddenGem
                                ? AppColors.ivorySand
                                : AppColors.deepForest,
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ],
        ),

        // Top filter chips
        Positioned(
          top: 12,
          left: 16,
          right: 16,
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            physics: const BouncingScrollPhysics(),
            child: Row(
              children: [
                for (final (key, label) in const [
                  ('all', 'All spots'),
                  ('hidden', 'Hidden gems'),
                  ('nature', 'Nature'),
                  ('heritage', 'Heritage'),
                  ('food', 'Food'),
                ]) ...[
                  ChoiceChip(
                    label: Text(
                      label,
                      style: textTheme.labelMedium?.copyWith(
                        color: _filter == key
                            ? AppColors.ivorySand
                            : AppColors.deepForest,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    selected: _filter == key,
                    backgroundColor: AppColors.ivorySand.withValues(
                      alpha: 0.94,
                    ),
                    selectedColor: AppColors.deepForest,
                    showCheckmark: false,
                    side: const BorderSide(
                      color: AppColors.hairline,
                      width: 0.5,
                    ),
                    onSelected: (_) {
                      HapticFeedback.lightImpact();
                      setState(() => _filter = key);
                    },
                  ),
                  const SizedBox(width: 8),
                ],
              ],
            ),
          ),
        ),

        // Recenter on Ilocos Norte button
        Positioned(
          top: 66,
          right: 16,
          child: Material(
            color: AppColors.ivorySand.withValues(alpha: 0.94),
            shape: const ContinuousRectangleBorder(
              borderRadius: BorderRadius.all(Radius.circular(14)),
              side: BorderSide(color: AppColors.hairline, width: 0.5),
            ),
            child: InkWell(
              borderRadius: BorderRadius.circular(14),
              onTap: () {
                HapticFeedback.lightImpact();
                _mapController.move(_ilocosCenter, _ilocosZoom);
              },
              child: const Padding(
                padding: EdgeInsets.all(10),
                child: Icon(
                  CupertinoIcons.compass,
                  size: 18,
                  color: AppColors.deepForest,
                ),
              ),
            ),
          ),
        ),

        // Selected destination preview card above floating dock (+ basket pill)
        if (selected != null)
          Positioned(
            left: 16,
            right: 16,
            bottom: widget.lockedIds.isNotEmpty ? 164 : 108,
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 520),
                child: AppCard(
                  onTap: () => widget.onOpenDestination(selected),
                  padding: const EdgeInsets.all(14),
                  child: Row(
                    children: [
                      SizedBox(
                        width: 68,
                        height: 68,
                        child: DestinationArtwork(
                          categoryCode: selected.categoryCode,
                          slug: selected.slug,
                          name: selected.name,
                          imageUrl: selected.imageUrl,
                          borderRadius: 16,
                          iconSize: 24,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              selected.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: textTheme.titleSmall?.copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              '${selected.lguName} · ${selected.priceLabel}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: textTheme.bodySmall?.copyWith(
                                color: AppColors.mutedForest,
                                fontFeatures: AppTypography.tabularFigures,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      FilledButton(
                        onPressed: () {
                          HapticFeedback.lightImpact();
                          widget.onTogglePin(selected);
                        },
                        style: FilledButton.styleFrom(
                          backgroundColor: widget.lockedIds.contains(
                            selected.id,
                          )
                              ? AppColors.deepForest
                              : AppColors.terracotta,
                          foregroundColor: AppColors.ivorySand,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 10,
                          ),
                          minimumSize: Size.zero,
                          shape: const ContinuousRectangleBorder(
                            borderRadius: BorderRadius.all(Radius.circular(14)),
                          ),
                        ),
                        child: Text(
                          widget.lockedIds.contains(selected.id)
                              ? '✓ Pinned'
                              : '+ Pin',
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}
