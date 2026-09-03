/**
 * Com mapper — deterministic DBC → Com ECUC value generation (spec §7.2 + §7.7).
 *
 * Consumes `ComMapperInput` (relevance / direction / handle ids computed by the
 * facade) and produces the incoming `Com` module: one `ComIPdu` per relevant
 * message, `ComSignal` containers per signal, and the `ComTxMode` chain for Tx
 * messages. Every generated ParamValue goes through `makeParam` so it carries a
 * BSWMD `definitionRef` (spec §4.3).
 *
 * Design source: docs/superpowers/specs/2026-09-03-dbc-full-import-design.md
 * §7.2 (Com mapping) + §7.7 (multiplex policy).
 */

import type { ArxmlContainer, ArxmlElement, ArxmlModule, ParamValue } from '../../arxml/types.js';
import type { DbmMessage, DbmSignal, DbcWarningCode } from '../dbm.js';
import type { DbcImportModule } from '../bswmdDefIndex.js';
import type { ComProfile, CommonMappingRule } from '../profile.js';
import { DEFAULT_COM_TX_MODE_ENUM_MAP } from '../profile.js';
import { comSignalType, convertComBitPosition, resolveContainerKey } from './transforms.js';
import {
  makeContainer,
  makeParam,
  type DbcMapperContext,
  type MapperFieldDiff,
  type MapperResult,
} from './types.js';

export interface ComMapperInput {
  readonly relevantMessages: readonly DbmMessage[];
  readonly signalsByMessageKey: ReadonlyMap<string, readonly DbmSignal[]>;
  readonly directionByMessageKey: ReadonlyMap<string, 'SEND' | 'RECEIVE'>;
  readonly handleIds: ReadonlyMap<string, number>;
}

/** ComTxMode chain spine keys relative to the resolved IPdu container key. */
const TX_MODE_CHAIN_KEYS = [
  'ComTxIPdu',
  'ComTxIPdu/ComTxModeTrue',
  'ComTxIPdu/ComTxModeTrue/ComTxMode',
] as const;

/**
 * 把 context 的 mutable `warnings` / `fieldDiffs` 打包成不可变 `MapperResult`。
 * 绝不把 context 本身暴露出去。
 */
function resultOf(context: DbcMapperContext, module: ArxmlModule): MapperResult<ArxmlModule> {
  return {
    value: module,
    warnings: [...context.warnings],
    fieldDiffs: [...context.fieldDiffs],
  };
}

function pushWarning(
  context: DbcMapperContext,
  code: DbcWarningCode,
  elementRef: string,
  message: string,
): void {
  context.warnings.push({ code, elementRef, message });
}

/** definitionKey 的容器部分（BSWMD spine 语义，§4.2）。 */
function containerPart(definitionKey: string): string {
  const slash = definitionKey.lastIndexOf('/');
  return slash === -1 ? definitionKey : definitionKey.slice(0, slash);
}

/**
 * 记录一条 source=Unmapped 的字段 diff（无 warning）。用于 BSWMD 未声明 /
 * 无法映射的字段（§7.2.3 物理转换参数、缺失 attribute 的声明字段等）。
 */
function recordUnmappedDiff(
  context: DbcMapperContext,
  moduleName: DbcImportModule,
  definitionKey: string,
  incoming: string | number | boolean | undefined,
): void {
  context.fieldDiffs.push({
    moduleName,
    containerPath: containerPart(definitionKey),
    paramKey: definitionKey,
    ...(incoming !== undefined && { incoming }),
    source: 'Unmapped',
  });
}

/**
 * 把 `[fromIndex, toIndex)` 区间内的字段 diff 的 containerPath 重写到实例路径。
 * makeParam 记录的 containerPath 是 definition 级路径（Task 6 约定）；本 mapper
 * 在生成每个实例容器后调用此函数，使 preview 的 diff 锚定到实例路径
 * （如 `/Com/ComConfig/ComIPdu/EngineMsg/ComSignal/Speed`）。
 */
function reconcileFieldDiffRange(
  context: DbcMapperContext,
  fromIndex: number,
  toIndex: number,
  instancePath: string,
): void {
  for (let i = fromIndex; i < toIndex; i += 1) {
    const diff = context.fieldDiffs[i];
    if (diff !== undefined) {
      context.fieldDiffs[i] = { ...diff, containerPath: instancePath };
    }
  }
}

/** key 的父级 spine key：`ComConfig/ComIPdu` → `ComConfig`；无斜杠返回 undefined。 */
function parentKeyOf(key: string): string | undefined {
  const slash = key.lastIndexOf('/');
  return slash === -1 ? undefined : key.slice(0, slash);
}

function lastSegment(key: string): string {
  const slash = key.lastIndexOf('/');
  return slash === -1 ? key : key.slice(slash + 1);
}

/** 按 definitionKey 找 Profile 规则（R22 Profile 内 definitionKey 唯一）。 */
function findRule(comProfile: ComProfile, definitionKey: string): CommonMappingRule | undefined {
  return comProfile.parameters.find((rule) => rule.definitionKey === definitionKey);
}

/** GenMsgCycleTime（DBC 毫秒）→ 秒。缺失 / 非有限 / 负数返回 undefined。 */
function computePeriodSeconds(message: DbmMessage): number | undefined {
  const cycleTime = message.attributes['GenMsgCycleTime'];
  const numeric =
    typeof cycleTime === 'number'
      ? cycleTime
      : typeof cycleTime === 'string'
        ? Number(cycleTime)
        : Number.NaN;
  if (!Number.isFinite(numeric) || numeric < 0) return undefined;
  return numeric / 1000;
}

/**
 * 构建单个 signal 的 ComSignal 容器。multiplex 策略（§7.7）在字段映射前应用；
 * 返回 undefined 表示该信号被跳过（multiplexed 且未开启 plain 导入）。
 */
function mapSignal(
  context: DbcMapperContext,
  ipduKey: string,
  signalKey: string,
  message: DbmMessage,
  signal: DbmSignal,
  comProfile: ComProfile,
): { readonly container: ArxmlContainer } | undefined {
  if (signal.multiplex.kind === 'multiplexed' || signal.multiplex.kind === 'extended-multiplexed') {
    pushWarning(
      context,
      'dbc-multiplexed-signal',
      signal.key,
      `Multiplexed signal ${signal.key} is not modeled as a multiplexed signal (AUTOSAR COM cannot express DBC dynamic multiplexing)`,
    );
    if (comProfile.importMultiplexedAsPlain !== true) return undefined;
  }

  const signalContainer = makeContainer(context, 'Com', signalKey, signal.key);
  if (signalContainer === undefined) return undefined;

  const diffStart = context.fieldDiffs.length;
  let params: Record<string, ParamValue> = {};

  const bitPosition = convertComBitPosition(signal.startBit, signal.length, signal.byteOrder);
  const bitPositionParam = makeParam(
    context,
    'Com',
    `${signalKey}/ComBitPosition`,
    bitPosition,
    'Auto',
  );
  if (bitPositionParam !== undefined) params = { ...params, ComBitPosition: bitPositionParam };

  const bitSizeParam = makeParam(context, 'Com', `${signalKey}/ComBitSize`, signal.length, 'Auto');
  if (bitSizeParam !== undefined) params = { ...params, ComBitSize: bitSizeParam };

  const endiannessValue = signal.byteOrder === 'little-endian' ? 'LITTLE_ENDIAN' : 'BIG_ENDIAN';
  const endiannessParam = makeParam(
    context,
    'Com',
    `${signalKey}/ComSignalEndianness`,
    endiannessValue,
    'Auto',
  );
  if (endiannessParam !== undefined) {
    params = { ...params, ComSignalEndianness: endiannessParam };
  }

  const typeResult = comSignalType(signal.valueType, signal.length);
  if (typeResult.value !== undefined) {
    const typeParam = makeParam(
      context,
      'Com',
      `${signalKey}/ComSignalType`,
      typeResult.value,
      'Auto',
    );
    if (typeParam !== undefined) params = { ...params, ComSignalType: typeParam };
  } else if (typeResult.warningCode !== undefined) {
    pushWarning(
      context,
      typeResult.warningCode,
      signal.key,
      `Unsupported signal type ${signal.valueType}/${signal.length}`,
    );
    recordUnmappedDiff(context, 'Com', `${signalKey}/ComSignalType`, undefined);
  }

  const inactiveValue = signal.attributes['GenSigInactiveValue'];
  if (inactiveValue !== undefined) {
    const invalidParam = makeParam(
      context,
      'Com',
      `${signalKey}/ComSignalDataInvalidValue`,
      inactiveValue,
      'Auto',
    );
    if (invalidParam !== undefined) {
      params = { ...params, ComSignalDataInvalidValue: invalidParam };
    }
  } else {
    recordUnmappedDiff(context, 'Com', `${signalKey}/ComSignalDataInvalidValue`, undefined);
  }

  const transferRule = findRule(comProfile, 'ComTransferProperty');
  if (transferRule?.fallback !== undefined) {
    const transferParam = makeParam(
      context,
      'Com',
      `${signalKey}/ComTransferProperty`,
      String(transferRule.fallback),
      'Profile-default',
    );
    if (transferParam !== undefined) params = { ...params, ComTransferProperty: transferParam };
  }

  // 标准 R22 ComSignal 参数集不含物理转换参数（§7.2.3）：记录 Unmapped diff，不告警。
  recordUnmappedDiff(context, 'Com', `${signalKey}/factor`, signal.factor);
  recordUnmappedDiff(context, 'Com', `${signalKey}/offset`, signal.offset);
  if (signal.minimum !== undefined) {
    recordUnmappedDiff(context, 'Com', `${signalKey}/minimum`, signal.minimum);
  }
  if (signal.maximum !== undefined) {
    recordUnmappedDiff(context, 'Com', `${signalKey}/maximum`, signal.maximum);
  }
  if (signal.unit !== undefined) {
    recordUnmappedDiff(context, 'Com', `${signalKey}/unit`, signal.unit);
  }

  const signalInstancePath = signalKey.startsWith(`${ipduKey}/`)
    ? `/Com/${ipduKey}/${message.key}/${signalKey.slice(ipduKey.length + 1)}/${signal.key}`
    : `/Com/${signalKey}/${signal.key}`;
  reconcileFieldDiffRange(context, diffStart, context.fieldDiffs.length, signalInstancePath);

  return { container: { ...signalContainer, params } };
}

/**
 * 构建 Tx IPdu 的 ComTxMode 子容器链。仅当链上每个 container definition 都存在
 * 时生成；任一缺失则发一条 `dbc-bswmd-def-missing` 并整链跳过（spec §7.2）。
 */
function mapTxModeChain(
  context: DbcMapperContext,
  ipduKey: string,
  message: DbmMessage,
  comProfile: ComProfile,
): ArxmlContainer | undefined {
  const chainKeys = TX_MODE_CHAIN_KEYS.map((suffix) => `${ipduKey}/${suffix}`);
  const missing = chainKeys.find((key) => !context.index.Com.containerPath.has(key));
  if (missing !== undefined) {
    pushWarning(
      context,
      'dbc-bswmd-def-missing',
      message.key,
      `ComTxMode chain container definition is missing: ${missing}`,
    );
    return undefined;
  }

  const diffStart = context.fieldDiffs.length;

  const txIpdu = makeContainer(context, 'Com', chainKeys[0]!, 'ComTxIPdu');
  const txModeTrue = makeContainer(context, 'Com', chainKeys[1]!, 'ComTxModeTrue');
  const txMode = makeContainer(context, 'Com', chainKeys[2]!, 'ComTxMode');
  if (txIpdu === undefined || txModeTrue === undefined || txMode === undefined) return undefined;

  const modeKey = `${chainKeys[2]}/ComTxModeMode`;
  const sendType = message.attributes['GenMsgSendType'];
  const mappedMode =
    typeof sendType === 'string'
      ? DEFAULT_COM_TX_MODE_ENUM_MAP[sendType as keyof typeof DEFAULT_COM_TX_MODE_ENUM_MAP]
      : undefined;
  const modeRule = findRule(comProfile, 'ComTxModeMode');

  let modeLiteral: string | undefined;
  let modeSource: MapperFieldDiff['source'] = 'Auto';
  let modeParams: Record<string, ParamValue> = {};

  if (mappedMode !== undefined) {
    modeLiteral = mappedMode;
    modeSource = 'Auto';
  } else if (modeRule?.fallback !== undefined) {
    modeLiteral = String(modeRule.fallback);
    modeSource = 'Profile-default';
  } else {
    recordUnmappedDiff(context, 'Com', modeKey, sendType);
  }

  if (modeLiteral !== undefined) {
    const modeParam = makeParam(context, 'Com', modeKey, modeLiteral, modeSource);
    if (modeParam !== undefined) modeParams = { ...modeParams, ComTxModeMode: modeParam };
  }

  if (modeLiteral === 'PERIODIC' || modeLiteral === 'MIXED') {
    const period = computePeriodSeconds(message);
    if (period !== undefined) {
      const periodParam = makeParam(
        context,
        'Com',
        `${chainKeys[2]}/ComTxModeTimePeriod`,
        period,
        'Auto',
      );
      if (periodParam !== undefined)
        modeParams = { ...modeParams, ComTxModeTimePeriod: periodParam };
    } else {
      pushWarning(
        context,
        'dbc-attribute-unavailable',
        message.key,
        'GenMsgCycleTime is missing or invalid for a periodic Tx mode; ComTxModeTimePeriod left Unmapped',
      );
      recordUnmappedDiff(context, 'Com', `${chainKeys[2]}/ComTxModeTimePeriod`, undefined);
    }
  }

  const chainInstancePath = `/Com/${ipduKey}/${message.key}/ComTxIPdu/ComTxModeTrue/ComTxMode`;
  reconcileFieldDiffRange(context, diffStart, context.fieldDiffs.length, chainInstancePath);

  return {
    ...txIpdu,
    children: [{ ...txModeTrue, children: [{ ...txMode, params: modeParams }] }],
  };
}

/**
 * 构建单个 message 的 ComIPdu 实例（参数 + TxMode 链 + 嵌套信号）。
 * 返回 undefined 表示 IPdu 容器定义缺失（makeContainer 已告警）。
 */
function mapMessage(
  context: DbcMapperContext,
  input: ComMapperInput,
  ipduKey: string,
  signalKey: string | undefined,
  message: DbmMessage,
  comProfile: ComProfile,
): ArxmlContainer | undefined {
  const ipdu = makeContainer(context, 'Com', ipduKey, message.key);
  if (ipdu === undefined) return undefined;

  const ipduInstancePath = `/Com/${ipduKey}/${message.key}`;
  const ipduDiffStart = context.fieldDiffs.length;

  let params: Record<string, ParamValue> = {};
  let children: readonly ArxmlElement[] = [];

  const direction = input.directionByMessageKey.get(message.key) ?? 'SEND';
  const directionParam = makeParam(
    context,
    'Com',
    `${ipduKey}/ComIPduDirection`,
    direction,
    'Derived',
  );
  if (directionParam !== undefined) params = { ...params, ComIPduDirection: directionParam };

  const typeRule = findRule(comProfile, 'ComIPduType');
  if (typeRule?.fallback !== undefined) {
    const typeParam = makeParam(
      context,
      'Com',
      `${ipduKey}/ComIPduType`,
      String(typeRule.fallback),
      'Profile-default',
    );
    if (typeParam !== undefined) params = { ...params, ComIPduType: typeParam };
  } else {
    recordUnmappedDiff(context, 'Com', `${ipduKey}/ComIPduType`, undefined);
  }

  const handleId = input.handleIds.get(message.key);
  if (handleId !== undefined) {
    const handleParam = makeParam(
      context,
      'Com',
      `${ipduKey}/ComHandleId`,
      handleId,
      'Profile-default',
    );
    if (handleParam !== undefined) params = { ...params, ComHandleId: handleParam };
  } else {
    recordUnmappedDiff(context, 'Com', `${ipduKey}/ComHandleId`, undefined);
  }

  // IPduDLC 只在 BSWMD 声明时生成（未声明不告警，仅无该字段）。
  if (context.index.Com.paramDef.has(`${ipduKey}/IPduDLC`)) {
    const dlcParam = makeParam(context, 'Com', `${ipduKey}/IPduDLC`, message.dlc, 'Auto');
    if (dlcParam !== undefined) params = { ...params, IPduDLC: dlcParam };
  }

  const txModeStart = context.fieldDiffs.length;
  if (direction === 'SEND') {
    const chain = mapTxModeChain(context, ipduKey, message, comProfile);
    if (chain !== undefined) children = [...children, chain];
  }
  // IPdu 自身参数的 diff 锚定到 IPdu 实例路径（TxMode 链内部已自行锚定）。
  reconcileFieldDiffRange(context, ipduDiffStart, txModeStart, ipduInstancePath);

  const nestedSignals = signalKey !== undefined && signalKey.startsWith(`${ipduKey}/`);
  if (nestedSignals) {
    for (const signal of input.signalsByMessageKey.get(message.key) ?? []) {
      const built = mapSignal(context, ipduKey, signalKey, message, signal, comProfile);
      if (built !== undefined) children = [...children, built.container];
    }
  }

  return { ...ipdu, params, children };
}

/**
 * 生成 Com 模块的 incoming 值。multiplexed 信号的跳过数通过
 * `dbc-multiplexed-signal` warning 暴露（每条一个，elementRef = signal key），
 * facade 聚合 warning 计数即可得到 stats.skippedMultiplexedSignals（§8.1）。
 */
export function mapCom(
  context: DbcMapperContext,
  input: ComMapperInput,
): MapperResult<ArxmlModule> {
  const comProfile = context.profile.modules.Com;
  const ipduKey = resolveContainerKey(comProfile.ipduContainerKeys, context.index.Com);
  const signalKey = resolveContainerKey(comProfile.signalContainerKeys, context.index.Com);

  const module: ArxmlModule = {
    kind: 'module',
    tagName: 'ECUC-MODULE-CONFIGURATION-VALUES',
    shortName: 'Com',
    params: {},
    children: [],
    references: [],
  };

  if (ipduKey === undefined) {
    pushWarning(
      context,
      'dbc-bswmd-def-missing',
      comProfile.ipduContainerKeys[0] ?? 'ComIPdu',
      `No ComIPdu container definition found among: ${comProfile.ipduContainerKeys.join(', ')}`,
    );
    return resultOf(context, module);
  }

  if (signalKey === undefined) {
    pushWarning(
      context,
      'dbc-bswmd-def-missing',
      comProfile.signalContainerKeys[0] ?? 'ComSignal',
      `No ComSignal container definition found among: ${comProfile.signalContainerKeys.join(', ')}`,
    );
  }

  const wrapperKey = parentKeyOf(ipduKey);
  const wrapper =
    input.relevantMessages.length > 0 && wrapperKey !== undefined
      ? makeContainer(context, 'Com', wrapperKey, lastSegment(wrapperKey))
      : undefined;

  let wrapperChildren: readonly ArxmlElement[] = [];
  for (const message of input.relevantMessages) {
    const ipdu = mapMessage(context, input, ipduKey, signalKey, message, comProfile);
    if (ipdu !== undefined) wrapperChildren = [...wrapperChildren, ipdu];
  }

  // 候选 signal 容器不在 IPdu 之下（direct-signal 布局）时，信号挂在 wrapper / module 层。
  if (signalKey !== undefined && !signalKey.startsWith(`${ipduKey}/`)) {
    for (const message of input.relevantMessages) {
      for (const signal of input.signalsByMessageKey.get(message.key) ?? []) {
        const built = mapSignal(context, ipduKey, signalKey, message, signal, comProfile);
        if (built !== undefined) wrapperChildren = [...wrapperChildren, built.container];
      }
    }
  }

  const moduleChildren =
    wrapper !== undefined ? [{ ...wrapper, children: wrapperChildren }] : wrapperChildren;

  return resultOf(context, { ...module, children: moduleChildren });
}
