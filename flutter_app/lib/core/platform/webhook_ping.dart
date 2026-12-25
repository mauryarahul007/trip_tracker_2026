import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;

/// POSTs a test message to an ops webhook (Slack, Discord or custom) and returns the HTTP status.
typedef WebhookPing = Future<int> Function(Uri url, String message);

final webhookPingProvider = Provider<WebhookPing>(
  (ref) => (url, message) async {
    // Slack reads `text`, Discord reads `content`.
    final res = await http
        .post(
          url,
          headers: const {'Content-Type': 'application/json'},
          body: jsonEncode({'text': message, 'content': message}),
        )
        .timeout(const Duration(seconds: 10));
    return res.statusCode;
  },
);
