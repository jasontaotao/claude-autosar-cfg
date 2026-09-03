# DBC 完整导入设计（DBC Full Import）

**日期**：2026-09-03  
**状态**：Draft（待用户评审）  
**受众**：实施者。本文档是后续 implementation plan 的 normative 来源；与既有代码冲突时，先按本文档评审确认。

**术语约定**：**必须**=MUST，**不得**=MUST NOT，**可**=MAY。未标注这些词的内容是说明性文字。

---

## 1. 背景、目标与边界

### 1.1 现状问题

当前 DBC→Com Stack 导入的核心链路是：

```text
DBC 摘要
  → dbcToComStack()
  → Com / CanIf / PduR add-child PatchStep[]
  → 直接应用并写文件
```

它只完成“容器实例骨架导入”，存在以下问题：

1. 不生成 `CAN ID`、`DLC`、`CanIdType` 等确定性字段。
2. 不生成 ComSignal 的 startBit、length、endianness、factor、offset、min/max 等字段。
3. 不补齐 PduR source / destination 引用。
4. `CanIfTxPduType`、`CanIfTxPduUserTxConfirmationUL`、`CanIfRxPduUserRxIndicationUL` 等字段实际来自 BSWMD 默认值或空占位符，而不是 DBC 或用户策略。
5. 导入预览粒度是容器级，用户看不到字段将如何生成。
6. 没有三方合并与 provenance，重复导入时无法安全处理本地修改。
7. Mapping 规则分散在 `dbcToComStack.ts`，难以适配不同厂商 BSWMD。

### 1.2 目标

1. 引入与 ODX `DIM` 类似的 DBC 中间模型 `DBM`。
2. 所有 ECUC 容器和参数生成必须基于 BSWMD definition index，禁止直接写无锚点的 definition-ref。
3. 引入 Mapping Profile，将“DBC 事实 → 业务字段 → 厂商 BSWMD 参数”三层解耦。
4. 确定性字段自动映射；非确定性字段使用 Profile 默认策略，并在预览中显式标注来源。
5. 导入预览展示容器级决策和字段级 diff。
6. 引入三方合并、决策模型与 provenance，支持安全重复导入。
7. 原地升级现有 `DbcImportWizard`，不新增平行入口。

### 1.3 非目标

- 不支持 LIN、FlexRay、Ethernet DBC/ARXML 场景；本设计仅覆盖 CAN。
- 不做 DBC→ARXML 的反向导出。
- 不解析完整 AUTOSAR ECU Extract 或系统描述文件。
- 不在本 spec 内定义具体厂商私有 BSWMD 的全部 Profile；只定义 Profile schema 和内置 R22 默认 Profile。
- 不承诺把 DBC 内所有可扩展 attribute 都导入；只导入 Profile 显式声明的 attribute。

---

## 2. 总体架构

```text
DBC 文件
  │
  ▼
① 解析层 src/core/dbc/
   dbmDocument.ts       DBC 文档包装、attribute 提取、ID/名称索引
   dbmBuilder.ts        构建 DBM + warnings
   │
   ▼
② 中间模型 src/core/dbc/dbm.ts
   DBM：nodes / messages / signals / attributes / warnings
   │
   ▼
③ BSWMD 索引 src/core/dbc/bswmdDefIndex.ts
   Com / CanIf / PduR definition 路径索引
   │
   ▼
④ Mapping Profile src/core/dbc/profile/
   DBC 字段 → ECUC 参数的映射与策略
   │
   ▼
⑤ 映射器 src/core/dbc/mappers/
   comMapper.ts
   canIfMapper.ts
   pduRMapper.ts
   mapDbmToEcuc.ts
   │
   ▼
⑥ 三方合并与导入
   threeWayMerge.ts
   preview / commit handlers
   │
   ▼
⑦ DbcImportWizard
   targetNode / Profile / 字段级预览 / 决策 / commit
```

### 2.1 架构约束

- 解析、DBM 构建、BSWMD 索引、Mapping Profile 消费、Mapper、三方合并都必须是纯函数，**不得**包含 Node IO。
- 文件 IO、manifest 读写、provenance 写入、原子提交只能位于 `src/main/ipc/`。
- 所有新增 warning code 必须来自本 spec §11 的 closed set。
- 所有新 IPC 契约必须是 additive。
- 既有 `dbc:importComStack` IPC 在迁移完成前保持兼容；迁移完成后可标记 deprecated，但不得在本 spec 内删除。
- 对同一输入，preview 输出必须 deterministic。
- 正式导入不得生成没有 BSWMD definitionRef 的参数；诊断抽取类 staging 输出不属于本设计。

---

## 3. DBM：DBC 中间模型

新建 `src/core/dbc/dbm.ts`。

DBM 是业务事实模型，不包含任何具体 ECUC 参数名。

### 3.1 类型定义

```typescript
export interface Dbm {
  readonly meta: DbmMeta;
  readonly nodes: readonly DbmNode[];
  readonly messages: readonly DbmMessage[];
  readonly signals: readonly DbmSignal[];
  readonly warnings: readonly DbmWarning[];
}

export interface DbmMeta {
  readonly sourcePath: string;
  readonly dbcVersion?: string;
  readonly protocol: 'CAN' | 'CAN_FD_UNKNOWN' | 'UNKNOWN';
  readonly sourceHash: string;
}

export interface DbmNode {
  readonly name: string;
  readonly comments: Readonly<Record<string, string>>;
}

export interface DbmMessage {
  readonly key: string; // 稳定 key：legalized shortName，冲突时后缀 _N
  readonly shortName: string; // 原始 message name，未合法化
  readonly messageId: number; // 去掉 extended flag 后的 CAN ID
  readonly isExtended: boolean;
  readonly dlc: number;
  readonly transmitter?: string;
  readonly receivers: readonly string[];
  readonly attributes: Readonly<Record<string, DbmAttributeValue>>;
  readonly comments: Readonly<Record<string, string>>;
}

export interface DbmSignal {
  readonly key: string; // 稳定 key：messageKey + signalName
  readonly messageKey: string;
  readonly shortName: string;
  readonly startBit: number;
  readonly length: number;
  readonly byteOrder: 'little-endian' | 'big-endian';
  readonly valueType: 'signed' | 'unsigned' | 'float' | 'double';
  readonly factor: number;
  readonly offset: number;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly unit?: string;
  readonly receivers: readonly string[];
  readonly attributes: Readonly<Record<string, DbmAttributeValue>>;
  readonly valueTable?: readonly DbmValueTableEntry[];
}

export type DbmAttributeValue = string | number | boolean;

export interface DbmValueTableEntry {
  readonly value: number;
  readonly label: string;
}

export interface DbmWarning {
  readonly code: DbcWarningCode;
  readonly elementRef: string;
  readonly message: string;
}
```

### 3.2 key 与 shortName 规则

- `shortName` 保留 DBC 原始名称，用于溯源与展示。
- `key` 必须经过 AUTOSAR short-name legalization。
- message key 重复时按文档顺序追加 `_1`、`_2`。
- signal key 重复时在所属 message scope 内追加 `_1`、`_2`。
- key 生成规则必须与 ECUC 生成时使用的 instance shortName 保持一致。

### 3.3 DBC attribute 解析

DBM 至少要保留以下 attribute 的原始值：

- `GenMsgCycleTime`
- `GenMsgSendType`
- `GenSigInactiveValue`
- 其他 BA* / VAL* 定义的 attribute 可保留在 `attributes` 中

DBM 不得在解析层解释 attribute 的语义；解释由 Mapping Profile 完成。

---

## 4. BSWMD Definition Index

新建 `src/core/dbc/bswmdDefIndex.ts`，或复用并抽象 ODX 的 `BswmdDefIndex`。

### 4.1 索引结构

```typescript
export interface ModuleBswmdDefIndex {
  readonly moduleShortName: 'Com' | 'CanIf' | 'PduR';
  readonly containerPath: ReadonlyMap<string, string>;
  readonly paramPath: ReadonlyMap<string, string>;
  readonly refPath: ReadonlyMap<string, string>;
  readonly paramDef: ReadonlyMap<string, ParamDef>;
  readonly referenceDef: ReadonlyMap<string, ReferenceDef>;
}

export type DbcBswmdDefIndex = Readonly<Record<'Com' | 'CanIf' | 'PduR', ModuleBswmdDefIndex>>;
```

### 4.2 索引 key

key 使用模块内 spine path，例如：

```text
Com/ComConfig/ComIPdu
Com/ComConfig/ComIPdu/ComSignal/ComBitPosition
CanIf/CanIfInitCfg/CanIfTxPduCfgs/CanIfTxPduCfg/CanIfTxPduCanId
PduR/PduRRoutingPaths/PduRRoutingPath/PduRSrcPduRef
```

实际 key **不得**包含硬编码 module root 前缀；必须基于真实 BSWMD path 计算。

### 4.3 校验规则

Mapper 生成参数前必须检查：

1. container definition 存在。
2. parameter / reference definition 存在。
3. 参数类型匹配。
4. 枚举值必须命中 BSWMD literal。
5. reference 的 destKind 可解析。

任一校验失败时：

- 正式导入不得写入该项。
- 生成对应 warning。
- 该字段在预览中显示为 `Unmapped` 或 `Error`。

---

## 5. Mapping Profile

### 5.1 Profile 目标

Mapping Profile 是“项目/厂商适配层”，用于隔离 DBC 字段、策略与厂商 BSWMD 差异。

Profile **不得**包含用户本地 ECUC value；只描述映射规则。

### 5.2 Profile schema

```typescript
export interface DbcImportProfile {
  readonly schemaVersion: 1;
  readonly profileId: string;
  readonly displayName: string;
  readonly modules: {
    readonly Com: ComProfile;
    readonly CanIf: CanIfProfile;
    readonly PduR: PduRProfile;
  };
}

export interface CommonMappingRule {
  readonly containerKey: string;
  readonly definitionKey: string;
  readonly source: 'dbc' | 'policy' | 'derived';
  readonly paramKey?: string;
  readonly referenceKey?: string;
  readonly enumMap?: Readonly<Record<string, string>>;
  readonly valueTransform?:
    | 'identity'
    | 'canId'
    | 'dlc'
    | 'byteSize'
    | 'signedType'
    | 'unsignedType'
    | 'endianness';
  readonly fallback?: DbmAttributeValue;
  readonly required: boolean;
}

export interface PduIdPolicy {
  readonly scope: 'perDirection' | 'global';
  readonly txBase: number;
  readonly rxBase: number;
  readonly step: number;
  readonly order: 'document-order' | 'shortName-order';
}

export interface UpperLayerNamingPolicy {
  readonly enabled: boolean;
  readonly txTemplate?: string; // 例如 "{module}_{pdu}_TxConfirmation"
  readonly rxTemplate?: string; // 例如 "{module}_{pdu}_RxIndication"
}

export interface CanIfProfile {
  readonly txPduContainerKeys: readonly string[];
  readonly rxPduContainerKeys: readonly string[];
  readonly parameters: readonly CommonMappingRule[];
  readonly pduIdPolicy: PduIdPolicy;
  readonly upperLayerNaming: UpperLayerNamingPolicy;
}

export interface ComProfile {
  readonly ipduContainerKeys: readonly string[];
  readonly signalContainerKeys: readonly string[];
  readonly parameters: readonly CommonMappingRule[];
}

export interface PduRProfile {
  readonly routingPathContainerKeys: readonly string[];
  readonly parameters: readonly CommonMappingRule[];
  readonly sourceReferenceKey?: string;
  readonly destinationReferenceKey?: string;
}
```

### 5.3 内置 Profile

必须提供至少一个内置 Profile：

```text
profileId: autosar-r22-can
displayName: AUTOSAR R22 CAN Default
```

该 Profile 的目标 BSWMD 是 R22 EcucDefs 风格。

内置 Profile 必须覆盖：

- Com / CanIf / PduR 的容器路径。
- 本 spec §7 定义的确定性字段。
- PduId 编号策略。
- PduType fallback。
- UL 命名模板，但默认可以 `enabled: false`。

### 5.4 Profile 存储与选择

- 内置 Profile 代码放在 `src/core/dbc/profiles/`。
- 工程级 Profile override 可放在：

```text
.autosarcfg/dbc-import-profile.json
```

- Phase 2 允许只使用内置 Profile。
- Phase 3 必须支持工程级 override。
- UI 必须显示当前使用的 `profileId`。
- Profile 解析失败必须导致 preview 硬失败，不得回退到未声明规则。

---

## 6. 目标模块与导入形态

### 6.1 目标模块

本设计覆盖：

- `Com`
- `CanIf`
- `PduR`

### 6.2 模块发现

主进程必须从 project manifest 的 `valueArxmlPaths` 中收集模块：

- 每个 module shortName 在所有 value ARXML 中最多出现一次。
- 如果同一 module 在多个文档中出现，preview 必须返回 `dbc-module-ambiguous`。
- 如果目标文档 dirty，preview 必须返回 `dbc-target-dirty`。

### 6.3 缺失模块处理

如果 `Com` / `CanIf` / `PduR` 模块不存在：

- Mapper 可以生成 incoming module。
- Commit 可新建：

```text
ecuc/Com_EcucValues.arxml
ecuc/CanIf_EcucValues.arxml
ecuc/PduR_EcucValues.arxml
```

- 新文件路径必须追加到 project manifest。
- 所有模块仍必须有可用 BSWMD。

### 6.4 导入应用方式

- 已存在模块：使用 module-level three-way merge，然后通过 `overwrite-module` patch 应用。
- 不存在模块：创建新文档。
- 文件写入必须使用现有 atomic write / rollback 机制。
- 不得直接使用旧 `add-child PatchStep[]` 作为正式导入核心路径。

---

## 7. 字段映射规则

### 7.1 来源标记

每个生成字段必须具有来源标记：

| 来源              | 含义                                             |
| ----------------- | ------------------------------------------------ |
| `Auto`            | 从 DBC 确定性推导                                |
| `Derived`         | 由多条 DBC 数据或规则推导                        |
| `Profile-default` | 来自 Profile fallback                            |
| `Unmapped`        | 没有可执行映射或 BSWMD 缺失                      |
| `Error`           | BSWMD 类型不匹配、枚举不命中、reference 无法解析 |

预览必须显示来源标记。

### 7.2 Com 映射

对每条 DBC message：

| DBC 来源                           | Com ECUC 内容                             | 来源                    |
| ---------------------------------- | ----------------------------------------- | ----------------------- |
| message key / shortName            | `ComIPdu` instance shortName              | Auto                    |
| message transmitter / receivers    | IPDU direction / Tx-Rx 分类               | Derived                 |
| `GenMsgSendType` + Profile enumMap | `ComIPduType`                             | Auto 或 Profile-default |
| Profile fallback                   | `ComIPduType`                             | Profile-default         |
| message key                        | PduR / CanIf 关联 source / dest reference | Derived                 |

对每条 signal：

| DBC 来源                             | Com ECUC 内容                  | 来源                    |
| ------------------------------------ | ------------------------------ | ----------------------- |
| signal key / shortName               | `ComSignal` instance shortName | Auto                    |
| `startBit`                           | bit position 参数              | Auto                    |
| `length`                             | bit size / byte size 参数      | Auto                    |
| `byteOrder`                          | endianness 枚举                | Auto                    |
| `valueType`                          | signal type 枚举               | Auto                    |
| `factor`                             | factor 参数                    | Auto                    |
| `offset`                             | offset 参数                    | Auto                    |
| `minimum`                            | min 参数                       | Auto                    |
| `maximum`                            | max 参数                       | Auto                    |
| `initialValue` 或 factor/offset 推导 | init value                     | Auto 或 Profile-default |
| `GenSigInactiveValue`                | invalid value                  | Auto 或 Unmapped        |

信号默认生成在其所属 `ComIPdu` 下；如果 BSWMD 布局是 direct signal，则按 Profile 声明放置。

### 7.3 CanIf 映射

Tx / Rx 判定：

```text
if message.transmitter === selectedTargetNode:
  generate CanIfTxPduCfg
else:
  generate CanIfRxPduCfg
```

`selectedTargetNode` 必须是 DBC node，**不得**使用 EcuC ECU instance 名称替代。

对每条 message：

| DBC 来源                           | CanIf ECUC 内容                           | 来源                        |
| ---------------------------------- | ----------------------------------------- | --------------------------- |
| message key / shortName            | Tx/Rx PDU instance shortName              | Auto                        |
| `messageId`                        | CAN ID 参数                               | Auto                        |
| `isExtended`                       | `EXTENDED_CAN`                            | Auto                        |
| `!isExtended`                      | `STANDARD_CAN`                            | Auto                        |
| `dlc`                              | DLC / byte length 参数                    | Auto                        |
| direction                          | Tx PDU or Rx PDU container                | Derived                     |
| PduId policy                       | Tx/Rx PduId                               | Profile-default             |
| `GenMsgSendType` + Profile enumMap | `CanIfTxPduType`                          | Auto 或 Profile-default     |
| UL naming policy                   | UserTxConfirmationUL / UserRxIndicationUL | Profile-default 或 Unmapped |

规则：

- 只有 BSWMD 中实际存在对应参数时才生成。
- HRH / HTH、software filtering 等没有可靠 DBC 来源的字段默认不猜，显示 `Unmapped`，除非 Profile 显式声明 fallback。
- CAN FD 相关字段必须由 Profile 显式声明；内置 R22 CAN Profile 不得擅自启用。

### 7.4 PduId 编号规则

默认策略：

```text
scope = perDirection
txBase = 0x0000
rxBase = 0x1000
step = 1
order = document-order
```

规则：

- Tx 和 Rx 分别独立编号。
- 编号顺序 deterministic。
- 编号冲突必须报 `dbc-pdu-id-conflict`。
- 用户可在 UI 中覆盖 base / step / order；覆盖值必须写入 preview request 并参与 preview hash。

### 7.5 UL 命名规则

UL 字段只在 Profile 声明 `enabled: true` 时生成。

模板占位符：

- `{module}`：`CanIf` 或工程配置的模块前缀。
- `{pdu}`：legalized PDU shortName。

模板生成结果还必须经过 short-name legalization。  
如果模板未启用，UL 字段显示 `Unmapped`。

### 7.6 PduR 映射

每条 DBC message 生成一个 `PduRRoutingPath`。

必须尽量补齐：

- Source PDU reference。
- Destination PDU reference。
- 如果 BSWMD 将 destination 建模为 sub-container，则生成对应 sub-container。
- Reference path 必须能解析到本项目内已生成的 Com / CanIf / PduR 实例或 PDU 定义。

解析失败时：

- 不写该 reference。
- 生成 `dbc-reference-missing`。
- 预览显示 `Error`。

---

## 8. 导入预览模型

### 8.1 Preview row

预览仍以 container 为决策单位，但每行必须携带字段级 diff。

```typescript
export type DbcImportDecision = 'import' | 'keep-local' | 'delete';

export type DbcImportCategory =
  | 'added'
  | 'updated'
  | 'locally-modified'
  | 'conflict'
  | 'converged'
  | 'removed-in-dbc';

export interface DbcImportFieldDiff {
  readonly moduleName: 'Com' | 'CanIf' | 'PduR';
  readonly containerPath: string;
  readonly paramKey: string;
  readonly local?: string | number | boolean;
  readonly incoming?: string | number | boolean;
  readonly source: 'Auto' | 'Derived' | 'Profile-default' | 'Unmapped' | 'Error';
  readonly warningCodes?: readonly DbcWarningCode[];
}

export interface DbcImportRow {
  readonly module: 'Com' | 'CanIf' | 'PduR';
  readonly path: string;
  readonly shortName: string;
  readonly category: DbcImportCategory;
  readonly defaultDecision: DbcImportDecision;
  readonly conflictDetail?: {
    readonly localHash: string;
    readonly incomingHash: string;
  };
  readonly fieldDiffs: readonly DbcImportFieldDiff[];
}
```

### 8.2 默认决策

| Category           | 默认决策     |
| ------------------ | ------------ |
| `added`            | `import`     |
| `updated`          | `import`     |
| `locally-modified` | `keep-local` |
| `conflict`         | `keep-local` |
| `converged`        | `import`     |
| `removed-in-dbc`   | `keep-local` |

### 8.3 Preview hash

Preview hash 必须覆盖：

- DBM content hash。
- selected target node。
- selected Profile 内容 hash。
- PduId policy override。
- UL naming policy override。
- 全部 preview rows。
- 当前目标模块状态。

Commit 时必须重算 preview hash；不一致时返回 `dbc-commit-mismatch`。

---

## 9. 三方合并与 provenance

### 9.1 三方合并

复用 ODX-D 的三方合并思想，但 module union 扩展为：

```text
Dcm | Dem | Com | CanIf | PduR
```

合并输入：

- base：上次导入后记录的 container hash。
- current：当前 workspace container hash。
- incoming：本次 DBM mapper 生成的 container hash。
- decisions：用户逐条决策。

合并语义：

- incoming 新增 → 默认加入。
- incoming 更新且 local 未改 → 默认更新。
- local 修改且 incoming 未变 → 保留 local。
- local 修改且 incoming 也变 → conflict，默认 keep-local。
- base 有但 incoming 没有 → `removed-in-dbc`，默认保留 local。
- 用户选择 `delete` 才删除。

### 9.2 Provenance manifest

新增：

```text
.autosarcfg/dbc-import-manifest.json
```

```typescript
export interface DbcProvenanceManifest {
  readonly version: 1;
  readonly sources: readonly DbcProvenanceSource[];
}

export interface DbcProvenanceSource {
  readonly sourceId: string; // sourceFile + sourceHash + targetNode + profileId 的稳定 hash
  readonly sourceFile: string;
  readonly sourceHash: string;
  readonly targetNode: string;
  readonly profileId: string;
  readonly importedAt: string;
  readonly entries: readonly DbcProvenanceEntry[];
}

export interface DbcProvenanceEntry {
  readonly module: 'Com' | 'CanIf' | 'PduR';
  readonly containerPath: string;
  readonly contentHash: string;
}
```

规则：

- provenance 只记录成功 commit 的容器。
- 同一 container 的 provenance owner 唯一。
- 如果另一个 DBC source 尝试导入同一 container，且该 container 已属于其他 source，则归类为 `conflict`。
- provenance 文件必须与 ECUC 文件在同一事务边界内写入；失败必须回滚。

---

## 10. IPC 与 UI

### 10.1 新 IPC 契约

新增 additive IPC：

```text
dbc:fullImportPreview
dbc:fullImportCommit
```

请求至少包含：

```typescript
export interface DbcFullImportPreviewRequest {
  readonly dbcPath: string;
  readonly targetNode: string;
  readonly profileId: string;
  readonly pduIdPolicy?: Partial<PduIdPolicy>;
  readonly upperLayerNaming?: Partial<UpperLayerNamingPolicy>;
}

export interface DbcFullImportCommitRequest extends DbcFullImportPreviewRequest {
  readonly previewHash: string;
  readonly decisions: readonly {
    readonly module: 'Com' | 'CanIf' | 'PduR';
    readonly path: string;
    readonly decision: DbcImportDecision;
  }[];
}
```

旧 `dbc:importComStack` 保持不动。

### 10.2 Wizard 流程

升级现有 `DbcImportWizard`：

1. **Source & Target**
   - 选择 / 显示 DBC 文件。
   - 选择 target node。
   - 显示 DBC node 列表，禁止使用非 DBC node。
2. **Mapping Policy**
   - 显示当前 Profile。
   - 配置 PduId base / step / order。
   - 配置是否启用 UL 模板。
3. **Preview & Decisions**
   - 按 Com / CanIf / PduR 分组。
   - 显示 category、container path、shortName。
   - 展开 row 显示字段级 diff。
   - 显示 Auto / Derived / Profile-default / Unmapped / Error。
4. **Apply**
   - commit 时显示 busy 状态。
   - commit 期间禁止关闭向导。
   - 成功后触发项目 reload。

### 10.3 Warning 呈现

Warning 必须按 code 分组显示：

- localized label。
- count。
- 可展开 elementRef / message。

Warnings 区域必须支持滚动，不得因为内容过长导致 commit 按钮不可见。

---

## 11. Warning closed set

新增 `DbcWarningCode`：

```text
dbc-duplicate-message-name
dbc-duplicate-signal-name
dbc-invalid-can-id
dbc-invalid-dlc
dbc-message-missing-transmitter
dbc-unsupported-byte-order
dbc-unsupported-value-type
dbc-attribute-unavailable
dbc-bswmd-def-missing
dbc-param-type-mismatch
dbc-enum-unmapped
dbc-reference-missing
dbc-policy-default-used
dbc-policy-unmapped
dbc-pdu-id-conflict
dbc-short-name-legalized
```

所有 UI 文案必须补齐 `zh-CN` 与 `en`。

---

## 12. Hard error closed set

| kind                      | 触发条件                                       |
| ------------------------- | ---------------------------------------------- |
| `dbc-malformed`           | DBC 解析失败                                   |
| `dbc-too-large`           | DBC 超过大小上限                               |
| `dbc-no-messages`         | DBC 没有 message                               |
| `dbc-target-node-invalid` | targetNode 不是 DBC node                       |
| `dbc-profile-not-found`   | Profile 不存在或 schema 不合法                 |
| `dbc-bswmd-not-loaded`    | Com / CanIf / PduR BSWMD 缺失或 spine key 缺失 |
| `dbc-module-ambiguous`    | 同一 module 出现在多个 value ARXML             |
| `dbc-target-dirty`        | 目标文档有未保存修改                           |
| `dbc-commit-mismatch`     | commit 重算 preview hash 与请求不一致          |
| `write-failed`            | 原子写入失败；必须带 `rolledBack`              |

---

## 13. 测试与验收

### 13.1 单元测试

必须覆盖：

- DBM 构建：
  - message / signal / node。
  - extended ID。
  - attribute。
  - duplicate key。
  - malformed input。
- BSWMD index：
  - container / parameter / reference 解析。
  - type mismatch。
  - enum miss。
- Mapper：
  - Com deterministic fields。
  - CanIf deterministic fields。
  - Tx/Rx dispatch。
  - PduId policy。
  - UL policy。
  - PduR source/dest reference。
- Three-way merge：
  - added / updated / locally-modified / conflict / converged / removed-in-dbc。
- Provenance：
  - source id 稳定性。
  - malformed manifest 容错。
  - rollback。

### 13.2 IPC 测试

必须覆盖：

- preview 不会写文件。
- target node invalid。
- BSWMD 缺失。
- module ambiguous。
- dirty target。
- preview hash mismatch。
- commit 成功、失败回滚。
- manifest 更新与 provenance 更新。

### 13.3 UI 测试

必须覆盖：

- wizard 步骤流转。
- warning 分组和滚动。
- field diff 展示。
- busy 状态禁止关闭。
- commit 后 reload。

### 13.4 验收命令

每个任务提交前至少运行：

```powershell
node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
node node_modules/typescript/bin/tsc --noEmit -p tsconfig.web.json
node node_modules/vitest/vitest.mjs run <targeted-tests> --reporter=dot
.\node_modules\.bin\prettier.cmd --write <changed files>
```

阶段完成前运行完整 Vitest。

---

## 14. 实施阶段

### Phase 1：DBM 与 BSWMD 基础

- 新增 DBM 模型与 builder。
- 扩展 DBC parser 保留 attribute。
- 新增 Com / CanIf / PduR BSWMD index。
- 不改变现有导入行为。

### Phase 2：字段级 Mapper

- 新增 Com / CanIf / PduR mapper。
- 生成确定性字段。
- 引入 warning closed set。
- PduR source/dest reference 生成。
- 新增 preview IPC，但 UI 可先显示简化结果。

### Phase 3：Mapping Profile

- 实现 Profile schema。
- 内置 R22 Profile。
- 支持 PduId / UL policy。
- Profile 参与 preview hash。

### Phase 4：三方合并与完整 UI

- 实现三方合并。
- 实现 provenance。
- 升级 DbcImportWizard。
- 字段级 diff 与决策 UI。
- 原子 commit / rollback / reload。
- 迁移旧入口到新 IPC。

---

## 15. 明确不做

- 不在本次设计中实现 CAN FD Profile。
- 不自动猜测 HRH / HTH。
- 不自动生成无法从 DBC 或 Profile 推导的 UL 名称。
- 不允许正式导入产生无 BSWMD definitionRef 的参数。
- 不用旧的 `dbcToComStack()` 作为新导入核心路径；该函数仅在旧 IPC 兼容期间保留。
