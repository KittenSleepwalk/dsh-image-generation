/** 设置页徽记路由：只允许固定白名单，路径穿越与未知名称一律 404。 */
import test from 'node:test'
import assert from 'node:assert/strict'

import { registerApi } from '../lib/api.js'

function makeHandler() {
  let handler = null
  const ctx = {
    webServer: {
      register({ handler: fn }) {
        handler = fn
        return () => {}
      }
    }
  }
  registerApi(ctx, {})
  assert.equal(typeof handler, 'function')
  return handler
}

function fakeRes() {
  const out = { status: 0, headers: null, body: null }
  return {
    out,
    writeHead(status, headers) {
      out.status = status
      out.headers = headers
    },
    end(data) {
      out.body = data || ''
    }
  }
}

test('GET /ui-asset 返回白名单徽记，拒绝未知名称与路径穿越', async () => {
  const handler = makeHandler()
  const ok = fakeRes()
  await handler(
    { method: 'GET', url: '/dsh-image-generation/api/ui-asset?name=logo-emblem' },
    ok
  )
  assert.equal(ok.out.status, 200)
  assert.equal(ok.out.headers['Content-Type'], 'image/png')
  assert.ok(Buffer.isBuffer(ok.out.body))
  assert.deepEqual([...ok.out.body.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47])

  for (const name of ['', 'nope', '../package.json', 'logo-emblem/../package.json']) {
    const bad = fakeRes()
    await handler(
      {
        method: 'GET',
        url: '/dsh-image-generation/api/ui-asset?name=' + encodeURIComponent(name)
      },
      bad
    )
    assert.equal(bad.out.status, 404)
  }
})
