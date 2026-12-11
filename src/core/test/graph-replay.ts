/**
 * 图可重放自检：路由判据只看 state.turn，不读进程内 insertSources Map
 *
 * 四条用例：
 * A. Map 里说「还有待领取的插队」但 state.turn 为空 → 应该 END（旧实现会走 model）
 * B. Map 清空、state.turn 有两个待领取 → 应该走 model 两次
 * C. 同一份 state 再跑一次 → 走法一致
 * D. state.turn 为空 → END（反向）
 *
 * 跑法（better-sqlite3 是 Electron ABI 编译的，纯 Node 加载会崩）：
 *   pnpm test:electron src/core/test/graph-replay.ts
 */
import { AIMessage, HumanMessage } from '@langchain/core/messages'
import { END, START, StateGraph } from '@langchain/langgraph'
import { ChatState } from '../graph/state'
import { routeAfterModel } from '../graph/chat'
import { setInsertSource } from '../graph/nodes'

let passed = 0
let failed = 0

function check(name: string, ok: boolean, detail?: string): void {
  if (ok) {
    passed += 1
    console.log(`  ok   ${name}`)
  } else {
    failed += 1
    console.log(`  FAIL ${name}${detail === undefined ? '' : ` | ${detail}`}`)
  }
}

async function main(): Promise<void> {
  /** model 节点被调用的次数 */
  let calls = 0

  // 假图：model 节点不调真模型，只记次数；每调一次领走一个 pending id
  // 条件边用真实的 routeAfterModel
  const graph = new StateGraph(ChatState)
    .addNode('model', async (state: typeof ChatState.State) => {
      calls += 1
      return {
        messages: [new AIMessage({ content: `第${calls}次`, id: `ai-${calls}` })],
        turn: { pendingInsertIds: state.turn.pendingInsertIds.slice(1) }
      }
    })
    .addEdge(START, 'model')
    .addConditionalEdges('model', routeAfterModel, ['model', END])
    .compile()

  const run = async (pendingInsertIds: string[]): Promise<number> => {
    calls = 0
    await graph.invoke(
      {
        messages: [new HumanMessage({ content: 'hi', id: 'h' })],
        turn: { pendingInsertIds }
      },
      { configurable: { thread_id: 'replay' }, recursionLimit: 10 }
    )
    return calls
  }

  console.log('\n[A] Map 里说还有待领取、state.turn 为空 → 不读 Map，走 END')
  const unregister = setInsertSource('replay', {
    take: () => [],
    takeAll: () => [],
    release: () => {},
    remaining: () => ['map-only']
  })
  const a = await run([])
  check('只调 model 一次（Map 被忽略）', a === 1, `实际 ${a} 次`)
  unregister()

  console.log('\n[B] Map 清空、state.turn 有两个待领取 → 走 model 两次')
  const b = await run(['x', 'y'])
  check('调 model 两次（按 state 续轮）', b === 2, `实际 ${b} 次`)

  console.log('\n[C] 同一份 state 再跑一次 → 走法一致')
  const c = await run(['x', 'y'])
  check('仍然两次（可重放）', c === b, `第一次 ${b}，第二次 ${c}`)

  console.log('\n[D] state.turn 为空 → END（反向）')
  const d = await run([])
  check('只调 model 一次', d === 1, `实际 ${d} 次`)

  console.log(`\n========== ${passed} 通过 / ${failed} 失败 ==========`)
  if (failed > 0) process.exit(1)
}

main().catch((err: unknown) => {
  console.error(err)
  process.exit(1)
})
