import { appendFileSync } from 'node:fs'

const origin = 'https://c.4mr.cn'
// First backend release that requires numeric approval even for previous sessions.
const minimum = 'a6e4da448e09d1581d107f0dd27ca4a8834e8522'

async function getJson(url, headers = {}) {
  const response = await fetch(url, {
    headers, redirect: 'error', signal: AbortSignal.timeout(12000), cache: 'no-store',
  })
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${new URL(url).pathname}`)
  return response.json()
}

export async function checkProduction(read = getJson) {
  const versions = []
  for (const slot of ['b0', 'b1']) {
    const base = `${origin}/api/backends/${slot}`
    const { status, gitCommit } = await read(base + '/health')
    if (status !== 'healthy' || typeof gitCommit !== 'string' || !/^[a-f0-9]{40}$/.test(gitCommit)) throw new Error(`${slot} health check failed`)
    const session = await read(base + '/admin-api/session')
    if (session.scanLoginEnabled !== true || session.authMode !== 'jwt') throw new Error(`${slot} scan login is disabled`)
    versions.push(gitCommit)
  }
  if (versions[0] !== versions[1]) return 'The two API nodes are on different revisions.'
  const [revision] = versions
  if (revision === minimum) return null
  // Allow subsequent backend releases without changing the frontend workflow.
  const comparison = await read(`https://api.github.com/repos/42task/wechat/compare/${minimum}...${revision}`,
    process.env.GH_TOKEN ? { Authorization: `Bearer ${process.env.GH_TOKEN}` } : {})
  if (comparison.status === 'ahead' && comparison.merge_base_commit?.sha === minimum) return null
  return `Backend ${revision.slice(0, 7)} lacks numeric login confirmation.`
}

if (import.meta.main) {
  const reason = await checkProduction()
  if (reason) {
    const message = `${reason} Kept latest unchanged. Run this main workflow again after the API rollout.`
    console.log('::warning::' + message)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, 'Production on hold. ' + message + '\n')
  }
  appendFileSync(process.env.GITHUB_OUTPUT, `ready=${!reason}\n`)
}
