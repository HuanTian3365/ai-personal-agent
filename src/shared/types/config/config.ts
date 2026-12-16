/**
 * `config.json` 的形状（模型接入参数）
 *
 * 放：配置文件持久化的形状
 * 不放：读取 / 注入环境变量 / 写模板（在 `main/config/file/config.ts`）
 */
export interface ModelConfig {
  API_URL: string
  API_KEY: string
  API_MODEL: string
}
