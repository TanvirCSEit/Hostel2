class ApiConfig {
  static const String baseUrl = String.fromEnvironment(
    'HOSTEL_API_URL',
    defaultValue: 'http://10.0.2.2:3000',
  );

  static Uri endpoint(String path) => Uri.parse('$baseUrl$path');
}
