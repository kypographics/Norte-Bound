import 'package:flutter/cupertino.dart' show CupertinoIcons;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../shared/widgets/app_card.dart';
import '../../../discovery/domain/lgu.dart';
import '../../domain/trip_plan_models.dart';

/// Individual conversational questions in the AI Co-Pilot trip flow.
/// Questions already answered in a natural-language prompt can be skipped
/// automatically, while `finalTouches` is always kept at the end.
enum PlannerQuestion {
  origin('origin'),
  days('days'),
  travelers('travelers'),
  budget('budget'),
  transport('transport'),
  vibe('vibe'),
  finalTouches('finalTouches');

  const PlannerQuestion(this.fieldKey);
  final String fieldKey;
}

/// Conversational, one-question-at-a-time trip details flow with separate
/// Origin, Days, and Travelers questions and smart auto-skip support.
class PlannerDetailsStep extends StatefulWidget {
  const PlannerDetailsStep({
    super.key,
    required this.question,
    required this.isFirstQuestion,
    required this.prefs,
    required this.originLabel,
    required this.usingGps,
    required this.awaitingConfirmation,
    this.guideNote,
    this.confidenceHighlights = const [],
    this.hasSkippedQuestions = false,
    this.onShowAllQuestions,
    required this.onUseGps,
    required this.onSelectLguOrigin,
    required this.onSelectPhOrigin,
    required this.onOpenOriginPicker,
    required this.categories,
    required this.sceneryOptions,
    required this.lguDirectory,
    required this.onUpdate,
  });

  final PlannerQuestion question;
  final bool isFirstQuestion;
  final TripPreferenceInput prefs;
  final String originLabel;
  final bool usingGps;
  final bool awaitingConfirmation;
  final String? guideNote;
  final List<String> confidenceHighlights;
  final bool hasSkippedQuestions;
  final VoidCallback? onShowAllQuestions;
  final VoidCallback onUseGps;
  final ValueChanged<String> onSelectLguOrigin;
  final void Function({
    required String code,
    required String name,
    required double latitude,
    required double longitude,
  }) onSelectPhOrigin;
  final VoidCallback onOpenOriginPicker;
  final List<dynamic> categories;
  final List<(String, String)> sceneryOptions;
  final LguDirectory? lguDirectory;
  final ValueChanged<TripPreferenceInput> onUpdate;

  @override
  State<PlannerDetailsStep> createState() => _PlannerDetailsStepState();
}

class _PlannerDetailsStepState extends State<PlannerDetailsStep> {
  bool _showTownPicker = false;

  static String _budgetLevelFor(num amount) {
    if (amount <= 1800) return 'budget';
    if (amount <= 4500) return 'moderate';
    return 'flexible';
  }

  static String _formatPhp(int amount) {
    if (amount >= 1000) {
      return '₱${amount ~/ 1000},${(amount % 1000).toString().padLeft(3, '0')}';
    }
    return '₱$amount';
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (widget.awaitingConfirmation && widget.isFirstQuestion) ...[
          Container(
            padding: const EdgeInsets.all(14),
            decoration: const ShapeDecoration(
              color: AppColors.skyBlueWash,
              shape: ContinuousRectangleBorder(
                borderRadius: BorderRadius.all(Radius.circular(18)),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Padding(
                      padding: EdgeInsets.only(top: 2),
                      child: Icon(
                        CupertinoIcons.sparkles,
                        size: 16,
                        color: AppColors.deepForest,
                      ),
                    ),
                    const SizedBox(width: 9),
                    Expanded(
                      child: Text(
                        (widget.guideNote != null &&
                                widget.guideNote!.trim().isNotEmpty)
                            ? widget.guideNote!
                            : 'Got your idea! Let’s quickly cover the remaining details below.',
                        style: textTheme.bodySmall?.copyWith(
                          color: AppColors.deepForest,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
                if (widget.confidenceHighlights.isNotEmpty ||
                    widget.hasSkippedQuestions) ...[
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      for (final item in widget.confidenceHighlights)
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 9,
                            vertical: 4,
                          ),
                          decoration: const ShapeDecoration(
                            color: AppColors.ivorySand,
                            shape: StadiumBorder(),
                          ),
                          child: Text(
                            '✓ $item',
                            style: textTheme.labelSmall?.copyWith(
                              color: AppColors.deepForest,
                              fontWeight: FontWeight.w700,
                              fontFeatures: AppTypography.tabularFigures,
                            ),
                          ),
                        ),
                      if (widget.hasSkippedQuestions &&
                          widget.onShowAllQuestions != null)
                        TextButton(
                          onPressed: widget.onShowAllQuestions,
                          style: TextButton.styleFrom(
                            foregroundColor: AppColors.deepForest,
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8,
                              vertical: 4,
                            ),
                            minimumSize: Size.zero,
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            textStyle: textTheme.labelSmall?.copyWith(
                              fontWeight: FontWeight.w700,
                              decoration: TextDecoration.underline,
                            ),
                          ),
                          child: const Text('Edit all'),
                        ),
                    ],
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 12),
        ],
        AnimatedSwitcher(
          duration: const Duration(milliseconds: 220),
          switchInCurve: Curves.easeOutCubic,
          switchOutCurve: Curves.easeInCubic,
          child: KeyedSubtree(
            key: ValueKey(widget.question),
            child: switch (widget.question) {
              PlannerQuestion.origin => _buildOriginCard(context),
              PlannerQuestion.days => _buildDaysCard(context),
              PlannerQuestion.travelers => _buildTravelersCard(context),
              PlannerQuestion.budget => _buildBudgetCard(context),
              PlannerQuestion.transport => _buildTransportCard(context),
              PlannerQuestion.vibe => _buildVibeCard(context),
              PlannerQuestion.finalTouches => _buildFinalTouchesCard(context),
            },
          ),
        ),
      ],
    );
  }

  Widget _buildQuestionHeader(
    BuildContext context, {
    required String eyebrow,
    required String question,
    required String subtitle,
  }) {
    final textTheme = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          eyebrow,
          style: textTheme.labelSmall?.copyWith(
            color: AppColors.terracotta,
            letterSpacing: 1.2,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          question,
          style: textTheme.headlineSmall?.copyWith(
            fontWeight: FontWeight.w700,
            height: 1.2,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          subtitle,
          style: textTheme.bodySmall?.copyWith(
            color: AppColors.mutedForest,
          ),
        ),
      ],
    );
  }

  // Q0: Starting Point / Origin
  Widget _buildOriginCard(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final prefs = widget.prefs;

    return AppCard(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildQuestionHeader(
            context,
            eyebrow: 'STARTING POINT',
            question: 'Where are you starting your trip from?',
            subtitle:
                'We use your starting point to order stops smoothly and estimate realistic travel times.',
          ),
          const SizedBox(height: 16),
          _ChoiceTileCard(
            title: 'Use my GPS',
            subtitle: 'Auto-detect your current location',
            icon: CupertinoIcons.location_fill,
            selected: widget.usingGps,
            onTap: () {
              HapticFeedback.lightImpact();
              widget.onUseGps();
            },
          ),
          const SizedBox(height: 10),
          _ChoiceTileCard(
            title: 'Laoag City',
            subtitle: 'Central Ilocos Norte hub & airport',
            icon: CupertinoIcons.map_pin_ellipse,
            selected: !widget.usingGps &&
                prefs.originName == null &&
                prefs.originLguCode == 'laoag-city',
            onTap: () {
              HapticFeedback.lightImpact();
              widget.onSelectLguOrigin('laoag-city');
            },
          ),
          const SizedBox(height: 10),
          _ChoiceTileCard(
            title: 'Metro Manila',
            subtitle: 'NCR · Express bus, flight, or road trip north',
            icon: CupertinoIcons.airplane,
            selected: !widget.usingGps && prefs.originLguCode == 'manila',
            onTap: () {
              HapticFeedback.lightImpact();
              widget.onSelectPhOrigin(
                code: 'manila',
                name: 'Metro Manila',
                latitude: 14.5995,
                longitude: 120.9842,
              );
            },
          ),
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: () {
                HapticFeedback.lightImpact();
                widget.onOpenOriginPicker();
              },
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.deepForest,
                side: const BorderSide(color: AppColors.hairline, width: 0.5),
                backgroundColor: AppColors.warmSand.withValues(alpha: 0.45),
                padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 14),
                shape: const ContinuousRectangleBorder(
                  borderRadius: BorderRadius.all(Radius.circular(16)),
                ),
              ),
              icon: const Icon(CupertinoIcons.search, size: 15),
              label: Text(
                'Pick another town or city (${widget.originLabel})',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: textTheme.labelMedium?.copyWith(
                  color: AppColors.deepForest,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  // Q1: Trip Length (Quick Stop / Half Day / Days)
  Widget _buildDaysCard(BuildContext context) {
    final prefs = widget.prefs;

    const presets = [
      (1, 2.0, 'Quick Stop (1–2 hrs)', 'Short food stop or 1–2 nearby sights', CupertinoIcons.clock_fill),
      (1, 4.0, 'Half Day (4 hrs)', 'Morning or afternoon highlight loop', CupertinoIcons.sun_haze_fill),
      (1, 9.0, 'Day Trip', '1 full day of highlights & local eats', CupertinoIcons.sun_max_fill),
      (2, 9.0, '2-Day Weekend', 'Overnight escape with coastal & heritage stops', CupertinoIcons.sunrise_fill),
      (3, 9.0, '3-Day Explorer', 'Relaxed loop across northern & southern circuits', CupertinoIcons.compass_fill),
    ];

    return AppCard(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildQuestionHeader(
            context,
            eyebrow: 'TRIP LENGTH',
            question: 'How much time do you have?',
            subtitle:
                'Pick a quick stop, half-day, or multi-day getaway (1–7 days).',
          ),
          const SizedBox(height: 16),
          for (final (days, hours, title, desc, icon) in presets) ...[
            _ChoiceTileCard(
              title: title,
              subtitle: desc,
              icon: icon,
              selected: prefs.availableDays == days &&
                  (days > 1 || (prefs.availableHoursPerDay - hours).abs() < 1.5),
              onTap: () {
                HapticFeedback.lightImpact();
                widget.onUpdate(
                  prefs.copyWith(
                    availableDays: days,
                    availableHoursPerDay: hours,
                  ),
                );
              },
            ),
            const SizedBox(height: 10),
          ],
          _StepperTile(
            label: 'Exact days',
            value: '${prefs.availableDays} ${prefs.availableDays == 1 ? 'day' : 'days'}',
            onMinus: prefs.availableDays > 1
                ? () {
                    HapticFeedback.lightImpact();
                    widget.onUpdate(
                      prefs.copyWith(
                        availableDays: prefs.availableDays - 1,
                        availableHoursPerDay: 9,
                      ),
                    );
                  }
                : null,
            onPlus: prefs.availableDays < 7
                ? () {
                    HapticFeedback.lightImpact();
                    widget.onUpdate(
                      prefs.copyWith(
                        availableDays: prefs.availableDays + 1,
                        availableHoursPerDay: 9,
                      ),
                    );
                  }
                : null,
          ),
        ],
      ),
    );
  }

  // Q2: Travelers / Companions
  Widget _buildTravelersCard(BuildContext context) {
    final prefs = widget.prefs;

    const crewOptions = [
      (1, 'Solo', 'Just me — maximum freedom on the road', CupertinoIcons.person_fill),
      (2, 'Couple / Duo', '2 travelers — scenic spots & cozy food stops', CupertinoIcons.person_2_fill),
      (4, 'Barkada / Friends', '4+ travelers — road-trip fun & group favorites', CupertinoIcons.group_solid),
      (5, 'Family Trip', '5+ travelers — comfortable pacing for everyone', CupertinoIcons.house_fill),
    ];

    return AppCard(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildQuestionHeader(
            context,
            eyebrow: 'YOUR CREW',
            question: "Who's joining you on this adventure?",
            subtitle:
                'Tell us how many people are going so we estimate costs and pacing right.',
          ),
          const SizedBox(height: 16),
          for (final (count, title, desc, icon) in crewOptions) ...[
            _ChoiceTileCard(
              title: title,
              subtitle: desc,
              icon: icon,
              selected: prefs.groupSize == count,
              onTap: () {
                HapticFeedback.lightImpact();
                widget.onUpdate(
                  prefs.copyWith(
                    groupSize: count,
                    budgetScope: count <= 1 ? 'perPerson' : prefs.budgetScope,
                  ),
                );
              },
            ),
            const SizedBox(height: 10),
          ],
          _StepperTile(
            label: 'Exact travelers',
            value: '${prefs.groupSize} ${prefs.groupSize == 1 ? 'person' : 'people'}',
            onMinus: prefs.groupSize > 1
                ? () {
                    HapticFeedback.lightImpact();
                    final nextSize = prefs.groupSize - 1;
                    widget.onUpdate(
                      prefs.copyWith(
                        groupSize: nextSize,
                        budgetScope:
                            nextSize <= 1 ? 'perPerson' : prefs.budgetScope,
                      ),
                    );
                  }
                : null,
            onPlus: prefs.groupSize < 20
                ? () {
                    HapticFeedback.lightImpact();
                    widget.onUpdate(
                      prefs.copyWith(groupSize: prefs.groupSize + 1),
                    );
                  }
                : null,
          ),
        ],
      ),
    );
  }

  Future<void> _openManualBudgetDialog(
    BuildContext context,
    TripPreferenceInput prefs,
  ) async {
    final current = (prefs.budgetAmount ?? 2500).round();
    final entered = await showDialog<int>(
      context: context,
      builder: (_) => _ManualBudgetDialog(initialAmount: current),
    );
    if (entered != null && mounted) {
      HapticFeedback.lightImpact();
      widget.onUpdate(
        prefs.copyWith(
          budgetAmount: entered.toDouble(),
          budgetLevel: _budgetLevelFor(entered),
        ),
      );
    }
  }

  // Q3: Budget
  Widget _buildBudgetCard(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final prefs = widget.prefs;
    final budgetRounded = (prefs.budgetAmount ?? 2500).round();
    final isGroup = prefs.groupSize > 1;

    return AppCard(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildQuestionHeader(
            context,
            eyebrow: 'BUDGET CHECK',
            question: "What's your travel budget?",
            subtitle:
                "We'll keep entrance fees, meals, and travel realistic — zero surprises.",
          ),
          const SizedBox(height: 18),
          Material(
            color: AppColors.warmSand.withValues(alpha: 0.6),
            shape: const ContinuousRectangleBorder(
              borderRadius: BorderRadius.all(Radius.circular(18)),
              side: BorderSide(color: AppColors.hairline, width: 0.5),
            ),
            child: InkWell(
              onTap: () {
                HapticFeedback.lightImpact();
                _openManualBudgetDialog(context, prefs);
              },
              customBorder: const ContinuousRectangleBorder(
                borderRadius: BorderRadius.all(Radius.circular(18)),
              ),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 14,
                ),
                child: Column(
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          _formatPhp(budgetRounded),
                          style: textTheme.displaySmall?.copyWith(
                            color: AppColors.deepForest,
                            fontWeight: FontWeight.w800,
                            fontFeatures: AppTypography.tabularFigures,
                          ),
                        ),
                        const SizedBox(width: 8),
                        const Icon(
                          CupertinoIcons.pencil_circle_fill,
                          size: 20,
                          color: AppColors.terracotta,
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      !isGroup
                          ? 'Solo trip budget · Tap to type exact amount'
                          : (prefs.budgetScope == 'totalGroup'
                                ? 'Total group budget · Tap to type exact amount'
                                : 'Per person budget · Tap to type exact amount'),
                      textAlign: TextAlign.center,
                      style: textTheme.bodySmall?.copyWith(
                        color: AppColors.mutedForest,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 8),
          Slider(
            value: (prefs.budgetAmount ?? 2500).clamp(500, 15000).toDouble(),
            min: 500,
            max: 15000,
            divisions: 29,
            activeColor: AppColors.terracotta,
            onChanged: (v) {
              final rounded = v.round();
              widget.onUpdate(
                prefs.copyWith(
                  budgetAmount: rounded.toDouble(),
                  budgetLevel: _budgetLevelFor(rounded),
                ),
              );
            },
          ),
          const SizedBox(height: 6),
          Text('Quick picks', style: textTheme.labelMedium),
          const SizedBox(height: 6),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              for (final preset in const [1000, 2500, 5000, 10000])
                ChoiceChip(
                  label: Text(
                    _formatPhp(preset),
                    style: const TextStyle(
                      fontFeatures: AppTypography.tabularFigures,
                    ),
                  ),
                  selected: budgetRounded == preset,
                  selectedColor: AppColors.skyBlueWash,
                  onSelected: (_) {
                    HapticFeedback.lightImpact();
                    widget.onUpdate(
                      prefs.copyWith(
                        budgetAmount: preset.toDouble(),
                        budgetLevel: _budgetLevelFor(preset),
                      ),
                    );
                  },
                ),
            ],
          ),
          if (isGroup) ...[
            const SizedBox(height: 14),
            Text('How should we count it?', style: textTheme.labelMedium),
            const SizedBox(height: 6),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: [
                for (final (val, label) in const [
                  ('perPerson', 'Per person'),
                  ('totalGroup', 'Total group'),
                ])
                  ChoiceChip(
                    label: Text(label),
                    selected: prefs.budgetScope == val,
                    selectedColor: AppColors.skyBlueWash,
                    onSelected: (_) {
                      HapticFeedback.lightImpact();
                      widget.onUpdate(prefs.copyWith(budgetScope: val));
                    },
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  // Q4: Transport Mode
  Widget _buildTransportCard(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final prefs = widget.prefs;

    const options = [
      (
        'motorcycle',
        'Motorcycle',
        'Fast, breezy coastal & mountain loops',
        CupertinoIcons.speedometer,
      ),
      (
        'privateCar',
        'Private car',
        'Comfortable for groups & longer drives',
        CupertinoIcons.car_detailed,
      ),
      (
        'publicCommute',
        'Public commute',
        'Bus & tricycle-friendly town hops',
        CupertinoIcons.bus,
      ),
    ];

    return AppCard(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildQuestionHeader(
            context,
            eyebrow: 'YOUR RIDE',
            question: 'How are you cruising through Ilocos Norte?',
            subtitle:
                'Your ride shapes travel times and which scenic roads we recommend.',
          ),
          const SizedBox(height: 16),
          for (final (val, title, desc, icon) in options) ...[
            _ChoiceTileCard(
              title: title,
              subtitle: desc,
              icon: icon,
              selected: prefs.transportMode == val,
              onTap: () {
                HapticFeedback.lightImpact();
                widget.onUpdate(prefs.copyWith(transportMode: val));
              },
            ),
            if (val != 'publicCommute') const SizedBox(height: 10),
          ],
          const SizedBox(height: 4),
          Text(
            'You can always switch this later if plans change.',
            style: textTheme.labelSmall?.copyWith(color: AppColors.mutedForest),
          ),
        ],
      ),
    );
  }

  // Q5: Vibe & Interests
  Widget _buildVibeCard(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final prefs = widget.prefs;

    return AppCard(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildQuestionHeader(
            context,
            eyebrow: 'THE VIBE',
            question: 'What kind of spots get you hyped?',
            subtitle:
                "Pick as many as you like — we'll blend iconic sights with hidden gems.",
          ),
          const SizedBox(height: 16),
          Text(
            'Scenery',
            style: textTheme.labelMedium?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final (code, label) in widget.sceneryOptions)
                FilterChip(
                  label: Text(label),
                  selected: prefs.preferredScenery.contains(code),
                  selectedColor: AppColors.skyBlueWash,
                  checkmarkColor: AppColors.deepForest,
                  onSelected: (selected) {
                    HapticFeedback.lightImpact();
                    final next = [...prefs.preferredScenery];
                    if (selected) {
                      next.add(code);
                    } else {
                      next.remove(code);
                    }
                    widget.onUpdate(prefs.copyWith(preferredScenery: next));
                  },
                ),
            ],
          ),
          if (widget.categories.isNotEmpty) ...[
            const SizedBox(height: 16),
            Text(
              'Experiences & categories',
              style: textTheme.labelMedium?.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final cat in widget.categories)
                  FilterChip(
                    label: Text(cat.name as String),
                    selected: prefs.categories.contains(cat.categoryCode),
                    selectedColor: AppColors.skyBlueWash,
                    checkmarkColor: AppColors.deepForest,
                    onSelected: (selected) {
                      HapticFeedback.lightImpact();
                      final next = [...prefs.categories];
                      final code = cat.categoryCode as String;
                      if (selected) {
                        next.add(code);
                      } else {
                        next.remove(code);
                      }
                      widget.onUpdate(prefs.copyWith(categories: next));
                    },
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  // Q6: Final Touches (Pacing, Hours, Overnight Stay, Optional Focus Towns)
  Widget _buildFinalTouchesCard(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final prefs = widget.prefs;
    final allLgus =
        widget.lguDirectory?.clusters.expand((c) => c.lgus).toList() ??
            const <Lgu>[];

    return AppCard(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildQuestionHeader(
            context,
            eyebrow: 'ALMOST READY!',
            question: 'Any final touches before we scout your spots?',
            subtitle:
                'Tune your pace, daily hours, or overnight base — or jump straight into your matches.',
          ),
          const SizedBox(height: 12),
          ActionChip(
            avatar: const Icon(
              CupertinoIcons.location_solid,
              size: 13,
              color: AppColors.terracotta,
            ),
            label: Text(
              'From ${widget.originLabel} ▾',
              style: textTheme.labelSmall?.copyWith(
                color: AppColors.deepForest,
                fontWeight: FontWeight.w700,
              ),
            ),
            backgroundColor: AppColors.warmSand.withValues(alpha: 0.7),
            side: const BorderSide(color: AppColors.hairline, width: 0.5),
            shape: const StadiumBorder(),
            onPressed: () {
              HapticFeedback.lightImpact();
              widget.onOpenOriginPicker();
            },
          ),
          const SizedBox(height: 14),
          Text(
            'Trip pacing',
            style: textTheme.labelMedium?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 6),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              for (final (val, label) in const [
                ('relaxed', 'Relaxed'),
                ('moderate', 'Moderate'),
                ('packed', 'Packed'),
              ])
                ChoiceChip(
                  label: Text(label),
                  selected: prefs.pacing == val,
                  selectedColor: AppColors.skyBlueWash,
                  onSelected: (_) {
                    HapticFeedback.lightImpact();
                    widget.onUpdate(prefs.copyWith(pacing: val));
                  },
                ),
            ],
          ),
          const SizedBox(height: 14),
          Text(
            'Daily hours',
            style: textTheme.labelMedium?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 6),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              for (final (start, end, hours, label) in const [
                ('07:00', '17:00', 10.0, 'Early (7 AM–5 PM)'),
                ('08:00', '18:00', 10.0, 'Standard (8 AM–6 PM)'),
                ('09:00', '19:00', 10.0, 'Late (9 AM–7 PM)'),
              ])
                ChoiceChip(
                  label: Text(
                    label,
                    style: const TextStyle(
                      fontFeatures: AppTypography.tabularFigures,
                    ),
                  ),
                  selected: prefs.startTime == start && prefs.endTime == end,
                  selectedColor: AppColors.skyBlueWash,
                  onSelected: (_) {
                    HapticFeedback.lightImpact();
                    widget.onUpdate(
                      prefs.copyWith(
                        startTime: start,
                        endTime: end,
                        availableHoursPerDay: hours,
                      ),
                    );
                  },
                ),
            ],
          ),
          if (prefs.availableDays > 1) ...[
            const SizedBox(height: 14),
            Text(
              'Overnight stay (Day 2+ base)',
              style: textTheme.labelMedium?.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 6),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: [
                for (final (code, label) in const [
                  ('', 'Same as last stop'),
                  ('laoag-city', 'Laoag City'),
                  ('pagudpud', 'Pagudpud'),
                  ('paoay', 'Paoay'),
                  ('batac-city', 'Batac City'),
                  ('adams', 'Adams'),
                ])
                  ChoiceChip(
                    label: Text(label),
                    selected: (prefs.overnightLguCode ?? '') == code,
                    selectedColor: AppColors.skyBlueWash,
                    onSelected: (_) {
                      HapticFeedback.lightImpact();
                      widget.onUpdate(
                        code.isEmpty
                            ? prefs.copyWith(clearOvernightLgu: true)
                            : prefs.copyWith(overnightLguCode: code),
                      );
                    },
                  ),
              ],
            ),
          ],
          if (allLgus.isNotEmpty) ...[
            const SizedBox(height: 14),
            InkWell(
              onTap: () {
                HapticFeedback.lightImpact();
                setState(() => _showTownPicker = !_showTownPicker);
              },
              borderRadius: BorderRadius.circular(10),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        prefs.preferredLgus.isEmpty
                            ? 'Focus on specific towns (optional)'
                            : 'Focus towns (${prefs.preferredLgus.length} selected)',
                        style: textTheme.labelMedium?.copyWith(
                          color: AppColors.deepForest,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    Icon(
                      _showTownPicker
                          ? CupertinoIcons.chevron_up
                          : CupertinoIcons.chevron_down,
                      size: 15,
                      color: AppColors.mutedForest,
                    ),
                  ],
                ),
              ),
            ),
            if (_showTownPicker) ...[
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 6,
                children: [
                  for (final lgu in allLgus)
                    FilterChip(
                      label: Text(lgu.name),
                      selected: prefs.preferredLgus.contains(lgu.lguCode),
                      selectedColor: AppColors.skyBlueWash,
                      checkmarkColor: AppColors.deepForest,
                      onSelected: (selected) {
                        HapticFeedback.lightImpact();
                        final next = [...prefs.preferredLgus];
                        if (selected) {
                          next.add(lgu.lguCode);
                        } else {
                          next.remove(lgu.lguCode);
                        }
                        widget.onUpdate(prefs.copyWith(preferredLgus: next));
                      },
                    ),
                ],
              ),
            ],
          ],
        ],
      ),
    );
  }
}

class _ChoiceTileCard extends StatelessWidget {
  const _ChoiceTileCard({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.selected,
    required this.onTap,
  });

  final String title;
  final String subtitle;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(18),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
        decoration: ShapeDecoration(
          color: selected
              ? AppColors.skyBlueWash
              : AppColors.warmSand.withValues(alpha: 0.55),
          shape: ContinuousRectangleBorder(
            borderRadius: const BorderRadius.all(Radius.circular(18)),
            side: BorderSide(
              color: selected ? AppColors.deepForest : AppColors.hairline,
              width: selected ? 1.2 : 0.5,
            ),
          ),
        ),
        child: Row(
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: ShapeDecoration(
                color: selected ? AppColors.deepForest : AppColors.ivorySand,
                shape: const ContinuousRectangleBorder(
                  borderRadius: BorderRadius.all(Radius.circular(12)),
                ),
              ),
              child: Icon(
                icon,
                size: 19,
                color: selected ? AppColors.ivorySand : AppColors.deepForest,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: textTheme.titleSmall?.copyWith(
                      color: AppColors.deepForest,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    style: textTheme.bodySmall?.copyWith(
                      color: AppColors.mutedForest,
                    ),
                  ),
                ],
              ),
            ),
            if (selected)
              const Icon(
                CupertinoIcons.checkmark_circle_fill,
                size: 20,
                color: AppColors.terracotta,
              ),
          ],
        ),
      ),
    );
  }
}

class _StepperTile extends StatelessWidget {
  const _StepperTile({
    required this.label,
    required this.value,
    this.onMinus,
    this.onPlus,
  });

  final String label;
  final String value;
  final VoidCallback? onMinus;
  final VoidCallback? onPlus;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: AppColors.warmSand.withValues(alpha: 0.6),
        borderRadius: const BorderRadius.all(Radius.circular(14)),
        border: Border.all(color: AppColors.hairline, width: 0.5),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.labelSmall?.copyWith(
                    color: AppColors.mutedForest,
                  ),
                ),
                Text(
                  value,
                  style: textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w700,
                    fontFeatures: AppTypography.tabularFigures,
                  ),
                ),
              ],
            ),
          ),
          IconButton(
            padding: EdgeInsets.zero,
            constraints: const BoxConstraints.tightFor(width: 30, height: 30),
            style: IconButton.styleFrom(
              padding: EdgeInsets.zero,
              minimumSize: const Size(30, 30),
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            ),
            onPressed: onMinus,
            icon: const Icon(CupertinoIcons.minus_circle, size: 20),
          ),
          const SizedBox(width: 4),
          IconButton(
            padding: EdgeInsets.zero,
            constraints: const BoxConstraints.tightFor(width: 30, height: 30),
            style: IconButton.styleFrom(
              padding: EdgeInsets.zero,
              minimumSize: const Size(30, 30),
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            ),
            onPressed: onPlus,
            icon: const Icon(CupertinoIcons.plus_circle, size: 20),
          ),
        ],
      ),
    );
  }
}

class _ManualBudgetDialog extends StatefulWidget {
  const _ManualBudgetDialog({required this.initialAmount});

  final int initialAmount;

  @override
  State<_ManualBudgetDialog> createState() => _ManualBudgetDialogState();
}

class _ManualBudgetDialogState extends State<_ManualBudgetDialog> {
  late final TextEditingController _controller;

  @override
  void initState() {
    super.initState();
    _controller = TextEditingController(text: '${widget.initialAmount}');
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _submit() {
    final val = int.tryParse(_controller.text.trim());
    if (val != null && val >= 0) {
      Navigator.pop(context, val.clamp(0, 200000));
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: AppColors.ivorySand,
      shape: const ContinuousRectangleBorder(
        borderRadius: BorderRadius.all(Radius.circular(24)),
      ),
      title: const Text('Enter exact budget'),
      content: TextField(
        controller: _controller,
        autofocus: true,
        keyboardType: TextInputType.number,
        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
        decoration: InputDecoration(
          prefixText: '₱ ',
          hintText: 'e.g. 1800',
          filled: true,
          fillColor: AppColors.warmSand.withValues(alpha: 0.6),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: const BorderSide(
              color: AppColors.hairline,
              width: 0.5,
            ),
          ),
        ),
        onSubmitted: (_) => _submit(),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Cancel'),
        ),
        FilledButton(
          style: FilledButton.styleFrom(
            backgroundColor: AppColors.terracotta,
            foregroundColor: AppColors.ivorySand,
          ),
          onPressed: _submit,
          child: const Text('Apply'),
        ),
      ],
    );
  }
}
