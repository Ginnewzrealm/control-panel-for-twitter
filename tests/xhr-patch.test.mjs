import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import vm from 'node:vm'

const script = readFileSync(new URL('../script.js', import.meta.url), 'utf8')

/** Run script.js on a URL it doesn't activate on, returning the patched XHR. */
function loadPatchedXHR() {
  let calls = []
  class XMLHttpRequest {
    open(...args) { calls.push(args) }
    send() {}
  }
  vm.runInNewContext(script, {
    XMLHttpRequest,
    MutationObserver: class { observe() {} disconnect() {} },
    URL,
    URLSearchParams,
    console,
    document: {querySelector: () => null},
    location: {pathname: '/tos'},
    navigator: {userAgent: 'Chrome/140'},
    window: {},
  })
  return {xhr: new XMLHttpRequest(), calls}
}

test('XHR open() passes every argument through', () => {
  let {xhr, calls} = loadPatchedXHR()
  xhr.open('GET', 'https://x.com/a', false, 'user', 'pass')
  assert.deepEqual(calls, [['GET', 'https://x.com/a', false, 'user', 'pass']])
})

test('XHR open() leaves async unspecified when it was not given', () => {
  let {xhr, calls} = loadPatchedXHR()
  xhr.open('GET', 'https://x.com/a')
  assert.equal(calls[0].length, 2)
})

test('XHR open() accepts URL objects', () => {
  let {xhr, calls} = loadPatchedXHR()
  xhr.open('GET', new URL('https://x.com/a'))
  assert.equal(calls[0][1], 'https://x.com/a')
})

test('Following timeline requests are still sorted by most recent', () => {
  let {xhr, calls} = loadPatchedXHR()
  let variables = encodeURIComponent(JSON.stringify({enableRanking: true}))
  xhr.open('GET', `https://x.com/i/api/graphql/x/HomeLatestTimeline?variables=${variables}`, true)
  let sent = JSON.parse(new URL(calls[0][1]).searchParams.get('variables'))
  assert.equal(sent.enableRanking, false)
  assert.equal(calls[0][2], true)
})
