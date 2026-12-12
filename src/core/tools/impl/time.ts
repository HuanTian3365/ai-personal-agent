import { tool } from '@langchain/core/tools'
import { z } from 'zod'

/** 把 Date 转成带本地时区偏移的 ISO 串（偏移运行时取，不写死时区） */
function localISOString(d: Date): string {
  const pad = (n: number, w = 2): string => String(Math.abs(n)).padStart(w, '0')
  const offsetMin = -d.getTimezoneOffset() // 东八区 = 480
  const sign = offsetMin >= 0 ? '+' : '-'
  const offset = `${sign}${pad(Math.floor(Math.abs(offsetMin) / 60))}:${pad(Math.abs(offsetMin) % 60)}`
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `.${pad(d.getMilliseconds(), 3)}${offset}`
  )
}

/** 取当前时间 */
export const getCurrentTimeTool = tool(async (): Promise<string> => localISOString(new Date()), {
  name: 'get_current_time',
  description:
    '取当前本地时间（ISO 8601 字符串，带本地时区偏移，如 2026-11-26T14:12:44+08:00）。需要知道现在几点、今天几号时用它，不要凭记忆猜。',
  schema: z.object({})
})
