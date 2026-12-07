import 'dart:ui' show ImageFilter;

import 'package:flutter/cupertino.dart' show CupertinoIcons;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/router/app_routes.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/app_card.dart';
import '../../discovery/domain/lgu.dart';
import '../../discovery/presentation/discovery_providers.dart';
import 'planner_providers.dart';
import 'widgets/planner_details_step.dart';
import 'widgets/planner_idea_step.dart';
import 'widgets/planner_places_step.dart';
import 'widgets/planner_sheets.dart';
import 'widgets/planner_step_bar.dart';

enum _PlannerStage { idea, questions, places }

class PlannerScreen extends ConsumerStatefulWidget {
  const PlannerScreen({super.key});

  @override
  ConsumerState<PlannerScreen> createState() => _PlannerScreenState();
}

class _PlannerScreenState extends ConsumerState<PlannerScreen> {
  late final TextEditingController _promptController;
  final ScrollController _scrollController = ScrollController();

  _PlannerStage _stage = _PlannerStage.idea;
  List<PlannerQuestion> _activeQuestions = PlannerQuestion.values;
  int _questionIndex = 0;

  static const _sceneryOptions = [
    ('coastal', 'Coastal'),
    ('highland', 'Highland'),
    ('heritage_urban', 'Heritage'),
    ('rural_agro', 'Rural'),
  ];

  @override
  void initState() {
    super.initState();
    _promptController = TextEditingController(
      text: ref.read(plannerProvider).prompt,
    );
    Future.microtask(() {
      if (mounted) {
        ref.read(plannerProvider.notifier).loadSavedItineraries();
      }
    });
  }

  @override
  void dispose() {
    _promptController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void _scrollToTop() {
    if (_scrollController.hasClients) {
      _scrollController.animateTo(
        0,
        duration: const Duration(milliseconds: 220),
        curve: Curves.easeOutCubic,
      );
    }
  }

  void _goToStage(
    _PlannerStage stage, {
    List<PlannerQuestion>? questions,
    int? questionIndex,
  }) {
    setState(() {
      _stage = stage;
      if (questions != null && questions.isNotEmpty) {
        _activeQuestions = questions;
      }
      if (questionIndex != null) {
        _questionIndex = questionIndex.clamp(0, _activeQuestions.length - 1);
      }
    });
    _scrollToTop();
  }

  bool _hasPreselectedOrigin(PlannerState state) {
    return state.usingGps ||
        state.preferences.originName != null ||
        state.preferences.originLguCode != 'laoag-city';
  }

  List<PlannerQuestion> _buildQuestionsFor(
    PlannerState state, {
    required bool fromAiPrompt,
  }) {
    final skip = <String>{
      if (fromAiPrompt) ...state.explicitFields,
      if (_hasPreselectedOrigin(state) || fromAiPrompt) 'origin',
    };
    final remaining = PlannerQuestion.values
        .where(
          (q) =>
              q == PlannerQuestion.finalTouches || !skip.contains(q.fieldKey),
        )
        .toList(growable: false);
    return remaining.isEmpty
        ? const [PlannerQuestion.finalTouches]
        : remaining;
  }

  void _handleQuestionBack() {
    HapticFeedback.lightImpact();
    if (_questionIndex > 0) {
      setState(() => _questionIndex -= 1);
      _scrollToTop();
    } else {
      _goToStage(_PlannerStage.idea);
    }
  }

  void _handleQuestionNext() {
    HapticFeedback.lightImpact();
    if (_questionIndex < _activeQuestions.length - 1) {
      setState(() => _questionIndex += 1);
      _scrollToTop();
    } else {
      _handleFindPlaces();
    }
  }

  Future<void> _handleExtractAndContinue() async {
    HapticFeedback.lightImpact();
    final notifier = ref.read(plannerProvider.notifier);
    await notifier.interpretPrompt(_promptController.text);
    if (!mounted) return;
    final nextState = ref.read(plannerProvider);
    if (nextState.errorMessage == null) {
      final questions = _buildQuestionsFor(nextState, fromAiPrompt: true);
      _goToStage(
        _PlannerStage.questions,
        questions: questions,
        questionIndex: 0,
      );
    }
  }

  Future<void> _handleFindPlaces() async {
    HapticFeedback.lightImpact();
    _goToStage(_PlannerStage.places);
    await ref.read(plannerProvider.notifier).findMatchingPlaces();
  }

  void _openOriginSheet(LguDirectory? lguDir) {
    showOriginPickerSheet(
      context: context,
      directory: lguDir,
      onUseGps: () => ref.read(plannerProvider.notifier).acquireGpsLocation(),
      onSelectLgu: (code) =>
          ref.read(plannerProvider.notifier).setOriginLgu(code),
      onSelectPhilippineOrigin: ({
        required String code,
        required String name,
        required double latitude,
        required double longitude,
      }) =>
          ref.read(plannerProvider.notifier).setPhilippineOrigin(
                code: code,
                name: name,
                latitude: latitude,
                longitude: longitude,
              ),
    );
  }

  void _applyRelaxation(Map<String, dynamic> patch) {
    final state = ref.read(plannerProvider);
    var next = state.preferences;
    if (patch['budgetAmount'] is num) {
      next = next.copyWith(
        budgetAmount: (patch['budgetAmount'] as num).toDouble(),
      );
    }
    if (patch.containsKey('preferredLgus')) {
      next = next.copyWith(
        preferredLgus: const [],
        preferredClusters: const [],
      );
    }
    if (patch.containsKey('preferredScenery')) {
      next = next.copyWith(preferredScenery: const []);
    }
    if (patch['startTime'] is String && patch['endTime'] is String) {
      next = next.copyWith(
        startTime: patch['startTime'] as String,
        endTime: patch['endTime'] as String,
        availableHoursPerDay: 10,
      );
    }
    final notifier = ref.read(plannerProvider.notifier);
    notifier.updatePreferences(next);
    notifier.findMatchingPlaces();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(plannerProvider);
    final lguDir = ref.watch(lgusProvider).value;
    final taxonomy = ref.watch(taxonomyProvider).value;
    final textTheme = Theme.of(context).textTheme;
    final originLabel = resolvePlannerOriginLabel(state, lguDir);

    return Scaffold(
      body: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [AppColors.warmSand, Color(0xFFF0DFC9)],
          ),
        ),
        child: SafeArea(
          bottom: false,
          child: Stack(
            children: [
              Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 760),
                  child: ListView(
                    controller: _scrollController,
                    physics: const BouncingScrollPhysics(),
                    padding: EdgeInsets.fromLTRB(
                      20,
                      16,
                      20,
                      _stage == _PlannerStage.idea ? 120 : 185,
                    ),
                    children: [
                      // Clean conversational header + "New trip" reset button
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'AI CO-PILOT',
                                  style: textTheme.labelSmall?.copyWith(
                                    color: AppColors.terracotta,
                                    letterSpacing: 1.4,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  'Plan your north.',
                                  style: textTheme.displayMedium,
                                ),
                              ],
                            ),
                          ),
                          if (_stage != _PlannerStage.idea ||
                              state.prompt.isNotEmpty ||
                              state.preferences.lockedDestinationIds.isNotEmpty)
                            TextButton.icon(
                              onPressed: () {
                                HapticFeedback.lightImpact();
                                _promptController.clear();
                                ref.read(plannerProvider.notifier).resetDraft();
                                _goToStage(
                                  _PlannerStage.idea,
                                  questions: PlannerQuestion.values,
                                  questionIndex: 0,
                                );
                              },
                              style: TextButton.styleFrom(
                                foregroundColor: AppColors.deepForest,
                                backgroundColor: AppColors.ivorySand,
                                side: const BorderSide(
                                  color: AppColors.hairline,
                                  width: 0.5,
                                ),
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 11,
                                  vertical: 8,
                                ),
                                shape: const ContinuousRectangleBorder(
                                  borderRadius: BorderRadius.all(
                                    Radius.circular(14),
                                  ),
                                ),
                              ),
                              icon: const Icon(
                                CupertinoIcons.arrow_counterclockwise,
                                size: 13,
                              ),
                              label: const Text('New trip'),
                            ),
                        ],
                      ),

                      // Slim progress bar during the conversational questions
                      if (_stage == _PlannerStage.questions) ...[
                        const SizedBox(height: 14),
                        PlannerProgressHeader(
                          currentQuestion: _questionIndex,
                          totalQuestions: _activeQuestions.length,
                          onSkipToPlaces: _handleFindPlaces,
                        ),
                      ],

                      // Pinned draft stops visible during Idea & Questions stages
                      if (_stage != _PlannerStage.places &&
                          state.preferences.lockedDestinationIds.isNotEmpty) ...[
                        const SizedBox(height: 12),
                        AppCard(
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Included stops',
                                style: textTheme.labelMedium?.copyWith(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Wrap(
                                spacing: 8,
                                runSpacing: 6,
                                children: [
                                  for (final id
                                      in state.preferences.lockedDestinationIds)
                                    InputChip(
                                      label: Text(
                                        state.lockedDestinationNames[id] ??
                                            'Stop #$id',
                                        style: const TextStyle(
                                          color: AppColors.deepForest,
                                        ),
                                      ),
                                      backgroundColor: AppColors.skyBlueWash,
                                      side: BorderSide.none,
                                      onDeleted: () {
                                        HapticFeedback.lightImpact();
                                        ref
                                            .read(plannerProvider.notifier)
                                            .toggleLockedDestination(id);
                                      },
                                    ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ],

                      if (state.errorMessage != null) ...[
                        const SizedBox(height: 12),
                        AppCard(
                          padding: const EdgeInsets.all(14),
                          child: Row(
                            children: [
                              const Icon(
                                CupertinoIcons.exclamationmark_circle_fill,
                                color: AppColors.terracotta,
                                size: 18,
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                  state.errorMessage!,
                                  style: textTheme.bodySmall?.copyWith(
                                    color: AppColors.deepForest,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],

                      const SizedBox(height: 14),

                      // Main conversational stage body
                      AnimatedSwitcher(
                        duration: const Duration(milliseconds: 220),
                        switchInCurve: Curves.easeOutCubic,
                        switchOutCurve: Curves.easeInCubic,
                        child: KeyedSubtree(
                          key: ValueKey(_stage),
                          child: switch (_stage) {
                            _PlannerStage.idea => PlannerIdeaStep(
                                controller: _promptController,
                                isParsing: state.isParsingIntent,
                                onPromptChanged: (value) => ref
                                    .read(plannerProvider.notifier)
                                    .setPrompt(value),
                                onSelectQuickIdea: (prompt) {
                                  _promptController.text = prompt;
                                  ref
                                      .read(plannerProvider.notifier)
                                      .setPrompt(prompt);
                                },
                                onExtractAndContinue: _handleExtractAndContinue,
                                onStartGuidedChat: () => _goToStage(
                                  _PlannerStage.questions,
                                  questions: _buildQuestionsFor(
                                    state,
                                    fromAiPrompt: false,
                                  ),
                                  questionIndex: 0,
                                ),
                              ),
                            _PlannerStage.questions => PlannerDetailsStep(
                                question: _activeQuestions[_questionIndex],
                                isFirstQuestion: _questionIndex == 0,
                                prefs: state.preferences,
                                originLabel: originLabel,
                                usingGps: state.usingGps,
                                awaitingConfirmation:
                                    state.awaitingConfirmation,
                                guideNote: state.guideNote,
                                confidenceHighlights:
                                    state.confidenceHighlights,
                                hasSkippedQuestions:
                                    _activeQuestions.length <
                                        PlannerQuestion.values.length,
                                onShowAllQuestions: () {
                                  HapticFeedback.lightImpact();
                                  _goToStage(
                                    _PlannerStage.questions,
                                    questions: PlannerQuestion.values,
                                    questionIndex: 0,
                                  );
                                },
                                onUseGps: () => ref
                                    .read(plannerProvider.notifier)
                                    .acquireGpsLocation(),
                                onSelectLguOrigin: (code) => ref
                                    .read(plannerProvider.notifier)
                                    .setOriginLgu(code),
                                onSelectPhOrigin: ({
                                  required String code,
                                  required String name,
                                  required double latitude,
                                  required double longitude,
                                }) =>
                                    ref
                                        .read(plannerProvider.notifier)
                                        .setPhilippineOrigin(
                                          code: code,
                                          name: name,
                                          latitude: latitude,
                                          longitude: longitude,
                                        ),
                                onOpenOriginPicker: () =>
                                    _openOriginSheet(lguDir),
                                categories: taxonomy?.categories ?? const [],
                                sceneryOptions: _sceneryOptions,
                                lguDirectory: lguDir,
                                onUpdate: (updated) => ref
                                    .read(plannerProvider.notifier)
                                    .updatePreferences(updated),
                              ),
                            _PlannerStage.places => PlannerPlacesStep(
                                prefs: state.preferences,
                                originLabel: originLabel,
                                lockedStopNames: state.lockedDestinationNames,
                                isLoading: state.isLoadingRecommendations,
                                response: state.recommendations,
                                onPickOrigin: () => _openOriginSheet(lguDir),
                                onEditDetails: () => _goToStage(
                                  _PlannerStage.questions,
                                  questions: PlannerQuestion.values,
                                  questionIndex: 0,
                                ),
                                onFindPlaces: () => ref
                                    .read(plannerProvider.notifier)
                                    .findMatchingPlaces(),
                                onToggleStop: (id) => ref
                                    .read(plannerProvider.notifier)
                                    .toggleLockedDestination(id),
                                promptPinnedIds: state.promptPinnedIds,
                                onApplyRelaxation: _applyRelaxation,
                              ),
                          },
                        ),
                      ),
                    ],
                  ),
                ),
              ),

              // Sticky frosted bottom bar during Questions & Places stages
              if (_stage != _PlannerStage.idea)
                Positioned(
                  left: 16,
                  right: 16,
                  bottom: 94,
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 728),
                      child: _StickyActionBar(
                        stage: _stage,
                        isLastQuestion:
                            _questionIndex == _activeQuestions.length - 1,
                        state: state,
                        onBack: _handleQuestionBack,
                        onNext: _handleQuestionNext,
                        onBuildItinerary: () async {
                          HapticFeedback.lightImpact();
                          final ok = await ref
                              .read(plannerProvider.notifier)
                              .buildItinerary();
                          if (ok && context.mounted) {
                            context.push(AppRoutes.itinerary);
                          }
                        },
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _StickyActionBar extends StatelessWidget {
  const _StickyActionBar({
    required this.stage,
    required this.isLastQuestion,
    required this.state,
    required this.onBack,
    required this.onNext,
    required this.onBuildItinerary,
  });

  final _PlannerStage stage;
  final bool isLastQuestion;
  final PlannerState state;
  final VoidCallback onBack;
  final VoidCallback onNext;
  final VoidCallback onBuildItinerary;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final prefs = state.preferences;

    return ClipRRect(
      borderRadius: BorderRadius.circular(22),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 14, sigmaY: 14),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
          decoration: ShapeDecoration(
            color: AppColors.ivorySand.withValues(alpha: 0.9),
            shape: const ContinuousRectangleBorder(
              borderRadius: BorderRadius.all(Radius.circular(22)),
              side: BorderSide(color: AppColors.hairline, width: 0.5),
            ),
          ),
          child: stage == _PlannerStage.questions
              ? Row(
                  children: [
                    TextButton.icon(
                      onPressed: onBack,
                      style: TextButton.styleFrom(
                        foregroundColor: AppColors.deepForest,
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 10,
                        ),
                        minimumSize: Size.zero,
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ),
                      icon: const Icon(CupertinoIcons.chevron_left, size: 15),
                      label: const Text('Back'),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: FilledButton.icon(
                        onPressed:
                            isLastQuestion && state.isLoadingRecommendations
                                ? null
                                : onNext,
                        style: FilledButton.styleFrom(
                          backgroundColor: AppColors.terracotta,
                          foregroundColor: AppColors.ivorySand,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 12,
                          ),
                          shape: const ContinuousRectangleBorder(
                            borderRadius: BorderRadius.all(
                              Radius.circular(16),
                            ),
                          ),
                        ),
                        icon: isLastQuestion && state.isLoadingRecommendations
                            ? const SizedBox(
                                width: 14,
                                height: 14,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: AppColors.ivorySand,
                                ),
                              )
                            : Icon(
                                isLastQuestion
                                    ? CupertinoIcons.compass
                                    : CupertinoIcons.arrow_right,
                                size: 15,
                              ),
                        label: Text(
                          isLastQuestion ? 'Find matching places' : 'Next',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ),
                  ],
                )
              : Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            '${prefs.availableDays}d · ₱${(prefs.budgetAmount ?? 0).round()} ${prefs.budgetScope == 'totalGroup' ? 'total' : '/person'}',
                            style: textTheme.labelMedium?.copyWith(
                              fontWeight: FontWeight.w700,
                              fontFeatures: AppTypography.tabularFigures,
                            ),
                          ),
                          Text(
                            prefs.lockedDestinationIds.isEmpty
                                ? 'Auto-select feasible stops'
                                : '${prefs.lockedDestinationIds.length} stops selected',
                            style: textTheme.bodySmall?.copyWith(
                              color: AppColors.mutedForest,
                              fontFeatures: AppTypography.tabularFigures,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    FilledButton.icon(
                      onPressed:
                          state.isGeneratingItinerary ? null : onBuildItinerary,
                      style: FilledButton.styleFrom(
                        backgroundColor: AppColors.terracotta,
                        foregroundColor: AppColors.ivorySand,
                        padding: const EdgeInsets.symmetric(
                          horizontal: 18,
                          vertical: 12,
                        ),
                        shape: const ContinuousRectangleBorder(
                          borderRadius: BorderRadius.all(Radius.circular(16)),
                        ),
                      ),
                      icon: state.isGeneratingItinerary
                          ? const SizedBox(
                              width: 14,
                              height: 14,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: AppColors.ivorySand,
                              ),
                            )
                          : const Icon(CupertinoIcons.map_fill, size: 15),
                      label: const Text('Build itinerary'),
                    ),
                  ],
                ),
        ),
      ),
    );
  }
}
