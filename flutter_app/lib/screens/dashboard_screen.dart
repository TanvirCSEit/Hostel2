import 'package:flutter/material.dart';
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
                                title: Text('Room ${r['roomNumber']} · ${r['block']}'),
                                subtitle: Text(
                                  'Beds: ${r['occupied']}/${r['capacity']} · ${r['notes']}',
                                ),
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
                                      '${n['category']} · ${n['authorName']}',
                                      style: const TextStyle(
                                        fontSize: 12,
                                        color: Color(0xFF64748B),
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      n['title'] as String,
                                      style: const TextStyle(
                                        fontSize: 16,
                                        fontWeight: FontWeight.w600,
                                      ),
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
          NavigationDestination(
            icon: Icon(Icons.meeting_room_outlined),
            label: 'Rooms',
          ),
          NavigationDestination(
            icon: Icon(Icons.campaign_outlined),
            label: 'Notices',
          ),
        ],
      ),
    );
  }
}
