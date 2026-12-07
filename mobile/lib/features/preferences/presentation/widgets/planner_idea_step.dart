import 'package:flutter/cupertino.dart' show CupertinoIcons;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../shared/widgets/app_card.dart';

/// Conversational opener for the AI Co-Pilot: travelers can either type a
/// free-form trip dream for AI extraction or jump straight into the guided
/// question-by-question conversation.
class PlannerIdeaStep extends StatelessWidget {
  const PlannerIdeaStep({
    super.key,
    required this.controller,
    required this.isParsing,
    required this.onPromptChanged,
    required this.onSelectQuickIdea,
    required this.onExtractAndContinue,
    required this.onStartGuidedChat,
  });

  final TextEditingController controller;
  final bool isParsing;
  final ValueChanged<String> onPromptChanged;
  final ValueChanged<String> onSelectQuickIdea;
  final VoidCallback onExtractAndContinue;
  final VoidCallback onStartGuidedChat;

  static const quickIdeas = [
    (
      'Pagudpud Weekend',
      '2-day coastal & heritage trip near Pagudpud under ₱2,500 with waterfalls',
    ),
    (
      'Laoag & Paoay Food',
      '1-day Laoag and Paoay heritage + empanada food crawl by motorcycle',
    ),
    (
      'Adams Highland Escape',
      'Relaxed eastern highland eco-farm & falls trip in Adams and Solsona',
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AppCard(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 34,
                    height: 34,
                    decoration: const ShapeDecoration(
                      color: AppColors.skyBlueWash,
                      shape: ContinuousRectangleBorder(
                        borderRadius: BorderRadius.all(Radius.circular(12)),
                      ),
                    ),
                    child: const Icon(
                      CupertinoIcons.sparkles,
                      size: 17,
                      color: AppColors.deepForest,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      "Where's the north taking you?",
                      style: textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                'Tell me what you have in mind and I’ll pre-fill your trip, or let’s build it together one quick question at a time.',
                style: textTheme.bodySmall?.copyWith(
                  color: AppColors.mutedForest,
                ),
              ),
              const SizedBox(height: 14),
              TextField(
                controller: controller,
                minLines: 3,
                maxLines: 5,
                onChanged: onPromptChanged,
                textInputAction: TextInputAction.done,
                decoration: InputDecoration(
                  hintText:
                      'e.g., 2-day coastal & heritage trip near Pagudpud under ₱2,500',
                  hintStyle: textTheme.bodyMedium?.copyWith(
                    color: AppColors.mutedForest.withValues(alpha: 0.72),
                  ),
                  filled: true,
                  fillColor: AppColors.warmSand.withValues(alpha: 0.55),
                  contentPadding: const EdgeInsets.all(14),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(16),
                    borderSide: const BorderSide(
                      color: AppColors.hairline,
                      width: 0.5,
                    ),
                  ),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(16),
                    borderSide: const BorderSide(
                      color: AppColors.hairline,
                      width: 0.5,
                    ),
                  ),
                  focusedBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(16),
                    borderSide: const BorderSide(
                      color: AppColors.deepForest,
                      width: 1,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Text(
                'Try an idea',
                style: textTheme.labelSmall?.copyWith(
                  color: AppColors.mutedForest,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final (shortLabel, fullPrompt) in quickIdeas)
                    ActionChip(
                      label: Text(
                        shortLabel,
                        style: textTheme.labelMedium?.copyWith(
                          color: AppColors.deepForest,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      avatar: const Icon(
                        CupertinoIcons.sparkles,
                        size: 14,
                        color: AppColors.deepForest,
                      ),
                      backgroundColor: AppColors.skyBlueWash,
                      side: BorderSide.none,
                      shape: const StadiumBorder(),
                      onPressed: () {
                        HapticFeedback.lightImpact();
                        onSelectQuickIdea(fullPrompt);
                      },
                    ),
                ],
              ),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  onPressed: isParsing ? null : onExtractAndContinue,
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.terracotta,
                    foregroundColor: AppColors.ivorySand,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: const ContinuousRectangleBorder(
                      borderRadius: BorderRadius.all(Radius.circular(18)),
                    ),
                  ),
                  icon: isParsing
                      ? const SizedBox(
                          width: 15,
                          height: 15,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: AppColors.ivorySand,
                          ),
                        )
                      : const Icon(CupertinoIcons.sparkles, size: 16),
                  label: Text(
                    isParsing ? 'Reading your trip...' : 'Extract & Continue',
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: () {
              HapticFeedback.lightImpact();
              onStartGuidedChat();
            },
            style: OutlinedButton.styleFrom(
              backgroundColor: AppColors.ivorySand,
              foregroundColor: AppColors.deepForest,
              side: const BorderSide(color: AppColors.hairline, width: 0.5),
              padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 16),
              shape: const ContinuousRectangleBorder(
                borderRadius: BorderRadius.all(Radius.circular(18)),
              ),
            ),
            icon: const Icon(
              CupertinoIcons.chat_bubble_2_fill,
              size: 16,
              color: AppColors.terracotta,
            ),
            label: const Text("Let's plan step by step →"),
          ),
        ),
      ],
    );
  }
}
