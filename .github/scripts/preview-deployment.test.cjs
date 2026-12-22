const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  chmodSync,
  rmSync,
} = require('node:fs')
const { tmpdir } = require('node:os')
const path = require('node:path')
const { test } = require('node:test')
const { parse } = require('yaml')

const workflow = parse(
  readFileSync(path.join(__dirname, '../workflows/vercel-preview.yml'), 'utf8'),
)
const steps = workflow.jobs['deploy-preview'].steps

test('preview build uses Preview mode without injecting Sentry upload secrets', () => {
  const build = steps.find(({ name }) => name === 'Build Vercel Output')
  assert.equal(build.env.HASHI_PREVIEW_BUILD, 'true')
  assert.equal(workflow.jobs['deploy-preview'].env.SENTRY_AUTH_TOKEN, undefined)
})

test('preview session proxy uses the same planning QA host as the rewrite', () => {
  const build = steps.find(({ name }) => name === 'Build Vercel Output')
  assert.equal(
    build.env.VITE_QA_SESSION_PROXY_ORIGIN,
    'https://${{ env.PREVIEW_HOST }}',
  )
})

test('Preview routes forward signup completion without a trailing slash before matching child paths', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'hashi-preview-routing-'))
  try {
    const file = path.join(directory, 'vercel.json')
    const original = JSON.parse(
      readFileSync(path.join(__dirname, '../../vercel.json'), 'utf8'),
    )
    writeFileSync(file, JSON.stringify(original))
    const prepare = steps.find(({ name }) => name === 'Prepare Preview Routes')
    assert.equal(
      prepare.run,
      'node .github/scripts/prepare-preview-routing.cjs vercel.json',
    )
    const result = spawnSync(
      process.execPath,
      [path.join(__dirname, 'prepare-preview-routing.cjs'), file],
      {
        encoding: 'utf8',
        env: {
          ...process.env,
          PREVIEW_HOST: workflow.jobs['deploy-preview'].env.PREVIEW_HOST,
        },
      },
    )
    assert.equal(result.status, 0, result.stderr)
    const preview = JSON.parse(readFileSync(file, 'utf8'))
    const qaSessionRoutes = [
      '/api/v1/auth/kakao/login',
      '/api/v1/auth/me',
      '/api/v1/auth/reissue',
      '/api/v1/auth/logout',
      '/api/v1/users/availability',
      '/api/v1/users/onboarding',
      '/api/v1/users/onboarding/:path*',
      '/api/v1/uploads/presigned-urls',
    ].map((source) => ({
      source,
      has: [{ type: 'host', value: webHost }],
      destination: `https://dev-api.hashi.kr${source}`,
    }))
    assert.deepEqual(preview.rewrites, [
      ...qaSessionRoutes,
      ...original.rewrites.map((rewrite) => ({
        ...rewrite,
        destination: '/index.html',
      })),
      { source: '/(.*)', destination: '/index.html' },
    ])
    assert.ok(preview.rewrites.some(({ source }) => source === '/profile/new'))
    assert.deepEqual(preview.rewrites.at(-1), {
      source: '/(.*)',
      destination: '/index.html',
    })
    assert.ok(!original.rewrites.some(({ source }) => source === '/(.*)'))
    for (const { source, has } of qaSessionRoutes) {
      assert.ok(!original.rewrites.some((rewrite) => rewrite.source === source))
      assert.deepEqual(
        preview.headers.find((rule) => rule.source === source),
        {
          source,
          has,
          headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
        },
      )
    }
    assert.ok(
      preview.headers.some(
        ({ source, headers }) =>
          source === '/(.*)' &&
          headers.some(
            ({ key, value }) =>
              key === 'X-Robots-Tag' && value === 'noindex, nofollow',
          ),
      ),
    )
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

const mobileHost = 'mobile-qa.hashi.kr'
const webHost = 'hashi-client-qa-gyeongbinmins-projects.vercel.app'
const previousId = 'dpl_previous123'
const previousWebId = 'dpl_previousweb'
const newId = 'dpl_new123'
const deploymentUrl =
  'https://hashi-client-abc123-gyeongbinmins-projects.vercel.app'
const previousUrl =
  'https://hashi-client-previous123-gyeongbinmins-projects.vercel.app'
const previousWebUrl =
  'https://hashi-client-previousweb-gyeongbinmins-projects.vercel.app'
const initialAliases = { [mobileHost]: previousId, [webHost]: previousWebId }

function runStep(name, overrides = {}, fixture = {}) {
  const directory = mkdtempSync(path.join(tmpdir(), 'hashi-preview-test-'))
  try {
    const output = path.join(directory, 'output')
    const log = path.join(directory, 'log')
    const state = path.join(directory, 'aliases.json')
    writeFileSync(output, '')
    writeFileSync(log, '')
    writeFileSync(state, JSON.stringify(fixture.initial ?? initialAliases))
    // Stub Vercel and run the real workflow shell unchanged.
    const executable = path.join(directory, 'pnpm')
    writeFileSync(
      executable,
      `#!${process.execPath}
const fs = require('node:fs');
const args = process.argv.slice(2);
const fixture = JSON.parse(process.env.TEST_FIXTURE);
const state = JSON.parse(fs.readFileSync(process.env.TEST_STATE, 'utf8'));
const calls = fs.readFileSync(process.env.TEST_LOG, 'utf8').trim().split('\\n').filter(Boolean).map(JSON.parse);
fs.appendFileSync(process.env.TEST_LOG, JSON.stringify({ args, redirect: process.env.VITE_KAKAO_REDIRECT_URI, onboardingPhone: process.env.VITE_ONBOARDING_PHONE_VERIFICATION_ENABLED }) + '\\n');
if (args.includes('deploy')) {
  if (process.env.FAIL_DEPLOY) process.exit(1);
  console.log(fixture.deployOutput ?? '${deploymentUrl}');
}
if (args.includes('inspect')) {
  const ref = args[3];
  const id = ['${deploymentUrl}', '${deploymentUrl.slice(8)}'].includes(ref) ? '${newId}' : ref;
  if (process.env.FAIL_INSPECT && id === '${previousId}') process.exit(1);
  const url = { '${newId}': '${deploymentUrl}', '${previousId}': '${previousUrl}', '${previousWebId}': '${previousWebUrl}' }[id];
  if (!url) process.exit(1);
  const response = { id, url: url.slice(8), name: 'hashi-client', target: 'preview', readyState: 'READY', ...fixture.inspect?.[id] };
  console.log((id === '${previousId}' && process.env.INSPECT_RESPONSE) || JSON.stringify(response));
}
if (args.includes('ls')) {
  if (process.env.LOOKUP_ERROR) {
    console.error(process.env.LOOKUP_ERROR);
    process.exit(1);
  }
  const next = args.some(arg => arg.startsWith('--next='));
  const count = calls.filter(({ args }) => args[2] === 'alias' && args[3] === 'ls').length;
  const read = fixture.reads?.[count];
  if (read?.error) {
    console.error(read.error);
    process.exit(1);
  }
  Object.assign(state, read?.change);
  fs.writeFileSync(process.env.TEST_STATE, JSON.stringify(state));
  const preflight = !calls.some(({ args }) => args[2] === 'alias' && ['set', 'rm'].includes(args[3]));
  console.log((preflight && ((next && process.env.ALIAS_NEXT_RESPONSE) || process.env.ALIAS_RESPONSE)) || JSON.stringify({
    aliases: Object.entries(state).map(([alias, deploymentId]) => ({ alias, deploymentId })),
    pagination: { next: null },
  }));
}
if (args[2] === 'alias' && ['set', 'rm'].includes(args[3])) {
  const [op, target, hostArg] = args.slice(3);
  const host = op === 'rm' ? target : hostArg;
  const id = { '${deploymentUrl}': '${newId}', '${previousUrl}': '${previousId}', '${previousWebUrl}': '${previousWebId}' }[target] ?? target;
  const promote = op === 'set' && id === '${newId}';
  const action = fixture[promote ? 'promote' : 'restore']?.[host] ??
    ((promote ? host === process.env.FAIL_ALIAS : process.env.FAIL_ROLLBACK) ? { apply: false, status: 1 } : {});
  if (action.apply !== false) {
    if (op === 'rm') delete state[host];
    else state[host] = id;
    fs.writeFileSync(process.env.TEST_STATE, JSON.stringify(state));
  }
  process.exit(action.status ?? 0);
}
`,
    )
    chmodSync(executable, 0o755)
    const step = steps.find((item) => item.name === name)
    assert.ok(step, `Missing workflow step: ${name}`)
    const script = step.run.replaceAll(
      '${{ secrets.VERCEL_TOKEN }}',
      'test-token',
    )
    const result = spawnSync(
      'bash',
      ['--noprofile', '--norc', '-e', '-o', 'pipefail', '-c', script],
      {
        cwd: directory,
        encoding: 'utf8',
        env: {
          ...workflow.env,
          ...workflow.jobs['deploy-preview'].env,
          ...step.env,
          VERCEL_ORG_ID: 'team_example',
          VERCEL_PROJECT_ID: 'prj_example',
          VERCEL_TOKEN: 'test-token',
          PATH: `${directory}${path.delimiter}${process.env.PATH}`,
          GITHUB_OUTPUT: output,
          TEST_LOG: log,
          TEST_STATE: state,
          TEST_FIXTURE: JSON.stringify(fixture),
          ...overrides,
        },
      },
    )
    return {
      ...result,
      aliases: JSON.parse(readFileSync(state, 'utf8')),
      output: readFileSync(output, 'utf8'),
      calls: readFileSync(log, 'utf8')
        .trim()
        .split('\n')
        .filter(Boolean)
        .map(JSON.parse),
    }
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

test('workflow and shared deploy job both disallow cancelling active alias updates', () => {
  assert.equal(workflow.concurrency['cancel-in-progress'], false)
  assert.deepEqual(workflow.jobs['deploy-preview'].concurrency, {
    group: 'client-preview-shared-alias',
    'cancel-in-progress': false,
  })
  assert.equal(workflow.jobs.lighthouse.concurrency, undefined)
})

test('preview build uses the fixed callback rather than a changing deployment origin', () => {
  const result = runStep('Build Vercel Output')
  assert.equal(result.status, 0, result.stderr)
  assert.equal(
    result.calls[0].redirect,
    'https://hashi-client-qa-gyeongbinmins-projects.vercel.app/oauth/callback/kakao',
  )
})

test('always enables onboarding phone verification in the shared client QA build', () => {
  const result = runStep('Build Vercel Output')
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.calls[0].onboardingPhone, 'true')
})

function aliasWrites(result) {
  return result.calls
    .filter(
      ({ args }) => args[2] === 'alias' && ['set', 'rm'].includes(args[3]),
    )
    .map(({ args }) => args.slice(3, 6))
}

test('points both QA aliases at the same immutable URL used by Lighthouse', () => {
  const result = runStep('Deploy Preview')
  assert.equal(result.status, 0, result.stderr)
  const [deployment, lookup, inspect] = result.calls
  assert.deepEqual(deployment.args.slice(0, 4), [
    'exec',
    'vercel',
    'deploy',
    '--prebuilt',
  ])
  assert.deepEqual(lookup.args.slice(0, 4), ['exec', 'vercel', 'alias', 'ls'])
  assert.ok(lookup.args.includes('--format=json'))
  assert.ok(lookup.args.includes('--scope=team_example'))
  assert.deepEqual(inspect.args.slice(0, 5), [
    'exec',
    'vercel',
    'inspect',
    deploymentUrl,
    '--format=json',
  ])
  assert.deepEqual(aliasWrites(result), [
    ['set', newId, mobileHost],
    ['set', newId, webHost],
  ])
  assert.deepEqual(result.aliases, { [mobileHost]: newId, [webHost]: newId })
  assert.deepEqual(result.calls.at(-1).args.slice(2, 4), ['alias', 'ls'])
  assert.equal(
    result.output,
    'url=https://hashi-client-abc123-gyeongbinmins-projects.vercel.app\npreview_url=https://hashi-client-qa-gyeongbinmins-projects.vercel.app\n',
  )
})

test('uploads prebuilt output as a tgz archive to avoid per-file upload limits', () => {
  const result = runStep('Deploy Preview')
  assert.equal(result.status, 0, result.stderr)
  assert.ok(result.calls[0].args.includes('--prebuilt'))
  assert.ok(result.calls[0].args.includes('--archive=tgz'))
})

test('failed deployment never updates the shared alias or publishes success outputs', () => {
  const result = runStep('Deploy Preview', { FAIL_DEPLOY: '1' })
  assert.notEqual(result.status, 0)
  assert.equal(result.calls.length, 1)
  assert.equal(result.output, '')
})

test('mobile alias failure leaves the existing QA alias untouched', () => {
  const result = runStep('Deploy Preview', { FAIL_ALIAS: 'mobile-qa.hashi.kr' })
  assert.notEqual(result.status, 0)
  assert.deepEqual(
    result.calls
      .filter(({ args }) => args[2] === 'alias' && args[3] !== 'ls')
      .map(({ args }) => args[5]),
    [mobileHost],
  )
  assert.equal(result.output, '')
})

test('existing QA alias failure restores the previous mobile deployment', () => {
  const result = runStep('Deploy Preview', {
    FAIL_ALIAS: 'hashi-client-qa-gyeongbinmins-projects.vercel.app',
  })
  assert.notEqual(result.status, 0)
  assert.deepEqual(aliasWrites(result).at(-1), ['set', previousId, mobileHost])
  assert.deepEqual(result.aliases, initialAliases)
  assert.equal(result.output, '')
})

test('does not update either alias without a known rollback deployment', () => {
  const result = runStep('Deploy Preview', { FAIL_INSPECT: '1' })
  assert.notEqual(result.status, 0)
  assert.deepEqual(
    result.calls.map(({ args }) => (args[2] === 'alias' ? args[3] : args[2])),
    ['deploy', 'ls', 'inspect', 'inspect'],
  )
  assert.equal(result.output, '')
})

const emptyAliases = JSON.stringify({
  aliases: [],
  pagination: { count: 0, next: null, prev: null },
})

test('bootstraps both QA aliases when the mobile alias is confirmed absent', () => {
  const result = runStep('Deploy Preview', {}, { initial: {} })
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.calls[0].args[2], 'deploy')
  assert.deepEqual(result.calls[1].args.slice(2, 4), ['alias', 'ls'])
  assert.deepEqual(aliasWrites(result), [
    ['set', newId, mobileHost],
    ['set', newId, webHost],
  ])
  assert.match(result.output, /^url=https:\/\/hashi-client-abc123-/)
  assert.ok(result.output.includes(`preview_url=https://${webHost}\n`))
})

test('finds the existing mobile alias on a later page before changing either alias', () => {
  const result = runStep('Deploy Preview', {
    ALIAS_RESPONSE: JSON.stringify({
      aliases: [{ alias: webHost, deploymentId: previousWebId }],
      pagination: { next: 123 },
    }),
    ALIAS_NEXT_RESPONSE: JSON.stringify({
      aliases: [{ alias: mobileHost, deploymentId: previousId }],
      pagination: { next: null },
    }),
  })
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(
    result.calls.slice(1, 4).map(({ args }) => args.slice(2, 4)),
    [
      ['alias', 'ls'],
      ['alias', 'ls'],
      ['inspect', deploymentUrl],
    ],
  )
  assert.ok(result.calls[2].args.includes('--next=123'))
})

test('restores absence after a failed web QA update during bootstrap', () => {
  const result = runStep(
    'Deploy Preview',
    { FAIL_ALIAS: webHost },
    {
      initial: { [webHost]: previousWebId },
    },
  )
  assert.notEqual(result.status, 0)
  assert.deepEqual(aliasWrites(result).at(-1), ['rm', mobileHost, '--yes'])
  assert.deepEqual(result.aliases, { [webHost]: previousWebId })
  assert.equal(result.output, '')
})

test('reports failed bootstrap cleanup without publishing success outputs', () => {
  const result = runStep(
    'Deploy Preview',
    {
      FAIL_ALIAS: webHost,
      FAIL_ROLLBACK: '1',
    },
    { initial: {} },
  )
  assert.notEqual(result.status, 0)
  assert.match(
    result.stdout,
    /::error::Could not restore mobile-qa\.hashi\.kr: rollback target not confirmed/,
  )
  assert.equal(result.output, '')
})

test('fails closed on lookup errors or an inconclusive alias response', () => {
  for (const overrides of [
    { LOOKUP_ERROR: 'HTTP 403', ALIAS_RESPONSE: emptyAliases },
    { LOOKUP_ERROR: 'HTTP 404', ALIAS_RESPONSE: emptyAliases },
    { LOOKUP_ERROR: 'HTTP 503', ALIAS_RESPONSE: emptyAliases },
    { ALIAS_RESPONSE: 'malformed JSON' },
    { ALIAS_RESPONSE: '{"aliases":[]}' },
    { ALIAS_RESPONSE: '{"aliases":[],"pagination":{"next":123}}' },
    {
      ALIAS_RESPONSE: JSON.stringify({
        aliases: [
          {
            alias: mobileHost,
            deploymentId: null,
          },
        ],
        pagination: { next: null },
      }),
    },
  ]) {
    const result = runStep('Deploy Preview', overrides)
    assert.notEqual(result.status, 0, JSON.stringify(overrides))
    assert.equal(result.calls[0].args[2], 'deploy')
    assert.ok(result.calls.length >= 2)
    assert.ok(
      result.calls
        .slice(1)
        .every(({ args }) => args[2] === 'alias' && args[3] === 'ls'),
    )
    assert.equal(result.output, '')
    if (overrides.LOOKUP_ERROR)
      assert.ok(result.stderr.includes(overrides.LOOKUP_ERROR))
  }
})

test('does not replace a mobile alias pointing at production or an unready deployment', () => {
  for (const overrides of [
    { target: 'production' },
    { readyState: 'BUILDING' },
  ]) {
    const result = runStep('Deploy Preview', {
      INSPECT_RESPONSE: JSON.stringify({
        id: previousId,
        name: 'hashi-client',
        target: 'preview',
        readyState: 'READY',
        url: 'hashi-client-example.vercel.app',
        ...overrides,
      }),
    })
    assert.notEqual(result.status, 0)
    assert.ok(
      result.calls.every(({ args }) => args[2] !== 'alias' || args[3] === 'ls'),
    )
    assert.equal(result.output, '')
  }
})

test('reports when alias rollback also fails', () => {
  const result = runStep('Deploy Preview', {
    FAIL_ALIAS: 'hashi-client-qa-gyeongbinmins-projects.vercel.app',
    FAIL_ROLLBACK: '1',
  })
  assert.notEqual(result.status, 0)
  assert.match(result.stdout, /::error::Could not restore mobile-qa\.hashi\.kr/)
  assert.equal(result.output, '')
})

test('accepts nonzero promotion responses only when both writes are confirmed', () => {
  const result = runStep(
    'Deploy Preview',
    {},
    {
      promote: { [mobileHost]: { status: 1 }, [webHost]: { status: 1 } },
    },
  )
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(result.aliases, { [mobileHost]: newId, [webHost]: newId })
  assert.match(result.stdout, /::warning::Vercel alias set reported failure/)
  assert.match(result.output, /^url=https:/)
})

test('a zero exit without a web alias write fails and restores mobile', () => {
  const result = runStep(
    'Deploy Preview',
    {},
    {
      promote: { [webHost]: { apply: false } },
    },
  )
  assert.notEqual(result.status, 0)
  assert.deepEqual(result.aliases, initialAliases)
  assert.equal(result.output, '')
})

test('compensates both applied writes after an inconclusive final verification', () => {
  const result = runStep(
    'Deploy Preview',
    {},
    {
      reads: { 2: { error: 'HTTP 503' } },
      restore: { [webHost]: { status: 1 } },
    },
  )
  assert.notEqual(result.status, 0)
  assert.deepEqual(result.aliases, initialAliases)
  assert.doesNotMatch(result.stdout, /Could not restore/)
  assert.equal(result.output, '')
})

test('does not undo an outside alias change during compensation', () => {
  const result = runStep(
    'Deploy Preview',
    {},
    {
      reads: { 2: { change: { [mobileHost]: 'dpl_external' } } },
    },
  )
  assert.notEqual(result.status, 0)
  assert.deepEqual(result.aliases, {
    ...initialAliases,
    [mobileHost]: 'dpl_external',
  })
  assert.equal(result.output, '')
})

test('skips an unverified rollback and still restores the other alias', () => {
  const result = runStep(
    'Deploy Preview',
    {},
    {
      reads: { 2: { error: 'HTTP 503' }, 3: { error: 'HTTP 403' } },
    },
  )
  assert.notEqual(result.status, 0)
  assert.deepEqual(aliasWrites(result), [
    ['set', newId, mobileHost],
    ['set', newId, webHost],
    ['set', previousId, mobileHost],
  ])
  assert.deepEqual(result.aliases, { ...initialAliases, [webHost]: newId })
  assert.ok(result.stdout.includes(`::error::Could not restore ${webHost}`))
  assert.equal(result.output, '')
})
