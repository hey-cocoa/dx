import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;

const apiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://10.0.2.2:3000',
);

void main() => runApp(const KitchenApp());

class ApiClient {
  ApiClient({required this.userId});
  final String userId;
  Map<String, String> get headers => {
    'content-type': 'application/json',
    'x-user-id': userId,
  };

  Future<dynamic> request(
    String method,
    String path, {
    Object? body,
    Map<String, String>? extraHeaders,
  }) async {
    final request = http.Request(method, Uri.parse('$apiBaseUrl$path'))
      ..headers.addAll({...headers, ...?extraHeaders})
      ..body = body == null ? '' : jsonEncode(body);
    final client = http.Client();
    try {
      final response = await client.send(request);
      final text = await response.stream.bytesToString();
      final data = text.isEmpty ? null : jsonDecode(text);
      if (response.statusCode >= 400) {
        final message = data is Map && data['message'] != null
            ? data['message'].toString()
            : '请求失败 (${response.statusCode})';
        throw Exception(message);
      }
      return data;
    } finally {
      client.close();
    }
  }

  Future<Map<String, dynamic>> createRoom(String name) async =>
      Map<String, dynamic>.from(
        await request('POST', '/rooms', body: {'name': name}),
      );
  Future<Map<String, dynamic>> joinRoom(
    String id,
    String code,
    String nickname,
  ) async => Map<String, dynamic>.from(
    await request(
      'POST',
      '/rooms/$id/join',
      body: {'inviteCode': code, 'nickname': nickname},
    ),
  );
  Future<Map<String, dynamic>> getRoom(String id) async =>
      Map<String, dynamic>.from(await request('GET', '/rooms/$id'));
  Future<List<dynamic>> getMenu(String id) async =>
      List<dynamic>.from(await request('GET', '/rooms/$id/menu'));
  Future<Map<String, dynamic>> addMenuItem(
    String id,
    String name,
    String description,
  ) async => Map<String, dynamic>.from(
    await request(
      'POST',
      '/rooms/$id/menu-items',
      body: {
        'name': name,
        if (description.isNotEmpty) 'description': description,
      },
    ),
  );
  Future<Map<String, dynamic>> submitOrder(
    String id,
    List<Map<String, dynamic>> items,
  ) async => Map<String, dynamic>.from(
    await request(
      'POST',
      '/rooms/$id/orders',
      body: {'items': items},
      extraHeaders: {
        'idempotency-key': DateTime.now().microsecondsSinceEpoch.toString(),
      },
    ),
  );
  Future<Map<String, dynamic>> summary(String id) async =>
      Map<String, dynamic>.from(
        await request('GET', '/rooms/$id/order-summary'),
      );
  Future<Map<String, dynamic>> closeRoom(String id) async =>
      Map<String, dynamic>.from(await request('POST', '/rooms/$id/close'));
}

class KitchenApp extends StatelessWidget {
  const KitchenApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Kitchen 点单',
    theme: ThemeData(
      colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xffe06b3c)),
      useMaterial3: true,
    ),
    home: const LoginPage(),
  );
}

class LoginPage extends StatefulWidget {
  const LoginPage({super.key});
  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final nickname = TextEditingController();
  bool loading = false;

  Future<void> login() async {
    setState(() => loading = true);
    try {
      final response = await http.post(
        Uri.parse('$apiBaseUrl/auth/quick-login'),
        headers: {'content-type': 'application/json'},
        body: jsonEncode({'nickname': nickname.text.trim()}),
      );
      final data = jsonDecode(response.body) as Map<String, dynamic>;
      if (response.statusCode >= 400) {
        throw Exception(data['message'] ?? '登录失败');
      }
      if (!mounted) return;
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(
          builder: (_) =>
              HomePage(user: Map<String, dynamic>.from(data['user'])),
        ),
      );
    } catch (error) {
      showMessage(error.toString());
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  void showMessage(String message) => ScaffoldMessenger.of(context)
      .showSnackBar(
        SnackBar(content: Text(message.replaceFirst('Exception: ', ''))),
      );

  Future<void> pasteInto(TextEditingController controller) async {
    final data = await Clipboard.getData(Clipboard.kTextPlain);
    if (data?.text == null) return;
    controller.text = data!.text!.trim();
    controller.selection = TextSelection.fromPosition(
      TextPosition(offset: controller.text.length),
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(28),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Icon(Icons.restaurant_menu, size: 64),
              const SizedBox(height: 18),
              Text(
                'Kitchen 点单',
                style: Theme.of(context).textTheme.headlineMedium,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              const Text('和朋友一起，把想吃的菜收集起来', textAlign: TextAlign.center),
              const SizedBox(height: 40),
              TextField(
                controller: nickname,
                textInputAction: TextInputAction.done,
                onSubmitted: (_) => login(),
                decoration: const InputDecoration(
                  labelText: '你的昵称',
                  prefixIcon: Icon(Icons.person_outline),
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 16),
              FilledButton.icon(
                onPressed: loading ? null : login,
                icon: const Icon(Icons.arrow_forward),
                label: Text(loading ? '登录中...' : '快速进入'),
              ),
              const SizedBox(height: 16),
              Text(
                'API: $apiBaseUrl',
                style: Theme.of(context).textTheme.bodySmall,
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

class HomePage extends StatefulWidget {
  const HomePage({super.key, required this.user});
  final Map<String, dynamic> user;
  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  late final ApiClient api = ApiClient(userId: widget.user['id'].toString());
  final roomName = TextEditingController(text: '朋友聚餐');
  final roomId = TextEditingController();
  final inviteCode = TextEditingController();
  bool loading = false;

  Future<void> createRoom() async {
    if (roomName.text.trim().isEmpty) return showMessage('请输入房间名称');
    setState(() => loading = true);
    try {
      openRoom(await api.createRoom(roomName.text.trim()));
    } catch (error) {
      showMessage(error.toString());
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> joinRoom() async {
    if (roomId.text.trim().isEmpty || inviteCode.text.trim().isEmpty) {
      return showMessage('请输入房间 ID 和邀请码');
    }
    setState(() => loading = true);
    try {
      openRoom(
        await api.joinRoom(
          roomId.text.trim(),
          inviteCode.text.trim(),
          widget.user['nickname'].toString(),
        ),
      );
    } catch (error) {
      showMessage(error.toString());
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  void openRoom(Map<String, dynamic> room) => Navigator.of(context).push(
    MaterialPageRoute(
      builder: (_) => RoomPage(api: api, initialRoom: room),
    ),
  );
  void showMessage(String message) => ScaffoldMessenger.of(context)
      .showSnackBar(
        SnackBar(content: Text(message.replaceFirst('Exception: ', ''))),
      );

  Future<void> pasteInto(TextEditingController controller) async {
    final data = await Clipboard.getData(Clipboard.kTextPlain);
    if (data?.text == null) return;
    controller.text = data!.text!.trim();
    controller.selection = TextSelection.fromPosition(
      TextPosition(offset: controller.text.length),
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text('你好，${widget.user['nickname']}')),
    body: ListView(
      padding: const EdgeInsets.all(20),
      children: [
        Text('创建一个点单房间', style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 12),
        TextField(
          controller: roomName,
          decoration: const InputDecoration(
            labelText: '房间名称',
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 12),
        FilledButton.icon(
          onPressed: loading ? null : createRoom,
          icon: const Icon(Icons.add),
          label: const Text('创建点单房间'),
        ),
        const SizedBox(height: 32),
        Text('加入朋友的房间', style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 12),
        TextField(
          controller: roomId,
          decoration: InputDecoration(
            labelText: '房间 ID',
            border: const OutlineInputBorder(),
            suffixIcon: IconButton(
              onPressed: () => pasteInto(roomId),
              tooltip: '粘贴',
              icon: const Icon(Icons.content_paste),
            ),
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: inviteCode,
          textCapitalization: TextCapitalization.characters,
          decoration: InputDecoration(
            labelText: '邀请码',
            border: const OutlineInputBorder(),
            suffixIcon: IconButton(
              onPressed: () => pasteInto(inviteCode),
              tooltip: '粘贴',
              icon: const Icon(Icons.content_paste),
            ),
          ),
        ),
        const SizedBox(height: 12),
        OutlinedButton.icon(
          onPressed: loading ? null : joinRoom,
          icon: const Icon(Icons.login),
          label: const Text('加入房间'),
        ),
        const SizedBox(height: 28),
        const Text('当前版本支持通过房间 ID 和邀请码加入，深度链接接入后将自动打开对应房间。'),
      ],
    ),
  );
}

class RoomPage extends StatefulWidget {
  const RoomPage({super.key, required this.api, required this.initialRoom});
  final ApiClient api;
  final Map<String, dynamic> initialRoom;
  @override
  State<RoomPage> createState() => _RoomPageState();
}

class _RoomPageState extends State<RoomPage> {
  late Map<String, dynamic> room = widget.initialRoom;
  List<dynamic> menu = [];
  final quantities = <String, int>{};
  bool loading = true;

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    try {
      final results = await Future.wait([
        widget.api.getRoom(room['id'].toString()),
        widget.api.getMenu(room['id'].toString()),
      ]);
      if (!mounted) return;
      setState(() {
        room = results[0] as Map<String, dynamic>;
        menu = results[1] as List<dynamic>;
        loading = false;
      });
    } catch (error) {
      if (mounted) showMessage(error.toString());
    }
  }

  Future<void> submitOrder() async {
    final items = quantities.entries
        .where((entry) => entry.value > 0)
        .map((entry) => {'menuItemId': entry.key, 'quantity': entry.value})
        .toList();
    if (items.isEmpty) return showMessage('请至少选择一道菜');
    try {
      await widget.api.submitOrder(room['id'].toString(), items);
      showMessage('订单已提交');
      setState(() => quantities.clear());
    } catch (error) {
      showMessage(error.toString());
    }
  }

  Future<void> addItem() async {
    final name = TextEditingController();
    final description = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: const Text('添加菜品'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: name,
              decoration: const InputDecoration(labelText: '菜品名称'),
            ),
            TextField(
              controller: description,
              decoration: const InputDecoration(labelText: '备注'),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('取消'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('添加'),
          ),
        ],
      ),
    );
    if (confirmed != true || name.text.trim().isEmpty) return;
    try {
      await widget.api.addMenuItem(
        room['id'].toString(),
        name.text.trim(),
        description.text.trim(),
      );
      await load();
    } catch (error) {
      showMessage(error.toString());
    }
  }

  Future<void> showSummary() async {
    try {
      final data = await widget.api.summary(room['id'].toString());
      if (!mounted) return;
      final items = List<dynamic>.from(data['items'] ?? []);
      showDialog<void>(
        context: context,
        builder: (_) => AlertDialog(
          title: const Text('订单汇总'),
          content: SizedBox(
            width: double.maxFinite,
            child: items.isEmpty
                ? const Text('还没有订单')
                : ListView(
                    shrinkWrap: true,
                    children: items
                        .map(
                          (item) => ListTile(
                            title: Text(item['name'].toString()),
                            trailing: Text('${item['quantity']} 份'),
                            subtitle: Text(
                              (item['notes'] as List<dynamic>).join('；'),
                            ),
                          ),
                        )
                        .toList(),
                  ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('关闭'),
            ),
          ],
        ),
      );
    } catch (error) {
      showMessage(error.toString());
    }
  }

  Future<void> closeRoom() async {
    try {
      await widget.api.closeRoom(room['id'].toString());
      setState(() => room = {...room, 'status': 'CLOSED'});
      showMessage('点单已关闭');
    } catch (error) {
      showMessage(error.toString());
    }
  }

  void showMessage(String message) => ScaffoldMessenger.of(context)
      .showSnackBar(
        SnackBar(content: Text(message.replaceFirst('Exception: ', ''))),
      );

  Future<void> copyText(String label, String value) async {
    await Clipboard.setData(ClipboardData(text: value));
    if (mounted) showMessage('$label已复制');
  }

  @override
  Widget build(BuildContext context) {
    final isOpen = room['status'] == 'OPEN';
    return Scaffold(
      appBar: AppBar(
        title: Text(room['name']?.toString() ?? '点单房间'),
        actions: [
          IconButton(
            onPressed: showSummary,
            tooltip: '订单汇总',
            icon: const Icon(Icons.summarize),
          ),
          IconButton(
            onPressed: isOpen ? closeRoom : null,
            tooltip: '关闭点单',
            icon: const Icon(Icons.lock_outline),
          ),
        ],
      ),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: load,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Card(
                    child: ListTile(
                      leading: const Icon(Icons.groups_outlined),
                      title: Text(
                        '${(room['members'] as List<dynamic>? ?? []).length} 人参与',
                      ),
                      subtitle: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('状态：${room['status']}'),
                          _CopyRow(
                            label: '房间 ID',
                            value: room['id'].toString(),
                            onCopy: () =>
                                copyText('房间 ID', room['id'].toString()),
                          ),
                          _CopyRow(
                            label: '邀请码',
                            value: room['inviteCode'].toString(),
                            onCopy: () =>
                                copyText('邀请码', room['inviteCode'].toString()),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('菜单', style: Theme.of(context).textTheme.titleLarge),
                      TextButton.icon(
                        onPressed: isOpen ? addItem : null,
                        icon: const Icon(Icons.add),
                        label: const Text('添加菜品'),
                      ),
                    ],
                  ),
                  if (menu.isEmpty)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 30),
                      child: Text('暂无菜品，请先添加菜单。', textAlign: TextAlign.center),
                    ),
                  ...menu.map((raw) {
                    final item = Map<String, dynamic>.from(raw as Map);
                    final id = item['id'].toString();
                    final quantity = quantities[id] ?? 0;
                    return Card(
                      child: ListTile(
                        title: Text(item['name'].toString()),
                        subtitle: item['description'] == null
                            ? null
                            : Text(item['description'].toString()),
                        trailing: SizedBox(
                          width: 118,
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.end,
                            children: [
                              IconButton(
                                onPressed: isOpen && quantity > 0
                                    ? () => setState(
                                        () => quantities[id] = quantity - 1,
                                      )
                                    : null,
                                icon: const Icon(Icons.remove_circle_outline),
                              ),
                              Text('$quantity'),
                              IconButton(
                                onPressed: isOpen
                                    ? () => setState(
                                        () => quantities[id] = quantity + 1,
                                      )
                                    : null,
                                icon: const Icon(Icons.add_circle_outline),
                              ),
                            ],
                          ),
                        ),
                      ),
                    );
                  }),
                  const SizedBox(height: 16),
                  FilledButton.icon(
                    onPressed: isOpen ? submitOrder : null,
                    icon: const Icon(Icons.check),
                    label: const Text('提交我的订单'),
                  ),
                ],
              ),
            ),
    );
  }
}

class _CopyRow extends StatelessWidget {
  const _CopyRow({
    required this.label,
    required this.value,
    required this.onCopy,
  });

  final String label;
  final String value;
  final VoidCallback onCopy;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: Text(
          '$label：$value',
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
      ),
      IconButton(
        onPressed: onCopy,
        tooltip: '复制$label',
        icon: const Icon(Icons.copy, size: 18),
      ),
    ],
  );
}
