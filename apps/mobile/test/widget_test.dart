import 'package:flutter_test/flutter_test.dart';

import 'package:kitchen/main.dart';

void main() {
  testWidgets('shows the quick login screen', (tester) async {
    await tester.pumpWidget(const KitchenApp());

    expect(find.text('Kitchen 我的菜'), findsOneWidget);
    expect(find.text('你的昵称'), findsOneWidget);
    expect(find.text('快速进入'), findsOneWidget);
  });
}
