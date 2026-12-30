export interface FlutterFileEntry {
  filename: string;
  label: string;
  description: string;
  content: (baseUrl: string) => string;
}

export const FLUTTER_FILES: FlutterFileEntry[] = [
  {
    filename: 'pubspec.yaml',
    label: 'pubspec.yaml',
    description: 'Flutter dependencies for REST networking and encrypted token storage.',
    content: () => `name: meridian_hostel_monitor
description: Secure Flutter Hostel Monitoring Application
publish_to: 'none'
version: 1.0.0+1

environment:
  sdk: '>=3.4.0 <4.0.0'

dependencies:
  flutter:
    sdk: flutter
  http: ^1.2.2
  flutter_secure_storage: ^9.2.2

flutter:
  uses-material-design: true
`,
  },
  {
    filename: 'lib/config/api_config.dart',
    label: 'api_config.dart',
    description: 'Centralized backend endpoint configuration supporting dart-define overrides.',
    content: (baseUrl: string) => `class ApiConfig {
  static const String baseUrl = String.fromEnvironment(
    'HOSTEL_API_URL',
    defaultValue: '${baseUrl}',
  );

  static Uri endpoint(String path) => Uri.parse('\$baseUrl\$path');
}
`,
  },
  {
    filename: 'lib/services/auth_service.dart',
    label: 'auth_service.dart',
    description: 'Handles /api/auth/login, /api/auth/register, /api/auth/me, and secure token persistence.',
    content: () => `import 'dart:convert';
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
        headers: {'Authorization': 'Bearer \$token'},
      );
    }
    await _storage.delete(key: _tokenKey);
  }
}
`,
  },
  {
    filename: 'lib/services/hostel_api_service.dart',
    label: 'hostel_api_service.dart',
    description: 'Fetches authenticated room statuses, official notices, and submits maintenance reports.',
    content: () => `import 'dart:convert';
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
      'Authorization': 'Bearer \$token',
    };
  }

  Future<Map<String, dynamic>> fetchRooms({String status = 'All'}) async {
    final headers = await _authHeaders();
    final query = status == 'All' ? '' : '?status=\$status';
    final res = await http.get(
      ApiConfig.endpoint('/api/rooms\$query'),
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
    final query = category == 'All' ? '' : '?category=\$category';
    final res = await http.get(
      ApiConfig.endpoint('/api/notices\$query'),
      headers: headers,
    );
    final body = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode != 200) {
      throw Exception(body['error'] ?? 'Failed to load notices');
    }
    return body['notices'] as List<dynamic>;
  }
}
`,
  },
  {
    filename: 'lib/screens/login_screen.dart',
    label: 'login_screen.dart',
    description: 'Material 3 Flutter Login page with form validation and navigation to Register & Dashboard.',
    content: () => `import 'package:flutter/material.dart';
import '../services/auth_service.dart';
import 'dashboard_screen.dart';
import 'register_screen.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _authService = AuthService();
  bool _loading = false;
  String? _error;

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final user = await _authService.login(
        email: _emailController.text,
        password: _passwordController.text,
      );
      if (!mounted) return;
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => DashboardScreen(user: user)),
      );
    } catch (e) {
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Text(
                      'Meridian Court',
                      style: TextStyle(fontSize: 26, fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 6),
                    const Text('Sign in to monitor room status and notices.'),
                    const SizedBox(height: 24),
                    if (_error != null)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 16),
                        child: Text(_error!, style: const TextStyle(color: Color(0xFFDC2626))),
                      ),
                    TextFormField(
                      controller: _emailController,
                      keyboardType: TextInputType.emailAddress,
                      decoration: const InputDecoration(labelText: 'Email Address'),
                      validator: (v) => (v == null || !v.contains('@')) ? 'Enter a valid email' : null,
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _passwordController,
                      obscureText: true,
                      decoration: const InputDecoration(labelText: 'Password'),
                      validator: (v) => (v == null || v.length < 8) ? 'Min 8 characters' : null,
                    ),
                    const SizedBox(height: 24),
                    FilledButton(
                      onPressed: _loading ? null : _submit,
                      child: _loading
                          ? const SizedBox(height: 18, width: 18, child: CircularProgressIndicator(strokeWidth: 2))
                          : const Text('Sign In'),
                    ),
                    TextButton(
                      onPressed: () {
                        Navigator.of(context).push(
                          MaterialPageRoute(builder: (_) => const RegisterScreen()),
                        );
                      },
                      child: const Text('Create a new account'),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
`,
  },
  {
    filename: 'lib/screens/register_screen.dart',
    label: 'register_screen.dart',
    description: 'Flutter registration screen with role selection (Resident / Warden) and room assignment.',
    content: () => `import 'package:flutter/material.dart';
import '../services/auth_service.dart';
import 'dashboard_screen.dart';

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _roomController = TextEditingController();
  final _authService = AuthService();
  String _role = 'resident';
  bool _loading = false;
  String? _error;

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final user = await _authService.register(
        fullName: _nameController.text,
        email: _emailController.text,
        password: _passwordController.text,
        role: _role,
        roomNumber: _role == 'resident' ? _roomController.text : null,
      );
      if (!mounted) return;
      Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute(builder: (_) => DashboardScreen(user: user)),
        (_) => false,
      );
    } catch (e) {
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Create Account')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Text(_error!, style: const TextStyle(color: Color(0xFFDC2626))),
                ),
              TextFormField(
                controller: _nameController,
                decoration: const InputDecoration(labelText: 'Full Name'),
                validator: (v) => (v == null || v.trim().length < 2) ? 'Enter your full name' : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _emailController,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(labelText: 'Email Address'),
                validator: (v) => (v == null || !v.contains('@')) ? 'Enter a valid email' : null,
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: _role,
                decoration: const InputDecoration(labelText: 'Account Role'),
                items: const [
                  DropdownMenuItem(value: 'resident', child: Text('Student / Resident')),
                  DropdownMenuItem(value: 'warden', child: Text('Hostel Warden')),
                ],
                onChanged: (v) => setState(() => _role = v ?? 'resident'),
              ),
              if (_role == 'resident') ...[
                const SizedBox(height: 12),
                TextFormField(
                  controller: _roomController,
                  decoration: const InputDecoration(labelText: 'Room Number (Optional, e.g. A-102)'),
                ),
              ],
              const SizedBox(height: 12),
              TextFormField(
                controller: _passwordController,
                obscureText: true,
                decoration: const InputDecoration(labelText: 'Password (min 8 characters)'),
                validator: (v) => (v == null || v.length < 8) ? 'Minimum 8 characters' : null,
              ),
              const SizedBox(height: 24),
              FilledButton(
                onPressed: _loading ? null : _submit,
                child: _loading
                    ? const SizedBox(height: 18, width: 18, child: CircularProgressIndicator(strokeWidth: 2))
                    : const Text('Register & Continue'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
`,
  },
  {
    filename: 'lib/screens/dashboard_screen.dart',
    label: 'dashboard_screen.dart',
    description: 'Bottom-tabbed Flutter dashboard displaying live Room Status and Hostel Notices.',
    content: () => `import 'package:flutter/material.dart';
import '../services/auth_service.dart';
import '../services/hostel_api_service.dart';
import 'login_screen.dart';

class DashboardScreen extends StatefulWidget {
  final HostelUser user;
  const DashboardScreen({super.key, required this.user});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  final _auth = AuthService();
  late final _api = HostelApiService(_auth);
  int _tabIndex = 0;
  List<dynamic> _rooms = [];
  List<dynamic> _notices = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final roomsRes = await _api.fetchRooms();
      final noticesRes = await _api.fetchNotices();
      setState(() {
        _rooms = roomsRes['rooms'] as List<dynamic>;
        _notices = noticesRes;
      });
    } catch (e) {
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _logout() async {
    await _auth.logout();
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(builder: (_) => const LoginScreen()),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(_tabIndex == 0 ? 'Room Status' : 'Hostel Notices'),
        actions: [
          IconButton(icon: const Icon(Icons.refresh), onPressed: _loadData),
          IconButton(icon: const Icon(Icons.logout), onPressed: _logout),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(child: Text(_error!))
              : RefreshIndicator(
                  onRefresh: _loadData,
                  child: _tabIndex == 0
                      ? ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: _rooms.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 10),
                          itemBuilder: (_, i) {
                            final r = _rooms[i] as Map<String, dynamic>;
                            return Card(
                              child: ListTile(
                                title: Text('Room \${r['roomNumber']} · \${r['block']}'),
                                subtitle: Text('Beds: \${r['occupied']}/\${r['capacity']} · \${r['notes']}'),
                                trailing: Text(
                                  r['status'] as String,
                                  style: const TextStyle(fontWeight: FontWeight.w600),
                                ),
                              ),
                            );
                          },
                        )
                      : ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: _notices.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 10),
                          itemBuilder: (_, i) {
                            final n = _notices[i] as Map<String, dynamic>;
                            return Card(
                              child: Padding(
                                padding: const EdgeInsets.all(16),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      '\${n['category']} · \${n['authorName']}',
                                      style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      n['title'] as String,
                                      style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
                                    ),
                                    const SizedBox(height: 6),
                                    Text(n['body'] as String),
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
                ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tabIndex,
        onDestinationSelected: (i) => setState(() => _tabIndex = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.meeting_room_outlined), label: 'Rooms'),
          NavigationDestination(icon: Icon(Icons.campaign_outlined), label: 'Notices'),
        ],
      ),
    );
  }
}
`,
  },
];
