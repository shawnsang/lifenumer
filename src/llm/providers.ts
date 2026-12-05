export interface ProviderPreset {
  id: string
  name: string
  baseUrl: string
}

/**
 * 常见服务商的 OpenAI 兼容接口地址。模型名由用户按服务商文档填写，
 * 这里不写死，避免模型改版后给出过时名字。
 */
export const PROVIDERS: ProviderPreset[] = [
  { id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1' },
  { id: 'deepseek', name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1' },
  {
    id: 'qwen',
    name: '通义千问（百炼）',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  },
  { id: 'minimaxi', name: 'MiniMax（中国大陆）', baseUrl: 'https://api.minimaxi.com/v1' },
  { id: 'minimaxio', name: 'MiniMax（国际）', baseUrl: 'https://api.minimax.io/v1' },
  { id: 'custom', name: '自定义', baseUrl: '' },
]
