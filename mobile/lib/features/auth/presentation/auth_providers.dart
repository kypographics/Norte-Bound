import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_exception.dart';
import '../../../core/network/network_providers.dart';
import '../../../core/storage/auth_token_store.dart';
import '../data/auth_repository.dart';
import '../domain/models/travel_preferences.dart';
import '../domain/models/user.dart';

final authRepositoryProvider = Provider<AuthRepository>((ref) {
  return AuthRepository(ref.watch(dioProvider));
});

final authNotifierProvider = AsyncNotifierProvider<AuthNotifier, User?>(
  AuthNotifier.new,
);

class AuthNotifier extends AsyncNotifier<User?> {
  AuthRepository get _repository => ref.read(authRepositoryProvider);

  AuthTokenStore get _tokenStore => ref.read(authTokenStoreProvider);

  @override
  Future<User?> build() async {
    AuthTokenStore tokenStore;

    try {
      tokenStore = _tokenStore;
    } catch (_) {
      return null;
    }

    String? token;

    try {
      token = await tokenStore.readAccessToken();
    } catch (_) {
      return null;
    }

    if (token == null || token.isEmpty) {
      return null;
    }

    try {
      final user = await _repository.getMe(token);
      await tokenStore.saveSession(
        accessToken: token,
        role: user.role.apiValue,
      );
      return user;
    } on ApiException catch (error) {
      if (error.statusCode == 401) {
        await tokenStore.clearSession();
      }

      return null;
    } catch (_) {
      return null;
    }
  }

  Future<User> login({required String email, required String password}) async {
    final session = await _repository.login(email, password);

    await _tokenStore.saveSession(
      accessToken: session.token,
      role: session.user.role.apiValue,
    );

    state = AsyncData(session.user);
    return session.user;
  }

  Future<User> register({
    required String fullName,
    required String email,
    required String password,
    required UserRole role,
    String? adminInviteCode,
  }) async {
    final session = await _repository.register(
      fullName,
      email,
      password,
      role,
      adminInviteCode: adminInviteCode,
    );

    await _tokenStore.saveSession(
      accessToken: session.token,
      role: session.user.role.apiValue,
    );

    state = AsyncData(session.user);
    return session.user;
  }

  Future<String> requestRegistrationOtp({
    required String fullName,
    required String email,
    required String password,
  }) {
    return _repository.requestRegistrationOtp(
      fullName: fullName,
      email: email,
      password: password,
    );
  }

  Future<User> verifyRegistrationOtp({
    required String email,
    required String otp,
  }) async {
    final session = await _repository.verifyRegistrationOtp(
      email: email,
      otp: otp,
    );

    await _tokenStore.saveSession(
      accessToken: session.token,
      role: session.user.role.apiValue,
    );

    state = AsyncData(session.user);
    return session.user;
  }

  Future<String> requestPasswordReset({required String email}) {
    return _repository.requestPasswordReset(email);
  }

  Future<User> updateProfile({
    String? fullName,
    TravelPreferences? travelPreferences,
  }) async {
    final user = await _repository.updateProfile(
      fullName: fullName,
      travelPreferences: travelPreferences,
    );

    state = AsyncData(user);
    return user;
  }

  Future<void> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    await _repository.changePassword(
      currentPassword: currentPassword,
      newPassword: newPassword,
    );
  }

  Future<void> logout() async {
    await _tokenStore.clearSession();
    state = const AsyncData(null);
  }
}
