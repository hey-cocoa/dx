# 点单 App

面向个人和朋友聚会使用的多人协作点单 App。参与者必须安装 App，通过二维码、邀请链接或邀请码加入点单房间；项目不处理支付、金额、分账或配送。

## 当前方案

- 客户端：Flutter，iOS / Android 双端
- 登录：快速登录，首版不要求完善个人资料
- 后端：NestJS + TypeScript
- 数据：PostgreSQL + Redis
- 图片：对象存储
- 房间邀请：Universal Links / Android App Links + 延迟深度链接

## 文档

- [MVP 产品需求](docs/product-requirements.md)
- [用户流程](docs/user-flow.md)
- [技术架构](docs/architecture.md)
- [发布清单](docs/release-checklist.md)

## 项目状态

当前为需求与架构基线，尚未开始业务代码开发。后续先完成 Flutter 和 NestJS 的工程初始化，再按 MVP 需求实现。
