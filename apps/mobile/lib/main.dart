import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:google_fonts/google_fonts.dart';

const apiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://10.0.2.2:3000',
);

void main() => runApp(const KitchenApp());

class KitchenLoading extends StatefulWidget {
  const KitchenLoading({super.key, this.message = '正在准备内容'});

  final String message;

  @override
  State<KitchenLoading> createState() => _KitchenLoadingState();
}

class _KitchenLoadingState extends State<KitchenLoading>
    with SingleTickerProviderStateMixin {
  late final AnimationController controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1500),
  )..repeat();

  @override
  void dispose() {
    controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Center(
    child: AnimatedBuilder(
      animation: controller,
      builder: (context, child) => Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Transform.rotate(angle: controller.value * 6.28318, child: child),
          const SizedBox(height: 18),
          Text(
            widget.message,
            style: const TextStyle(
              color: Color(0xff587052),
              fontSize: 14,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 12),
          Row(
            mainAxisSize: MainAxisSize.min,
            children: List.generate(3, (index) {
              final phase = (controller.value + index * 0.18) % 1;
              final opacity = 0.35 + (phase < 0.5 ? phase : 1 - phase) * 1.3;
              return Padding(
                padding: const EdgeInsets.symmetric(horizontal: 3),
                child: Opacity(
                  opacity: opacity.clamp(0.35, 1.0),
                  child: const CircleAvatar(
                    radius: 3,
                    backgroundColor: Color(0xff85b84b),
                  ),
                ),
              );
            }),
          ),
        ],
      ),
      child: Container(
        width: 72,
        height: 72,
        decoration: BoxDecoration(
          color: Colors.white,
          shape: BoxShape.circle,
          boxShadow: [
            BoxShadow(
              color: const Color(0xff85b84b).withAlpha(45),
              blurRadius: 18,
              spreadRadius: 3,
            ),
          ],
        ),
        child: const Icon(
          Icons.restaurant_menu,
          color: Color(0xff85b84b),
          size: 32,
        ),
      ),
    ),
  );
}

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

  Future<List<dynamic>> getCatalogCategories() async =>
      List<dynamic>.from(await request('GET', '/catalog/categories'));

  Future<List<dynamic>> getCatalogItems({
    String? categoryId,
  }) async => List<dynamic>.from(
    await request(
      'GET',
      '/catalog/items${categoryId == null ? '' : '?categoryId=$categoryId'}',
    ),
  );

  Future<List<dynamic>> getFeaturedCatalogItems() async =>
      List<dynamic>.from(await request('GET', '/catalog/featured'));

  Future<Map<String, dynamic>> submitDirectSelection(
    List<Map<String, dynamic>> items,
  ) async => Map<String, dynamic>.from(
        await request('POST', '/selections', body: {'items': items}, extraHeaders: {
          'idempotency-key': DateTime.now().microsecondsSinceEpoch.toString(),
        }),
      );

  Future<Map<String, dynamic>?> getMyDirectSelection() async {
    final result = await request('GET', '/selections/mine');
    return result == null ? null : Map<String, dynamic>.from(result);
  }
}

class KitchenApp extends StatelessWidget {
  const KitchenApp({super.key});
  @override
  Widget build(BuildContext context) {
    final roundedTheme = GoogleFonts.getTextTheme('Noto Sans SC');
    return MaterialApp(
      title: 'Kitchen 我的菜',
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xff8fc744)),
        scaffoldBackgroundColor: const Color(0xfff5fbe9),
        textTheme: roundedTheme,
        primaryTextTheme: roundedTheme,
        useMaterial3: true,
      ),
      home: const LoginPage(),
    );
  }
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
                'Kitchen 我的菜',
                style: Theme.of(context).textTheme.headlineMedium,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              const Text('展示我会做的菜，等你来选', textAlign: TextAlign.center),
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
  final roomId = TextEditingController();
  final inviteCode = TextEditingController();
  final search = TextEditingController();
  List<dynamic> categories = [];
  List<dynamic> featured = [];
  Map<String, dynamic>? directSelection;
  int selectedTab = 0;
  bool loading = true;
  bool roomLoading = false;

  @override
  void initState() {
    super.initState();
    loadCatalog();
  }

  Future<void> loadCatalog() async {
    try {
      final results = await Future.wait([
        api.getCatalogCategories(),
        api.getFeaturedCatalogItems(),
        api.getMyDirectSelection(),
      ]);
      if (!mounted) return;
      setState(() {
        categories = results[0] as List<dynamic>;
        featured = results[1] as List<dynamic>;
        directSelection = results[2] as Map<String, dynamic>?;
        loading = false;
      });
    } catch (error) {
      if (mounted) showMessage(error.toString());
    }
  }

  void openSelection({
    List<dynamic>? items,
    String title = '选择想吃的菜',
    String? initialItemId,
  }) =>
      Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => SelectionPage(
            api: api,
            items: items,
            title: title,
            initialItemId: initialItemId,
            onSubmitted: loadCatalog,
          ),
        ),
      );

  Future<void> joinRoom() async {
    if (roomId.text.trim().isEmpty || inviteCode.text.trim().isEmpty) {
      return showMessage('请输入分享主题 ID 和邀请码');
    }
    setState(() => roomLoading = true);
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
      if (mounted) setState(() => roomLoading = false);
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

  void openCategory(Map<String, dynamic> category) => Navigator.of(context)
      .push(
        MaterialPageRoute(
          builder: (_) => SelectionPage(
            api: api,
            categoryId: category['id'].toString(),
            title: '选择${category['name']}',
          ),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final pages = [
      _buildDiscover(),
      _buildCategories(),
      _buildRooms(),
      _buildProfile(),
    ];
    return Scaffold(
      backgroundColor: const Color(0xfff5fbe9),
      appBar: selectedTab == 3
          ? null
          : AppBar(
              backgroundColor: Colors.transparent,
              elevation: 0,
              titleSpacing: 20,
              title: Row(
                children: [
                  CircleAvatar(
                    radius: 18,
                    backgroundColor: const Color(0xffd9efaa),
                    child: Text(
                      widget.user['nickname'].toString().characters.first,
                      style: const TextStyle(
                        color: Color(0xff355c2d),
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Text(
                    selectedTab == 0
                        ? 'Kitchen 我的菜'
                        : selectedTab == 1
                        ? '菜品分类'
                        : '我的分享',
                    style: const TextStyle(fontWeight: FontWeight.w800),
                  ),
                ],
              ),
              actions: [
                IconButton(
                  onPressed: loadCatalog,
                  tooltip: '刷新',
                  icon: const Icon(Icons.refresh),
                ),
              ],
            ),
      body: pages[selectedTab],
      bottomNavigationBar: NavigationBar(
        backgroundColor: Colors.white,
        selectedIndex: selectedTab,
        onDestinationSelected: (index) => setState(() => selectedTab = index),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.home_outlined),
            selectedIcon: Icon(Icons.home),
            label: '首页',
          ),
          NavigationDestination(
            icon: Icon(Icons.grid_view_outlined),
            selectedIcon: Icon(Icons.grid_view),
            label: '分类',
          ),
          NavigationDestination(
            icon: Icon(Icons.receipt_long_outlined),
            selectedIcon: Icon(Icons.receipt_long),
            label: '分享',
          ),
          NavigationDestination(
            icon: Icon(Icons.person_outline),
            selectedIcon: Icon(Icons.person),
            label: '我的',
          ),
        ],
      ),
    );
  }

  Widget _buildDiscover() {
    if (loading) return const KitchenLoading(message: '正在准备我的菜谱');
    final keyword = search.text.trim().toLowerCase();
    final visibleFeatured = featured.where((raw) {
      if (keyword.isEmpty) return true;
      final item = Map<String, dynamic>.from(raw as Map);
      final tags = (item['tags'] as List<dynamic>? ?? []).join(' ');
      return '${item['name']} ${item['description']} $tags'
          .toLowerCase()
          .contains(keyword);
    }).toList();
    return RefreshIndicator(
      onRefresh: loadCatalog,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
        children: [
          Text(
            '你好，${widget.user['nickname']}',
            style: const TextStyle(
              fontSize: 28,
              fontWeight: FontWeight.w800,
              color: Color(0xff243a26),
            ),
          ),
          const SizedBox(height: 4),
          const Text('今天想让我做什么？', style: TextStyle(color: Color(0xff6d7e6a))),
          const SizedBox(height: 18),
          TextField(
            controller: search,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(
              hintText: '搜索菜品或口味',
              prefixIcon: const Icon(Icons.search),
              suffixIcon: search.text.isEmpty
                  ? null
                  : IconButton(
                      onPressed: () {
                        search.clear();
                        setState(() {});
                      },
                      tooltip: '清除',
                      icon: const Icon(Icons.close),
                    ),
              filled: true,
              fillColor: Colors.white,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(18),
                borderSide: BorderSide.none,
              ),
            ),
          ),
          const SizedBox(height: 18),
          Container(
            height: 190,
            padding: const EdgeInsets.all(22),
            decoration: BoxDecoration(
              color: const Color(0xffdff5b2),
              borderRadius: BorderRadius.circular(28),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Text(
                        '来看看我会做什么',
                        style: TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w800,
                          color: Color(0xff24432b),
                        ),
                      ),
                      const SizedBox(height: 8),
                      const Text(
                        '挑一道你想吃的菜，告诉我就好',
                        style: TextStyle(color: Color(0xff587052)),
                      ),
                      const SizedBox(height: 14),
                      FilledButton.icon(
                        onPressed: openSelection,
                        icon: const Icon(Icons.restaurant_menu, size: 18),
                        label: const Text('开始点菜'),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                Container(
                  width: 92,
                  height: 92,
                  decoration: BoxDecoration(
                    color: Colors.white.withAlpha(180),
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(
                    Icons.restaurant_menu,
                    size: 48,
                    color: Color(0xff79ad35),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 28),
          _sectionTitle('按分类找菜', '查看全部', () => setState(() => selectedTab = 1)),
          const SizedBox(height: 14),
          SizedBox(
            height: 128,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: categories.length,
              separatorBuilder: (_, _) => const SizedBox(width: 12),
              itemBuilder: (_, index) => _CategoryCard(
                category: Map<String, dynamic>.from(categories[index] as Map),
                onTap: () => openCategory(
                  Map<String, dynamic>.from(categories[index] as Map),
                ),
              ),
            ),
          ),
          const SizedBox(height: 28),
          _sectionTitle('我推荐的菜', '换一批', loadCatalog),
          const SizedBox(height: 14),
          if (visibleFeatured.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 28),
              child: Text(
                '没有找到匹配的菜品',
                textAlign: TextAlign.center,
                style: TextStyle(color: Color(0xff7c8b77)),
              ),
            ),
          ...visibleFeatured
              .take(4)
              .map(
                (item) => _FeaturedItem(
                  item: Map<String, dynamic>.from(item as Map),
                  onTap: () => openSelection(
                    title: '选择想吃的菜',
                    initialItemId: item['id'].toString(),
                  ),
                ),
              ),
        ],
      ),
    );
  }

  Widget _buildCategories() => ListView(
    padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
    children: [
      const Text(
        '看看我会做的',
        style: TextStyle(
          fontSize: 28,
          fontWeight: FontWeight.w800,
          color: Color(0xff243a26),
        ),
      ),
      const SizedBox(height: 6),
      const Text('按场景和品类浏览我会做的菜', style: TextStyle(color: Color(0xff6d7e6a))),
      const SizedBox(height: 20),
      GridView.builder(
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        itemCount: categories.length,
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: 2,
          crossAxisSpacing: 14,
          mainAxisSpacing: 14,
          childAspectRatio: 1.15,
        ),
        itemBuilder: (_, index) {
          final category = Map<String, dynamic>.from(categories[index] as Map);
          return _CategoryCard(
            category: category,
            large: true,
            onTap: () => openCategory(category),
          );
        },
      ),
    ],
  );

  Widget _buildRooms() => ListView(
    padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
    children: [
      const Text(
        '我的选择',
        style: TextStyle(
          fontSize: 28,
          fontWeight: FontWeight.w800,
          color: Color(0xff243a26),
        ),
      ),
      const SizedBox(height: 6),
      const Text(
        '一个人直接提交，多人时加入分享主题一起查看',
        style: TextStyle(color: Color(0xff6d7e6a)),
      ),
      const SizedBox(height: 20),
      if (directSelection != null)
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(24),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('已提交给我', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                  TextButton(onPressed: () => openSelection(title: '修改我的选择'), child: const Text('修改')),
                ],
              ),
              const SizedBox(height: 4),
              ...((directSelection!['items'] as List<dynamic>? ?? []).map((item) {
                final data = Map<String, dynamic>.from(item as Map);
                return Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Text('${data['name']}  × ${data['quantity']}', style: const TextStyle(color: Color(0xff587052))),
                );
              })),
            ],
          ),
        )
      else
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(color: const Color(0xffe7f6c9), borderRadius: BorderRadius.circular(24)),
          child: Row(
            children: [
              const Expanded(child: Text('还没有提交选择，先挑一道想吃的菜吧', style: TextStyle(fontWeight: FontWeight.w700, color: Color(0xff355c2d)))),
              IconButton(onPressed: () => openSelection(items: featured), tooltip: '开始点菜', icon: const Icon(Icons.arrow_forward, color: Color(0xff6c9b32))),
            ],
          ),
        ),
      const SizedBox(height: 16),
      Container(
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(24),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              '加入多人分享',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: roomId,
              decoration: InputDecoration(
                labelText: '分享主题 ID',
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
              onPressed: roomLoading ? null : joinRoom,
              icon: const Icon(Icons.login),
              label: const Text('加入并选择'),
            ),
          ],
        ),
      ),
    ],
  );

  Widget _buildProfile() => ListView(
    padding: const EdgeInsets.fromLTRB(20, 36, 20, 28),
    children: [
      CircleAvatar(
        radius: 38,
        backgroundColor: const Color(0xffd9efaa),
        child: Text(
          widget.user['nickname'].toString().characters.first,
          style: const TextStyle(
            fontSize: 30,
            color: Color(0xff355c2d),
            fontWeight: FontWeight.w800,
          ),
        ),
      ),
      const SizedBox(height: 14),
      Text(
        widget.user['nickname'].toString(),
        textAlign: TextAlign.center,
        style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800),
      ),
      const SizedBox(height: 4),
      const Text(
        '把我会做的菜分享给在乎的人',
        textAlign: TextAlign.center,
        style: TextStyle(color: Color(0xff6d7e6a)),
      ),
      const SizedBox(height: 28),
      _ProfileTile(icon: Icons.history, label: '历史分享'),
      _ProfileTile(icon: Icons.notifications_none, label: '通知设置'),
      _ProfileTile(icon: Icons.privacy_tip_outlined, label: '隐私与数据'),
    ],
  );

  Widget _sectionTitle(String title, String action, VoidCallback onTap) => Row(
    mainAxisAlignment: MainAxisAlignment.spaceBetween,
    children: [
      Text(
        title,
        style: const TextStyle(
          fontSize: 19,
          fontWeight: FontWeight.w800,
          color: Color(0xff243a26),
        ),
      ),
      TextButton(
        onPressed: onTap,
        child: Text(action, style: const TextStyle(color: Color(0xff6c9b32))),
      ),
    ],
  );
}

class SelectionPage extends StatefulWidget {
  const SelectionPage({
    super.key,
    required this.api,
    this.items,
    this.categoryId,
    this.title = '选择想吃的菜',
    this.initialItemId,
    this.onSubmitted,
  });

  final ApiClient api;
  final List<dynamic>? items;
  final String? categoryId;
  final String title;
  final String? initialItemId;
  final VoidCallback? onSubmitted;

  @override
  State<SelectionPage> createState() => _SelectionPageState();
}

class _SelectionPageState extends State<SelectionPage> {
  List<dynamic> items = [];
  List<dynamic> allItems = [];
  final quantities = <String, int>{};
  final notes = <String, TextEditingController>{};
  bool loading = true;
  bool submitting = false;

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    try {
      final catalog = await widget.api.getCatalogItems();
      final loaded = widget.items?.isNotEmpty == true
          ? widget.items!
          : widget.categoryId == null
          ? catalog
          : await widget.api.getCatalogItems(categoryId: widget.categoryId);
      final existing = await widget.api.getMyDirectSelection();
      if (!mounted) return;
      if (existing != null) {
        for (final raw in (existing['items'] as List<dynamic>? ?? [])) {
          final item = Map<String, dynamic>.from(raw as Map);
          final id = item['catalogItemId'].toString();
          quantities[id] = (item['quantity'] as num?)?.toInt() ?? 0;
          final note = item['note']?.toString() ?? '';
          if (note.isNotEmpty) notes[id] = TextEditingController(text: note);
        }
      }
      if (widget.initialItemId != null && (quantities[widget.initialItemId!] ?? 0) == 0) {
        quantities[widget.initialItemId!] = 1;
      }
      setState(() {
        items = loaded;
        allItems = catalog;
        loading = false;
      });
    } catch (error) {
      if (mounted) {
        setState(() => loading = false);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(error.toString().replaceFirst('Exception: ', ''))),
        );
      }
    }
  }

  @override
  void dispose() {
    for (final controller in notes.values) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> submit() async {
    final selected = allItems.where((raw) {
      final id = (raw as Map)['id'].toString();
      return (quantities[id] ?? 0) > 0;
    }).map((raw) {
      final item = Map<String, dynamic>.from(raw as Map);
      final id = item['id'].toString();
      final note = notes[id]?.text.trim() ?? '';
      return <String, dynamic>{
        'catalogItemId': id,
        'quantity': quantities[id],
        if (note.isNotEmpty) 'note': note,
      };
    }).toList();
    if (selected.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('请至少选择一道想吃的菜')));
      return;
    }
    setState(() => submitting = true);
    try {
      await widget.api.submitDirectSelection(selected);
      widget.onSubmitted?.call();
      if (!mounted) return;
      showDialog<void>(
        context: context,
        builder: (_) => AlertDialog(
          title: const Text('已提交给我'),
          content: const Text('我会按照大家的选择准备菜品。需要调整时可以再次进入修改。'),
          actions: [
            TextButton(onPressed: () { Navigator.pop(context); Navigator.pop(context); }, child: const Text('完成')),
          ],
        ),
      );
    } catch (error) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString().replaceFirst('Exception: ', ''))));
    } finally {
      if (mounted) setState(() => submitting = false);
    }
  }

  List<Map<String, dynamic>> get selectedItems => allItems
      .map((raw) => Map<String, dynamic>.from(raw as Map))
      .where((item) => (quantities[item['id'].toString()] ?? 0) > 0)
      .toList();

  void showItemDetails(Map<String, dynamic> item) {
    final tags = (item['tags'] as List<dynamic>? ?? [])
        .map((tag) => '#${tag.toString()}')
        .join('  ');
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      backgroundColor: const Color(0xfff5fbe9),
      builder: (_) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 4, 20, 28),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                item['name'].toString(),
                style: const TextStyle(fontSize: 23, fontWeight: FontWeight.w800, color: Color(0xff243a26)),
              ),
              const SizedBox(height: 10),
              Text(item['description'].toString(), style: const TextStyle(color: Color(0xff587052), fontSize: 15)),
              if (tags.isNotEmpty) ...[
                const SizedBox(height: 14),
                Text(tags, style: const TextStyle(color: Color(0xff76a33d), fontWeight: FontWeight.w600)),
              ],
              const SizedBox(height: 20),
              const Text('点击右侧加号加入本次选择。', style: TextStyle(color: Color(0xff7b8978))),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSelectionBar() {
    final selected = selectedItems;
    final totalQuantity = selected.fold<int>(
      0,
      (total, item) => total + (quantities[item['id'].toString()] ?? 0),
    );
    return Material(
      color: Colors.white,
      elevation: 10,
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    selected.isEmpty
                        ? '还没有选择菜品'
                        : '已选 ${selected.length} 道菜 · 共 $totalQuantity 份',
                    style: const TextStyle(
                      color: Color(0xff243a26),
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  if (selected.isNotEmpty)
                    TextButton(
                      onPressed: submitting ? null : submit,
                      child: Text(submitting ? '提交中...' : '统一提交'),
                    ),
                ],
              ),
              SizedBox(
                height: 30,
                child: selected.isEmpty
                    ? const Text(
                        '点击菜品右侧的加号，最后一次性提交给我',
                        style: TextStyle(color: Color(0xff7b8978)),
                      )
                    : ListView.separated(
                        scrollDirection: Axis.horizontal,
                        itemCount: selected.length,
                        separatorBuilder: (_, _) => const SizedBox(width: 8),
                        itemBuilder: (_, index) {
                          final item = selected[index];
                          final quantity = quantities[item['id'].toString()] ?? 0;
                          return Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                            decoration: BoxDecoration(
                              color: const Color(0xffeef8dc),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Text(
                              '${item['name']} ×$quantity',
                              style: const TextStyle(
                                color: Color(0xff587052),
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          );
                        },
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: const Color(0xfff5fbe9),
    appBar: AppBar(title: Text(widget.title), backgroundColor: Colors.transparent, elevation: 0),
    bottomNavigationBar: loading ? null : _buildSelectionBar(),
    body: loading
        ? const KitchenLoading(message: '正在准备可选菜品')
        : ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: [
              const Text('选好后直接提交给我，不需要创建房间。', style: TextStyle(color: Color(0xff587052))),
              const SizedBox(height: 14),
              ...items.map((raw) {
                final item = Map<String, dynamic>.from(raw as Map);
                final id = item['id'].toString();
                final quantity = quantities[id] ?? 0;
                final controller = notes.putIfAbsent(id, TextEditingController.new);
                return Card(
                  margin: const EdgeInsets.only(bottom: 12),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(children: [
                          Expanded(
                            child: InkWell(
                              onTap: () => showItemDetails(item),
                              borderRadius: BorderRadius.circular(10),
                              child: Padding(
                                padding: const EdgeInsets.symmetric(vertical: 4),
                                child: Text(item['name'].toString(), style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                              ),
                            ),
                          ),
                          IconButton(onPressed: quantity > 0 ? () => setState(() => quantities[id] = quantity - 1) : null, icon: const Icon(Icons.remove_circle_outline)),
                          Text('$quantity', style: const TextStyle(fontWeight: FontWeight.w800)),
                          IconButton(onPressed: () => setState(() => quantities[id] = quantity + 1), icon: const Icon(Icons.add_circle_outline)),
                        ]),
                        InkWell(
                          onTap: () => showItemDetails(item),
                          child: Padding(
                            padding: const EdgeInsets.only(top: 2, bottom: 2),
                            child: Text(item['description'].toString(), style: const TextStyle(color: Color(0xff7b8978))),
                          ),
                        ),
                        if (quantity > 0) ...[
                          const SizedBox(height: 8),
                          TextField(controller: controller, decoration: const InputDecoration(labelText: '口味或备注（可选）', isDense: true)),
                        ],
                      ],
                    ),
                  ),
                );
              }),
              const SizedBox(height: 90),
            ],
          ),
  );
}

class CatalogItemsPage extends StatefulWidget {
  const CatalogItemsPage({
    super.key,
    required this.api,
    required this.category,
  });
  final ApiClient api;
  final Map<String, dynamic> category;
  @override
  State<CatalogItemsPage> createState() => _CatalogItemsPageState();
}

class _CatalogItemsPageState extends State<CatalogItemsPage> {
  List<dynamic> items = [];
  bool loading = true;
  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    try {
      final result = await widget.api.getCatalogItems(
        categoryId: widget.category['id'].toString(),
      );
      if (mounted) {
        setState(() {
          items = result;
          loading = false;
        });
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(error.toString())));
      }
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: const Color(0xfff5fbe9),
    appBar: AppBar(
      title: Text(widget.category['name'].toString()),
      backgroundColor: Colors.transparent,
      elevation: 0,
    ),
    body: loading
        ? const KitchenLoading(message: '正在加载分类菜品')
        : ListView(
            padding: const EdgeInsets.all(20),
            children: [
              Text(
                widget.category['description'].toString(),
                style: const TextStyle(color: Color(0xff6d7e6a)),
              ),
              const SizedBox(height: 20),
              FilledButton.icon(
                onPressed: items.isEmpty
                    ? null
                    : () => Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (_) => SelectionPage(
                              api: widget.api,
                              items: items,
                              title: '选择${widget.category['name']}',
                            ),
                          ),
                        ),
                icon: const Icon(Icons.checklist),
                label: const Text('选择这些菜'),
              ),
              const SizedBox(height: 16),
              ...items.map(
                (item) => _FeaturedItem(
                  item: Map<String, dynamic>.from(item as Map),
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => SelectionPage(
                        api: widget.api,
                        items: items,
                        title: '选择${widget.category['name']}',
                        initialItemId: item['id'].toString(),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
  );
}

class _CategoryCard extends StatelessWidget {
  const _CategoryCard({
    required this.category,
    required this.onTap,
    this.large = false,
  });
  final Map<String, dynamic> category;
  final VoidCallback onTap;
  final bool large;
  @override
  Widget build(BuildContext context) {
    final accent = _parseColor(category['accent']?.toString());
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(24),
      child: Container(
        width: large ? double.infinity : 112,
        padding: const EdgeInsets.all(15),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(24),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Container(
              width: large ? 52 : 42,
              height: large ? 52 : 42,
              decoration: BoxDecoration(
                color: accent.withAlpha(42),
                shape: BoxShape.circle,
              ),
              child: Icon(
                _categoryIcon(category['icon']?.toString()),
                color: accent,
                size: large ? 28 : 23,
              ),
            ),
            Text(
              category['name'].toString(),
              style: TextStyle(
                fontSize: large ? 19 : 16,
                fontWeight: FontWeight.w800,
                color: const Color(0xff243a26),
              ),
            ),
            Text(
              category['description'].toString(),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 11, color: Color(0xff80907b)),
            ),
          ],
        ),
      ),
    );
  }
}

class _FeaturedItem extends StatelessWidget {
  const _FeaturedItem({required this.item, this.onTap});
  final Map<String, dynamic> item;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    borderRadius: BorderRadius.circular(20),
    child: Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20)),
      child: Row(
      children: [
        Container(
          width: 66,
          height: 66,
          decoration: BoxDecoration(
            color: const Color(0xffeef8dc),
            borderRadius: BorderRadius.circular(16),
          ),
          child: const Icon(
            Icons.restaurant,
            color: Color(0xff85b84b),
            size: 30,
          ),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                item['name'].toString(),
                style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w800,
                  color: Color(0xff243a26),
                ),
              ),
              const SizedBox(height: 4),
              Text(
                item['description'].toString(),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(color: Color(0xff7b8978)),
              ),
              const SizedBox(height: 7),
              Wrap(
                spacing: 6,
                children: (item['tags'] as List<dynamic>? ?? [])
                    .take(2)
                    .map(
                      (tag) => Text(
                        '#$tag',
                        style: const TextStyle(
                          fontSize: 11,
                          color: Color(0xff76a33d),
                        ),
                      ),
                    )
                    .toList(),
              ),
            ],
          ),
        ),
        const Icon(Icons.chevron_right, color: Color(0xff9baa92)),
      ],
      ),
    ),
  );
}

class _ProfileTile extends StatelessWidget {
  const _ProfileTile({required this.icon, required this.label});
  final IconData icon;
  final String label;
  @override
  Widget build(BuildContext context) => Container(
    margin: const EdgeInsets.only(bottom: 10),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(18),
    ),
    child: ListTile(
      leading: Icon(icon, color: const Color(0xff79a940)),
      title: Text(label, style: const TextStyle(fontWeight: FontWeight.w600)),
      trailing: const Icon(Icons.chevron_right),
    ),
  );
}

Color _parseColor(String? value) {
  final hex = value?.replaceFirst('#', '') ?? '90c940';
  return Color(int.parse('ff$hex', radix: 16));
}

IconData _categoryIcon(String? value) {
  switch (value) {
    case 'wb_sunny':
      return Icons.wb_sunny_outlined;
    case 'lunch_dining':
      return Icons.lunch_dining;
    case 'dinner_dining':
      return Icons.dinner_dining;
    case 'tapas':
      return Icons.tapas;
    case 'cake':
      return Icons.cake_outlined;
    case 'local_cafe':
      return Icons.local_cafe_outlined;
    default:
      return Icons.restaurant_menu;
  }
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
      showMessage('选择已提交给我');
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
              decoration: const InputDecoration(labelText: '我会做的菜'),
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
          title: const Text('家人朋友的选择'),
          content: SizedBox(
            width: double.maxFinite,
            child: items.isEmpty
                ? const Text('还没有人选择菜品')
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
      showMessage('选择已关闭');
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
        title: Text(room['name']?.toString() ?? '菜谱分享'),
        actions: [
          IconButton(
            onPressed: showSummary,
            tooltip: '查看选择汇总',
            icon: const Icon(Icons.summarize),
          ),
          IconButton(
            onPressed: isOpen ? closeRoom : null,
            tooltip: '关闭选择',
            icon: const Icon(Icons.lock_outline),
          ),
        ],
      ),
      body: loading
          ? const KitchenLoading(message: '正在加载我的菜谱')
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
                  const Text(
                    '选择你想让我做的菜，提交后我会按大家的选择准备。',
                    style: TextStyle(color: Color(0xff587052)),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        '可选菜品',
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                    ],
                  ),
                  if (menu.isEmpty)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 30),
                      child: Text(
                        '暂时没有可选菜品，请联系分享发起人。',
                        textAlign: TextAlign.center,
                      ),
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
                    label: const Text('提交我的选择'),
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
