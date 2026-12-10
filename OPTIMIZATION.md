# 待优化事项

## UIKit 客服状态与评价的服务端适配

### 当前已完成（仅访客端）

- 转人工申请后展示等待状态，不再额外发送“转人工”普通聊天消息。
- 排队与等待提示固定在输入区顶部；有人工坐席接入后自动清除等待状态。
- 专属和协同会话均可展示服务团队成员。
- 会话结束后不再自动弹出评价；用户可从结束栏主动打开评价面板。
- 评价成功后更新当前页面状态和分数；刷新后的评价结果恢复仍依赖服务端适配。

以下事项需要修改 `easemob-customer-service`，本次不调整服务端代码。

### P0：统一业务事件协议

- [ ] 所有业务消息在 `ext` 中携带 `bizType` 和 `sessionId`，避免同群多会话或重新咨询后误消费旧事件。
- [ ] 建议补充 `eventId`、`occurredAt`，用于去重、排查和事件排序。
- [ ] `TRANSFERRED` 补充完整的 `agent.id`、`nickname`、`avatar`、`role`。
- [ ] `INVITED` 补充邀请人、受邀客服头像与角色；保留现有人类可读文本作为兼容信息。
- [ ] UIKit custom 消息的 `params` 使用字符串键值；数值和布尔值先字符串化，机器字段继续放在 `ext`。

### P0：修复排队状态下发与恢复

- [ ] 入队时下发 `QUEUE_UPDATE`，携带 `sessionId` 和 `position`；当前服务端仅发送排队文本，客户端无法获得位置。
- [ ] 队列被消费或其他会话完成分配后，向剩余等待会话更新位置。
- [ ] 排队位置更新建议使用 CMD，避免频繁更新进入漫游历史；`TRANSFERRED` 后清除排队状态。
- [ ] `/open/session/start` 复用等待会话时返回 `queuePosition`，保证刷新后可以恢复。
- [ ] 转人工接口建议返回即时状态：`sessionId`、`status`、`handlerType`、`queuePosition`、`agent`，不再只返回 `void`。

### P0：补齐会话恢复数据

- [ ] `/open/session/start` 复用会话时返回当前 `agent`、`members`、`scene`、`queuePosition`。
- [ ] 协同会话需要返回受邀成员；当前仅专属场景补充团队成员。
- [ ] 若要求刷新后恢复评价结果，会话恢复响应或独立详情接口需返回评价状态、分数、标签、评论和评价时间。

### P1：增加 UIKit 可见事件消息

在 `EasemobMessageClient` 增加 custom 和 CMD 发送能力，文本消息继续用于正常聊天。

| 事件 | 推荐形式 | 用途 |
|------|----------|------|
| `QUEUE_UPDATE` | CMD | 实时更新排队位置，不进入历史 |
| `TRANSFERRED` | custom | 在时间线展示客服接入通知并支持漫游 |
| `INVITED` | custom | 展示协同客服加入通知并支持漫游 |
| `CLOSED` / `EVALUATION_REQUIRED` | custom | 展示会话结束及评价入口卡片 |
| `EVALUATED` | custom（可选） | 在历史中展示已评价结果 |

- [ ] custom `event` 建议使用稳定命名，如 `CS_TRANSFERRED`、`CS_AGENT_INVITED`、`CS_SESSION_CLOSED`、`CS_EVALUATED`。
- [ ] 新旧客户端并存时制定文本事件与 custom 事件的兼容策略，避免同一事件重复展示。
- [ ] 业务系统事件仍需由 `CsMessage` 保存时，补充对应持久化；若仅以环信漫游为历史来源，则无需重复存储。

### P1：评价接口与群生命周期

- [ ] `/open/session/evaluate` 返回完整结果：`sessionId`、`status`、`score`、`tags`、`comment`、`evaluatedAt`，不再只返回 `void`。
- [ ] 校验当前访客属于该会话，仅允许已关闭会话评价，重复评价保持幂等。
- [ ] 关闭群之前确保 `CLOSED` / `EVALUATION_REQUIRED` 消息已发送成功。
- [ ] 明确“已评价结果是否需要随消息漫游”的产品要求：
  - 不需要：保持立即解散群，评价结果通过 API 恢复。
  - 需要：推迟群解散至评价完成或超时，以便评价后补发 `EVALUATED` custom 消息。

### 验收清单

- [ ] 转人工申请、排队、坐席接入的状态连续，无重复“转人工”用户消息。
- [ ] 排队刷新后位置正确，坐席接入后排队提示消失。
- [ ] 协同客服加入后展示通知，刷新后成员列表完整。
- [ ] 关闭会话后仍可查看历史，并由用户主动完成评价。
- [ ] 重复评价不会产生重复记录，非当前会话访客不能评价。
- [ ] 旧版本客户端不会因文本事件与 custom 事件双发而重复展示。
