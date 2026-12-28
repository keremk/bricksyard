import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pref} from '../src/project/store.ts'
import {connectedApps,rememberApp,recognize} from '../src/project/connected.ts'

function browser(t,initial={}){
  const values={...initial}
  t.mock.method(pref,'get',key=>values[key]??null)
  t.mock.method(pref,'set',(key,value)=>{values[key]=value})
  return values
}

test('old CLI preferences and broken records do not trigger a desktop app',t=>{
  const values=browser(t,{agent:'codex'})
  assert.deepEqual(connectedApps(),[])
  for(const record of ['{','null','"codex"','[null, 7, "unknown"]','{"claude":true}']){
    values.apps=record
    assert.deepEqual(connectedApps(),[])
  }
})

test('only app names are saved, most recently launched first',t=>{
  const values=browser(t)
  for(const app of ['claude','codex','chatgpt','codex'])rememberApp(app)
  assert.deepEqual(connectedApps(),['codex','chatgpt','claude'])
  assert.deepEqual(values,{apps:'["codex","chatgpt","claude"]'})
})

test('a live proposal recognizes the provider without replacing the preferred app',t=>{
  browser(t)
  recognize('Claude')
  recognize('Codex')
  recognize('ChatGPT')
  recognize('unknown')
  assert.deepEqual(connectedApps(),['claude','codex','chatgpt'])
  rememberApp('chatgpt')
  recognize('Claude')
  assert.deepEqual(connectedApps(),['chatgpt','claude','codex'])
})

test('a Claude proposal keeps an explicitly selected CLI separate from Claude in the cloud',t=>{
  browser(t)
  rememberApp('claude-code')
  recognize('Claude')
  assert.deepEqual(connectedApps(),['claude-code'])
  rememberApp('claude')
  assert.deepEqual(connectedApps(),['claude','claude-code'])
})
