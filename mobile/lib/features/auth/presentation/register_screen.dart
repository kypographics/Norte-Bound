import 'package:flutter/cupertino.dart' show CupertinoIcons;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/network/api_exception.dart';
import '../../../core/router/app_routes.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/widgets/primary_button.dart';
import 'auth_providers.dart';
import 'auth_validators.dart';
import 'widgets/auth_scaffold.dart';
import 'widgets/auth_text_field.dart';

class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _detailsFormKey = GlobalKey<FormState>();
  final _otpFormKey = GlobalKey<FormState>();
  final _fullNameController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _otpController = TextEditingController();

  bool _otpSent = false;
  bool _isSubmitting = false;
  bool _obscurePassword = true;
  String? _errorMessage;
  String? _infoMessage;

  @override
  void dispose() {
    _fullNameController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _otpController.dispose();
    super.dispose();
  }

  Future<void> _requestOtp() async {
    FocusScope.of(context).unfocus();

    if (_isSubmitting || !(_detailsFormKey.currentState?.validate() ?? false)) {
      return;
    }

    setState(() {
      _isSubmitting = true;
      _errorMessage = null;
      _infoMessage = null;
    });

    try {
      final msg = await ref
          .read(authNotifierProvider.notifier)
          .requestRegistrationOtp(
            fullName: _fullNameController.text.trim(),
            email: _emailController.text.trim().toLowerCase(),
            password: _passwordController.text,
          );

      if (mounted) {
        setState(() {
          _otpSent = true;
          _infoMessage = msg;
        });
      }
    } on ApiException catch (error) {
      if (mounted) {
        setState(() => _errorMessage = error.message);
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => _errorMessage =
              'Unable to send verification code. Please try again.',
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  Future<void> _verifyOtp() async {
    FocusScope.of(context).unfocus();

    if (_isSubmitting || !(_otpFormKey.currentState?.validate() ?? false)) {
      return;
    }

    setState(() {
      _isSubmitting = true;
      _errorMessage = null;
    });

    try {
      await ref
          .read(authNotifierProvider.notifier)
          .verifyRegistrationOtp(
            email: _emailController.text.trim().toLowerCase(),
            otp: _otpController.text.trim(),
          );

      TextInput.finishAutofillContext();
    } on ApiException catch (error) {
      if (mounted) {
        setState(() => _errorMessage = error.message);
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => _errorMessage =
              'Unable to verify your code right now. Please try again.',
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  Future<void> _resendOtp() async {
    if (_isSubmitting) return;
    setState(() {
      _isSubmitting = true;
      _errorMessage = null;
    });
    try {
      final msg = await ref
          .read(authNotifierProvider.notifier)
          .requestRegistrationOtp(
            fullName: _fullNameController.text.trim(),
            email: _emailController.text.trim().toLowerCase(),
            password: _passwordController.text,
          );
      if (mounted) {
        setState(() => _infoMessage = msg);
      }
    } on ApiException catch (error) {
      if (mounted) {
        setState(() => _errorMessage = error.message);
      }
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  void _clearError() {
    if (_errorMessage != null) {
      setState(() => _errorMessage = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return AuthScaffold(
      backLocation: AppRoutes.login,
      title: _otpSent ? 'Verify your email.' : 'Create your account.',
      subtitle: _otpSent
          ? 'Enter the 6-digit verification code sent to ${_emailController.text.trim().toLowerCase()}.'
          : 'Join NORTE BOUND as a traveler to discover verified places and '
              'shape journeys around your time, budget, and pace.',
      footer: AuthSwitchPrompt(
        prompt: 'Already have an account?',
        actionLabel: 'Sign in',
        onPressed: () => context.go(AppRoutes.login),
      ),
      child: _otpSent ? _buildOtpStep(textTheme) : _buildDetailsStep(textTheme),
    );
  }

  Widget _buildDetailsStep(TextTheme textTheme) {
    return AutofillGroup(
      child: Form(
        key: _detailsFormKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Your traveler profile', style: textTheme.titleLarge),
            const SizedBox(height: 6),
            Text(
              'We will send a 6-digit code to verify your email address.',
              style: textTheme.bodySmall?.copyWith(
                color: AppColors.mutedForest,
                height: 1.45,
              ),
            ),
            const SizedBox(height: 24),
            AuthTextField(
              controller: _fullNameController,
              label: 'Full name',
              hintText: 'Juan Dela Cruz',
              icon: CupertinoIcons.person,
              keyboardType: TextInputType.name,
              textInputAction: TextInputAction.next,
              textCapitalization: TextCapitalization.words,
              autofillHints: const [AutofillHints.name],
              validator: AuthValidators.fullName,
              onChanged: (_) => _clearError(),
            ),
            const SizedBox(height: 18),
            AuthTextField(
              controller: _emailController,
              label: 'Email address',
              hintText: 'you@example.com',
              icon: CupertinoIcons.mail,
              keyboardType: TextInputType.emailAddress,
              textInputAction: TextInputAction.next,
              autofillHints: const [AutofillHints.email],
              validator: AuthValidators.email,
              onChanged: (_) => _clearError(),
            ),
            const SizedBox(height: 18),
            AuthTextField(
              controller: _passwordController,
              label: 'Password',
              hintText: 'At least 8 characters',
              icon: CupertinoIcons.lock,
              obscureText: _obscurePassword,
              textInputAction: TextInputAction.done,
              autofillHints: const [AutofillHints.newPassword],
              helperText: 'Use 8 to 72 characters.',
              validator: AuthValidators.newPassword,
              onChanged: (_) => _clearError(),
              onFieldSubmitted: (_) => _requestOtp(),
              suffixIcon: IconButton(
                onPressed: () {
                  setState(() => _obscurePassword = !_obscurePassword);
                },
                tooltip: _obscurePassword ? 'Show password' : 'Hide password',
                icon: Icon(
                  _obscurePassword
                      ? CupertinoIcons.eye
                      : CupertinoIcons.eye_slash,
                  size: 20,
                ),
              ),
            ),
            if (_errorMessage != null) ...[
              const SizedBox(height: 18),
              AuthErrorBanner(message: _errorMessage!),
            ],
            const SizedBox(height: 24),
            PrimaryButton(
              label: 'Send Verification Code',
              icon: CupertinoIcons.mail,
              expanded: true,
              isLoading: _isSubmitting,
              onPressed: _requestOtp,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildOtpStep(TextTheme textTheme) {
    return Form(
      key: _otpFormKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Email verification', style: textTheme.titleLarge),
          const SizedBox(height: 6),
          Text(
            _infoMessage ??
                'Check your inbox for a 6-digit code. It expires in 10 minutes.',
            style: textTheme.bodySmall?.copyWith(
              color: AppColors.mutedForest,
              height: 1.45,
            ),
          ),
          const SizedBox(height: 24),
          AuthTextField(
            controller: _otpController,
            label: '6-digit verification code',
            hintText: '123456',
            icon: CupertinoIcons.lock_shield,
            keyboardType: TextInputType.number,
            textInputAction: TextInputAction.done,
            autofillHints: const [AutofillHints.oneTimeCode],
            validator: AuthValidators.otp,
            onChanged: (_) => _clearError(),
            onFieldSubmitted: (_) => _verifyOtp(),
          ),
          if (_errorMessage != null) ...[
            const SizedBox(height: 18),
            AuthErrorBanner(message: _errorMessage!),
          ],
          const SizedBox(height: 24),
          PrimaryButton(
            label: 'Verify & Create Account',
            icon: CupertinoIcons.checkmark_seal,
            expanded: true,
            isLoading: _isSubmitting,
            onPressed: _verifyOtp,
          ),
          const SizedBox(height: 12),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              TextButton(
                onPressed: _isSubmitting
                    ? null
                    : () {
                        setState(() {
                          _otpSent = false;
                          _otpController.clear();
                          _errorMessage = null;
                        });
                      },
                child: const Text('Change email'),
              ),
              TextButton(
                onPressed: _isSubmitting ? null : _resendOtp,
                child: const Text('Resend code'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
