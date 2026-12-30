import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config/api_config.dart';
import 'auth_service.dart';

class HostelApiService {
  final AuthService _auth;
  HostelApiService(this._auth);

  Future<Map<String, String>> _authHeaders() async {
    final token = await _auth.getToken();
    if (token == null || token.isEmpty) {
      throw Exception('Not authenticated');
    }
    return {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer $token',
    };
  }

  Future<Map<String, dynamic>> fetchRooms({String status = 'All'}) async {
    final headers = await _authHeaders();
    final query = status == 'All' ? '' : '?status=$status';
    final res = await http.get(
      ApiConfig.endpoint('/api/rooms$query'),
      headers: headers,
    );
    final body = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode != 200) {
      throw Exception(body['error'] ?? 'Failed to load rooms');
    }
    return body;
  }

  Future<List<dynamic>> fetchNotices({String category = 'All'}) async {
    final headers = await _authHeaders();
    final query = category == 'All' ? '' : '?category=$category';
    final res = await http.get(
      ApiConfig.endpoint('/api/notices$query'),
      headers: headers,
    );
    final body = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode != 200) {
      throw Exception(body['error'] ?? 'Failed to load notices');
    }
    return body['notices'] as List<dynamic>;
  }
}
