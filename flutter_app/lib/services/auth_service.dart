import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import '../config/api_config.dart';

class HostelUser {
  final String id;
  final String fullName;
  final String email;
  final String role;
  final String? roomNumber;

  HostelUser({
    required this.id,
    required this.fullName,
    required this.email,
    required this.role,
    this.roomNumber,
  });

  factory HostelUser.fromJson(Map<String, dynamic> json) {
    return HostelUser(
      id: json['id'] as String,
      fullName: json['fullName'] as String,
      email: json['email'] as String,
      role: json['role'] as String,
      roomNumber: json['roomNumber'] as String?,
    );
  }
}

class AuthService {
  static const _tokenKey = 'meridian_access_token';
  final FlutterSecureStorage _storage = const FlutterSecureStorage();

  Future<String?> getToken() => _storage.read(key: _tokenKey);

  Future<HostelUser?> restoreSession() async {
    final token = await getToken();
    if (token == null || token.isEmpty) return null;

    final response = await http.get(
      ApiConfig.endpoint('/api/auth/me'),
      headers: {'Authorization': 'Bearer $token'},
    );

    if (response.statusCode != 200) {
      await _storage.delete(key: _tokenKey);
      return null;
    }

    final data = jsonDecode(response.body) as Map<String, dynamic>;
    return HostelUser.fromJson(data['user'] as Map<String, dynamic>);
  }

  Future<HostelUser> login({
    required String email,
    required String password,
  }) async {
    final response = await http.post(
      ApiConfig.endpoint('/api/auth/login'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'email': email.trim(), 'password': password}),
    );

    final data = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 200) {
      throw Exception(data['error'] ?? 'Login failed');
    }

    await _storage.write(key: _tokenKey, value: data['token'] as String);
    return HostelUser.fromJson(data['user'] as Map<String, dynamic>);
  }

  Future<HostelUser> register({
    required String fullName,
    required String email,
    required String password,
    required String role,
    String? roomNumber,
  }) async {
    final response = await http.post(
      ApiConfig.endpoint('/api/auth/register'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'fullName': fullName.trim(),
        'email': email.trim(),
        'password': password,
        'role': role,
        'roomNumber': roomNumber?.trim(),
      }),
    );

    final data = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode != 201) {
      throw Exception(data['error'] ?? 'Registration failed');
    }

    await _storage.write(key: _tokenKey, value: data['token'] as String);
    return HostelUser.fromJson(data['user'] as Map<String, dynamic>);
  }

  Future<void> logout() async {
    final token = await getToken();
    if (token != null) {
      await http.post(
        ApiConfig.endpoint('/api/auth/logout'),
        headers: {'Authorization': 'Bearer $token'},
      );
    }
    await _storage.delete(key: _tokenKey);
  }
}
