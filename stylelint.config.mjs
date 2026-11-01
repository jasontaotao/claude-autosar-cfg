/** 样式门禁。Task 20 起 tokens.css 已删除，色值统一内联为字面量，
 *  `color-no-hex` 随之退役（裸 hex 不再是违规）；保留 rgba()/hsl() 禁用。 */
export default {
  extends: ['stylelint-config-standard'],
  rules: {
    'at-rule-no-unknown': [true, { ignoreAtRules: ['tailwind', 'apply', 'layer', 'config'] }],
    'color-named': 'never',
    'declaration-property-value-disallowed-list': {
      '/^(color|background|border|fill|stroke|box-shadow)/': ['/rgba?\\(|hsla?\\(/'],
    },

    // —— standard 预设风格类规则，与色值无关，逐条关闭迁就存量（plan ## Deviations #6）——
    'comment-empty-line-before': null, // 存量注释紧跟规则/块书写，纯空白风格
    'selector-class-pattern': null, // 存量类名 camelCase BEM（如 --odxDcmLinkage），改名波及 TSX
    'no-descending-specificity': null, // 存量 :disabled 位于 :hover 之后的顺序约定，重排有回归风险
    'rule-empty-line-before': null, // 存量规则间空行风格
    'font-family-name-quotes': null, // 存量 "Consolas" 等带引号，纯风格
    'shorthand-property-no-redundant-values': null, // 存量 4 值简写显式书写，纯风格
    'value-keyword-case': null, // 字体名/currentColor 大小写，纯风格
    'declaration-block-no-duplicate-properties': null, // 存量重复 padding 遗留写法（结构类）
    'declaration-property-value-keyword-no-deprecated': null, // 存量 word-break: break-word 遗留写法
    'declaration-block-no-shorthand-property-overrides': null, // 存量 border-left-color 被简写覆盖（结构类）
    'declaration-block-no-redundant-longhand-properties': null, // 存量 overflow/flex-flow longhand 风格
    'selector-not-notation': null, // 存量 :not() 写法风格
    'property-no-deprecated': null, // 存量遗留 clip 属性
    'no-duplicate-selectors': null, // 存量 .tree-add-collection 重复选择器（结构类）
  },
  overrides: [
    {
      // UI v3（spec §6.4）— dockview 主题覆盖文件。它是全仓唯一允许存活的
      // 组件级 CSS：`--dv-*` 变量必须落在 dockview 自己的主题类上，内联
      // Tailwind 覆盖不到。Task 20 起值全部内联为字面量，半透明面直接写
      // rgba()，故在此放宽色值类规则。
      files: ['src/renderer/shell/dock-overrides.css'],
      rules: {
        'declaration-property-value-disallowed-list': null,
        'color-hex-length': null,
        'color-function-notation': null,
        'color-function-alias-notation': null,
        'alpha-value-notation': null,
      },
    },
  ],
};
