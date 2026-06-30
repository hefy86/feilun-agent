/**
 * 飞轮数仓查询工具 — mock 数据先行
 *
 * 后续对接真实飞书多维表格 API 时，
 * 只需把 execute 里的 mock 替换为 fetch 调用即可。
 */

import { tool } from '@openai/agents';
import { z } from 'zod';

// ========== Mock 数据 ==========
const MOCK_DATA: Record<string, Record<string, {
  value: number | string;
  unit: string;
  year: string;
  source: string;
  tier: string;
  quality_score: number;
  quality_level: string;
}>> = {
  '巴西': {
    'GDP': { value: 22800, unit: '亿美元', year: '2025', source: '世界银行/IMF', tier: 'Tier1', quality_score: 100, quality_level: '⭐⭐⭐⭐⭐ 权威级' },
    '人口': { value: 21340, unit: '万人', year: '2025', source: 'IBGE/UN', tier: 'Tier1', quality_score: 100, quality_level: '⭐⭐⭐⭐⭐ 权威级' },
    '互联网渗透率': { value: 84.5, unit: '%', year: '2025', source: 'ITU', tier: 'Tier1', quality_score: 81, quality_level: '⭐⭐⭐⭐⭐ 权威级' },
    '电商规模': { value: 1860, unit: '亿美元', year: '2025', source: 'eMarketer/Statista', tier: 'Tier2', quality_score: 81, quality_level: '⭐⭐⭐ 参考级' },
    '电商增速': { value: 21, unit: '%', year: '2025', source: 'ABComm/Statista/eMarketer', tier: 'Tier2', quality_score: 81, quality_level: '⭐⭐⭐ 参考级' },
    '电商渗透率': { value: 9.3, unit: '%', year: '2025', source: 'Statista', tier: 'Tier2', quality_score: 71, quality_level: '⭐⭐⭐ 参考级' },
    '中国出口额': { value: 590, unit: '亿美元', year: '2025', source: '海关总署', tier: 'Tier1', quality_score: 100, quality_level: '⭐⭐⭐⭐⭐ 权威级' },
    '关税税率': { value: 11.2, unit: '%', year: '2025', source: 'WTO', tier: 'Tier1', quality_score: 92, quality_level: '⭐⭐⭐⭐⭐ 权威级' },
  },
  '墨西哥': {
    'GDP': { value: 18470, unit: '亿美元', year: '2025', source: '世界银行/IMF', tier: 'Tier1', quality_score: 100, quality_level: '⭐⭐⭐⭐⭐ 权威级' },
    '人口': { value: 13200, unit: '万人', year: '2025', source: 'INEGI/UN', tier: 'Tier1', quality_score: 100, quality_level: '⭐⭐⭐⭐⭐ 权威级' },
    '互联网渗透率': { value: 71, unit: '%', year: '2025', source: 'ITU', tier: 'Tier1', quality_score: 81, quality_level: '⭐⭐⭐⭐⭐ 权威级' },
    '电商规模': { value: 453, unit: '亿美元', year: '2025', source: 'AMVO/Statista', tier: 'Tier2', quality_score: 81, quality_level: '⭐⭐⭐ 参考级' },
    '电商增速': { value: 18, unit: '%', year: '2025', source: 'AMVO/eMarketer', tier: 'Tier2', quality_score: 81, quality_level: '⭐⭐⭐ 参考级' },
    '电商渗透率': { value: 12, unit: '%', year: '2025', source: 'Statista', tier: 'Tier2', quality_score: 71, quality_level: '⭐⭐⭐ 参考级' },
    '中国出口额': { value: 870, unit: '亿美元', year: '2025', source: '海关总署', tier: 'Tier1', quality_score: 100, quality_level: '⭐⭐⭐⭐⭐ 权威级' },
    '关税税率': { value: 7.4, unit: '%', year: '2024', source: 'WTO', tier: 'Tier1', quality_score: 85, quality_level: '⭐⭐⭐⭐⭐ 权威级' },
  },
};

// ========== Tool: 查询市场数据 ==========
const queryMarketData = tool({
  name: 'query_market_data',
  description:
    '查询跨境电商市场数据。支持巴西和墨西哥两个国家的市场指标查询。' +
    '可用指标包括：GDP、人口、互联网渗透率、电商规模、电商增速、电商渗透率、中国出口额、关税税率。' +
    '用户可以用自然语言提问，如"巴西的GDP是多少"、"墨西哥电商渗透率"。',
  parameters: z.object({
    country: z.string().describe('国家名称，如"巴西"、"墨西哥"'),
    indicator: z.string().describe('指标名称，如"GDP"、"人口"、"电商渗透率"'),
  }),
  execute: async ({ country, indicator }) => {
    const countryData = MOCK_DATA[country];
    if (!countryData) {
      return JSON.stringify({ error: `暂不支持查询"${country}"的数据。目前支持：巴西、墨西哥` });
    }

    // 模糊匹配指标
    const matchedKey = Object.keys(countryData).find(key =>
      key.includes(indicator) || indicator.includes(key) ||
      // 中文同义词匹配
      (indicator === '电商' && key.includes('电商')) ||
      (indicator === '经济' && (key === 'GDP' || key.includes('出口'))) ||
      (indicator === '人口' && key === '人口') ||
      (indicator === '汇率' && key.includes('汇率'))
    );

    if (!matchedKey) {
      return JSON.stringify({
        error: `未找到"${country}"的"${indicator}"指标。可用指标：${Object.keys(countryData).join('、')}`,
      });
    }

    const data = countryData[matchedKey];
    return JSON.stringify({
      country,
      indicator: matchedKey,
      value: data.value,
      unit: data.unit,
      year: data.year,
      source: data.source,
      tier: data.tier,
      quality_score: data.quality_score,
      quality_level: data.quality_level,
    });
  },
});

// ========== Tool: 列出可用指标 ==========
const listIndicators = tool({
  name: 'list_indicators',
  description: '列出飞轮数仓支持查询的所有国家和指标。当用户问"有哪些数据"、"能查什么"时调用此工具。',
  parameters: z.object({}),
  execute: async () => {
    const countries = Object.keys(MOCK_DATA).map(country => {
      const indicators = Object.keys(MOCK_DATA[country]);
      return { country, indicators };
    });
    return JSON.stringify({
      countries,
      hint: '可以用 query_market_data 工具查询具体数据',
    });
  },
});

// ========== Tool: 国家对比 ==========
const compareCountries = tool({
  name: 'compare_countries',
  description: '对比巴西和墨西哥在某个指标上的差异。当用户问"巴西和墨西哥哪个电商渗透率高"等对比类问题时调用。',
  parameters: z.object({
    indicator: z.string().describe('要对比的指标名称，如"电商渗透率"、"GDP"'),
  }),
  execute: async ({ indicator }) => {
    const results: string[] = [];
    for (const [country, data] of Object.entries(MOCK_DATA)) {
      const matchedKey = Object.keys(data).find(key =>
        key.includes(indicator) || indicator.includes(key)
      );
      if (matchedKey) {
        const d = data[matchedKey];
        results.push(`${country}: ${d.value}${d.unit}（${d.year}年，来源: ${d.source}，质量: ${d.quality_level}）`);
      }
    }
    if (results.length === 0) {
      return JSON.stringify({ error: `未找到指标"${indicator}"` });
    }
    return JSON.stringify({ indicator, comparison: results });
  },
});

// ========== Export ==========
export function createTools() {
  return [queryMarketData, listIndicators, compareCountries];
}
